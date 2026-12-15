
const app = require("../app");
const connectDB = require("../config/database");

let connectionPromise;

module.exports = async (req, res) => {
  try {
    if (!connectionPromise) {
      connectionPromise = connectDB();
    }

    await connectionPromise;
    return app(req, res);
  } catch (error) {
    console.error("Database connection failed:", error);
    return res.status(500).json({
      status: "error",
      message: "Database connection failed"
    });
  }
};
