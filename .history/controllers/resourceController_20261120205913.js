const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const CareRelation = require("../models/CareRelations");
const { TreatmentPlan, Medication, MedicationLog, Appointment, Symptom, MedicalRecord, DailyNote, CareMessage, Notification, ActivityLog } = require("../models/CareData");
const models = {
  treatments: TreatmentPlan, medications: Medication, medicationLogs: MedicationLog, appointments: Appointment,
  symptoms: Symptom, records: MedicalRecord, notes: DailyNote
};
const allowedRoles = {
  treatments: ["patient","doctor"], medications: ["patient","doctor"], medicationLogs: ["patient","caregiver"],
  appointments: ["patient","doctor"], symptoms: ["patient"], records: ["patient","doctor"],
  notes: ["patient","caregiver"]
};
function checkRole(req, resource) {
  if (!allowedRoles[resource]?.includes(req.user.role)) throw new AppError("Role not allowed for this operation", 403);
}
exports.list = asyncHandler(async (req, res) => {
  const resource = req.params.resource;
  const Model = models[resource];

  if (!Model) {
    throw new AppError("Unknown resource", 404);
  }

  checkRole(req, resource);

  const patientIds = await getReadablePatientIds(req.user, resource);

  const filter = {
    patient: { $in: patientIds }
  };

  const docs = await Model.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(req.query.limit) || 50, 100));

  res.json({
    status: "success",
    results: docs.length,
    data: { items: docs }
  });
});
exports.create = asyncHandler(async (req, res) => {
  const Model = models[req.params.resource];
  if (!Model) throw new AppError("Unknown resource", 404);
  checkRole(req, req.params.resource);
  if (!req.body.patient && req.user.role !== "patient") throw new AppError("patient is required");
  const patient = req.user.role === "patient" ? req.user._id : req.body.patient;
  const item = await Model.create({ ...req.body, patient, createdBy: req.user._id });
  await ActivityLog.create({ patient, createdBy: req.user._id, actor: req.user._id, action: `created_${req.params.resource}`, entityType: req.params.resource, entityId: item._id });
  res.status(201).json({ status: "success", data: { item } });
});
exports.update = asyncHandler(async (req, res) => {
  const Model = models[req.params.resource];
  if (!Model) throw new AppError("Unknown resource", 404);
  checkRole(req, req.params.resource);
  const filter = { _id: req.params.id, ...(req.user.role === "patient" ? { patient: req.user._id } : { createdBy: req.user._id }) };
  const item = await Model.findOneAndUpdate(filter, { $set: req.body }, { new: true, runValidators: true });
  if (!item) throw new AppError("Resource not found", 404);
  res.json({ status: "success", data: { item } });
});
exports.remove = asyncHandler(async (req, res) => {
  const Model = models[req.params.resource];
  if (!Model) throw new AppError("Unknown resource", 404);
  checkRole(req, req.params.resource);
  const filter = { _id: req.params.id, ...(req.user.role === "patient" ? { patient: req.user._id } : { createdBy: req.user._id }) };
  const item = await Model.findOneAndDelete(filter);
  if (!item) throw new AppError("Resource not found", 404);
  res.json({ status: "success", message: "Deleted" });
});
exports.dashboard = asyncHandler(async (req, res) => {
  if (req.user.role !== "patient") throw new AppError("Patient dashboard only", 403);
  const patient = req.user._id;
  const [profile, nextAppointment, remainingDoses, treatment, upcomingAppointments, notifications, notes] = await Promise.all([
    require("../models/PatientProfile").findOne({ user: patient }),
    Appointment.findOne({ patient, startsAt: { $gte: new Date() }, status: { $in: ["scheduled","confirmed"] } }).sort({ startsAt: 1 }),
    Medication.countDocuments({ patient, active: true }),
    TreatmentPlan.findOne({ patient, status: "active" }).sort({ createdAt: -1 }),
    Appointment.find({ patient, startsAt: { $gte: new Date() }, status: { $in: ["scheduled","confirmed"] } }).sort({ startsAt: 1 }).limit(5),
    Notification.countDocuments({ patient, recipient: patient, readAt: null }),
    DailyNote.findOne({ patient }).sort({ createdAt: -1 })
  ]);
  res.json({ status: "success", data: { profile, nextAppointment, remainingDoses, treatment, upcomingAppointments, unreadNotifications: notifications, latestDailyNote: notes } });
});
exports.listNotifications = asyncHandler(async (req, res) => {
  const items = await Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ status: "success", results: items.length, data: { items } });
});
exports.markNotificationRead = asyncHandler(async (req, res) => {
  const item = await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user._id }, { $set: { readAt: new Date() } }, { new: true });
  if (!item) throw new AppError("Notification not found", 404);
  res.json({ status: "success", data: { item } });
});
exports.sendMessage = asyncHandler(async (req, res) => {
  const { recipient, body } = req.body;
  if (!recipient || !body) throw new AppError("recipient and body are required");
  const item = await CareMessage.create({ patient: req.user.role === "patient" ? req.user._id : req.body.patient, createdBy: req.user._id, sender: req.user._id, recipient, body });
  res.status(201).json({ status: "success", data: { item } });
});
const resourcePermissions = {
  treatments: "viewTreatment",
  medications: "viewMedications",
  medicationLogs: "viewMedications",
  appointments: "viewAppointments",
  records: "viewRecords",
  notes: "viewNotes"
};

async function getReadablePatientIds(user, resource) {
  if (user.role === "patient") {
    return [user._id];
  }

  if (!["doctor", "caregiver"].includes(user.role)) {
    throw new AppError("Not authorized", 403);
  }

  const query = {
    [user.role]: user._id,
    kind: user.role,
    status: "approved"
  };

  if (user.role === "caregiver") {
    const permission = resourcePermissions[resource];

    if (!permission) {
      throw new AppError("Access not allowed", 403);
    }

    query[`permissions.${permission}`] = true;
  }

  const relations = await CareRelation.find(query).select("patient");

  return relations.map(relation => relation.patient);
}
exports.listMessages = asyncHandler(async (req, res) => {
  const items = await CareMessage.find({ $or: [{ sender: req.user._id }, { recipient: req.user._id }] }).sort({ createdAt: -1 }).limit(100);
  res.json({ status: "success", results: items.length, data: { items } });
});
