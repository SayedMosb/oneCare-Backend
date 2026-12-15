const router = require("express").Router();
const c = require("../controllers/relationController");
const { protect } = require("../middlewares/auth");
router.use(protect);
router.post("/doctor-requests", c.createDoctorRequest);
router.post("/caregiver-invitations", c.inviteCaregiver);
router.get("/mine", c.myRelations);
router.patch("/:id/respond", c.respond);
module.exports = router;
