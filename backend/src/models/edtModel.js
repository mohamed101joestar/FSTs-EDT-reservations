const pool = require('../config/db');

const createEdt = async (titre, annee_universitaire, semestre, date_debut, date_fin, filiere_id) => {
    const query = `
        INSERT INTO edt (titre, annee_universitaire, semestre, date_debut, date_fin, filiere_id)
        VALUES ($1, $2, $3, $4, $5, $6) RETURNING *
    `;
    const values = [titre, annee_universitaire, semestre, date_debut, date_fin, filiere_id];
    const result = await pool.query(query, values);
    return result.rows[0];
};

const getAllEdts = async () => {
    const query = `
        SELECT e.*, f.nom_filiere 
        FROM edt e
        JOIN filiere f ON e.filiere_id = f.id
        ORDER BY e.id ASC
    `;
    const result = await pool.query(query);
    return result.rows;
};

const getEdtById = async (id) => {
    const result = await pool.query('SELECT * FROM edt WHERE id = $1', [id]);
    return result.rows[0];
};

// Ce que la suppression d'un EDT va emporter : ses séances et les enseignants concernés
const getResumeEdt = async (id) => {
    const seances = await pool.query('SELECT id FROM seance WHERE edt_id = $1 ORDER BY id', [id]);
    const enseignants = await pool.query(
        'SELECT enseignant_id, COUNT(*)::int AS nb FROM seance WHERE edt_id = $1 GROUP BY enseignant_id', [id]);
    return { seances: seances.rows.map((r) => r.id), enseignants: enseignants.rows };
};

const deleteEdt = async (id) => {
    const result = await pool.query('DELETE FROM edt WHERE id = $1 RETURNING *', [id]);
    return result.rows[0];
};

const updateEdt = async (id, titre, annee_universitaire, semestre, date_debut, date_fin) => {
    const result = await pool.query(
        `UPDATE edt
         SET titre = $1, annee_universitaire = $2, semestre = $3, date_debut = $4, date_fin = $5
         WHERE id = $6 RETURNING *`,
        [titre, annee_universitaire, semestre, date_debut, date_fin, id]
    );
    return result.rows[0];
};

const getChangementsPonctuels = async (edt_id) => {
    const res = await pool.query(`
        SELECT d.id, d.seance_id, d.type_demande, d.date_occurrence,
               d.nouveau_creneau_id, c.date_creneau AS nouvelle_date, c.jour AS nouveau_jour,
               c.heure_debut AS nouveau_debut, c.heure_fin AS nouvelle_fin,
               d.nouvelle_salle_id, sa.nom_salle AS nouvelle_salle
        FROM demande_changement d
        JOIN seance s ON s.id = d.seance_id
        LEFT JOIN creneau c ON c.id = d.nouveau_creneau_id
        LEFT JOIN salle sa ON sa.id = d.nouvelle_salle_id
        WHERE s.edt_id = $1 AND d.statut = 'acceptee'
          AND d.type_demande IN ('annulation_ponctuelle', 'deplacement_ponctuel')
        ORDER BY d.date_occurrence
    `, [edt_id]);
    return res.rows;
};

module.exports = {
    getResumeEdt, createEdt, getAllEdts, getEdtById, updateEdt, deleteEdt, getChangementsPonctuels };