module.exports = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  if (err.code === 11000) {
    statusCode = 409;
    message = "A record with this value already exists";
}
  if (err.name === "ValidationError") {
    statusCode = 400;
    message = err.message;
   }
  if (err.name === "CastError") { 
  statusCode = 400;
  message = "Invalid resource identifier";
 }
  res.status(statusCode).json({
  status: statusCode < 500 ? "fail" : "error",
  message, ...(process.env.NODE_ENV === "development" && statusCode >= 500 ? 
  {
  stack: err.stack
 } : {})
 });
};
