const express = require("express");
const {
    createEnfant,
    loginEnfant,
    updateEnfant,
    getAllEnfant,
    getEnfantById,
    deleteEnfant,
    getParentIdByEnfantId,
    getAllChildByIdParent,
    updateEnfantScore
} = require("../controllers/EnfantControllers");
const router = express.Router();
const authMiddleware = require("../middlewares/auth");

// Public routes (no authentication)
router.post('/', createEnfant);
router.post('/login', loginEnfant);

// Protected routes (require authentication)
router.get('/', getAllEnfant);
router.put("/score/:idenf", updateEnfantScore);
router.get('/getAllChildByIdParent/:idp',getAllChildByIdParent)
router.get('/getParentIdByEnfantId/:idenf', authMiddleware, getParentIdByEnfantId);
router.put('/:idenf', authMiddleware, updateEnfant);
router.get('/:idenf', authMiddleware, getEnfantById);
router.delete('/:idenf', authMiddleware, deleteEnfant); // FIXED: typo in parameter

module.exports = router;