const router = require("express").Router();
const c = require("../controllers/authController");
const { protect } = require("../middlewares/auth");
const rateLimit = require("express-rate-limit");
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false
 });
router.post("/register", authLimiter, c.register);
router.post("/login", authLimiter, c.login);
router.post("/refresh", authLimiter, c.refresh);
router.post("/logout", protect, c.logout);
router.get("/me", protect, c.me);
module.exports = router;
