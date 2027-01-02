/*
 * Stockage du PROTOTYPE : localStorage du navigateur (données de démonstration uniquement).
 * Dans l'application finale, ce module est remplacé par IndexedDB (hors-ligne) + synchronisation
 * serveur (voir docs/architecture.md). Les données de santé réelles ne doivent JAMAIS rester
 * uniquement dans le navigateur.
 */
(function () {
  // « ?simulation » : cabinet fictif de 20 physios, gardé à part (voir js/simulation.js).
  const SIM = window.DINO_SIM || null;
  const KEY = SIM ? SIM.key : "dino-bilan-proto-v1f";
  // « ?reset » dans l'adresse : repart des données de départ (avant de lire la sauvegarde).
  try {
    if (/[?&]reset\b/.test(location.search)) localStorage.removeItem(KEY);
  } catch (e) {}

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 9);
  }

  function todayISO(offsetDays) {
    const d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d - tz).toISOString().slice(0, 10);
  }

  function emptyBilan(patientId, therapistId) {
    return {
      id: uid("b"),
      patientId,
      therapistId,
      // Tous ceux qui ont écrit dans ce bilan (affichés sous l'anamnèse).
      editors: [therapistId],
      date: todayISO(),
      type: "Bilan initial",
      status: "brouillon",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      // f1–f4 = régions douloureuses par ordre de priorité (les 4 petites cases du papier).
      header: { info: "", f1: "", f2: "", f3: "", f4: "" },
      assurance: "",
      diagnostic: { text: "", ink: [], h: 230 },
      anamnese: { text: "", ink: [] },
      seances: [todayISO()],
      ink: { douleur: [], mobilite: [], trigger: [] },
      stat: {},
      u: "",
      sp: "",
      m: "",
      checks: {},
      flex: {},
      // Case à gauche du numéro : { x: le physio étire, f: exercices donnés }.
      treat: {},
      exercises: [],
      // Fiches d'exercices A4 (PDF) données au patient.
      fiches: []
    };
  }

  // Exemple de case « Admin » (bilan de Marie Dupont) : reprise sur la feuille imprimée.
  const DEMO_ADMIN = "Bon pour 9 séances · Dr Vuilleumier";
  const MORE_PATIENTS = [
    { id: "p-5", sexe: "F", createdBy: "t-marc", nom: "Pittet", prenom: "Sylvie", naissance: "1949-09-02", telephone: "", medecin: "" },
    { id: "p-6", sexe: "F", createdBy: "t-marc", nom: "Gonzalez", prenom: "Ana", naissance: "1984-02-17", telephone: "", medecin: "" },
    { id: "p-7", sexe: "M", createdBy: "t-daniel", nom: "Meier", prenom: "Thomas", naissance: "1966-05-30", telephone: "", medecin: "" },
    { id: "p-8", sexe: "F", createdBy: "t-daniel", nom: "Blanc", prenom: "Odette", naissance: "1941-12-08", telephone: "", medecin: "" }
  ];
  function seed() {
    const therapists = [
      // iPad partagés : chacun se reconnaît avec son code personnel à 4 chiffres (`pin`).
      // Un physio qui quitte le cabinet est désactivé (`active: false`), jamais supprimé.
      { id: "t-daniel", name: "Daniel Griesser", role: "direction", pin: "1111", active: true },
      { id: "t-anne", name: "Anne Rochat", role: "physio", pin: "2222", active: true },
      { id: "t-marc", name: "Marc Favre", role: "physio", pin: "3333", active: true },
      // 2e compte Direction : aucun droit ne dépend d'une seule personne.
      { id: "t-claire", name: "Claire Dubois", role: "direction", pin: "5555", active: true },
      { id: "t-lucas", name: "Lucas Perret", role: "physio", pin: "6666", active: true },
      { id: "t-sarah", name: "Sarah Monnier", role: "physio", pin: "7777", active: true },
      { id: "t-julien", name: "Julien Rey", role: "physio", pin: "8888", active: true },
      { id: "t-paul", name: "Paul Martin", role: "physio", pin: "4444", active: false }
    ];
    const patients = [
      { id: "p-1", sexe: "F", createdBy: "t-anne", nom: "Dupont", prenom: "Marie", naissance: "1958-04-12", telephone: "079 000 00 01", medecin: "Dr Vuilleumier" },
      { id: "p-2", sexe: "M", createdBy: "t-marc", nom: "Bernasconi", prenom: "Luca", naissance: "1971-11-03", telephone: "", medecin: "" },
      { id: "p-3", sexe: "F", createdBy: "t-anne", nom: "Nguyen", prenom: "Linh", naissance: "1990-06-21", telephone: "", medecin: "Dr Vuilleumier" },
      { id: "p-4", sexe: "M", createdBy: "t-anne", nom: "Morel", prenom: "Jacques", naissance: "1957-01-12", telephone: "", medecin: "" }
    ].concat(MORE_PATIENTS);
    // Ancien bilan fait par un physio qui a quitté le cabinet : son nom reste affiché.
    const b0 = emptyBilan("p-1", "t-paul");
    b0.date = todayISO(-400);
    b0.status = "termine";
    b0.diagnostic.text = "Lombalgie aiguë";
    b0.createdAt = b0.updatedAt = Date.now() - 400 * 864e5;
    const b1 = emptyBilan("p-1", "t-anne");
    b1.date = todayISO(-21);
    b1.seances = [todayISO(-21), todayISO(-14), todayISO(-7)];
    b1.status = "termine";
    b1.header = { info: "Retraitée, ancienne secrétaire · marche 30 min/jour · droitière · envoyée par Dr Vuilleumier", f1: "Lombaires", f2: "Hanche D", f3: "Mollet D", f4: "", admin: DEMO_ADMIN };
    b1.assurance = "maladie";
    b1.treat = { "03": { f: true }, "06": { x: true }, "15": { x: true, f: true }, "21": { x: true, f: true }, "24": { f: true } };
    b1.diagnostic.text = "Lombalgie chronique, raideur hanche droite";
    b1.anamnese.text = "Douleurs depuis 6 mois, travail assis, marche 30 min/jour";
    b1.checks = { vuPasFaire: true, vuDormir: true };
    b1.flex = {
      "01": { D: { d: "ok" }, G: { d: "ok" } },
      "03": { D: { d: "short", g: 2 }, G: { d: "short", g: 1 } },
      "06": { D: { d: "short", g: 3, N: true }, G: { d: "short", g: 2 } },
      "15": { D: { d: "short", g: 2 }, G: { d: "ok" } },
      "21": { D: { d: "short", g: 3 }, G: { d: "short", g: 2 } },
      "24": { D: { d: "short", g: 1 }, G: { d: "short", g: 1 } },
      "32": { D: { d: "long", g: 1 }, G: { d: "ok" } },
      "36": { D: { d: "ok", a: true }, G: { d: "ok" } }
    };
    b1.exercises = ["ex-psoas", "ex-piriforme", "ex-chat", "ex-mollet"];
    b1.fiches = ["fi-lombaire-1"];
    // Exemple de dessin : zone douloureuse lombaire (rouge) + irradiation dans la jambe droite (bleu).
    const ring = [];
    for (let i = 0; i <= 44; i++) ring.push([172 + Math.cos(i / 7) * 46, 425 + Math.sin(i / 7) * 34, 0.6]);
    const hatch = [];
    for (let k = 0; k < 5; k++) hatch.push({ c: "#DC2626", w: 2.6, p: [[140 + k * 14, 450, 0.5], [160 + k * 14, 400, 0.5]] });
    const leg = [];
    for (let i = 0; i <= 30; i++) leg.push([222 + Math.sin(i / 4) * 5, 470 + i * 9, 0.5 + (i % 5) / 20]);
    b1.ink.douleur = [{ c: "#DC2626", w: 3.4, p: ring }].concat(hatch, [
      { c: "#DC2626", w: 3.4, p: leg },
      { c: "#DC2626", w: 3.4, p: [[208, 725, 0.6], [222, 745, 0.6], [236, 725, 0.6]] }
    ]);
    b1.ink.mobilite = [{ c: "#111827", w: 3.4, p: [[250, 600, 0.6], [290, 640, 0.6]] }, { c: "#111827", w: 3.4, p: [[290, 600, 0.6], [250, 640, 0.6]] }];
    // Cabinet réaliste (données fictives) : patients partagés, plusieurs physios sur un même bilan,
    // de l'activité aujourd'hui et cette semaine. visits = [[jour, physio], …] (jour relatif à aujourd'hui).
    function mk(pid, by, day, o) {
      const b = emptyBilan(pid, by);
      b.date = todayISO(day);
      b.type = o.type || "Bilan initial";
      b.status = o.status || "termine";
      b.diagnostic.text = o.diag;
      b.header.f1 = o.f1 || "";
      b.header.f2 = o.f2 || "";
      b.flex = o.flex || {};
      b.exercises = o.ex || [];
      b.visits = (o.visits || []).map(([d, t]) => ({ date: todayISO(d), by: t }));
      return b;
    }
    b1.visits = [[-21, "t-anne"], [-14, "t-anne"], [-7, "t-sarah"], [-3, "t-anne"], [0, "t-anne"]].map(([d, t]) => ({ date: todayISO(d), by: t }));
    const b2 = mk("p-2", "t-marc", -3, {
      status: "brouillon",
      diag: "Épaule gauche douloureuse",
      f1: "Épaule G",
      flex: { "32": { D: { d: "ok" }, G: { d: "short", g: 2 } }, "33": { D: { d: "ok" }, G: { d: "short", g: 3 } } },
      ex: ["ex-pecto", "ex-pendule"]
    });
    const b3 = mk("p-3", "t-anne", -10, {
      diag: "Gonalgie droite",
      f1: "Genou D",
      flex: { "06": { D: { d: "short", g: 2 }, G: { d: "ok" } }, "08": { D: { d: "short", g: 1 }, G: { d: "ok" } } },
      ex: ["ex-ischio", "ex-quadri"],
      visits: [[-10, "t-anne"], [-3, "t-lucas"], [0, "t-lucas"]]
    });
    const b4 = mk("p-4", "t-daniel", -8, {
      diag: "Cervicalgie",
      f1: "Nuque",
      flex: { "29": { D: { d: "short", g: 2 }, G: { d: "short", g: 1 } }, "30": { D: { d: "short", g: 1 }, G: { d: "ok" } } },
      ex: ["ex-nuque", "ex-scalene"],
      visits: [[-8, "t-daniel"], [-4, "t-daniel"], [-1, "t-daniel"], [0, "t-marc"]]
    });
    // Dernier bilan il y a plus de 6 mois : apparaît dans « À surveiller ».
    const b5 = mk("p-5", "t-marc", -230, {
      diag: "Coxarthrose droite",
      f1: "Hanche D",
      flex: { "15": { D: { d: "short", g: 2 }, G: { d: "ok" } }, "21": { D: { d: "short", g: 2 }, G: { d: "short", g: 1 } } },
      ex: ["ex-piriforme", "ex-psoas"],
      visits: [[-230, "t-marc"], [-223, "t-marc"], [-216, "t-marc"]]
    });
    // Bilan commencé ce matin, pas encore terminé.
    const b6 = mk("p-6", "t-sarah", 0, {
      status: "brouillon",
      diag: "Tendinopathie du poignet droit",
      f1: "Poignet D",
      flex: { "46": { D: { d: "short", g: 2 }, G: { d: "ok" } } },
      ex: ["ex-poignet"]
    });
    const b7 = mk("p-7", "t-julien", -5, {
      diag: "Lombalgie après un effort",
      f1: "Lombaires",
      flex: { "24": { D: { d: "short", g: 2 }, G: { d: "short", g: 2 } }, "27": { D: { d: "short", g: 1 }, G: { d: "ok" } } },
      ex: ["ex-chat", "ex-rotation", "ex-pont"],
      visits: [[-5, "t-julien"], [-2, "t-julien"], [0, "t-sarah"]]
    });
    const b8a = mk("p-8", "t-claire", -30, {
      diag: "Gonarthrose bilatérale",
      f1: "Genou D",
      f2: "Genou G",
      flex: { "06": { D: { d: "short", g: 3 }, G: { d: "short", g: 2 } }, "08": { D: { d: "short", g: 2 }, G: { d: "short", g: 2 } } },
      ex: ["ex-quadri", "ex-ischio"],
      visits: [[-30, "t-claire"], [-23, "t-claire"], [-16, "t-anne"], [-9, "t-claire"], [-5, "t-anne"], [-2, "t-lucas"]]
    });
    const b8b = mk("p-8", "t-claire", 0, {
      type: "Bilan de suivi",
      diag: "Gonarthrose bilatérale, mieux à gauche",
      f1: "Genou D",
      flex: { "06": { D: { d: "short", g: 2 }, G: { d: "short", g: 1 } }, "08": { D: { d: "short", g: 1 }, G: { d: "ok" } } },
      ex: ["ex-quadri", "ex-ischio", "ex-pont"],
      visits: [[0, "t-claire"]]
    });
    b6.assurance = "maladie";
    b7.assurance = "laa";
    b8a.assurance = b8b.assurance = "maladie";
    const bilans = [b0, b1, b2, b3, b4, b5, b6, b7, b8a, b8b];
    bilans.forEach((b) => {
      b.seed = true; // bilan de démonstration : ses dates avancent chaque jour (voir plus bas)
      const v = (b.visits || []).sort((x, y) => (x.date < y.date ? -1 : 1));
      if (v.length) b.seances = v.map((x) => x.date);
      b.editors = [...new Set([b.therapistId].concat(v.map((x) => x.by)))];
      b.lastBy = v.length ? v[v.length - 1].by : b.therapistId;
      const last = v.length ? v[v.length - 1].date : b.date;
      b.createdAt = new Date(b.date + "T08:30").getTime();
      b.updatedAt = new Date(last + "T10:15").getTime();
    });
    // Exercices déjà montrés au patient (les autres apparaissent dans « exercices à montrer »).
    const exShown = {
      "p-1": { "ex-psoas": true, "ex-chat": true },
      "p-3": { "ex-ischio": true, "ex-quadri": true },
      "p-4": { "ex-nuque": true },
      "p-5": { "ex-piriforme": true, "ex-psoas": true },
      "p-7": { "ex-chat": true },
      "p-8": { "ex-quadri": true, "ex-ischio": true }
    };
    return { therapists, currentUserId: null, patients, bilans, exShown, demo: true, seedDay: todayISO() };
  }

  let state;
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? JSON.parse(raw) : null;
  } catch (e) {
    state = null;
  }
  const fresh = () => (SIM ? SIM.seed({ emptyBilan, todayISO }) : seed());
  // Simulation : régénérée chaque jour pour que « aujourd'hui » ait de l'activité.
  if (!state || !state.patients || (SIM && state.simDay !== todayISO())) state = fresh();
  // Démo : les dates des bilans de démonstration avancent avec les jours, pour que « aujourd'hui »
  // et « cette semaine » aient toujours de l'activité. Les bilans créés pendant la démo ne bougent pas.
  if (!SIM && state.seedDay && state.seedDay !== todayISO()) {
    const gap = Math.round((new Date(todayISO()) - new Date(state.seedDay)) / 864e5);
    const add = (iso) => {
      const d = new Date(iso + "T12:00");
      d.setDate(d.getDate() + gap);
      return d.toISOString().slice(0, 10);
    };
    (state.bilans || []).forEach((b) => {
      if (!b.seed) return;
      b.date = add(b.date);
      b.seances = (b.seances || []).map(add);
      (b.visits || []).forEach((v) => (v.date = add(v.date)));
      b.createdAt += gap * 864e5;
      b.updatedAt += gap * 864e5;
    });
    state.seedDay = todayISO();
  }
  // Physios qui suivent principalement chaque patient de démo (ajouté aussi aux démos déjà ouvertes).
  const DEMO_SUIVI = { "p-1": ["t-anne", "t-sarah"], "p-2": ["t-marc"], "p-3": ["t-anne", "t-lucas"], "p-4": ["t-daniel", "t-marc"], "p-5": ["t-marc"], "p-6": ["t-sarah"], "p-7": ["t-julien"], "p-8": ["t-claire", "t-anne"] };
  if (!SIM && state.demo) state.patients.forEach((p) => p.suivi === undefined && DEMO_SUIVI[p.id] && (p.suivi = DEMO_SUIVI[p.id].slice()));
  // Sauvegarde déjà ouverte : ajoute l'exemple « Admin » au bilan de démo de Marie (sauf si la case a déjà été touchée).
  (state.bilans || []).forEach((b) => b.seed && b.patientId === "p-1" && b.therapistId === "t-anne" && b.header && b.header.admin === undefined && (b.header.admin = DEMO_ADMIN));
  MORE_PATIENTS.forEach((p) => !state.patients.some((x) => x.id === p.id) && state.patients.push(Object.assign({}, p)));
  // Sexe des patients de démo (ancienne sauvegarde sans ce champ).
  const DEMO_SEXE = {"p-1": "F", "p-2": "M", "p-3": "F", "p-4": "M", "p-5": "F", "p-6": "F", "p-7": "M", "p-8": "F"};
  state.patients.forEach((p) => p.sexe === undefined && DEMO_SEXE[p.id] && (p.sexe = DEMO_SEXE[p.id]));
  // Prénom et nom partout : met à jour une ancienne sauvegarde où la Direction n'avait que le prénom.
  (state.therapists || []).forEach((t) => {
    if (t.id === "t-daniel" && t.name === "Daniel") t.name = "Daniel Griesser";
  });

  // Fiches A4 (01.01.2027) : ancienne sauvegarde sans ce champ ; le bilan de démo de Marie reçoit une fiche d'exemple.
  (state.bilans || []).forEach((b) => {
    if (b.fiches !== undefined) return;
    b.fiches = !SIM && state.demo && b.seed && b.patientId === "p-1" && b.therapistId === "t-anne" ? ["fi-lombaire-1"] : [];
  });

  let timer = null;
  const listeners = [];
  const Store = {
    get state() {
      return state;
    },
    uid,
    todayISO,
    emptyBilan,
    save() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          localStorage.setItem(KEY, JSON.stringify(state));
        } catch (e) {
          /* stockage indisponible : la démo continue en mémoire */
        }
        listeners.forEach((fn) => fn());
      }, 300);
    },
    onSaved(fn) {
      listeners.push(fn);
    },
    reset() {
      state = fresh();
      try {
        localStorage.removeItem(KEY);
      } catch (e) {}
    },
    me() {
      return state.therapists.find((t) => t.id === state.currentUserId);
    },
    // Personne active qui a ce code (ou null). « 0000 » = aperçu de l'espace patient (démonstration).
    byPin(pin) {
      if (pin === "0000") return { portal: true };
      const t = state.therapists.find((x) => x.active !== false && x.pin && x.pin === pin);
      return t ? { user: t } : null;
    },
    // Nouveau code à 4 chiffres, différent de tous les autres.
    newPin() {
      let pin;
      do pin = String(Math.floor(1000 + Math.random() * 9000));
      while (pin === "0000" || state.therapists.some((t) => t.pin === pin));
      return pin;
    },
    therapist(id) {
      return state.therapists.find((t) => t.id === id) || { name: "?" };
    },
    patient(id) {
      return state.patients.find((p) => p.id === id);
    },
    bilan(id) {
      return state.bilans.find((b) => b.id === id);
    },
    bilansOf(patientId) {
      return state.bilans
        .filter((b) => b.patientId === patientId)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
    }
  };
  window.Store = Store;
})();
