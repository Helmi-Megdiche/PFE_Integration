const express =require('express');
const {
    createOffre,
    getAllOffre,
    getOffreById,
    updateOffre,
    deleteOffre

}=require("../controllers/OffreControllers");
const router =express.Router();

//public routes
router.post("/",createOffre);
router.get("/",getAllOffre);
router.get("/:id",getOffreById);
router.put("/:id",updateOffre);
router.delete("/:id",deleteOffre);

module.exports = router ; 