  const Offre = require("../models/Offre");




  //create un offre
  exports.createOffre = async (req, res) => {
    try {
      const { titre, sousTitre, attributs = [], nbrEnfant , prix , duree } = req.body;

      if (!titre || !sousTitre || !prix || !duree || !nbrEnfant) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const newOffre = await Offre.create({
        titre: titre.trim(),
        sousTitre: sousTitre.trim(),
        attributs: Array.isArray(attributs) ? attributs : [],
        prix,
        nbrEnfant,
        duree
      });

      res.status(201).json(newOffre);

    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  };

  //get all
  exports.getAllOffre= async (req, res) =>{
      try{
          const offre=await Offre.findAll()
          res.status(200).json(offre);
      }catch(err){
          console.error("Erreur récupération offre :",err);
          res.status(500).json({error:err.message});
      }
  }

  //get byId

  exports.getOffreById = async (req, res) => {
    try {
      const { id } = req.params;

      const offre = await Offre.findByPk(id);
      if (!offre) {
        return res.status(404).json({ message: "Offre non trouvée" });
      }

      res.json(offre);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  };
  /////update
  exports.updateOffre = async (req, res) => {
    try {
      const { id } = req.params;

      const offre = await Offre.findByPk(id);
      if (!offre) {
        return res.status(404).json({ message: "Offre non trouvée" });
      }

      await offre.update(req.body);

      res.json({
        message: "Offre mise à jour",
        data: offre
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  };

  //delete
  exports.deleteOffre = async (req, res) => {
    try {
      const { id } = req.params;

      const offre = await Offre.findByPk(id);
      if (!offre) {
        return res.status(404).json({ message: "Offre non trouvée" });
      }

      await offre.destroy();

      res.json({ message: "Offre supprimée avec succès" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  };


