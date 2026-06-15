const Parent = require("../models/Parent");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Sequelize, where } = require("sequelize");
const bcrypt = require("bcrypt");
const sendEmail = require("../utils/emailService");
const Enfant =require("../models/Enfant");
const axios = require("axios");
const {
  logChildProxyStart,
  logChildProxySuccess,
  logChildProxyFailure,
} = require("../utils/childProxyDebug");
const {
  isUsableChildLanIp,
  invalidChildIpMessage,
} = require("../utils/childIp");
const Chance = require("../models/Chance");
const ParentOffre = require("../models/ParentOffre");
const Offre = require("../models/Offre");
const Payment = require("../models/Payment");

function respondInvalidChildIp(res, action, idenf, childIp, startedAt) {
  logChildProxyFailure(action, {
    idenf,
    childIp: childIp || "(missing)",
    url: null,
    ms: Date.now() - startedAt,
    error: { message: "Invalid or missing child LAN IP" },
  });
  return res.status(400).json(invalidChildIpMessage(idenf, childIp));
}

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

// Create a parent with image
// Create a parent with image
exports.createParent = async (req, res) => {
  try {
    const { nom, prenom, pushToken, image, email, phoneNumber, motpasse } = req.body;
    
    // Validate required fields
    if (!phoneNumber) {
      return res.status(400).json({ error: "Numéro de téléphone est requis" });
    }

    // Check if email already exists
    const existingParentByEmail = await Parent.findOne({ where: { email } });
    if (existingParentByEmail) {
      return res.status(400).json({ error: "Email déjà utilisé" });
    }

    // Check if phone number already exists
    const existingParentByPhone = await Parent.findOne({ where: { phoneNumber } });
    if (existingParentByPhone) {
      return res.status(400).json({ error: "Numéro de téléphone déjà utilisé" });
    }

    // Save image if provided
    let imageName = null;
    if (image) {
      imageName = saveBase64Image(image);
    }

    // Hash password with bcrypt
    const hashedPassword = await bcrypt.hash(motpasse, 10);

    const newParent = await Parent.create({
      nom,
      prenom,
      pushToken,
      email,
      phoneNumber,
      motpasse: hashedPassword,
      image: imageName,
    });

    // Generate JWT token for the new user
    const token = jwt.sign(
      { idp: newParent.idp, email: newParent.email },
      process.env.JWT_SECRET || "supersecretkey",
      { expiresIn: "1d" }
    );

    res.status(201).json({ 
      message: "Compte créé avec succès",
      token,
      parent: newParent 
    });
  } catch (err) {
    console.log("Erreur server: ", err);
    res.status(500).json({ error: "Erreur server interne" });
  }
};
// 🔑 Login Parent
exports.loginParent = async (req, res) => {
  try {
    const { email, motpasse } = req.body;
    const parent = await Parent.findOne({ where: { email } });
    
    if (!parent) {
      return res.status(404).json({ error: "Parent non trouvé" });
    }

    // Verify password with bcrypt
    const isPasswordValid = await bcrypt.compare(motpasse, parent.motpasse);
    if (!isPasswordValid) {
      return res.status(401).json({ error: "Mot de passe incorrect" });
    }

    // Generate JWT token
    const token = jwt.sign(
      { idp: parent.idp, email: parent.email },
      process.env.JWT_SECRET || "supersecretkey",
      { expiresIn: "1d" }
    );

    res.status(200).json({ 
      message: "Login réussi", 
      token, 
      parent 
    });
  } catch (err) {
    console.error("Erreur login: ", err);
    res.status(500).json({ error: "Erreur server interne" });
  }
};

// Forget Password - send Reset code
exports.forgetPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const parent = await Parent.findOne({ where: { email } });
    
    if (!parent) {
      return res.status(404).json({ error: "Parent non trouvé" });
    }

    // Generate 6-digit reset code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetCodeExpiry = Date.now() + 24 * 60 * 60 * 1000; // 1 day

    // Save code to user document
    parent.resetPasswordCode = resetCode;
    parent.resetPasswordExpires = resetCodeExpiry;
    await parent.save();

    // Send email with reset code
    await sendEmail({
      to: parent.email,
      subject: "Code de réinitialisation de mot de passe - GrowSafe",
      html: `
        <h3>Réinitialisation de mot de passe</h3>
        <p>Bonjour ${parent.prenom},</p>
        <p>Vous avez demandé une réinitialisation de votre mot de passe.</p>
        <p>Votre code de réinitialisation est :</p>
        <div style="background-color: #f4f4f4; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px; margin: 20px 0; border-radius: 5px;">
          ${resetCode}
        </div>
        <p><strong>Copiez ce code :</strong> ${resetCode}</p>
        <p>Utilisez ce code sur la page de réinitialisation de mot de passe. Ce code expirera dans 1 heure.</p>
        <p>Si vous n'avez pas demandé cette réinitialisation, veuillez ignorer cet email.</p>
        <p>Cordialement,<br>L'équipe GrowSafe</p>
      `,
    });

    res.json({
      message: "Code de réinitialisation envoyé avec succès par email",
      code: resetCode, // Optional: only for development/testing
    });
  } catch (error) {
    console.error("Erreur envoi reset code:", error);
    res.status(500).json({ error: "Erreur lors de l'envoi du code de réinitialisation" });
  }
};

