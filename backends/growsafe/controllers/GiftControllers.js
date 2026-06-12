const Gift = require("../models/Gift");
const Enfant = require("../models/Enfant");

// Create a gift
exports.createGift = async (req, res) => {
  try {
    const { name, score, statusBar, idenf } = req.body;

    if (!name || score == null || idenf == null) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const newGift = await Gift.create({
      name: name.trim(),
      score,
      statusBar: statusBar || "pending",
      idenf,
    });

    res.status(201).json(newGift);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};

// Get gift by ID
exports.getGiftById = async (req, res) => {
  try {
    const { id } = req.params;
    const gift = await Gift.findByPk(id);

    if (!gift) {
      return res.status(404).json({ message: "Gift not found" });
    }

    res.status(200).json(gift);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};

// Get all gifts
exports.getAllGift = async (req, res) => {
  try {
    const gifts = await Gift.findAll();
    res.status(200).json(gifts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};

// Get gifts by child idenf
exports.getGiftByIdChild = async (req, res) => {
  try {
    const { idenf } = req.params;

    const gifts = await Gift.findAll({
      where: { idenf },
      order: [["createdAt", "DESC"]],
    });

    if (!gifts || gifts.length === 0) {
      return res.status(404).json({ message: "No gifts found for this child" });
    }

    res.status(200).json(gifts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};

// Update a gift + deduct child score in DB when gift is received
exports.updateGift = async (req, res) => {
  try {
    const { id } = req.params;
    const gift = await Gift.findByPk(id);

    if (!gift) {
      return res.status(404).json({ message: "Gift not found" });
    }

    const { name, score, statusBar, idenf } = req.body;

    const oldStatus = gift.statusBar;
    const nextStatus = statusBar ?? gift.statusBar;
    const nextName = name !== undefined ? name.trim() : gift.name;
    const nextScore = score !== undefined ? score : gift.score;
    const nextIdenf = idenf !== undefined ? idenf : gift.idenf;

    let updatedChildScore = null;

    // If child is receiving gift for the first time
    if (oldStatus !== "completed" && nextStatus === "completed") {
      const enfant = await Enfant.findByPk(gift.idenf);

      if (!enfant) {
        return res.status(404).json({ message: "Enfant not found" });
      }

      const currentScore = Number(enfant.score || 0);
      const giftPrice = Number(gift.score || 0);

      if (currentScore < giftPrice) {
        return res.status(400).json({ message: "Score insuffisant" });
      }

      enfant.score = currentScore - giftPrice;
      await enfant.save();
      await enfant.reload();

      updatedChildScore = Number(enfant.score || 0);
    }

    await gift.update({
      name: nextName,
      score: nextScore,
      statusBar: nextStatus,
      idenf: nextIdenf,
    });

    await gift.reload();

    res.status(200).json({
      message: "Gift updated",
      data: gift,
      updatedChildScore,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// Delete a gift
exports.deleteGift = async (req, res) => {
  try {
    const { id } = req.params;
    const gift = await Gift.findByPk(id);

    if (!gift) {
      return res.status(404).json({ message: "Gift not found" });
    }

    await gift.destroy();

    res.status(200).json({ message: "Gift deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};