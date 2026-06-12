const express = require("express");
const {
  createGift,
  getAllGift,
  getGiftById,
  deleteGift,
  updateGift,
  getGiftByIdChild,
} = require("../controllers/GiftControllers");

const router = express.Router();

// public routes
router.get("/child/:idenf", getGiftByIdChild);
router.post("/", createGift);
router.get("/", getAllGift);
router.get("/:id", getGiftById);
router.put("/:id", updateGift);
router.delete("/:id", deleteGift);

module.exports = router;