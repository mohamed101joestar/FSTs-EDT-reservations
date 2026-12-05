const pool = require('../config/db');
const creneauModel = require('../models/creneauModel');
const { estDateValide, getJourFromDate, aujourdHui } = require('../utils/timeUtils');

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const erreur = (status, message) => ({ erreur: { status, message } });

const chercherCreneauDate = async (date_creneau, heure_debut, heure_fin) => {
    const res = await pool.query(
        `SELECT * FROM creneau
         WHERE date_creneau = $1 AND heure_debut = $2::time AND heure_fin = $3::time`,
        [date_creneau, heure_debut, heure_fin]
    );
    return res.rows[0] || null;
};

/**
 * Retrouve le créneau daté demandé, ou le crée s'il n'existe pas.
 * Retourne { creneau, cree } ou { erreur: { status, message } }.
 */
const trouverOuCreerCreneauDate = async (date_creneau, heure_debut, heure_fin) => {
    if (!estDateValide(date_creneau)) return erreur(400, "date_creneau doit être une date valide au format AAAA-MM-JJ.");
    if (!HEURE.test(heure_debut) || !HEURE.test(heure_fin)) return erreur(400, "heure_debut et heure_fin doivent être au format HH:MM.");
    if (heure_fin <= heure_debut) return erreur(400, "L'heure de fin doit être après l'heure de début.");
    if (date_creneau < aujourdHui()) return erreur(409, "Impossible de réserver une date passée.");

    const existant = await chercherCreneauDate(date_creneau, heure_debut, heure_fin);
    if (existant) return { creneau: existant, cree: false };

    try {
        const creneau = await creneauModel.createCreneau(date_creneau, getJourFromDate(date_creneau), heure_debut, heure_fin);
        return { creneau, cree: true };
    } catch (error) {
        // Créé entre-temps par quelqu'un d'autre : on le retrouve
        if (error.code === '23505') {
            const cree = await chercherCreneauDate(date_creneau, heure_debut, heure_fin);
            if (cree) return { creneau: cree, cree: false };
        }
        throw error;
    }
};

// Un créneau créé pour une réservation qui échoue ne doit pas rester dans la base
const supprimerSiInutilise = async (creneau_id) => {
    try {
        await pool.query('DELETE FROM creneau WHERE id = $1', [creneau_id]);
    } catch {
        // Déjà utilisé ailleurs : on le garde
    }
};

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

// Créneau hebdomadaire (sans date) : retrouvé, ou créé s'il n'existe pas (déplacement définitif)
const trouverOuCreerCreneauHebdo = async (jour, heure_debut, heure_fin) => {
    if (!JOURS.includes(jour)) return erreur(400, "jour doit être un jour de la semaine (lundi à dimanche).");
    if (!HEURE.test(heure_debut) || !HEURE.test(heure_fin)) return erreur(400, "heure_debut et heure_fin doivent être au format HH:MM.");
    if (heure_fin <= heure_debut) return erreur(400, "L'heure de fin doit être après l'heure de début.");

    const chercher = async () => {
        const res = await pool.query(
            `SELECT * FROM creneau
             WHERE date_creneau IS NULL AND jour = $1 AND heure_debut = $2::time AND heure_fin = $3::time`,
            [jour, heure_debut, heure_fin]
        );
        return res.rows[0] || null;
    };

    const existant = await chercher();
    if (existant) return { creneau: existant, cree: false };

    try {
        const creneau = await creneauModel.createCreneau(null, jour, heure_debut, heure_fin);
        return { creneau, cree: true };
    } catch (error) {
        if (error.code === '23505') {
            const cree = await chercher();
            if (cree) return { creneau: cree, cree: false };
        }
        throw error;
    }
};

module.exports = { trouverOuCreerCreneauDate, trouverOuCreerCreneauHebdo, supprimerSiInutilise };