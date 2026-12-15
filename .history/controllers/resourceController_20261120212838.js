
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const CareRelation = require("../models/CareRelations");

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

// Available resources
const models = {
  treatments: TreatmentPlan,
  medications: Medication,
  medicationLogs: MedicationLog,
  appointments: Appointment,
  symptoms: Symptom,
  records: MedicalRecord,
  notes: DailyNote
};

// Roles allowed to access each resource
const allowedRoles = {
  treatments: ["patient", "doctor"],
  medications: ["patient", "doctor", "caregiver"],
  medicationLogs: ["patient", "caregiver"],
  appointments: ["patient", "doctor", "caregiver"],
  symptoms: ["patient"],
  records: ["patient", "doctor", "caregiver"],
  notes: ["patient", "caregiver"]
};

// Caregiver read permissions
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

// Get patient IDs the current user is allowed to read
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

  console.log("DATABASE:", CareRelation.db.name);
  console.log("HOST:", CareRelation.db.host);

  const relations = await CareRelation.find(query)
    .select("patient permissions");

  console.log(
    "MATCHED RELATIONS:",
    relations.length
  );

  console.log(
    "RELATIONS DETAILS:",
    JSON.stringify(relations, null, 2)
  );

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

  const docs = await Model.find({
    patient: { $in: patientIds }
  })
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

  // For now, only patients can create their own records.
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

  // Only the patient can update their own records.
  if (req.user.role !== "patient") {
    throw new AppError("Only patients can update these resources", 403);
  }

  const updates = { ...req.body };

  // Never allow changing ownership fields.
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

  const [
    profile,
    nextAppointment,
    remainingDoses,
    treatment,
    upcomingAppointments,
    notifications,
    notes
  ] = await Promise.all([
    require("../models/PatientProfile").findOne({ user: patient }),

    Appointment.findOne({
      patient,
      startsAt: { $gte: new Date() },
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
      startsAt: { $gte: new Date() },
      status: { $in: ["scheduled", "confirmed"] }
    }).sort({ startsAt: 1 }).limit(5),

    Notification.countDocuments({
      patient,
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
      remainingDoses,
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

  if (!recipient || !body) {
    throw new AppError("recipient and body are required");
  }

  throw new AppError(
    "Messaging authorization must be configured before sending messages",
    403
  );
});

// List messages
exports.listMessages = asyncHandler(async (req, res) => {
  const items = await CareMessage.find({
    $or: [
      { sender: req.user._id },
      { recipient: req.user._id }
    ]
  })
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({
    status: "success",
    results: items.length,
    data: { items }
  });
});
