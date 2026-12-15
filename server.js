require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/database");

const PORT = process.env.PORT || 4000;
(async () => {
  try {
    await connectDB();
    const server = app.listen(PORT, () => console.log(`OncoCare API listening on port ${PORT}`));
    process.on("unhandledRejection", (err) => {
      console.error("Unhandled rejection:", err);
      server.close(() => process.exit(1));
    });
  } catch (err) {
    console.error("Startup failed:", err.message);
    process.exit(1);
  }
})();
