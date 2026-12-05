const edtModel = require('../models/edtModel');
const conflitService = require('../services/conflitService');
const activite = require('../services/activiteService');
const edtService = require('../services/edtService');
const { estDateValide } = require('../utils/timeUtils');

// Traduit les erreurs PostgreSQL courantes en réponses claires
const reponseErreur = (error, res, messageParDefaut) => {
    if (error.code === '23503') return res.status(400).json({ message: "La filière spécifiée n'existe pas." });
    if (error.code === '23514') {
        return res.status(400).json({
            message: "Données invalides : date_fin doit être ≥ date_debut et l'année universitaire au format 2026-2027."
        });
    }
    // 22007 / 22008 : date illisible ; 22P02 : mauvais type (ex. texte à la place d'un nombre)
    if (['22007', '22008', '22P02'].includes(error.code)) {
        return res.status(400).json({ message: "Un des champs a un format invalide (dates : AAAA-MM-JJ)." });
    }
    console.error(error);
    return res.status(500).json({ message: messageParDefaut });
};

const ajouterEdt = async (req, res) => {
    try {
        const { titre, annee_universitaire, semestre, date_debut, date_fin, filiere_id } = req.body;
        if (!titre || !annee_universitaire || !semestre || !date_debut || !date_fin || !filiere_id) {
            return res.status(400).json({ message: "Tous les champs sont obligatoires." });
        }
        if (!estDateValide(date_debut) || !estDateValide(date_fin)) {
            return res.status(400).json({ message: "Les dates doivent être valides, au format AAAA-MM-JJ." });
        }
        if (date_fin < date_debut) {
            return res.status(400).json({ message: "La date de fin ne peut pas être avant la date de début." });
        }
        const chevauchement = await edtService.trouverChevauchement(filiere_id, date_debut, date_fin);
        if (chevauchement) return res.status(409).json({ message: edtService.messageChevauchement(chevauchement) });
        const nouvelEdt = await edtModel.createEdt(titre, annee_universitaire, semestre, date_debut, date_fin, filiere_id);
        await activite.creation('edt', nouvelEdt, req.user.id);
        res.status(201).json({ message: "EDT créé", edt: nouvelEdt });
    } catch (error) {
        reponseErreur(error, res, "Erreur lors de la création de l'EDT.");
    }
};

const listerEdts = async (req, res) => {
    try {
        const edts = await edtModel.getAllEdts();
        res.status(200).json(edts);
    } catch (error) {
        reponseErreur(error, res, "Erreur lors de la récupération.");
    }
};

const supprimerEdt = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ message: "Identifiant d'EDT invalide." });

        const resume = await edtModel.getResumeEdt(id); // ce que la suppression va emporter (séances, enseignants)
        const edtSupprime = await edtModel.deleteEdt(id);
        if (!edtSupprime) return res.status(404).json({ message: "EDT non trouvé." });
        await activite.edtSupprime(edtSupprime, resume, req.user.id);
        await conflitService.recalculerConflitsSansErreur();
        res.status(200).json({ message: "EDT supprimé." });
    } catch (error) {
        reponseErreur(error, res, "Erreur lors de la suppression.");
    }
};

const modifierEdt = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ message: "Identifiant d'EDT invalide." });

        const { titre, annee_universitaire, semestre, date_debut, date_fin, filiere_id } = req.body;
        if (!titre || !annee_universitaire || !semestre || !date_debut || !date_fin) {
            return res.status(400).json({ message: "titre, annee_universitaire, semestre, date_debut et date_fin sont obligatoires." });
        }
        if (!estDateValide(date_debut) || !estDateValide(date_fin)) {
            return res.status(400).json({ message: "Les dates doivent être valides, au format AAAA-MM-JJ." });
        }
        if (date_fin < date_debut) {
            return res.status(400).json({ message: "La date de fin ne peut pas être avant la date de début." });
        }

        const edtExistant = await edtModel.getEdtById(id);
        if (!edtExistant) return res.status(404).json({ message: "EDT non trouvé." });

        // Les groupes des séances appartiennent à la filière de l'EDT : elle ne se change pas
        if (filiere_id !== undefined && Number(filiere_id) !== edtExistant.filiere_id) {
            return res.status(400).json({ message: "La filière d'un EDT ne peut pas être modifiée." });
        }

        // Les vérifications ne concernent que le changement de période
        // (modifier seulement le titre ou le semestre d'un EDT existant reste toujours possible)
        const periodeChangee = date_debut !== edtExistant.date_debut || date_fin !== edtExistant.date_fin;
        if (periodeChangee) {
            const chevauchement = await edtService.trouverChevauchement(edtExistant.filiere_id, date_debut, date_fin, id);
            if (chevauchement) return res.status(409).json({ message: edtService.messageChevauchement(chevauchement) });

            const refus = await edtService.verifierChangementPeriode(edtExistant, date_debut, date_fin);
            if (refus) return res.status(refus.status).json({ message: refus.message });
        }

        const edtMisAJour = await edtModel.updateEdt(id, titre, annee_universitaire, semestre, date_debut, date_fin);
        await activite.modification('edt', edtExistant, edtMisAJour, req.user.id);
        await conflitService.recalculerConflitsSansErreur();
        res.status(200).json({ message: "EDT mis à jour", edt: edtMisAJour });
    } catch (error) {
        reponseErreur(error, res, "Erreur lors de la modification de l'EDT.");
    }
};

const listerChangementsEdt = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ message: "Identifiant d'EDT invalide." });
        const edt = await edtModel.getEdtById(id);
        if (!edt) return res.status(404).json({ message: "EDT non trouvé." });
        res.status(200).json(await edtModel.getChangementsPonctuels(id));
    } catch (error) {
        reponseErreur(error, res, "Erreur lors de la récupération des changements.");
    }
};


module.exports = { ajouterEdt, listerEdts, modifierEdt, supprimerEdt, listerChangementsEdt };