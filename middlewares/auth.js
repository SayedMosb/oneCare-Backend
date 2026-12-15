const jwt = require("jsonwebtoken");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

exports.protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) throw new AppError("Authentication required", 401);
  let payload;
  try {
  payload = jwt.verify(header.slice(7),
  process.env.JWT_ACCESS_SECRET); 
}catch { 
throw new AppError("Invalid or expired access token", 401);
}
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new AppError("Account unavailable", 401);
  req.user = user;
  next();
});
exports.allowRoles = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new AppError("You do not have permission", 403));
  next();
};
