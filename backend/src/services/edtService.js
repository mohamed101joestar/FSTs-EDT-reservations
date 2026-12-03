const pool = require('../config/db');
const { trouverConflit, messageConflit } = require('./disponibiliteService');

const erreur = (status, message) => ({ status, message });

// 'AAAA-MM-JJ' -> 'JJ/MM/AAAA'
const formaterDate = (d) => {
    const [annee, mois, jour] = String(d).split('-');
    return `${jour}/${mois}/${annee}`;
};

// Au plus 3 éléments : "A, B, C et 2 autre(s)"
const resumer = (lignes) => {
    const liste = lignes.slice(0, 3).join(', ');
    const reste = lignes.length - 3;
    return reste > 0 ? `${liste} et ${reste} autre(s)` : liste;
};

// Un autre EDT de la même filière couvre-t-il, même en partie, cette période ?
const trouverChevauchement = async (filiere_id, date_debut, date_fin, edt_id_a_exclure = null) => {
    const res = await pool.query(
        `SELECT id, titre, date_debut, date_fin FROM edt
         WHERE filiere_id = $1 AND date_debut <= $3 AND date_fin >= $2
           AND ($4::int IS NULL OR id <> $4)
         ORDER BY date_debut LIMIT 1`,
        [filiere_id, date_debut, date_fin, edt_id_a_exclure]
    );
    return res.rows[0] || null;
};

const messageChevauchement = (edt) =>
    `Cette période chevauche l'EDT « ${edt.titre} » de la même filière ` +
    `(du ${formaterDate(edt.date_debut)} au ${formaterDate(edt.date_fin)}).`;

/**
 * Vérifie qu'on peut donner cette nouvelle période à un EDT qui a déjà des séances.
 * Retourne null si tout est bon, sinon { status, message }.
 */
const verifierChangementPeriode = async (edtActuel, date_debut, date_fin) => {
    // 1. Séances à créneau daté qui sortiraient de la période
    const datees = await pool.query(
        `SELECT m.nom_module, c.date_creneau
         FROM seance s
         JOIN creneau c ON c.id = s.creneau_id
         JOIN module m ON m.id = s.module_id
         WHERE s.edt_id = $1 AND c.date_creneau IS NOT NULL
           AND (c.date_creneau < $2 OR c.date_creneau > $3)
         ORDER BY c.date_creneau`,
        [edtActuel.id, date_debut, date_fin]
    );
    if (datees.rows.length > 0) {
        const detail = resumer(datees.rows.map((r) => `${r.nom_module} (${formaterDate(r.date_creneau)})`));
        return erreur(409, `${datees.rows.length} séance(s) à créneau daté sortiraient de la nouvelle période : ${detail}.`);
    }

    // 2. Demandes de changement (en attente ou acceptées) visant une date hors de la nouvelle période
    const demandes = await pool.query(
        `SELECT m.nom_module, d.date_occurrence
         FROM demande_changement d
         JOIN seance s ON s.id = d.seance_id
         JOIN module m ON m.id = s.module_id
         WHERE s.edt_id = $1 AND d.statut IN ('en_attente', 'acceptee')
           AND d.date_occurrence IS NOT NULL
           AND (d.date_occurrence < $2 OR d.date_occurrence > $3)
         ORDER BY d.date_occurrence`,
        [edtActuel.id, date_debut, date_fin]
    );
    if (demandes.rows.length > 0) {
        const detail = resumer(demandes.rows.map((r) => `${r.nom_module} (${formaterDate(r.date_occurrence)})`));
        return erreur(409, `${demandes.rows.length} demande(s) de changement visent une date hors de la nouvelle période : ${detail}.`);
    }

    // 3. Si la période s'allonge, les séances hebdomadaires couvrent de nouvelles semaines :
    //    on revérifie les conflits (salle, enseignant, groupes) avec les autres séances,
    //    les occurrences déplacées et les réservations confirmées.
    const sAllonge = date_debut < edtActuel.date_debut || date_fin > edtActuel.date_fin;
    if (!sAllonge) return null;

    const seances = await pool.query(
        `SELECT s.id, s.enseignant_id, s.salle_id, m.nom_module,
                c.date_creneau, c.jour, c.heure_debut, c.heure_fin,
                ARRAY(SELECT groupe_id FROM seance_groupe WHERE seance_id = s.id) AS groupe_ids
         FROM seance s
         JOIN creneau c ON c.id = s.creneau_id
         JOIN module m ON m.id = s.module_id
         WHERE s.edt_id = $1`,
        [edtActuel.id]
    );

    for (const s of seances.rows) {
        const conflit = await trouverConflit(
            {
                enseignant_id: s.enseignant_id,
                salle_id: s.salle_id,
                groupe_ids: s.groupe_ids,
                creneau: { date_creneau: s.date_creneau, jour: s.jour, heure_debut: s.heure_debut, heure_fin: s.heure_fin },
                periode: { date_debut, date_fin },
            },
            { exclureSeanceId: s.id }
        );
        if (conflit) {
            const horaire = `${s.jour} ${String(s.heure_debut).slice(0, 5)}–${String(s.heure_fin).slice(0, 5)}`;
            return erreur(409, `La séance « ${s.nom_module} » (${horaire}) serait en conflit sur la nouvelle période : ${messageConflit(conflit)}`);
        }
    }
    return null;
};

module.exports = { trouverChevauchement, messageChevauchement, verifierChangementPeriode };