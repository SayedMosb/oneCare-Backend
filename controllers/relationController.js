const CareRelation = require("../models/CareRelations");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const crypto = require("crypto");
exports.createDoctorRequest = asyncHandler(async (req, res) => {
  if (req.user.role !== "patient") {
    throw new AppError("Only patients can request a doctor", 403);
  }

  const doctor = await User.findOne({
    _id: req.body.doctorId,
    role: "doctor",
    isActive: true
  });

  if (!doctor) throw new AppError("Doctor not found", 404);

  const relation = await CareRelation.findOneAndUpdate(
    { patient: req.user._id, doctor: doctor._id, kind: "doctor" },
    {
      $set: { status: "pending" },
      $setOnInsert: {
        patient: req.user._id,
        doctor: doctor._id,
        kind: "doctor"
      }
    },
    { upsert: true, new: true, runValidators: true }
  );

  res.status(201).json({ status: "success", data: { relation } });
});

exports.inviteCaregiver = asyncHandler(async (req, res) => {
  if (req.user.role !== "patient") {
    throw new AppError("Only patients can invite a caregiver", 403);
  }

  const { name, email, phone } = req.body;

  if (!email && !phone) {
    throw new AppError("Provide email or phone");
  }

  const inviteCode = crypto.randomBytes(24).toString("hex");

  const inviteCodeHash = crypto
    .createHash("sha256")
    .update(inviteCode)
    .digest("hex");

  const relation = await CareRelation.create({
    patient: req.user._id,
    kind: "caregiver",
    inviteName: name,
    inviteEmail: email?.toLowerCase().trim(),
    invitePhone: phone,
    inviteCodeHash,
    inviteExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  });

  res.status(201).json({
    status: "success",
    data: {
      relation,
      inviteCode
    }
  });
});

exports.myRelations = asyncHandler(async (req, res) => {
  const query = req.user.role === "patient"
    ? { patient: req.user._id }
    : req.user.role === "doctor"
      ? { doctor: req.user._id, kind: "doctor" }
      : { caregiver: req.user._id, kind: "caregiver" };

  const relations = await CareRelation.find(query)
    .populate("patient doctor caregiver", "firstName lastName email role");

  res.json({
    status: "success",
    results: relations.length,
    data: { relations }
  });
});

exports.respond = asyncHandler(async (req, res) => {
  const relation = await CareRelation.findById(req.params.id)
    .select("+inviteCodeHash");

  if (!relation) {
    throw new AppError("Relationship request not found", 404);
  }

  if (relation.status !== "pending") {
    throw new AppError("This invitation is no longer pending", 400);
  }

  if (!["approved", "rejected"].includes(req.body.status)) {
    throw new AppError("status must be approved or rejected");
  }

  const isDoctor =
    relation.kind === "doctor" &&
    String(relation.doctor) === String(req.user._id);

  const isCaregiver =
    relation.kind === "caregiver" &&
    req.user.role === "caregiver" &&
    relation.inviteEmail === req.user.email.toLowerCase();

  if (!isDoctor && !isCaregiver) {
    throw new AppError("Not authorized to respond", 403);
  }

  if (isCaregiver) {
    const { inviteCode } = req.body;

    if (!inviteCode || !relation.inviteCodeHash) {
      throw new AppError("Valid invitation code is required", 400);
    }

    if (!relation.inviteExpiresAt || relation.inviteExpiresAt < new Date()) {
      relation.status = "expired";
      await relation.save();
      throw new AppError("Invitation has expired", 400);
    }

    const submittedHash = crypto
      .createHash("sha256")
      .update(inviteCode)
      .digest("hex");

    if (submittedHash !== relation.inviteCodeHash) {
      throw new AppError("Invalid invitation code", 400);
    }

    if (req.body.status === "approved") {
      relation.caregiver = req.user._id;
    }
  }

  relation.status = req.body.status;
  relation.respondedAt = new Date();

  await relation.save();

  res.json({
    status: "success",
    data: { relation }
  });
});

exports.updatePermissions = asyncHandler(async (req, res) => {
  if (req.user.role !== "patient") {
    throw new AppError("Only patients can update permissions", 403);
  }

  const relation = await CareRelation.findOne({
    _id: req.params.id,
    patient: req.user._id,
    status: "approved"
  });

  if (!relation) {
    throw new AppError("Approved relationship not found", 404);
  }

  const allowedPermissions = [
    "viewProfile",
    "viewTreatment",
    "viewMedications",
    "viewAppointments",
    "viewRecords",
    "viewNotes"
  ];

  const permissions = req.body.permissions;

  if (!permissions || typeof permissions !== "object" || Array.isArray(permissions)) {
    throw new AppError("Valid permissions object is required");
  }

  for (const key of Object.keys(permissions)) {
    if (!allowedPermissions.includes(key) || typeof permissions[key] !== "boolean") {
      throw new AppError(`Invalid permission: ${key}`);
    }
  }

  for (const key of allowedPermissions) {
    if (Object.prototype.hasOwnProperty.call(permissions, key)) {
      relation.permissions[key] = permissions[key];
    }
  }

  relation.markModified("permissions");
  await relation.save();

  res.json({ status: "success", data: { relation } });
});