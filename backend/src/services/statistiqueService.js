const pool = require('../config/db');
const conflitService = require('./conflitService');
const { aujourdHui } = require('../utils/timeUtils');

// Plages horaires standard de l'université : ce sont les colonnes de la carte de chaleur
// (les mêmes que dans frontend/src/config/horaires.js)
const HORAIRES = ['08:30-10:30', '10:30-12:30', '14:00-15:55', '16:05-18:00'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const JOURS_GRILLE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

// ---- Dates (format 'AAAA-MM-JJ', calculées à midi UTC pour éviter les décalages d'heure d'été) ----
const versDate = (iso) => new Date(`${iso}T12:00:00Z`);
const versIso = (d) => d.toISOString().slice(0, 10);
const ajouterJours = (iso, n) => {
    const d = versDate(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return versIso(d);
};
const jourDe = (iso) => JOURS[versDate(iso).getUTCDay()];
const lundiDe = (iso) => {
    const d = versDate(iso);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return versIso(d);
};

const minutes = (t) => {
    const [h, m] = String(t).split(':');
    return Number(h) * 60 + Number(m);
};
const duree = (debut, fin) => (minutes(fin) - minutes(debut)) / 60;
const cleHoraire = (debut, fin) => `${String(debut).slice(0, 5)}-${String(fin).slice(0, 5)}`;
const arrondi = (n, decimales = 1) => Math.round(n * 10 ** decimales) / 10 ** decimales;

/**
 * Toutes les occupations de salle entre deux dates (incluses) :
 * séances (avec annulations et déplacements ponctuels acceptés appliqués) et réservations confirmées.
 * Si enseignantId est donné, seulement celles de cet enseignant.
 */
const occurrencesPeriode = async (a, b, enseignantId = null) => {
    const filtre = enseignantId ? ' AND s.enseignant_id = $3' : '';
    const filtreResa = enseignantId ? ' AND r.enseignant_id = $3' : '';
    const params = enseignantId ? [a, b, enseignantId] : [a, b];

    const seances = (await pool.query(`
        SELECT s.id, s.enseignant_id, s.salle_id, m.nom_module, sa.nom_salle, sa.capacite,
               ev.libelle AS evenement, e.date_debut AS edt_debut, e.date_fin AS edt_fin,
               c.jour, c.heure_debut, c.heure_fin, c.date_creneau,
               COALESCE((SELECT SUM(g.effectif) FROM seance_groupe sg JOIN groupe g ON g.id = sg.groupe_id
                         WHERE sg.seance_id = s.id), 0) AS effectif
        FROM seance s
        JOIN edt e ON e.id = s.edt_id
        JOIN module m ON m.id = s.module_id
        JOIN salle sa ON sa.id = s.salle_id
        JOIN creneau c ON c.id = s.creneau_id
        JOIN evenement ev ON ev.id = s.evenement_id
        WHERE e.date_debut <= $2 AND e.date_fin >= $1${filtre}
    `, params)).rows;

    const changements = (await pool.query(`
        SELECT d.seance_id, d.type_demande, d.date_occurrence, d.nouveau_creneau_id, d.nouvelle_salle_id,
               nc.date_creneau AS nouvelle_date, nc.heure_debut AS nouveau_debut, nc.heure_fin AS nouvelle_fin,
               ns.nom_salle AS nouvelle_salle, ns.capacite AS nouvelle_capacite
        FROM demande_changement d
        LEFT JOIN creneau nc ON nc.id = d.nouveau_creneau_id
        LEFT JOIN salle ns ON ns.id = d.nouvelle_salle_id
        WHERE d.statut = 'acceptee' AND d.type_demande IN ('annulation_ponctuelle', 'deplacement_ponctuel')
          AND ((d.date_occurrence BETWEEN $1 AND $2) OR (nc.date_creneau BETWEEN $1 AND $2))
    `, [a, b])).rows;

    const reservations = (await pool.query(`
        SELECT r.id, r.enseignant_id, r.salle_id, sa.nom_salle, sa.capacite, ev.libelle AS evenement,
               c.date_creneau, c.heure_debut, c.heure_fin, COALESCE(g.effectif, 0) AS effectif
        FROM reservation r
        JOIN salle sa ON sa.id = r.salle_id
        JOIN creneau c ON c.id = r.creneau_id
        JOIN evenement ev ON ev.id = r.evenement_id
        LEFT JOIN groupe g ON g.id = r.groupe_id
        WHERE r.statut = 'confirmee' AND c.date_creneau BETWEEN $1 AND $2${filtreResa}
    `, params)).rows;

    const changementParOccurrence = new Map(changements.map((c) => [`${c.seance_id}|${c.date_occurrence}`, c]));
    const seanceParId = new Map(seances.map((s) => [s.id, s]));
    const resultat = [];

    const ajouterSeance = (s, date, debut, fin, salle, deplacee = false) =>
        resultat.push({
            type: 'seance',
            date,
            jour: jourDe(date),
            debut: String(debut).slice(0, 5),
            fin: String(fin).slice(0, 5),
            enseignant_id: s.enseignant_id,
            salle_id: salle.id,
            nom_salle: salle.nom,
            capacite: salle.capacite,
            effectif: Number(s.effectif),
            titre: s.nom_module,
            evenement: s.evenement,
            deplacee,
        });

    for (let d = a; d <= b; d = ajouterJours(d, 1)) {
        for (const s of seances) {
            if (d < s.edt_debut || d > s.edt_fin) continue;
            if (s.date_creneau ? s.date_creneau !== d : s.jour !== jourDe(d)) continue;

            const c = changementParOccurrence.get(`${s.id}|${d}`);
            if (c && c.type_demande === 'annulation_ponctuelle') continue; // annulée
            if (c && c.nouveau_creneau_id) continue; // déplacée : elle est comptée à sa nouvelle date

            const salle =
                c && c.nouvelle_salle_id
                    ? { id: c.nouvelle_salle_id, nom: c.nouvelle_salle, capacite: c.nouvelle_capacite }
                    : { id: s.salle_id, nom: s.nom_salle, capacite: s.capacite };
            ajouterSeance(s, d, s.heure_debut, s.heure_fin, salle, Boolean(c));
        }
    }

    // Arrivée des séances déplacées à une autre date
    for (const c of changements) {
        if (c.type_demande !== 'deplacement_ponctuel' || !c.nouveau_creneau_id) continue;
        const s = seanceParId.get(c.seance_id);
        if (!s || c.nouvelle_date < a || c.nouvelle_date > b) continue;
        const salle = c.nouvelle_salle_id
            ? { id: c.nouvelle_salle_id, nom: c.nouvelle_salle, capacite: c.nouvelle_capacite }
            : { id: s.salle_id, nom: s.nom_salle, capacite: s.capacite };
        ajouterSeance(s, c.nouvelle_date, c.nouveau_debut, c.nouvelle_fin, salle, true);
    }

    for (const r of reservations) {
        resultat.push({
            type: 'reservation',
            date: r.date_creneau,
            jour: jourDe(r.date_creneau),
            debut: String(r.heure_debut).slice(0, 5),
            fin: String(r.heure_fin).slice(0, 5),
            enseignant_id: r.enseignant_id,
            salle_id: r.salle_id,
            nom_salle: r.nom_salle,
            capacite: r.capacite,
            effectif: Number(r.effectif),
            titre: r.evenement,
            evenement: 'Réservations',
            deplacee: false,
        });
    }
    return resultat;
};

// Heures par type d'activité : { 'Cours': 8, 'TD': 4, 'Réservations': 2 }
const heuresParType = (occurrences) => {
    const parType = {};
    for (const o of occurrences) {
        parType[o.evenement] = (parType[o.evenement] ?? 0) + duree(o.debut, o.fin);
    }
    return parType;
};

// Les types triés par volume d'heures, « Réservations » toujours en dernier
const ordonnerTypes = (totaux) =>
    Object.keys(totaux).sort((x, y) => {
        if (x === 'Réservations') return 1;
        if (y === 'Réservations') return -1;
        return totaux[y] - totaux[x];
    });

// ---- Tableau de bord de l'admin ----
const statistiquesAdmin = async () => {
    const aujourdhui = aujourdHui();
    const lundi = lundiDe(aujourdhui);
    const lundiPrecedent = ajouterJours(lundi, -7);
    const dimancheCourant = ajouterJours(lundi, 6);

    const occurrences = await occurrencesPeriode(lundiPrecedent, dimancheCourant);
    const semaine = occurrences.filter((o) => o.date >= lundi);
    const precedente = occurrences.filter((o) => o.date < lundi);

    const salles = (await pool.query(`SELECT id FROM salle WHERE etat = 'disponible'`)).rows;
    const idsSalles = new Set(salles.map((s) => s.id));
    const nbSalles = salles.length;
    const placesPossibles = nbSalles * JOURS_GRILLE.length * HORAIRES.length;

    // Places de la grille occupées (une salle compte une fois par date et par horaire)
    const placesPrises = (liste) => {
        const pris = new Set();
        for (const o of liste) {
            const h = cleHoraire(o.debut, o.fin);
            if (o.jour === 'dimanche' || !HORAIRES.includes(h) || !idsSalles.has(o.salle_id)) continue;
            pris.add(`${o.salle_id}|${o.date}|${h}`);
        }
        return pris;
    };
    const pourcentage = (n, total) => (total ? Math.round((100 * n) / total) : 0);

    const prisSemaine = placesPrises(semaine);
    const occupationGlobale = pourcentage(prisSemaine.size, placesPossibles);
    const occupationPrecedente = pourcentage(placesPrises(precedente).size, placesPossibles);

    // Carte de chaleur : part des salles occupées, par jour (lignes) et horaire (colonnes)
    const compteur = new Map();
    for (const cle of prisSemaine) {
        const [, date, h] = cle.split('|');
        compteur.set(`${date}|${h}`, (compteur.get(`${date}|${h}`) ?? 0) + 1);
    }
    const grille = JOURS_GRILLE.map((jour, i) =>
        HORAIRES.map((h) => pourcentage(compteur.get(`${ajouterJours(lundi, i)}|${h}`) ?? 0, nbSalles))
    );

    // Remplissage moyen : étudiants / places, sur toutes les occupations de la semaine
    const ratios = semaine.filter((o) => o.capacite > 0).map((o) => Math.min(1, o.effectif / o.capacite));
    const remplissage = ratios.length ? Math.round((100 * ratios.reduce((x, y) => x + y, 0)) / ratios.length) : 0;

    // Activité de chaque enseignant : heures par type, cours, TD, TP, examens et réservations
    const parEnseignant = new Map();
    for (const o of semaine) {
        if (!parEnseignant.has(o.enseignant_id)) parEnseignant.set(o.enseignant_id, []);
        parEnseignant.get(o.enseignant_id).push(o);
    }
    const noms = (
        await pool.query(`SELECT id, prenom, nom FROM utilisateur WHERE id = ANY($1)`, [[...parEnseignant.keys()]])
    ).rows;
    const nomParId = new Map(noms.map((u) => [u.id, u]));
    const toutesHeures = heuresParType(semaine);
    const types = ordonnerTypes(toutesHeures);

    const activite = [...parEnseignant.entries()]
        .map(([id, liste]) => {
            const parType = heuresParType(liste);
            const u = nomParId.get(id);
            return {
                enseignant_id: id,
                prenom: u?.prenom ?? '',
                nom: u?.nom ?? '',
                total: arrondi(Object.values(parType).reduce((x, y) => x + y, 0)),
                par_type: Object.fromEntries(Object.entries(parType).map(([t, h]) => [t, arrondi(h)])),
            };
        })
        .sort((x, y) => y.total - x.total)
        .slice(0, 8);

    // Demandes par semaine : les 10 dernières semaines, réservations et changements
    const debutSerie = ajouterJours(lundi, -63);
    const [resa, chg] = await Promise.all([
        pool.query(
            `SELECT date_trunc('week', date_demande)::date AS semaine, COUNT(*)::int AS n
             FROM reservation WHERE date_demande >= $1 GROUP BY 1`, [debutSerie]),
        pool.query(
            `SELECT date_trunc('week', date_demande)::date AS semaine, COUNT(*)::int AS n
             FROM demande_changement WHERE date_demande >= $1 GROUP BY 1`, [debutSerie]),
    ]);
    const parSemaineResa = new Map(resa.rows.map((r) => [String(r.semaine).slice(0, 10), r.n]));
    const parSemaineChg = new Map(chg.rows.map((r) => [String(r.semaine).slice(0, 10), r.n]));
    const demandesParSemaine = Array.from({ length: 10 }, (_, i) => {
        const s = ajouterJours(debutSerie, 7 * i);
        return { semaine: s, reservations: parSemaineResa.get(s) ?? 0, changements: parSemaineChg.get(s) ?? 0 };
    });

    // À traiter : demandes en attente (les plus anciennes d'abord) et conflits ouverts
    await conflitService.recalculerConflitsSansErreur();
    const [attenteResa, attenteDem, conflits] = await Promise.all([
        pool.query(`
            SELECT r.id, r.date_demande, sa.nom_salle, c.date_creneau, c.heure_debut, u.prenom, u.nom
            FROM reservation r
            JOIN salle sa ON sa.id = r.salle_id
            JOIN creneau c ON c.id = r.creneau_id
            JOIN utilisateur u ON u.id = r.enseignant_id
            WHERE r.statut = 'en_attente' ORDER BY r.date_demande`),
        pool.query(`
            SELECT d.id, d.type_demande, d.date_occurrence, d.date_demande, m.nom_module, u.prenom, u.nom
            FROM demande_changement d
            JOIN seance s ON s.id = d.seance_id
            JOIN module m ON m.id = s.module_id
            JOIN utilisateur u ON u.id = d.enseignant_id
            WHERE d.statut = 'en_attente' ORDER BY d.date_demande`),
        pool.query(`SELECT id, type_conflit, description, date_detection FROM conflit WHERE statut = 'ouvert' ORDER BY date_detection`),
    ]);

    const aTraiter = [
        ...attenteResa.rows.map((r) => ({
            type: 'reservation', id: r.id, depuis: r.date_demande, salle: r.nom_salle,
            date: r.date_creneau, heure: String(r.heure_debut).slice(0, 5), enseignant: `${r.prenom} ${r.nom}`,
        })),
        ...attenteDem.rows.map((d) => ({
            type: 'demande', id: d.id, depuis: d.date_demande, type_demande: d.type_demande,
            module: d.nom_module, date: d.date_occurrence, enseignant: `${d.prenom} ${d.nom}`,
        })),
        ...conflits.rows.map((c) => ({
            type: 'conflit', id: c.id, depuis: c.date_detection, type_conflit: c.type_conflit, description: c.description,
        })),
    ]
        .sort((x, y) => new Date(x.depuis) - new Date(y.depuis))
        .slice(0, 6);

    const comptes = (await pool.query(`SELECT COUNT(*)::int AS n FROM utilisateur WHERE actif = true`)).rows[0].n;

    return {
        semaine: { debut: lundi, fin: dimancheCourant },
        cartes: {
            a_traiter: attenteResa.rows.length + attenteDem.rows.length,
            reservations_en_attente: attenteResa.rows.length,
            demandes_en_attente: attenteDem.rows.length,
            conflits_ouverts: conflits.rows.length,
            occupation: { pourcentage: occupationGlobale, variation: occupationGlobale - occupationPrecedente },
            remplissage_moyen: remplissage,
            comptes_actifs: comptes,
        },
        carte_chaleur: { jours: JOURS_GRILLE, horaires: HORAIRES, valeurs: grille },
        demandes_par_semaine: demandesParSemaine,
        activite_enseignants: { types, enseignants: activite },
        repartition_heures: types.map((t) => ({ type: t, heures: arrondi(toutesHeures[t]) })),
        a_traiter: aTraiter,
    };
};

// ---- Tableau de bord de l'enseignant ----
const statistiquesEnseignant = async (enseignantId) => {
    const aujourdhui = aujourdHui();
    const lundi = lundiDe(aujourdhui);
    // Fenêtre de 12 semaines : 6 passées, la semaine en cours, 5 à venir
    const debutFenetre = ajouterJours(lundi, -42);
    const finFenetre = ajouterJours(lundi, 41);

    const occurrences = await occurrencesPeriode(debutFenetre, finFenetre, enseignantId);

    const parSemaine = Array.from({ length: 12 }, (_, i) => {
        const debut = ajouterJours(debutFenetre, 7 * i);
        const fin = ajouterJours(debut, 6);
        const heures = occurrences
            .filter((o) => o.date >= debut && o.date <= fin)
            .reduce((total, o) => total + duree(o.debut, o.fin), 0);
        return { semaine: debut, heures: arrondi(heures), courante: debut === lundi };
    });

    const heuresSemaine = parSemaine.find((s) => s.courante).heures;
    const semainesActives = parSemaine.filter((s) => s.heures > 0);
    const moyenne = semainesActives.length
        ? arrondi(semainesActives.reduce((t, s) => t + s.heures, 0) / semainesActives.length)
        : 0;

    const totaux = heuresParType(occurrences);
    const types = ordonnerTypes(totaux);

    const dimanche = ajouterJours(lundi, 6);
    const semaine = occurrences
        .filter((o) => o.date >= lundi && o.date <= dimanche)
        .sort((x, y) => x.date.localeCompare(y.date) || x.debut.localeCompare(y.debut))
        .map((o) => ({
            type: o.type, date: o.date, jour: o.jour, debut: o.debut, fin: o.fin,
            titre: o.titre, salle: o.nom_salle, evenement: o.evenement, deplacee: o.deplacee,
        }));

    // Prochaine séance ou réservation à partir de maintenant
    const maintenant = new Date();
    const minutesMaintenant = maintenant.getHours() * 60 + maintenant.getMinutes();
    const prochaine = occurrences
        .filter((o) => o.date > aujourdhui || (o.date === aujourdhui && minutes(o.debut) >= minutesMaintenant))
        .sort((x, y) => x.date.localeCompare(y.date) || x.debut.localeCompare(y.debut))[0];

    const [attenteResa, attenteDem, traiteesResa, traiteesDem] = await Promise.all([
        pool.query(`SELECT COUNT(*)::int AS n FROM reservation WHERE enseignant_id = $1 AND statut = 'en_attente'`, [enseignantId]),
        pool.query(`SELECT COUNT(*)::int AS n FROM demande_changement WHERE enseignant_id = $1 AND statut = 'en_attente'`, [enseignantId]),
        pool.query(
            `SELECT COUNT(*) FILTER (WHERE statut = 'confirmee')::int AS acceptees,
                    COUNT(*) FILTER (WHERE statut IN ('confirmee', 'rejetee'))::int AS traitees
             FROM reservation WHERE enseignant_id = $1`, [enseignantId]),
        pool.query(
            `SELECT COUNT(*) FILTER (WHERE statut = 'acceptee')::int AS acceptees,
                    COUNT(*) FILTER (WHERE statut IN ('acceptee', 'refusee'))::int AS traitees
             FROM demande_changement WHERE enseignant_id = $1`, [enseignantId]),
    ]);

    return {
        semaine: { debut: lundi, fin: dimanche },
        prochaine: prochaine
            ? { date: prochaine.date, debut: prochaine.debut, fin: prochaine.fin, titre: prochaine.titre,
                salle: prochaine.nom_salle, type: prochaine.type }
            : null,
        heures: { semaine: heuresSemaine, moyenne },
        en_attente: { reservations: attenteResa.rows[0].n, demandes: attenteDem.rows[0].n },
        acceptation: {
            acceptees: traiteesResa.rows[0].acceptees + traiteesDem.rows[0].acceptees,
            traitees: traiteesResa.rows[0].traitees + traiteesDem.rows[0].traitees,
        },
        semaine_detail: semaine,
        heures_par_semaine: parSemaine,
        repartition_heures: types.map((t) => ({ type: t, heures: arrondi(totaux[t]) })),
    };
};

module.exports = { statistiquesAdmin, statistiquesEnseignant };