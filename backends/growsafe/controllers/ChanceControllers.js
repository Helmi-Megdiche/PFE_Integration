const Chance = require("../models/Chance");

// =======================
// CREATE
// =======================
exports.createChance = async (req, res) => {
  try {
    const { nbrJours } = req.body;

    if (!nbrJours || nbrJours <= 0) {
      return res
        .status(400)
        .json({ message: "obligatoire ajouter un nombre de jours et différent de 0" });
    }

    const newDataChance = await Chance.create({ nbrJours });

    res.status(201).json(newDataChance);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};

// =======================
// GET ALL
// =======================
exports.getAllChance = async (req, res) => {
  try {
    const chances = await Chance.findAll();
    res.status(200).json(chances);
  } catch (err) {
    console.error("Erreur récupération chance :", err);
    res.status(500).json({ error: err.message });
  }
};

// =======================
// GET BY ID
// =======================
exports.getChanceById = async (req, res) => {
  try {
    const { id } = req.params;

    const chance = await Chance.findByPk(id);
    if (!chance) {
      return res.status(404).json({ message: "non trouvé" });
    }

    res.status(200).json(chance);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "erreur serveur" });
  }
};

// =======================
// UPDATE
// =======================
exports.updateChance = async (req, res) => {
  try {
    const { id } = req.params;
    const { nbrJours } = req.body;

    const chance = await Chance.findByPk(id);
    if (!chance) {
      return res.status(404).json({ message: "non trouvé" });
    }

    if (!nbrJours || nbrJours <= 0) {
      return res
        .status(400)
        .json({ message: "nbrJours obligatoire et > 0" });
    }

    await chance.update({ nbrJours });

    res.status(200).json(chance);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "erreur serveur" });
  }
};

// =======================
// DELETE
// =======================
exports.deleteChance = async (req, res) => {
  try {
    const { id } = req.params;

    const chance = await Chance.findByPk(id);
    if (!chance) {
      return res.status(404).json({ message: "non trouvé" });
    }

    await chance.destroy();

    res.status(200).json({ message: "Chance supprimée avec succès" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "erreur serveur" });
  }
};
