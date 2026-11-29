const activite = require('../services/activiteService');
const groupeModel = require('../models/groupeModel');

const ajouterGroupe = async (req, res) => {
    try {
        const { nom_groupe, effectif, filiere_id } = req.body;
        if (!nom_groupe || !effectif || !filiere_id) {
            return res.status(400).json({ message: "nom_groupe, effectif et filiere_id sont obligatoires." });
        }

        const nouveauGroupe = await groupeModel.createGroupe(nom_groupe, effectif, filiere_id);
        await activite.creation('groupe', nouveauGroupe, req.user.id);
        res.status(201).json({ message: "Groupe créé", groupe: nouveauGroupe });
    } catch (error) {
        // 23505 = Doublon (ex: deux groupes "G1" dans la même filière)
        if (error.code === '23505') return res.status(400).json({ message: "Ce nom de groupe existe déjà pour cette filière." });
        // 23503 = La filière n'existe pas
        if (error.code === '23503') return res.status(400).json({ message: "La filière spécifiée n'existe pas." });
        res.status(500).json({ message: "Erreur lors de la création." });
    }
};

const listerGroupes = async (req, res) => {
    try {
        const groupes = await groupeModel.getAllGroupes();
        res.status(200).json(groupes);
    } catch (error) {
        res.status(500).json({ message: "Erreur lors de la récupération." });
    }
};

const supprimerGroupe = async (req, res) => {
    try {
        const { id } = req.params;
        const groupeSupprime = await groupeModel.deleteGroupe(id);
        if (!groupeSupprime) return res.status(404).json({ message: "Groupe non trouvé." });
        await activite.suppression('groupe', groupeSupprime, req.user.id);
        res.status(200).json({ message: "Groupe supprimé." });
    } catch (error) {
        if (error.code === '23503') return res.status(400).json({ message: "Impossible de supprimer : ce groupe est lié à une séance." });
        res.status(500).json({ message: "Erreur lors de la suppression." });
    }
};

const modifierGroupe = async (req, res) => {
    try {
        const { id } = req.params;
        const { nom_groupe, effectif, filiere_id } = req.body;
        if (!nom_groupe || !effectif) {
            return res.status(400).json({ message: "nom_groupe et effectif sont obligatoires." });
        }
        if (!Number.isInteger(Number(effectif)) || Number(effectif) <= 0) {
            return res.status(400).json({ message: "L'effectif doit être un entier supérieur à 0." });
        }

        const groupeExistant = await groupeModel.getGroupeById(id);
        if (!groupeExistant) return res.status(404).json({ message: "Groupe non trouvé." });

        // La filière est liée aux emplois du temps et aux séances : elle ne se change pas
        if (filiere_id !== undefined && Number(filiere_id) !== groupeExistant.filiere_id) {
            return res.status(400).json({ message: "La filière d'un groupe ne peut pas être modifiée." });
        }

        const groupeMisAJour = await groupeModel.updateGroupe(id, nom_groupe, Number(effectif));
        await activite.modification('groupe', groupeExistant, groupeMisAJour, req.user.id);
        res.status(200).json({ message: "Groupe mis à jour", groupe: groupeMisAJour });
    } catch (error) {
        if (error.code === '23505') return res.status(400).json({ message: "Ce nom de groupe existe déjà pour cette filière." });
        console.error(error);
        res.status(500).json({ message: "Erreur lors de la modification." });
    }
};

module.exports = { ajouterGroupe, listerGroupes, modifierGroupe, supprimerGroupe };