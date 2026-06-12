const express = require("express");
const {
    createAdmin,
    updateAdmin,
    deleteAdmin,
    loginAdmin,
    getAllAdmin
} = require("../controllers/AdminControllers");
const router = express.Router();
const authMiddleware = require("../middlewares/auth");

// IMPORTANT: Add body parsing middleware specifically for these routes
router.use(express.json()); // Add this line

//public routes (no authentication)
router.post('/', createAdmin);
router.post('/login', loginAdmin);

//protected routes (require authentication)
router.get('/', authMiddleware, getAllAdmin);
router.delete('/:idAdmin', authMiddleware, deleteAdmin);
router.put('/:idAdmin', authMiddleware, updateAdmin); // Fixed: added colon before idAdmin

module.exports = router;