// Verify reset code
exports.verifyResetCode = async (req, res) => {
  try {
    const { email, code } = req.body;
    const parent = await Parent.findOne({
      where: {
        email,
        resetPasswordCode: code,
        resetPasswordExpires: { [Sequelize.Op.gt]: Date.now() },
      },
    });

    if (!parent) {
      return res.status(400).json({ error: "Code invalide ou expiré" });
    }

    res.json({ message: "Code validé", valid: true });
  } catch (error) {
    console.error("Erreur vérification reset code:", error);
    res.status(500).json({ error: "Erreur lors de la vérification du code" });
  }
};

// Reset Password - verify Token and update Password
exports.resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    const parent = await Parent.findOne({
      where: {
        email,
        resetPasswordCode: code,
        resetPasswordExpires: { [Sequelize.Op.gt]: Date.now() },
      },
    });

    if (!parent) {
      return res.status(400).json({ error: "Code invalide ou expiré" });
    }

    // Hash new password and update user
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    parent.motpasse = hashedPassword;
    parent.resetPasswordCode = null;
    parent.resetPasswordExpires = null;
    await parent.save();

    res.json({ message: "Mot de passe réinitialisé avec succès" });
  } catch (error) {
    console.error("Erreur réinitialisation mot de passe:", error);
    res.status(500).json({ error: "Erreur lors de la réinitialisation du mot de passe" });
  }
};

// Update parent with image
exports.updateParent = async (req, res) => {
  try {
    const parent = await Parent.findByPk(req.params.idp);
    if (!parent) return res.status(404).json({ error: "Parent non trouvé" });

    const { nom, prenom, email, phoneNumber, image, motpasse } = req.body;

    // Check if email is being changed and if it's already taken
    if (email && email !== parent.email) {
      const existingParent = await Parent.findOne({ where: { email } });
      if (existingParent && existingParent.idp !== parent.idp) {
        return res.status(400).json({ error: "Email déjà utilisé" });
      }
    }

    // Check if phone number is being changed and if it's already taken
    if (phoneNumber && phoneNumber !== parent.phoneNumber) {
      const existingParent = await Parent.findOne({ where: { phoneNumber } });
      if (existingParent && existingParent.idp !== parent.idp) {
        return res.status(400).json({ error: "Numéro de téléphone déjà utilisé" });
      }
    }

    let imageName = parent.image;
    if (image) {
      imageName = saveBase64Image(image);
    }

    let hashedPassword = parent.motpasse;
    if (motpasse) {
      hashedPassword = await bcrypt.hash(motpasse, 10);
    }

    await parent.update({
      nom: nom || parent.nom,
      prenom: prenom || parent.prenom,
      email: email || parent.email,
      phoneNumber: phoneNumber || parent.phoneNumber,
      image: imageName,
      motpasse: hashedPassword,
    });

    // Refresh parent data
    const updatedParent = await Parent.findByPk(parent.idp);
    
    res.json({ 
      message: "Parent mis à jour", 
      parent: updatedParent 
    });
  } catch (err) {
    console.error("Erreur mise à jour parent:", err);
    res.status(500).json({ error: err.message });
  }
};

// Delete parent
exports.deleteParent = async (req, res) => {
  try {
    const parent = await Parent.findByPk(req.params.idp);
    if (!parent) return res.status(404).json({ error: "Parent non trouvé" });

    await parent.destroy();
    res.json({ message: "Parent supprimé" });
  } catch (err) {
    console.error("Erreur suppression parent:", err);
    res.status(500).json({ error: err.message });
  }
};

// Get all parents
exports.getAllParent = async (req, res) => {
  try {
    const parents = await Parent.findAll({
      attributes: { exclude: ['motpasse', 'resetPassworcode', 'resetPasswordExpires'] }
    });
    res.status(200).json(parents);
  } catch (err) {
    console.error("Erreur récupération parents:", err);
    res.status(500).json({ error: err.message });
  }
};

