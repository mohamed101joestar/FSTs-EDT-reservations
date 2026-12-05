const demandeModel = require('../models/demandeChangementModel');
const demandeService = require('../services/demandeChangementService');
const conflitService = require('../services/conflitService');
const activite = require('../services/activiteService');
const creneauService = require('../services/creneauService');
const userModel = require('../models/usermodel');
const { aujourdHui } = require('../utils/timeUtils');

const STATUTS = ['en_attente', 'acceptee', 'refusee'];
const estIdValide = (v) => Number.isInteger(Number(v)) && Number(v) > 0;
const estAbsent = (v) => v === undefined || v === null || v === '';

const reponseErreurSql = (error, res) => {
    if (error.code === '23503') return res.status(400).json({ message: "Un des IDs fournis n'existe pas." });
    if (error.code === '23514') return res.status(400).json({ message: "Données incohérentes pour ce type de demande." });
    if (error.code === '22001') return res.status(400).json({ message: "Un des textes est trop long (255 caractères maximum)." });
    console.error(error);
    return res.status(500).json({ message: "Erreur interne." });
};

const resoudreNouveauCreneau = async (corps) => {
    const nc = corps.nouveau_creneau;
    if (!nc || typeof nc !== 'object' || !estAbsent(corps.nouveau_creneau_id)) return { corps };

    let r = null;
    if (corps.type_demande === 'deplacement_ponctuel') {
        r = await creneauService.trouverOuCreerCreneauDate(nc.date_creneau, nc.heure_debut, nc.heure_fin);
    } else if (corps.type_demande === 'deplacement_definitif') {
        r = await creneauService.trouverOuCreerCreneauHebdo(nc.jour, nc.heure_debut, nc.heure_fin);
    } else {
        return { corps };
    }
    if (r.erreur) return { erreur: r.erreur };
    return { corps: { ...corps, nouveau_creneau_id: r.creneau.id }, creneauCree: r.cree ? r.creneau : null };
};

const demanderChangement = async (req, res) => {
    let creneauCree = null;
    let demandeNonAcceptee = null; // création par l'admin : retirée si l'acceptation échoue
    const nettoyer = async () => {
        if (demandeNonAcceptee) await demandeModel.supprimerDemande(demandeNonAcceptee.id);
        if (creneauCree) await creneauService.supprimerSiInutilise(creneauCree.id);
    };

    try {
        const estAdmin = req.user.role === 'admin';

        // Un enseignant demande pour lui. L'admin enregistre un changement pour le compte d'un enseignant actif.
        let enseignant_id = req.user.id;
        if (estAdmin) {
            if (!estIdValide(req.body?.enseignant_id)) {
                return res.status(400).json({ message: "enseignant_id est obligatoire : indiquez l'enseignant concerné par le changement." });
            }
            const enseignant = await userModel.getUserById(Number(req.body.enseignant_id));
            if (!enseignant || enseignant.role !== 'enseignant') return res.status(404).json({ message: "Enseignant introuvable." });
            if (!enseignant.actif) return res.status(409).json({ message: "Le compte de cet enseignant est désactivé." });
            enseignant_id = enseignant.id;
        }

        const resolution = await resoudreNouveauCreneau(req.body || {});
        if (resolution.erreur) return res.status(resolution.erreur.status).json({ message: resolution.erreur.message });
        creneauCree = resolution.creneauCree || null;

        const prep = await demandeService.preparerDemande(resolution.corps, enseignant_id);
        if (prep.erreur) {
            await nettoyer();
            return res.status(prep.erreur.status).json({ message: prep.erreur.message });
        }

        const erreur = await demandeService.verifierFaisabilite(prep.demande, prep.seance);
        if (erreur) {
            await nettoyer();
            return res.status(erreur.status).json({ message: erreur.message });
        }

        const demande = await demandeModel.createDemande(prep.demande);

        if (estAdmin) {
            // Acceptée directement, en refusant les demandes en attente qui se disputaient la place
            demandeNonAcceptee = demande;
            const { resultat, refusees } = await accepterAvecConcurrents(demande, prep.seance, null, req.user.id, false, true);
            if (!resultat) throw new Error("La demande créée n'a pas pu être acceptée.");
            demandeNonAcceptee = null;
            if (creneauCree) await activite.creation('creneau', creneauCree, req.user.id);
            await conflitService.recalculerConflitsSansErreur();
            return res.status(201).json({ message: "Changement enregistré et accepté.", demande: resultat, refusees });
        }

        if (creneauCree) await activite.creation('creneau', creneauCree, req.user.id);
        await activite.demandeCreee(demande.id, req.user.id);
        await conflitService.recalculerConflitsSansErreur();
        res.status(201).json({ message: "Demande de changement envoyée.", demande });
    } catch (error) {
        await nettoyer();
        reponseErreurSql(error, res);
    }
};

