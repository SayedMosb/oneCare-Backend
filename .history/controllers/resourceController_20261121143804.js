
const mongoose = require("mongoose");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const CareRelation = require("../models/CareRelations");
const User = require("../models/User");
const PatientProfile = require("../models/PatientProfile");

const {
  TreatmentPlan,
  Medication,
  MedicationLog,
  Appointment,
  Symptom,
  MedicalRecord,
  DailyNote,
  CareMessage,
  Notification,
  ActivityLog
} = require("../models/CareData");

const models = {
  treatments: TreatmentPlan,
  medications: Medication,
  medicationLogs: MedicationLog,
  appointments: Appointment,
  symptoms: Symptom,
  records: MedicalRecord,
  notes: DailyNote
};

const allowedRoles = {
  treatments: ["patient", "doctor"],
  medications: ["patient", "doctor", "caregiver"],
  medicationLogs: ["patient", "caregiver"],
  appointments: ["patient", "doctor", "caregiver"],
  symptoms: ["patient"],
  records: ["patient", "doctor", "caregiver"],
  notes: ["patient", "caregiver"]
};

const resourcePermissions = {
  treatments: "viewTreatment",
  medications: "viewMedications",
  medicationLogs: "viewMedications",
  appointments: "viewAppointments",
  records: "viewRecords",
  notes: "viewNotes"
};

function checkRole(req, resource) {
  if (!allowedRoles[resource]?.includes(req.user.role)) {
    throw new AppError("Role not allowed for this operation", 403);
  }
}

async function getReadablePatientIds(user, resource) {
  if (user.role === "patient") {
    return [user._id];
  }

  if (!["doctor", "caregiver"].includes(user.role)) {
    throw new AppError("Not authorized", 403);
  }

  const permission = resourcePermissions[resource];

  if (!permission) {
    throw new AppError("Access not allowed", 403);
  }

  const query = {
    [user.role]: user._id,
    kind: user.role,
    status: "approved",
    [`permissions.${permission}`]: true
  };

  const relations = await CareRelation.find(query).select("patient");

  return relations.map(relation => relation.patient);
}

// List resources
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

  if (resource === "notes" && req.user.role === "caregiver") {
    filter.visibility = "care_team";
  }

  const docs = await Model.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(Number(req.query.limit) || 50, 1), 100));

  res.json({
    status: "success",
    results: docs.length,
    data: { items: docs }
  });
});

// Create resource
exports.create = asyncHandler(async (req, res) => {
  const resource = req.params.resource;
  const Model = models[resource];

  if (!Model) {
    throw new AppError("Unknown resource", 404);
  }

  checkRole(req, resource);

  if (req.user.role !== "patient") {
    throw new AppError("Only patients can create these resources", 403);
  }

  const item = await Model.create({
    ...req.body,
    patient: req.user._id,
    createdBy: req.user._id
  });

  await ActivityLog.create({
    patient: req.user._id,
    createdBy: req.user._id,
    actor: req.user._id,
    action: `created_${resource}`,
    entityType: resource,
    entityId: item._id
  });

  res.status(201).json({
    status: "success",
    data: { item }
  });
});

// Update resource
exports.update = asyncHandler(async (req, res) => {
  const resource = req.params.resource;
  const Model = models[resource];

  if (!Model) {
    throw new AppError("Unknown resource", 404);
  }

  checkRole(req, resource);

  if (req.user.role !== "patient") {
    throw new AppError("Only patients can update these resources", 403);
  }

  const updates = { ...req.body };

  delete updates.patient;
  delete updates.createdBy;
  delete updates._id;

  const item = await Model.findOneAndUpdate(
    {
      _id: req.params.id,
      patient: req.user._id
    },
    { $set: updates },
    {
      new: true,
      runValidators: true
    }
  );

  if (!item) {
    throw new AppError("Resource not found", 404);
  }

  res.json({
    status: "success",
    data: { item }
  });
});

// Delete resource
exports.remove = asyncHandler(async (req, res) => {
  const resource = req.params.resource;
  const Model = models[resource];

  if (!Model) {
    throw new AppError("Unknown resource", 404);
  }

  checkRole(req, resource);

  if (req.user.role !== "patient") {
    throw new AppError("Only patients can delete these resources", 403);
  }

  const item = await Model.findOneAndDelete({
    _id: req.params.id,
    patient: req.user._id
  });

  if (!item) {
    throw new AppError("Resource not found", 404);
  }

  res.json({
    status: "success",
    message: "Deleted"
  });
});

