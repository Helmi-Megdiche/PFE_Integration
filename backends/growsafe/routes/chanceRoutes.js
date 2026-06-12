const express = require("express");
const {
  createChance,
  getAllChance,
  getChanceById,
  updateChance,
  deleteChance
} = require("../controllers/ChanceControllers");

const router = express.Router();

// public routes
router.post("/", createChance);
router.get("/", getAllChance);
router.get("/:id", getChanceById);
router.put("/:id", updateChance);
router.delete("/:id", deleteChance);

module.exports = router;
