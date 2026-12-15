const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const errorHandler = require("./middlewares/errorHandler");
const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(",") : true }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));

app.get("/api/health", (_req, res) => res.json({ status: "success", message: "OncoCare API is running" }));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/patient/profile", require("./routes/profileRoutes"));
app.use("/api/relations", require("./routes/relationRoutes"));
app.use("/api/care", require("./routes/careRoutes"));

app.use((_req, _res, next) => {
  const err = new Error("Route not found");
  err.statusCode = 404;
  next(err);
});
app.use(errorHandler);
module.exports = app;