// Patient dashboard
exports.dashboard = asyncHandler(async (req, res) => {
  if (req.user.role !== "patient") {
    throw new AppError("Patient dashboard only", 403);
  }

  const patient = req.user._id;
  const now = new Date();

  const [
    profile,
    nextAppointment,
    activeMedications,
    treatment,
    upcomingAppointments,
    notifications,
    notes
  ] = await Promise.all([
    PatientProfile.findOne({ user: patient }),

    Appointment.findOne({
      patient,
      startsAt: { $gte: now },
      status: { $in: ["scheduled", "confirmed"] }
    }).sort({ startsAt: 1 }),

    Medication.countDocuments({
      patient,
      active: true
    }),

    TreatmentPlan.findOne({
      patient,
      status: "active"
    }).sort({ createdAt: -1 }),

    Appointment.find({
      patient,
      startsAt: { $gte: now },
      status: { $in: ["scheduled", "confirmed"] }
    }).sort({ startsAt: 1 }).limit(5),

    Notification.countDocuments({
      recipient: patient,
      readAt: null
    }),

    DailyNote.findOne({ patient }).sort({ createdAt: -1 })
  ]);

  res.json({
    status: "success",
    data: {
      profile,
      nextAppointment,
      activeMedications,
      treatment,
      upcomingAppointments,
      unreadNotifications: notifications,
      latestDailyNote: notes
    }
  });
});

// List notifications
exports.listNotifications = asyncHandler(async (req, res) => {
  const items = await Notification.find({
    recipient: req.user._id
  })
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({
    status: "success",
    results: items.length,
    data: { items }
  });
});

// Mark notification as read
exports.markNotificationRead = asyncHandler(async (req, res) => {
  const item = await Notification.findOneAndUpdate(
    {
      _id: req.params.id,
      recipient: req.user._id
    },
    {
      $set: { readAt: new Date() }
    },
    { new: true }
  );

  if (!item) {
    throw new AppError("Notification not found", 404);
  }

  res.json({
    status: "success",
    data: { item }
  });
});

// Send message
exports.sendMessage = asyncHandler(async (req, res) => {
  const { recipient, body } = req.body;

  if (!recipient || typeof body !== "string" || !body.trim()) {
    throw new AppError("recipient and body are required", 400);
  }

  if (body.length > 5000) {
    throw new AppError("Message cannot exceed 5000 characters", 400);
  }

  if (!mongoose.isValidObjectId(recipient)) {
    throw new AppError("Invalid recipient ID", 400);
  }

  if (String(recipient) === String(req.user._id)) {
    throw new AppError("You cannot message yourself", 400);
  }

  const target = await User.findOne({
    _id: recipient,
    isActive: true
  });

  if (!target) {
    throw new AppError("Recipient not found", 404);
  }

  let relation;
  let patientId;

  if (req.user.role === "patient") {
    relation = await CareRelation.findOne({
      patient: req.user._id,
      status: "approved",
      $or: [
        { doctor: target._id, kind: "doctor" },
        { caregiver: target._id, kind: "caregiver" }
      ]
    });

    patientId = req.user._id;
  } else if (["doctor", "caregiver"].includes(req.user.role)) {
    relation = await CareRelation.findOne({
      patient: target._id,
      [req.user.role]: req.user._id,
      kind: req.user.role,
      status: "approved"
    });

    patientId = target._id;
  } else {
    throw new AppError("Not authorized", 403);
  }

  if (!relation) {
    throw new AppError("No approved relationship with this user", 403);
  }

  const message = await CareMessage.create({
    patient: patientId,
    createdBy: req.user._id,
    sender: req.user._id,
    recipient: target._id,
    body: body.trim()
  });

  res.status(201).json({
    status: "success",
    data: { message }
  });
});

// List messages
exports.listMessages = asyncHandler(async (req, res) => {
  let query;
  let counterpartIds = [];

  if (req.user.role === "patient") {
    const relations = await CareRelation.find({
      patient: req.user._id,
      status: "approved"
    }).select("doctor caregiver kind");

    counterpartIds = relations
      .map(relation =>
        relation.kind === "doctor" ? relation.doctor : relation.caregiver
      )
      .filter(Boolean);
  } else if (req.user.role === "doctor") {
    const relations = await CareRelation.find({
      doctor: req.user._id,
      kind: "doctor",
      status: "approved"
    }).select("patient");

    counterpartIds = relations.map(relation => relation.patient);
  } else if (req.user.role === "caregiver") {
    const relations = await CareRelation.find({
      caregiver: req.user._id,
      kind: "caregiver",
      status: "approved"
    }).select("patient");

    counterpartIds = relations.map(relation => relation.patient);
  } else {
    throw new AppError("Not authorized", 403);
  }

  if (counterpartIds.length > 0) {
    query = {
      $or: [
        {
          sender: req.user._id,
          recipient: { $in: counterpartIds }
        },
        {
          recipient: req.user._id,
          sender: { $in: counterpartIds }
        }
      ]
    };
  } else {
    query = { _id: { $in: [] } };
  }

  const items = await CareMessage.find(query)
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({
    status: "success",
    results: items.length,
    data: { items }
  });
});
