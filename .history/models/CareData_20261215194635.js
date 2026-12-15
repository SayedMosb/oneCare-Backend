const mongoose = require("mongoose");
const base = {
 patient: {
 type: mongoose.Schema.Types.ObjectId,
ref: "User",
required: true,
 index: true
 }, 
 createdBy:{
 type:
mongoose.Schema.Types.ObjectId,
ref: "User",
required: true 
}
};
const make = (name, fields) => mongoose.model(name, new mongoose.Schema({ ...base, ...fields }, { timestamps: true }));
const TreatmentPlan = make("TreatmentPlan", {
  title: { 
type: String,
required: true 
},
description:String,
status:{
  type: String,
  enum: ["planned","active","paused","completed","cancelled"],
  default: "planned"
 },
  totalCycles: Number,
  currentCycle: {
  type: Number,
  default: 0 
},
startDate: Date,
endDate: Date,
notes: String,
approvedBy: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User"
}
});
const Medication = make("Medication", {
  name: { 
  type: String,
  required: true
 },
dosage: String,
instructions: String,
frequency: String,
times: [String],
  startDate: Date,
endDate: Date,
active: {
type: Boolean,
default: true 
}, prescribedBy: {
type: mongoose.Schema.Types.ObjectId,
ref: "User"
 }
});
const MedicationLog = make("MedicationLog", {
  medication: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Medication",
   required: true
   },
  scheduledAt: Date,
  takenAt: Date,
   status: {
   type: String,
  enum: ["taken","skipped","missed"],
  required: true 
}, note: String
});
const Appointment = make("Appointment", {
  title: {
  type: String,
  required: true
 }, description: String,
startsAt: {
   type: Date, 
   required: true
   },
  endsAt: Date,
  location: String,
 clinician: {
 type: mongoose.Schema.Types.ObjectId,
  ref: "User"
 },
  status: {
   type: String,
  enum: ["scheduled","confirmed","completed","cancelled"],
   default: "scheduled"
  }
});
const Symptom = make("Symptom", {
  name: {
   type: String,
   required: true 
}, severity: {
   type: Number,
  min: 1,
   max: 10,
  required: true
 },
  startedAt: Date, 
  note: String, 
  reportedAt: {
  type: Date,
  default: Date.now
 }
});
const MedicalRecord = make("MedicalRecord", {
  title: { 
  type: String,
  required: true 
}, category: String,
 description: String,
  filePath: String,
   mimeType: String,
  fileSize: Number,
  recordedAt: Date
});
const DailyNote = make("DailyNote", 
{ body: {
 type: String,
required: true,
maxlength: 5000
}, visibility: {
type: String,
enum: ["private","care_team"],
default: "private"
 }});
const CareMessage = make("CareMessage", {
  sender: {
   type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true },
  recipient: {
  type: mongoose.Schema.Types.ObjectId,
   ref: "User",
  required: true },
  body: {
  type: String,
  required: true,
  maxlength: 5000
 },
readAt: Date
});
const Notification = make("Notification", {
  recipient: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true
 },
  title: { 
  type: String,
  required: true 
}, 
body: String,
type: String,
 readAt: Date,
  metadata: mongoose.Schema.Types.Mixed
});
const ActivityLog = make("ActivityLog",
{ actor: {
 type: mongoose.Schema.Types.ObjectId,
ref: "User" 
}, 
action: String,
entityType: String,
entityId: mongoose.Schema.Types.ObjectId,
details: mongoose.Schema.Types.Mixed 
});
module.exports = { TreatmentPlan, Medication, MedicationLog, Appointment, Symptom, MedicalRecord, DailyNote, CareMessage, Notification, ActivityLog };
