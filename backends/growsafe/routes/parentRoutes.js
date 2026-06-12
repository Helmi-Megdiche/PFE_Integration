const express = require("express");
const {
  createParent,
  updateParent,
  deleteParent,
  getAllParent,
  getParentById,
  loginParent,
  forgetPassword,
  resetPassword,
  verifyResetCode,
  LoginGoogle,
  loginWithPhone,
  linkEnfantToParent,
  getLocation,
  getTimeManagment,
  getAllChildrenLocations,
  getEnfantApps,
  lockEnfantApps,
  unlockEnfantApps,
  unlockAllEnfantApps,
  getBlockedEnfantApps,
  getParentAccessStatus,
} = require("../controllers/ParentControllers");

const router = express.Router();

// Public routes
router.post("/login", loginParent);
router.post("/login-phone", loginWithPhone);
router.post("/", createParent);
router.post("/forget-password", forgetPassword);
router.post("/reset-password", resetPassword);
router.post("/verifyResetCode", verifyResetCode);
router.post("/LoginGoogle", LoginGoogle);

router.post("/link/:idp/:idenf", linkEnfantToParent);

// Location
router.get("/get-location/:idenf", getLocation);
router.get("/get-all-children-locations/:idp", getAllChildrenLocations);

// Time management
router.get("/timemanagment/:idenf", getTimeManagment);

// Blocked apps / apps control
router.get("/apps/:idenf", getEnfantApps);
router.get("/blocked-apps/:idenf", getBlockedEnfantApps);
router.post("/block-app/:idenf", lockEnfantApps);
router.post("/unblock-app/:idenf", unlockEnfantApps);
router.post("/unblock-all-apps/:idenf", unlockAllEnfantApps);

// Access status
router.get("/:idp/access-status", getParentAccessStatus);

// Protected/basic CRUD routes
router.get("/", getAllParent);
router.get("/:idp", getParentById);
router.put("/:idp", updateParent);
router.delete("/:idp", deleteParent);

module.exports = router;