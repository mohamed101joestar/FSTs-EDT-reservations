const statistiqueService = require('../services/statistiqueService');

const statistiquesAdmin = async (req, res) => {
    try {
        res.status(200).json(await statistiqueService.statistiquesAdmin());
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Erreur lors du calcul des statistiques." });
    }
};

const statistiquesEnseignant = async (req, res) => {
    try {
        res.status(200).json(await statistiqueService.statistiquesEnseignant(req.user.id));
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Erreur lors du calcul des statistiques." });
    }
};

module.exports = { statistiquesAdmin, statistiquesEnseignant };