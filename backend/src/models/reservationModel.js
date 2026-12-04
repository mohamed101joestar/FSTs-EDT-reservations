const pool = require('../config/db');

const createReservation = async (enseignant_id, salle_id, creneau_id, groupe_id, evenement_id) => {
    const query = `
        INSERT INTO reservation (enseignant_id, salle_id, creneau_id, groupe_id, evenement_id, statut)
        VALUES ($1, $2, $3, $4, $5, 'en_attente') RETURNING *
    `;
    const res = await pool.query(query, [enseignant_id, salle_id, creneau_id, groupe_id, evenement_id]);
    return res.rows[0];
};

const getAllReservations = async (enseignant_id = null) => {
    const query = `
        SELECT r.*, 
               u.nom as enseignant_nom, u.prenom as enseignant_prenom,
               s.nom_salle, c.jour, c.heure_debut, c.heure_fin, c.date_creneau,
               g.nom_groupe, e.libelle as evenement
        FROM reservation r
        JOIN utilisateur u ON r.enseignant_id = u.id
        JOIN salle s ON r.salle_id = s.id
        JOIN creneau c ON r.creneau_id = c.id
        LEFT JOIN groupe g ON r.groupe_id = g.id
        JOIN evenement e ON r.evenement_id = e.id
        WHERE ($1::int IS NULL OR r.enseignant_id = $1)
        ORDER BY r.date_demande DESC
    `;
    const res = await pool.query(query, [enseignant_id]);
    return res.rows;
};

const getReservationById = async (id) => {
    const res = await pool.query('SELECT * FROM reservation WHERE id = $1', [id]);
    return res.rows[0];
};

// executor : pool par défaut, ou un client de transaction. Gardé par statut = 'en_attente' : null si déjà traitée.
const updateStatutReservation = async (id, statut, motif_rejet, admin_id, executor = pool) => {
    const query = `
        UPDATE reservation 
        SET statut = $1, motif_rejet = $2, admin_id = $3, date_traitement = NOW()
        WHERE id = $4 AND statut = 'en_attente' RETURNING *
    `;
    const res = await executor.query(query, [statut, motif_rejet, admin_id, id]);
    return res.rows[0] || null;
};

// L'admin change la salle et/ou le créneau d'une demande en attente ET la confirme directement
const reaffecterEtConfirmer = async (id, salle_id, creneau_id, admin_id, executor = pool) => {
    const res = await executor.query(`
        UPDATE reservation
        SET salle_id = $1, creneau_id = $2, statut = 'confirmee', motif_rejet = NULL, admin_id = $3, date_traitement = NOW()
        WHERE id = $4 AND statut = 'en_attente' RETURNING *
    `, [salle_id, creneau_id, admin_id, id]);
    return res.rows[0] || null;
};

const getCreneau = async (id) => {
    const res = await pool.query('SELECT id, date_creneau, jour, heure_debut, heure_fin FROM creneau WHERE id = $1', [id]);
    return res.rows[0];
};

const annulerReservation = async (id) => {
    const query = `
        UPDATE reservation 
        SET statut = 'annulee', date_traitement = NOW()
        WHERE id = $1 RETURNING *
    `;
    const res = await pool.query(query, [id]);
    return res.rows[0];
};

const createReservationConfirmee = async (enseignant_id, salle_id, creneau_id, groupe_id, evenement_id, admin_id, executor = pool) => {
    const res = await executor.query(`
        INSERT INTO reservation (enseignant_id, salle_id, creneau_id, groupe_id, evenement_id, statut, admin_id, date_traitement)
        VALUES ($1, $2, $3, $4, $5, 'confirmee', $6, NOW()) RETURNING *
    `, [enseignant_id, salle_id, creneau_id, groupe_id, evenement_id, admin_id]);
    return res.rows[0];
};

module.exports = {
    getAllReservations,
    getReservationById,
    updateStatutReservation,
    reaffecterEtConfirmer,
    getCreneau,
    annulerReservation,
    createReservation,
    createReservationConfirmee,
};