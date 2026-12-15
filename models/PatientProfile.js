const mongoose = require("mongoose");
const patientProfileSchema = new mongoose.Schema({
  user: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true,
  unique: true 
},
  preferredName: {
  type: String,
  trim: true
 },
  legalName: {
  type: String,
  trim: true
  },
  language: {
    type: String,
    enum: ["ar", "en"],
    default: "ar"
   },
  city: { 
  type: String,
  enum: ["Cairo", "Alexandria", "Giza", "Other"] 
},
  bloodType: {
  type: String,
  enum: ["unspecified","A+","A-","B+","B-","AB+","AB-","O+","O-"],
  default: "unspecified"
 },
  allergies: [String],
  chronicConditions: [String],
  emergencyContact: {
  name: String,
  phone: String
 },
  treatmentInfo: {
  treatmentType: String,
  stage: String,
  startDate: Date,
  note: String 
},
  doctorSearchPreference: String,
  caregiverInvitePreference:{
  name: String,
  email: String,
  phone: String,
  inviteCode: String 
},
  preferences: {
    reminderPreference:{
    type: String,
    enum: ["in_app","sms","email","none"],
    default: "in_app"
   },
    fontSize: {
    type: String,
   enum: ["normal","large","extra_large"],
  default: "normal"
 },
  weeklySummaryPreview: {
   type: Boolean,
  default: false
 }
  },
  sharingNoticeAcceptedAt: Date
}, { timestamps: true });
module.exports = mongoose.model("PatientProfile", patientProfileSchema);
