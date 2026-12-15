const crypto = require("crypto");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { signAccess, signRefresh } = require("../utils/tokens");

function issueTokens(user) {
  return { accessToken: signAccess(user), refreshToken: signRefresh(user) };
}
exports.register = asyncHandler(async (req, res) => {
  const { 
  firstName,
  lastName,
  email,
  phone,
  password,
  role,
  licenseNumber
 } = req.body;
  if (!firstName || !lastName || !email || !password || !role){
    throw new AppError("firstName, lastName, email, password and role are required");
  }
if (role !== "patient") {
  throw new AppError("Public registration is only available for patients", 403);
}
  if (role === "doctor" && !licenseNumber){ 
    throw new AppError("Doctor licenseNumber is required");
  
  }  
    if (await User.findOne({ email: email.toLowerCase() })) 
  {
        throw new AppError("Email already registered", 409);
  } 
  const user = await User.create({ firstName, lastName, email, phone, password, role, licenseNumber });
  const tokens = issueTokens(user);
  user.refreshTokenHash = crypto.createHash("sha256").update(tokens.refreshToken).digest("hex");
  await user.save({ validateBeforeSave: false });
  res.status(201).json({ 
  status: "success", data: { user, ...tokens } });
});
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password){
  throw new AppError("Email and password are required");
  }
  const user = await User.findOne({ email: email.toLowerCase() }).select("+password +refreshTokenHash");
  if (!user || !(await user.comparePassword(password))){
     throw new AppError("Incorrect email or password", 401);
  }
  
  if (!user.isActive) {
  throw new AppError("Account is disabled", 403);
  }
  const tokens = issueTokens(user);
  user.refreshTokenHash = crypto.createHash("sha256").update(tokens.refreshToken).digest("hex");
  await user.save({ validateBeforeSave: false });
  res.json({ status: "success", data: { user, ...tokens } });
});
exports.refresh = asyncHandler(async (req, res) => {
  const jwt = require("jsonwebtoken");
  const token = req.body.refreshToken;
  if (!token) throw new AppError("refreshToken is required", 400);
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
   } catch {
    throw new AppError("Invalid refresh token", 401);
   }
  const user = await User.findById(payload.sub).select("+refreshTokenHash");
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  if (!user || !user.refreshTokenHash || user.refreshTokenHash !== hash || user.tokenVersion !== payload.tokenVersion) {
    throw new AppError("Refresh token revoked", 401);
}
  const tokens = issueTokens(user);
  user.refreshTokenHash = crypto.createHash("sha256").update(tokens.refreshToken).digest("hex");
  await user.save({ validateBeforeSave: false });
  res.json({ status: "success", data: tokens });
});
exports.logout = asyncHandler(async (req, res) => {
  req.user.refreshTokenHash = undefined;
  req.user.tokenVersion += 1;
  await req.user.save({ validateBeforeSave: false });
  res.json({ status: "success", message: "Logged out" });
});
exports.me = asyncHandler(async (req, res) => {
res.json({
   status: "success", data: { user: req.user }})
  });
