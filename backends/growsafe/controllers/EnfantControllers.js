const Enfant = require("../models/Enfant");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const fs = require("fs");
const path = require("path");
const {
  isUsableChildLanIp,
  normalizeChildIp,
} = require("../utils/childIp");

// Helper function to save base64 image
const saveBase64Image = (base64String, folder = "uploads") => {
  if (!base64String) return null;

  const matches = base64String.match(/^data:(.+);base64,(.+)$/);
  if (!matches) return null;

  const ext = matches[1].split("/")[1];
  const base64Data = matches[2];
  const fileName = `${Date.now()}.${ext}`;

  const uploadDir = path.join(__dirname, "..", folder);
  const filePath = path.join(uploadDir, fileName);

  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  fs.writeFileSync(filePath, base64Data, "base64");
  return fileName;
};

// Créer un enfant
exports.createEnfant = async (req, res) => {
  try {
    const { nom, prenom, email, motpasse, idp, ip, image } = req.body;

    if (!motpasse) {
      return res.status(400).json({ error: "mot de passe obligatoire" });
    }

    const hashedPassword = await bcrypt.hash(motpasse, 10);
    const uniquecode = Math.random().toString(36).substring(2, 8).toUpperCase();

    const imageName = saveBase64Image(image);

    const normalizedIp = normalizeChildIp(ip);
    if (!isUsableChildLanIp(normalizedIp)) {
      return res.status(400).json({
        error: "IP enfant invalide",
        details:
          "Connectez le téléphone au Wi-Fi et réessayez. DeviceInfo a renvoyé une adresse non routable.",
        receivedIp: normalizedIp || null,
      });
    }

    const newEnfant = await Enfant.create({
      nom,
      prenom,
      email,
      motpasse: hashedPassword,
      uniqueCode: uniquecode,
      idp,
      ip: normalizedIp,
      image: imageName,
      score:0
    });

    res.status(201).json(newEnfant);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Login enfant
exports.loginEnfant = async (req, res) => {
  try {
    const { email, motpasse, ip } = req.body;

    if (!email || !motpasse) {
      return res.status(400).json({ error: "Email et mot de passe sont obligatoires" });
    }

    const enfant = await Enfant.findOne({
      where: { email },
    });

    if (!enfant) {
      return res.status(404).json({ error: "Compte introuvable" });
    }

    const isPasswordValid = await bcrypt.compare(motpasse, enfant.motpasse);

    if (!isPasswordValid) {
      return res.status(401).json({ error: "Mot de passe incorrect" });
    }

    const normalizedIp = normalizeChildIp(ip);
    if (isUsableChildLanIp(normalizedIp)) {
      await enfant.update({ ip: normalizedIp });
      await enfant.reload();
      console.log("[enfant] IP refreshed on login", {
        idenf: enfant.idenf,
        ip: normalizedIp,
      });
    } else if (ip) {
      console.warn("[enfant] Ignored invalid IP on login", {
        idenf: enfant.idenf,
        receivedIp: normalizedIp,
        storedIp: enfant.ip,
      });
    }

    const token = jwt.sign(
      {
        idenf: enfant.idenf,
        email: enfant.email,
        idp: enfant.idp ?? null,
      },
      process.env.JWT_SECRET || "secretkey",
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      message: "Connexion réussie",
      token,
      enfant,
    });
  } catch (error) {
    console.log("Erreur loginEnfant:", error);
    return res.status(500).json({ error: "Erreur serveur" });
  }
};

// Update an Enfant
exports.updateEnfant = async (req, res) => {
  try {
    const enfant = await Enfant.findByPk(req.params.idenf);
    if (!enfant) {
      return res.status(404).json({ error: "Aucun enfant" });
    }

    const { nom, prenom, email, motpasse, image, ip } = req.body;

    const updateData = {};

    if (typeof nom !== "undefined") {
      updateData.nom = nom;
    }

    if (typeof prenom !== "undefined") {
      updateData.prenom = prenom;
    }

    if (typeof email !== "undefined") {
      updateData.email = email;
    }

    // update password only if user really sends a new password
    if (typeof motpasse !== "undefined" && motpasse !== "") {
      updateData.motpasse = await bcrypt.hash(motpasse, 10);
    }

    // update image only if a NEW base64 image is sent
    if (
      typeof image !== "undefined" &&
      image &&
      typeof image === "string" &&
      image.startsWith("data:image/")
    ) {
      const savedImageName = saveBase64Image(image);
      if (savedImageName) {
        updateData.image = savedImageName;
      }
    }

    if (typeof ip !== "undefined") {
      const normalizedIp = normalizeChildIp(ip);
      if (isUsableChildLanIp(normalizedIp)) {
        updateData.ip = normalizedIp;
      }
    }

    await enfant.update(updateData);

    const updatedEnfant = await Enfant.findByPk(req.params.idenf);

    return res.status(200).json({
      message: "enfant mis a jour",
      enfant: updatedEnfant,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// Delete enfant
exports.deleteEnfant = async (req, res) => {
  try {
    const enfant = await Enfant.findByPk(req.params.idenf);
    if (!enfant) return res.status(404).json({ error: "enfant non trouvé" });

    await enfant.destroy();
    res.json({ message: "enfant supprimé" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all enfant
exports.getAllEnfant = async (req, res) => {
  try {
    const enfants = await Enfant.findAll();
    res.status(200).json(enfants);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get enfant by id
exports.getEnfantById = async (req, res) => {
  try {
    const enfant = await Enfant.findByPk(req.params.idenf);
    if (!enfant) {
      return res.status(404).json({ error: "utilisateur non trouvé" });
    }

    res.status(200).json(enfant);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get parent id by enfant id
exports.getParentIdByEnfantId = async (req, res) => {
  try {
    const enfant = await Enfant.findByPk(req.params.idenf);
    if (!enfant) return res.status(404).json({ error: "enefant non trouve" });

    res.status(200).json({ parentId: enfant.idp });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all child by parent id
exports.getAllChildByIdParent = async (req, res) => {
  try {
    const { idp } = req.params;

    const enfant = await Enfant.findAll({
      where: { idp },
    });

    res.status(200).json(enfant);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
// Update score for enfant
exports.updateEnfantScore = async (req, res) => {
  try {
    const { idenf } = req.params;
    const { score } = req.body;

    const enfant = await Enfant.findByPk(idenf);

    if (!enfant) {
      return res.status(404).json({ error: "Aucun enfant" });
    }

    if (score === undefined || score === null) {
      return res.status(400).json({ error: "score est obligatoire" });
    }

    await enfant.update({ score });

    return res.status(200).json({
      message: "score mis a jour",
      enfant,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};