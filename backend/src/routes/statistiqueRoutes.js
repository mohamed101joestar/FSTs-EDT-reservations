const express = require('express');
const router = express.Router();
const statistiqueController = require('../controllers/statistiqueController');
const { proteger } = require('../middlewares/authMiddleware');
const { autoriserRoles } = require('../middlewares/roleMiddleware');

router.use(proteger);

// Tableau de bord de l'admin
router.get('/', autoriserRoles('admin'), statistiqueController.statistiquesAdmin);

// Tableau de bord de l'enseignant connecté (ses propres chiffres)
router.get('/moi', autoriserRoles('enseignant'), statistiqueController.statistiquesEnseignant);

module.exports = router;