// Get by id
exports.getParentById = async (req, res) => {
  try {
    const parent = await Parent.findByPk(req.params.idp, {
      attributes: { exclude: ['motpasse', 'resetPassworcode', 'resetPasswordExpires'] }
    });
    
    if (!parent) return res.status(404).json({ error: "Parent non trouvé" });
    res.status(200).json(parent);
  } catch (err) {
    console.error("Erreur récupération parent:", err);
    res.status(500).json({ error: err.message });
  }
};

// Login with Google - handles both signup (first time) and signin (next times)
exports.LoginGoogle = async (req, res) => {
  try {
    const { email, nom, prenom, image, phoneNumber } = req.body;

    // Validate required fields
    if (!email) {
      return res.status(400).json({ error: "Email est requis" });
    }

    // Check if user already exists
    let parent = await Parent.findOne({ where: { email } });

    if (parent) {
      // User exists - SIGN IN logic
      const updates = {};
      if (nom && nom !== parent.nom) updates.nom = nom;
      if (prenom && prenom !== parent.prenom) updates.prenom = prenom;
      
      // Update phone number if provided and different
      if (phoneNumber && phoneNumber !== parent.phoneNumber) {
        // Check if phone number is already taken by another user
        const existingPhoneParent = await Parent.findOne({ where: { phoneNumber } });
        if (existingPhoneParent && existingPhoneParent.idp !== parent.idp) {
          return res.status(400).json({ error: "Numéro de téléphone déjà utilisé" });
        }
        updates.phoneNumber = phoneNumber;
      }

      // Update profile picture if provided and different
      if (image && !parent.image) {
        const imageName = saveBase64Image(image);
        if (imageName) {
          updates.image = imageName;
        }
      }

      // Apply updates if any
      if (Object.keys(updates).length > 0) {
        await parent.update(updates);
        // Refresh User data
        parent = await Parent.findByPk(parent.idp);
      }

      // Generate JWT token
      const token = jwt.sign(
        { idp: parent.idp, email: parent.email },
        process.env.JWT_SECRET || "secretKey",
        { expiresIn: "1d" }
      );

      return res.status(200).json({
        message: "Connexion Google réussie",
        token,
        parent,
        isNewUser: false,
      });
    } else {
      // User doesn't exist - SIGN UP logic
      let imageName = null;
      if (image) {
        imageName = saveBase64Image(image);
      }

      // Check if phone number is provided and unique
      if (phoneNumber) {
        const existingParentByPhone = await Parent.findOne({ where: { phoneNumber } });
        if (existingParentByPhone) {
          return res.status(400).json({ error: "Numéro de téléphone déjà utilisé" });
        }
      }

      // Create new User with google profile picture
      const newParent = await Parent.create({
        nom: nom || "Google User",
        prenom: prenom || "Google",
        email,
        phoneNumber: phoneNumber || null,
        image: imageName, // Save Google profile picture
        motpasse: await bcrypt.hash(Math.random().toString(36).slice(-8), 10), // Random password
      });

      // Generate JWT token for new parent
      const token = jwt.sign(
        { idp: newParent.idp, email: newParent.email },
        process.env.JWT_SECRET || "secretKey",
        { expiresIn: "1d" }
      );

      return res.status(201).json({
        message: "Inscription Google réussie",
        token,
        parent: newParent,
        isNewUser: true,
      });
    }
  } catch (error) {
    console.error("Erreur Google login:", error);
    res.status(500).json({ error: "Erreur server interne lors de la connexion Google" });
  }
};

// Login with phone number (optional additional method)
exports.loginWithPhone = async (req, res) => {
  try {
    const { phoneNumber, motpasse } = req.body;
    
    if (!phoneNumber) {
      return res.status(400).json({ error: "Numéro de téléphone est requis" });
    }

    const parent = await Parent.findOne({ where: { phoneNumber } });
    
    if (!parent) {
      return res.status(404).json({ error: "Parent non trouvé avec ce numéro de téléphone" });
    }

    // Verify password with bcrypt
    const isPasswordValid = await bcrypt.compare(motpasse, parent.motpasse);
    if (!isPasswordValid) {
      return res.status(401).json({ error: "Mot de passe incorrect" });
    }

    // Generate JWT token
    const token = jwt.sign(
      { idp: parent.idp, phoneNumber: parent.phoneNumber },
      process.env.JWT_SECRET || "supersecretkey",
      { expiresIn: "1d" }
    );

    res.status(200).json({ 
      message: "Login avec téléphone réussi", 
      token, 
      parent 
    });
  } catch (err) {
    console.error("Erreur login téléphone:", err);
    res.status(500).json({ error: "Erreur server interne" });
  }
};

