const pool = require('../config/db');

const createNiveau = async (libelle, code_niveau) => {
    const query = 'INSERT INTO niveau (libelle, code_niveau) VALUES ($1, $2) RETURNING *';
    const result = await pool.query(query, [libelle, code_niveau]);
    return result.rows[0];
};

const getAllNiveaux = async () => {
    const result = await pool.query('SELECT * FROM niveau ORDER BY id ASC');
    return result.rows;
};

const deleteNiveau = async (id) => {
    const result = await pool.query('DELETE FROM niveau WHERE id = $1 RETURNING *', [id]);
    return result.rows[0];
};

const getNiveauById = async (id) => {
    const result = await pool.query('SELECT * FROM niveau WHERE id = $1', [id]);
    return result.rows[0];
};

const updateNiveau = async (id, libelle, code_niveau) => {
    const result = await pool.query(
        'UPDATE niveau SET libelle = $1, code_niveau = $2 WHERE id = $3 RETURNING *',
        [libelle, code_niveau, id]
    );
    return result.rows[0];
};

module.exports = { createNiveau, getAllNiveaux, getNiveauById, updateNiveau, deleteNiveau };