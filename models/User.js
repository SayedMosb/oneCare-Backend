const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
  firstName: { 
  type: String,
  required: true,
  trim: true,
  maxlength: 60 
},
  lastName: {
   type: String,
   required: true,
   trim: true,
   maxlength: 60
 },
  email: {
   type: String,
   required: true,
   unique: true,
   lowercase: true,
  trim: true 
},
  phone: {
   type: String,
   trim: true 
  },
  gender: {
   type: String,
   enum: ["male", "female", "other", "prefer_not_to_say"]
   },
  dateOfBirth: Date,
  password:{
    type: String,
    required: true,
    minlength: 8,
     select: false 
    },
  role: { 
  type: String,
  enum: ["patient", "doctor", "caregiver"],
  required: true
 },
  licenseNumber: {
   type: String,
   trim: true 
  },
  isEmailVerified: { 
    type: Boolean,
    default: false 
  },
  isActive: { 
  type: Boolean,
 default: true 
},
  tokenVersion: {
 type: Number,
  default: 0
 },
  refreshTokenHash: {
    type: String, 
    select: false
   },
  onboarding: {
    currentStep: {
    type: Number,
    default: 1 
  },
    isCompleted: {
    type: Boolean,
     default: false 
     },
    completedAt: Date
  }
}, {
  timestamps: true
 });

userSchema.pre("save", async function(next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});
userSchema.methods.comparePassword = function(candidate) {
  return bcrypt.compare(candidate, this.password);
};
userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.refreshTokenHash;
    delete ret.tokenVersion;
    return ret;
  }
});
module.exports = mongoose.model("User", userSchema);