//Link child ////
  /// ////////////////
////////
exports.linkEnfantToParent = async (req, res) => {
  try {
    const { idp, idenf } = req.params;
    const { uniqueCode } = req.body; // ✅

    if (!uniqueCode) {
      return res.status(400).json({ error: "uniqueCode required" });
    }

    // Vérifier parent
    const parent = await Parent.findByPk(idp);
    if (!parent) {
      return res.status(404).json({ error: "Parent non trouvé" });
    }

    // Vérifier enfant
    const enfant = await Enfant.findByPk(idenf);
    if (!enfant) {
      return res.status(404).json({ error: "Enfant non trouvé" });
    }

    // Vérifier code unique (على الطفل نفسه)
    if (enfant.uniqueCode !== uniqueCode) {
      return res.status(400).json({ error: "Code unique invalide" });
    }

    // إذا مربوط قبل؟
    if (enfant.idp && Number(enfant.idp) !== Number(idp)) {
      return res.status(409).json({ error: "Enfant déjà lié à un autre parent" });
    }

    await enfant.update({ idp });

    return res.status(200).json({
      message: "Enfant lié au parent avec succès",
      enfant,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};



// function get location 
exports.getLocation = async (req, res) => {
  const startedAt = Date.now();
  let childIp;
  let childUrl;
  let idenf;

  try {
    idenf = req.params.idenf;

    const enfant = await Enfant.findByPk(idenf);

    if (!enfant) {
      return res.status(404).json({ error: "Enfant non trouvé" });
    }

    childIp = enfant.ip;

    if (!isUsableChildLanIp(childIp)) {
      return respondInvalidChildIp(res, "getLocation", idenf, childIp, startedAt);
    }

    childUrl = `http://${childIp}:8888/api/location`;
    logChildProxyStart("getLocation", { idenf, childIp, url: childUrl });

    const response = await axios.get(childUrl, {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 10000,
    });

    const androidData = response.data || {};
    const location = androidData.location || {};

    logChildProxySuccess("getLocation", {
      idenf,
      childIp,
      url: childUrl,
      ms: Date.now() - startedAt,
      extra: {
        hasLocation: location.latitude != null && location.longitude != null,
      },
    });

    const imageUrl = enfant.image
      ? `${req.protocol}://${req.get("host")}/uploads/${enfant.image}`
      : null;

    return res.status(200).json({
      success: true,
      child: {
        idenf: enfant.idenf,
        nom: enfant.nom,
        prenom: enfant.prenom,
        image: imageUrl,
        ip: enfant.ip,
      },
      tracking: {
        service_should_run: androidData.service_should_run ?? false,
        latitude: location.latitude ?? null,
        longitude: location.longitude ?? null,
        accuracy_meters: location.accuracy_meters ?? null,
        speed_mps: location.speed_mps ?? null,
        altitude_meters: location.altitude_meters ?? null,
        bearing: location.bearing ?? null,
        provider: location.provider ?? null,
        time: location.time ?? null,
        is_mock: location.is_mock ?? false,
      },
      api: androidData.api || {},
    });
  } catch (error) {
    logChildProxyFailure("getLocation", {
      idenf,
      childIp,
      url: childUrl,
      ms: Date.now() - startedAt,
      error,
    });
    console.error("Error getting location:", error?.message || error);

    if (error.response) {
      return res.status(error.response.status || 500).json({
        error: "Erreur depuis application enfant",
        details: error.response.data,
      });
    }

    if (error.request) {
      return res.status(504).json({
        error: "Application enfant inaccessible",
        details: "Impossible de contacter l'API locale de l'enfant",
      });
    }

    return res.status(500).json({
      error: "Error getting data app",
      details: error.message,
    });
  }
};



//function for get TimeTracker 
//function for get TimeTracker 
exports.getTimeManagment = async (req, res) => {
  const startedAt = Date.now();
  let childIp;
  let childUrl;
  let idenf;

  try {
    idenf = req.params.idenf;

    const enfant = await Enfant.findByPk(idenf);

    if (!enfant) {
      return res.status(404).json({ error: "Enfant non trouvé" });
    }

    childIp = enfant.ip;

    if (!isUsableChildLanIp(childIp)) {
      return respondInvalidChildIp(res, "getTimeManagment", idenf, childIp, startedAt);
    }

    childUrl = `http://${childIp}:8080/api/apps-usage`;
    logChildProxyStart("getTimeManagment", { idenf, childIp, url: childUrl });

    const response = await axios.get(childUrl, {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 60000,
    });

    const androidData = response.data || {};
    const data = Array.isArray(androidData.data) ? androidData.data : [];

    logChildProxySuccess("getTimeManagment", {
      idenf,
      childIp,
      url: childUrl,
      ms: Date.now() - startedAt,
      extra: { appCount: data.length },
    });

    return res.status(200).json({
      success: true,
      child: {
        idenf: enfant.idenf,
        nom: enfant.nom,
        prenom: enfant.prenom,
        ip: enfant.ip,
      },
      usagePermission: androidData.usagePermission ?? false,
      count: androidData.count ?? data.length,
      data: data.map((item) => ({
        appName: item.appName,
        packageName: item.packageName,
        totalTimeMs: item.totalTimeMs,
        formattedTime: item.formattedTime,
        iconBase64: item.iconBase64 || null,
      })),
    });
  } catch (error) {
    logChildProxyFailure("getTimeManagment", {
      idenf,
      childIp,
      url: childUrl,
      ms: Date.now() - startedAt,
      error,
    });
    console.error("Error getting time management:", error?.message || error);

    if (error.code === "ECONNABORTED") {
      return res.status(504).json({
        error: "Child TimeTracker timeout",
        details: "L'application enfant a mis trop de temps à répondre",
      });
    }

    if (error.response) {
      return res.status(error.response.status || 500).json({
        error: "Erreur depuis application enfant",
        details: error.response.data,
      });
    }

    if (error.request) {
      return res.status(504).json({
        error: "Application enfant inaccessible",
        details: "Impossible de contacter l'API locale TimeTracker de l'enfant",
      });
    }

    return res.status(500).json({
      error: "Error getting data app",
      details: error.message,
    });
  }
};


// function get all linked children locations
exports.getAllChildrenLocations = async (req, res) => {
  try {
    const { idp } = req.params;

    const parent = await Parent.findByPk(idp);

    if (!parent) {
      return res.status(404).json({ error: "Parent non trouvé" });
    }

    const enfants = await Enfant.findAll({
      where: { idp },
      order: [["idenf", "ASC"]],
    });

    if (!enfants || enfants.length === 0) {
      return res.status(200).json({
        success: true,
        parent: {
          idp: parent.idp,
          nom: parent.nom,
          prenom: parent.prenom,
        },
        count: 0,
        children: [],
      });
    }

    const results = await Promise.all(
      enfants.map(async (enfant) => {
        const imageUrl = enfant.image
          ? `${req.protocol}://${req.get("host")}/uploads/${enfant.image}`
          : null;

        if (!isUsableChildLanIp(enfant.ip)) {
          return {
            child: {
              idenf: enfant.idenf,
              nom: enfant.nom,
              prenom: enfant.prenom,
              image: imageUrl,
              ip: enfant.ip || null,
            },
            tracking: {
              service_should_run: false,
              latitude: null,
              longitude: null,
              accuracy_meters: null,
              speed_mps: null,
              altitude_meters: null,
              bearing: null,
              provider: null,
              time: null,
              is_mock: false,
            },
            api: {},
            reachable: false,
            error: invalidChildIpMessage(enfant.idenf, enfant.ip).details,
          };
        }

        try {
          const response = await axios.get(`http://${enfant.ip}:8888/api/location`, {
            headers: {
              "Content-Type": "application/json",
            },
            timeout: 10000,
          });

          const androidData = response.data || {};
          const location = androidData.location || {};

          return {
            child: {
              idenf: enfant.idenf,
              nom: enfant.nom,
              prenom: enfant.prenom,
              image: imageUrl,
              ip: enfant.ip,
            },
            tracking: {
              service_should_run: androidData.service_should_run ?? false,
              latitude: location.latitude ?? null,
              longitude: location.longitude ?? null,
              accuracy_meters: location.accuracy_meters ?? null,
              speed_mps: location.speed_mps ?? null,
              altitude_meters: location.altitude_meters ?? null,
              bearing: location.bearing ?? null,
              provider: location.provider ?? null,
              time: location.time ?? null,
              is_mock: location.is_mock ?? false,
            },
            api: androidData.api || {},
            reachable: true,
            error: null,
          };
        } catch (error) {
          return {
            child: {
              idenf: enfant.idenf,
              nom: enfant.nom,
              prenom: enfant.prenom,
              image: imageUrl,
              ip: enfant.ip,
            },
            tracking: {
              service_should_run: false,
              latitude: null,
              longitude: null,
              accuracy_meters: null,
              speed_mps: null,
              altitude_meters: null,
              bearing: null,
              provider: null,
              time: null,
              is_mock: false,
            },
            api: {},
            reachable: false,
            error:
              error?.response?.data?.error ||
              error?.message ||
              "Impossible de contacter l'application enfant",
          };
        }
      })
    );

    return res.status(200).json({
      success: true,
      parent: {
        idp: parent.idp,
        nom: parent.nom,
        prenom: parent.prenom,
      },
      count: results.length,
      children: results,
    });
  } catch (error) {
    console.error("Error getting all children locations:", error?.message || error);

    return res.status(500).json({
      error: "Error getting linked children locations",
      details: error.message,
    });
  }
};


//get block app 
// get all launchable apps from child device
exports.getEnfantApps = async (req, res) => {
  const startedAt = Date.now();
  let childIp;
  let childUrl;
  let idenf;

  try {
    idenf = req.params.idenf;

    const enfant = await Enfant.findByPk(idenf);

    if (!enfant) {
      return res.status(404).json({ error: "Enfant non trouvé" });
    }

    childIp = enfant.ip;

    if (!isUsableChildLanIp(childIp)) {
      return respondInvalidChildIp(res, "getEnfantApps", idenf, childIp, startedAt);
    }

    childUrl = `http://${childIp}:8787/api/apps`;
    logChildProxyStart("getEnfantApps", { idenf, childIp, url: childUrl });

    const response = await axios.get(childUrl, {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 15000,
    });

    const androidData = response.data || {};
    const items = Array.isArray(androidData.items) ? androidData.items : [];

    logChildProxySuccess("getEnfantApps", {
      idenf,
      childIp,
      url: childUrl,
      ms: Date.now() - startedAt,
      extra: { appCount: items.length },
    });

    return res.status(200).json({
      success: true,
      child: {
        idenf: enfant.idenf,
        nom: enfant.nom,
        prenom: enfant.prenom,
        ip: enfant.ip,
      },
      count: androidData.count ?? items.length,
      items: items.map((item) => ({
        appName: item.appName,
        packageName: item.packageName,
        blocked: !!item.blocked,
        systemApp: !!item.systemApp,
        iconBase64: item.iconBase64 || null,
      })),
    });
  } catch (error) {
    logChildProxyFailure("getEnfantApps", {
      idenf,
      childIp,
      url: childUrl,
      ms: Date.now() - startedAt,
      error,
    });
    console.error("Error getting child apps:", error?.message || error);

    if (error.code === "ECONNABORTED") {
      return res.status(504).json({
        error: "Child apps timeout",
        details: "L'application enfant a mis trop de temps à répondre",
      });
    }

    if (error.response) {
      return res.status(error.response.status || 500).json({
        error: "Erreur depuis application enfant",
        details: error.response.data,
      });
    }

    if (error.request) {
      return res.status(504).json({
        error: "Application enfant inaccessible",
        details: "Impossible de contacter l'API locale des applications de l'enfant",
      });
    }

    return res.status(500).json({
      error: "Erreur lors de la récupération des applications",
      details: error.message,
    });
  }
};
// block one app or many apps
exports.lockEnfantApps = async (req, res) => {
  const startedAt = Date.now();
  try {
    const { idenf } = req.params;
    const { packageName, packageNames } = req.body;

    const enfant = await Enfant.findByPk(idenf);

    if (!enfant) {
      return res.status(404).json({ error: "Enfant non trouvé" });
    }

    const childIp = enfant.ip;

    if (!isUsableChildLanIp(childIp)) {
      return respondInvalidChildIp(res, "lockEnfantApps", idenf, childIp, startedAt);
    }

    const payload = {};

    if (packageName && typeof packageName === "string") {
      payload.packageName = packageName;
    }

    if (Array.isArray(packageNames) && packageNames.length > 0) {
      payload.packageNames = packageNames;
    }

    if (!payload.packageName && !payload.packageNames) {
      return res.status(400).json({
        error: "packageName ou packageNames est requis",
      });
    }

    const childUrl = `http://${childIp}:8787/api/block`;
    console.log("Calling child block API:", childUrl, payload);

    const response = await axios.post(childUrl, payload, {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 15000,
    });

    return res.status(200).json({
      success: true,
      message: response?.data?.message || "Apps blocked successfully",
      blockedCount: response?.data?.blockedCount ?? 0,
      packages: response?.data?.packages ?? [],
    });
  } catch (error) {
    console.error("Error blocking app:", error?.message || error);

    if (error.code === "ECONNABORTED") {
      return res.status(504).json({
        error: "Child block timeout",
        details: "L'application enfant a mis trop de temps à répondre",
      });
    }

    if (error.response) {
      return res.status(error.response.status || 500).json({
        error: "Erreur depuis application enfant",
        details: error.response.data,
      });
    }

    if (error.request) {
      return res.status(504).json({
        error: "Application enfant inaccessible",
        details: "Impossible de contacter l'API locale block de l'enfant",
      });
    }

    return res.status(500).json({
      error: "Error blocking app",
      details: error.message,
    });
  }
};

// unblock one app or many apps
exports.unlockEnfantApps = async (req, res) => {
  const startedAt = Date.now();
  try {
    const { idenf } = req.params;
    const { packageName, packageNames } = req.body;

    const enfant = await Enfant.findByPk(idenf);

    if (!enfant) {
      return res.status(404).json({ error: "Enfant non trouvé" });
    }

    const childIp = enfant.ip;

    if (!isUsableChildLanIp(childIp)) {
      return respondInvalidChildIp(res, "unlockEnfantApps", idenf, childIp, startedAt);
    }

    const payload = {};

    if (packageName && typeof packageName === "string") {
      payload.packageName = packageName;
    }

    if (Array.isArray(packageNames) && packageNames.length > 0) {
      payload.packageNames = packageNames;
    }

    if (!payload.packageName && !payload.packageNames) {
      return res.status(400).json({
        error: "packageName ou packageNames est requis",
      });
    }

    const childUrl = `http://${childIp}:8787/api/unblock`;
    console.log("Calling child unblock API:", childUrl, payload);

    const response = await axios.post(childUrl, payload, {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 15000,
    });

    return res.status(200).json({
      success: true,
      message: response?.data?.message || "Apps unblocked successfully",
      blockedCount: response?.data?.blockedCount ?? 0,
      packages: response?.data?.packages ?? [],
    });
  } catch (error) {
    console.error("Error unblocking app:", error?.message || error);

    if (error.code === "ECONNABORTED") {
      return res.status(504).json({
        error: "Child unblock timeout",
        details: "L'application enfant a mis trop de temps à répondre",
      });
    }

    if (error.response) {
      return res.status(error.response.status || 500).json({
        error: "Erreur depuis application enfant",
        details: error.response.data,
      });
    }

    if (error.request) {
      return res.status(504).json({
        error: "Application enfant inaccessible",
        details: "Impossible de contacter l'API locale unblock de l'enfant",
      });
    }

    return res.status(500).json({
      error: "Error unblocking app",
      details: error.message,
    });
  }
};

// unblock all apps
exports.unlockAllEnfantApps = async (req, res) => {
  const startedAt = Date.now();
  try {
    const { idenf } = req.params;

    const enfant = await Enfant.findByPk(idenf);

    if (!enfant) {
      return res.status(404).json({ error: "Enfant non trouvé" });
    }

    const childIp = enfant.ip;

    if (!isUsableChildLanIp(childIp)) {
      return respondInvalidChildIp(res, "unlockAllEnfantApps", idenf, childIp, startedAt);
    }

    const childUrl = `http://${childIp}:8787/api/unblock-all`;
    console.log("Calling child unblock-all API:", childUrl);

    const response = await axios.post(
      childUrl,
      {},
      {
        headers: {
          "Content-Type": "application/json",
        },
        timeout: 15000,
      }
    );

    return res.status(200).json({
      success: true,
      message: response?.data?.message || "All apps are now unblocked",
      blockedCount: response?.data?.blockedCount ?? 0,
    });
  } catch (error) {
    console.error("Error unblocking all apps:", error?.message || error);

    if (error.code === "ECONNABORTED") {
      return res.status(504).json({
        error: "Child unblock-all timeout",
        details: "L'application enfant a mis trop de temps à répondre",
      });
    }

    if (error.response) {
      return res.status(error.response.status || 500).json({
        error: "Erreur depuis application enfant",
        details: error.response.data,
      });
    }

    if (error.request) {
      return res.status(504).json({
        error: "Application enfant inaccessible",
        details: "Impossible de contacter l'API locale unblock-all de l'enfant",
      });
    }

    return res.status(500).json({
      error: "Error unblocking all apps",
      details: error.message,
    });
  }
};

// get blocked apps only
exports.getBlockedEnfantApps = async (req, res) => {
  const startedAt = Date.now();
  try {
    const { idenf } = req.params;

    const enfant = await Enfant.findByPk(idenf);

    if (!enfant) {
      return res.status(404).json({ error: "Enfant non trouvé" });
    }

    const childIp = enfant.ip;

    if (!isUsableChildLanIp(childIp)) {
      return respondInvalidChildIp(res, "getBlockedEnfantApps", idenf, childIp, startedAt);
    }

    const childUrl = `http://${childIp}:8787/api/blocked-apps`;
    console.log("Calling child blocked-apps API:", childUrl);

    const response = await axios.get(childUrl, {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 15000,
    });

    const androidData = response.data || {};
    const items = Array.isArray(androidData.items) ? androidData.items : [];

    return res.status(200).json({
      success: true,
      child: {
        idenf: enfant.idenf,
        nom: enfant.nom,
        prenom: enfant.prenom,
        ip: enfant.ip,
      },
      count: androidData.count ?? items.length,
      items: items.map((item) => ({
        appName: item.appName,
        packageName: item.packageName,
      })),
    });
  } catch (error) {
    console.error("Error getting blocked apps:", error?.message || error);

    if (error.code === "ECONNABORTED") {
      return res.status(504).json({
        error: "Child blocked apps timeout",
        details: "L'application enfant a mis trop de temps à répondre",
      });
    }

    if (error.response) {
      return res.status(error.response.status || 500).json({
        error: "Erreur depuis application enfant",
        details: error.response.data,
      });
    }

    if (error.request) {
      return res.status(504).json({
        error: "Application enfant inaccessible",
        details: "Impossible de contacter l'API locale blocked-apps de l'enfant",
      });
    }

    return res.status(500).json({
      error: "Erreur lors de la récupération des applications bloquées",
      details: error.message,
    });
  }
};



///parent check subscribtion
exports.getParentAccessStatus = async (req, res) => {
  try {
    const { idp } = req.params;

    const parent = await Parent.findByPk(idp, {
      attributes: {
        exclude: ["motpasse", "resetPassworcode", "resetPasswordExpires"],
      },
    });

    if (!parent) {
      return res.status(404).json({
        hasAccess: false,
        reason: "PARENT_NOT_FOUND",
        message: "Parent non trouvé",
      });
    }

    const chance = await Chance.findOne({
      where: {
        id: 1,
      },
    });

    const trialDays = chance?.nbrJours || 15;

    const now = new Date();
    const trialStartAt = new Date(parent.createdAt);
    const trialEndsAt = new Date(parent.createdAt);

    trialEndsAt.setDate(trialEndsAt.getDate() + Number(trialDays));

    const isTrialActive = now <= trialEndsAt;

    const trialRemainingDays = Math.max(
      0,
      Math.ceil((trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    );

    const activeSubscription = await ParentOffre.findOne({
      where: {
        parentId: parent.idp,
        status: "active",
      },
      include: [
        {
          model: Offre,
          as: "offre",
        },
        {
          model: Payment,
          as: "payment",
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    let isSubscriptionActive = false;

    if (activeSubscription) {
      if (!activeSubscription.endDate) {
        isSubscriptionActive = true;
      } else {
        const subscriptionEndDate = new Date(activeSubscription.endDate);
        isSubscriptionActive = subscriptionEndDate >= now;
      }
    }

    if (isTrialActive) {
      return res.status(200).json({
        hasAccess: true,
        reason: "FREE_TRIAL_ACTIVE",
        parent,
        trial: {
          trialDays,
          trialStartAt,
          trialEndsAt,
          trialRemainingDays,
          isTrialActive: true,
        },
        subscription: activeSubscription || null,
      });
    }

    if (isSubscriptionActive) {
      return res.status(200).json({
        hasAccess: true,
        reason: "SUBSCRIPTION_ACTIVE",
        parent,
        trial: {
          trialDays,
          trialStartAt,
          trialEndsAt,
          trialRemainingDays: 0,
          isTrialActive: false,
        },
        subscription: activeSubscription,
      });
    }

    return res.status(200).json({
      hasAccess: false,
      reason: "ACCESS_EXPIRED",
      parent,
      trial: {
        trialDays,
        trialStartAt,
        trialEndsAt,
        trialRemainingDays: 0,
        isTrialActive: false,
      },
      subscription: activeSubscription || null,
    });
  } catch (error) {
    console.error("Access status error:", error);

    return res.status(500).json({
      hasAccess: false,
      reason: "SERVER_ERROR",
      message: "Erreur lors de la vérification d'accès",
      error: error.message,
    });
  }
};