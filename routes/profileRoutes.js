const router = require("express").Router();
const c = require("../controllers/profileController");
const { protect } = require("../middlewares/auth");
router.use(protect);
router.get("/", c.getProfile);
router.put("/", c.upsertProfile);
router.patch("/onboarding/:step", c.saveStep);
module.exports = router;
