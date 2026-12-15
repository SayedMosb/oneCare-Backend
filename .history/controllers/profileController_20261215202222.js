const PatientProfile = require("../models/PatientProfile");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

exports.getProfile = asyncHandler(async (req, res) => {
  let patientId = req.user._id;

  if (req.user.role !== "patient") {
    const CareRelation = require("../models/CareRelations");

    const relationQuery = {
      status: "approved",
      permissions: { viewProfile: true }
    };

    if (req.user.role === "doctor") {
      relationQuery.doctor = req.user._id;
      relationQuery.kind = "doctor";
    } else if (req.user.role === "caregiver") {
      relationQuery.caregiver = req.user._id;
      relationQuery.kind = "caregiver";
    } else {
      throw new AppError("Not authorized", 403);
    }

    const relation = await CareRelation.findOne(relationQuery);

    if (!relation) {
      throw new AppError("No approved profile access", 403);
    }

    patientId = relation.patient;
  }

  const profile = await PatientProfile.findOne({ user: patientId });

  res.json({
    status: "success",
    data: { profile }
  });
});
exports.upsertProfile = asyncHandler(async (req, res) => {
  if (req.user.role !== "patient") {
  throw new AppError("Patient account required", 403);
  
  }
  const allowed = ["preferredName","legalName","language","city","bloodType","allergies","chronicConditions","emergencyContact","treatmentInfo","preferences","sharingNoticeAcceptedAt"];
  const update = {};
  for (const key of allowed){
if (req.body[key] !== undefined) update[key] = req.body[key];
  } 
  const profile = await PatientProfile.findOneAndUpdate({ 
    user: req.user._id },
     { $set: update, $setOnInsert: { user: req.user._id } },
    { new: true, upsert: true,
       runValidators: true });
  res.json({ status: "success", data: { profile } });
});
exports.saveStep = asyncHandler(async (req, res) => {
  if (req.user.role !== "patient"){
  throw new AppError("Patient account required", 403);
  }
  const step = Number(req.params.step);
  if (!Number.isInteger(step) || step < 1 || step > 7){
    throw new AppError("Step must be between 1 and 7");
  }
  const profileFields = req.body.profile || {};
  const allowed = ["preferredName","legalName","language","city","bloodType","allergies","chronicConditions","emergencyContact","treatmentInfo","preferences","sharingNoticeAcceptedAt"];
  const update = {};
  for (const key of allowed){
    if (profileFields[key] !== undefined) update[key] = profileFields[key];
   }
  if (Object.keys(update).length) await PatientProfile.findOneAndUpdate({ user: req.user._id }, { $set: update, $setOnInsert: { user: req.user._id } }, { upsert: true, new: true, runValidators: true });
  req.user.onboarding.currentStep = Math.min(7, step + 1);
  if (req.body.complete === true && step === 7) {
    req.user.onboarding.isCompleted = true;
    req.user.onboarding.completedAt = new Date();
  }
  await req.user.save();
  res.json({ status: "success", data: { onboarding: req.user.onboarding } });
});
