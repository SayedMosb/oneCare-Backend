const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  patient: {
   type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true 
},
  doctor: { 
  type: mongoose.Schema.Types.ObjectId,
  ref: "User" },
  caregiver: {
   type: mongoose.Schema.Types.ObjectId,
    ref: "User"
   },
  kind: { 
  type: String,
  enum: ["doctor", "caregiver"],
  required: true
 },
  inviteName: String,
  inviteEmail: String,
  invitePhone: String,
  inviteCodeHash: { type: String, select: false },
  inviteExpiresAt: Date,
  status: {
  type: String,
  enum: ["pending", "approved", "rejected", "revoked", "expired"],
  default: "pending" },
  permissions: {
    viewProfile: {
    type: Boolean,
    default: false
   },
    viewTreatment: { 
    type: Boolean,
    default: false
   },
    viewMedications: {
    type: Boolean,
    default: false
   },
    viewAppointments: {
    type: Boolean,
     default: false
     },
    viewRecords: {
    type: Boolean,
    default: false
   },
    viewNotes: {
    type: Boolean,
    default: false
 }
  },
  respondedAt: Date
}, {
timestamps: true
 });

schema.index(
  { patient: 1, doctor: 1, kind: 1 },
  {
    unique: true,
    partialFilterExpression: { kind: "doctor" }
  }
);

schema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.inviteCodeHash;
    return ret;
  }
});

module.exports = mongoose.model("CareRelation", schema);