const pool = require('../config/db');

const createGroupe = async (nom_groupe, effectif, filiere_id) => {
    const query = `
        INSERT INTO groupe (nom_groupe, effectif, filiere_id) 
        VALUES ($1, $2, $3) RETURNING *
    `;
    const result = await pool.query(query, [nom_groupe, effectif, filiere_id]);
    return result.rows[0];
};

const getAllGroupes = async () => {
    const query = `
        SELECT g.*, f.nom_filiere 
        FROM groupe g
        JOIN filiere f ON g.filiere_id = f.id
        ORDER BY g.id ASC
    `;
    const result = await pool.query(query);
    return result.rows;
};

const deleteGroupe = async (id) => {
    const result = await pool.query('DELETE FROM groupe WHERE id = $1 RETURNING *', [id]);
    return result.rows[0];
};

const getGroupeById = async (id) => {
    const result = await pool.query('SELECT * FROM groupe WHERE id = $1', [id]);
    return result.rows[0];
};

const updateGroupe = async (id, nom_groupe, effectif) => {
    const result = await pool.query(
        'UPDATE groupe SET nom_groupe = $1, effectif = $2 WHERE id = $3 RETURNING *',
        [nom_groupe, effectif, id]
    );
    return result.rows[0];
};

module.exports = { createGroupe, getAllGroupes, getGroupeById, updateGroupe, deleteGroupe };