const listerSeancesModifiables = async (req, res) => {
    try {
        let enseignant_id = req.user.id;
        if (req.user.role === 'admin') {
            if (!estIdValide(req.query.enseignant_id)) {
                return res.status(400).json({ message: "Indiquez l'enseignant (enseignant_id)." });
            }
            enseignant_id = Number(req.query.enseignant_id);
        }
        res.status(200).json(await demandeModel.getSeancesModifiables(enseignant_id, aujourdHui()));
    } catch (error) {
        reponseErreurSql(error, res);
    }
};

const listerDemandes = async (req, res) => {
    try {
        const { statut } = req.query;
        if (statut !== undefined && !STATUTS.includes(statut)) {
            return res.status(400).json({ message: "Statut invalide (en_attente, acceptee ou refusee)." });
        }
        const enseignant_id = req.user.role === 'enseignant' ? req.user.id : null;
        const demandes = await demandeModel.getAllDemandes({ enseignant_id, statut: statut || null });
        res.status(200).json(demandes);
    } catch (error) {
        reponseErreurSql(error, res);
    }
};

// Accepte une demande (éventuellement réaffectée par l'admin) et refuse, dans la même transaction,
// les demandes en attente qui se disputaient la même place.
const accepterAvecConcurrents = async (demande, seance, modifs, admin_id, reaffectee = false, creationAdmin = false) => {
    const definitif = demande.type_demande === 'deplacement_definitif';
    const nouveauCreneauId = modifs ? modifs.nouveau_creneau_id : demande.nouveau_creneau_id;
    const nouvelleSalleId = modifs ? modifs.nouvelle_salle_id : demande.nouvelle_salle_id;
    const nouveauCreneau = nouveauCreneauId ? await demandeModel.getCreneau(nouveauCreneauId) : null;
    const occupation = conflitService.occupationDemandeDepuis(
        { ...demande, nouveau_creneau_id: nouveauCreneauId, nouvelle_salle_id: nouvelleSalleId }, seance, nouveauCreneau);

    return conflitService.accepterEnRefusantConcurrents(
        occupation,
        (client) => definitif
            ? demandeModel.accepterDemandeDefinitive(demande.id, admin_id, seance.id,
                nouveauCreneauId || seance.creneau_id, nouvelleSalleId || seance.salle_id, modifs, client)
            : demandeModel.accepterDemandePonctuelle(demande.id, admin_id, modifs, client),
        admin_id, undefined,
        (client, { refusees: detail }) => creationAdmin
            ? activite.demandeCreeeParAdmin(demande, seance, admin_id, detail, client)
            : activite.demandeAcceptee(demande, seance, admin_id, detail, reaffectee, client));
};

const traiterDemande = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ message: "Identifiant de demande invalide." });

        const { statut, motif_refus } = req.body || {};
        if (!['acceptee', 'refusee'].includes(statut)) {
            return res.status(400).json({ message: "Statut invalide (acceptee ou refusee)." });
        }
        if (statut === 'refusee') {
            if (typeof motif_refus !== 'string' || !motif_refus.trim()) {
                return res.status(400).json({ message: "Un motif de refus est obligatoire." });
            }
            if (motif_refus.trim().length > 255) {
                return res.status(400).json({ message: "Le motif est trop long (255 caractères maximum)." });
            }
        }

        const demande = await demandeModel.getDemandeById(id);
        if (!demande) return res.status(404).json({ message: "Demande introuvable." });
        if (demande.statut !== 'en_attente') {
            return res.status(400).json({ message: "Cette demande a déjà été traitée." });
        }

        let resultat;
        let refusees = [];
        if (statut === 'refusee') {
            resultat = await demandeModel.refuserDemande(id, motif_refus.trim(), req.user.id);
            if (resultat) await activite.demandeRefusee(id, motif_refus.trim(), req.user.id);
        } else {
            // Le planning a pu changer depuis la demande : on revérifie tout avant d'accepter.
            const seance = await demandeModel.getSeanceDetails(demande.seance_id);
            const erreur = await demandeService.verifierFaisabilite(demande, seance);
            if (erreur) return res.status(409).json({ message: `Impossible d'accepter : ${erreur.message}` });
            ({ resultat, refusees } = await accepterAvecConcurrents(demande, seance, null, req.user.id));
        }

        if (!resultat) return res.status(409).json({ message: "Cette demande vient d'être traitée par un autre administrateur." });
        await conflitService.recalculerConflitsSansErreur();
        res.status(200).json({ message: `Demande ${statut}.`, demande: resultat, refusees });
    } catch (error) {
        reponseErreurSql(error, res);
    }
};

// L'admin propose une alternative (autre créneau et/ou autre salle) : elle est validée tout de suite
// et la demande est acceptée directement.
const reaffecterDemande = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ message: "Identifiant de demande invalide." });

        const { nouveau_creneau_id, nouvelle_salle_id } = req.body || {};
        if (estAbsent(nouveau_creneau_id) && estAbsent(nouvelle_salle_id)) {
            return res.status(400).json({ message: "Indiquez un nouveau créneau (nouveau_creneau_id) et/ou une nouvelle salle (nouvelle_salle_id)." });
        }

        const demande = await demandeModel.getDemandeById(id);
        if (!demande) return res.status(404).json({ message: "Demande introuvable." });
        if (demande.statut !== 'en_attente') {
            return res.status(400).json({ message: "Cette demande a déjà été traitée." });
        }
        if (demande.type_demande === 'annulation_ponctuelle') {
            return res.status(400).json({ message: "Une annulation n'a pas de destination à réaffecter." });
        }

        const modifs = {
            nouveau_creneau_id: estAbsent(nouveau_creneau_id) ? demande.nouveau_creneau_id : nouveau_creneau_id,
            nouvelle_salle_id: estAbsent(nouvelle_salle_id) ? demande.nouvelle_salle_id : nouvelle_salle_id,
        };

        // Mêmes contrôles qu'à la création, comme si l'enseignant avait demandé cette destination
        const prep = await demandeService.preparerDemande({
            type_demande: demande.type_demande, seance_id: demande.seance_id,
            date_occurrence: demande.date_occurrence, motif: demande.motif, ...modifs,
        }, demande.enseignant_id, { exclureDemandeId: id });
        if (prep.erreur) return res.status(prep.erreur.status).json({ message: `Réaffectation impossible : ${prep.erreur.message}` });

        const memeDestination = prep.demande.nouveau_creneau_id === (demande.nouveau_creneau_id ? Number(demande.nouveau_creneau_id) : null)
            && prep.demande.nouvelle_salle_id === (demande.nouvelle_salle_id ? Number(demande.nouvelle_salle_id) : null);
        if (memeDestination) {
            return res.status(400).json({ message: "Aucun changement : utilisez /traiter pour accepter cette demande telle quelle." });
        }

        const erreur = await demandeService.verifierFaisabilite(prep.demande, prep.seance);
        if (erreur) return res.status(erreur.status).json({ message: `Réaffectation impossible : ${erreur.message}` });

        const { resultat, refusees } = await accepterAvecConcurrents(
            demande, prep.seance,
            { nouveau_creneau_id: prep.demande.nouveau_creneau_id, nouvelle_salle_id: prep.demande.nouvelle_salle_id },
            req.user.id, true);
        if (!resultat) return res.status(409).json({ message: "Cette demande vient d'être traitée par un autre administrateur." });

        await conflitService.recalculerConflitsSansErreur();
        res.status(200).json({ message: "Demande réaffectée et acceptée.", demande: resultat, refusees });
    } catch (error) {
        reponseErreurSql(error, res);
    }
};

module.exports = { demanderChangement, listerDemandes, listerSeancesModifiables, traiterDemande, reaffecterDemande };