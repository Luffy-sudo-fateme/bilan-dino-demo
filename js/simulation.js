/*
 * Mode simulation : un cabinet de 20 physios, ~650 patients
 * C'est la version présentée par défaut (DINO_CONFIG.simulation). « ?demo » ouvre la petite démo à 3 physios,
 * « ?simulation » force la simulation.
 * partagés entre physios, plusieurs physios sur un même bilan, et une activité « en direct ».
 * Données 100 % fictives, gardées à part (clé de stockage séparée) : la démo habituelle n'est pas touchée.
 */
(function () {
  const CFG = window.DINO_CONFIG || {};
  const Q = location.search;
  if (!(/[?&]simulation\b/.test(Q) || (CFG.simulation && !/[?&]demo\b/.test(Q)))) return;
  const DEF = window.DINO_DEF;

  // Hasard reproductible : la même journée donne les mêmes données (même si le stockage est plein).
  function rng(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let R = rng(20261217);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const int = (a, b) => a + Math.floor(R() * (b - a + 1));
  const chance = (p) => R() < p;

  const PHYSIOS = [
    ["t-daniel", "Daniel Griesser", "direction", "1111"],
    ["t-anne", "Anne Rochat", "physio", "2222"],
    ["t-marc", "Marc Favre", "physio", "3333"],
    ["t-claire", "Claire Dubois", "direction", "5555"],
    ["t-lucas", "Lucas Perret"], ["t-sarah", "Sarah Monnier"], ["t-julien", "Julien Rey"],
    ["t-laura", "Laura Chappuis"], ["t-nicolas", "Nicolas Berset"], ["t-emilie", "Émilie Jaquet"],
    ["t-thomas", "Thomas Gerber"], ["t-camille", "Camille Rossier"], ["t-david", "David Pasche"],
    ["t-lea", "Léa Cuendet"], ["t-mathieu", "Mathieu Vuille"], ["t-chloe", "Chloé Bovet"],
    ["t-antoine", "Antoine Mettraux"], ["t-ines", "Inès Ferreira"], ["t-yann", "Yann Corboz"],
    ["t-noemie", "Noémie Pilet"]
  ];
  const NOMS = "Aebischer Bader Baud Berthoud Blanc Bonvin Bourquin Brunner Buchs Cachin Carrard Chevalley Clerc Cottier Crausaz Dufour Duc Favre Fivaz Fontana Gaillard Gilliéron Girard Golay Guex Haldimann Henchoz Humbert Jaccard Jordan Kohler Lambert Lehmann Longchamp Maillard Marchand Martin Mauron Meylan Michaud Monod Moret Morel Muller Nicod Oberson Pache Perrin Piguet Pittet Python Rapin Reymond Richard Rochat Roulet Rossi Ruffieux Sauthier Schmid Simon Steiner Tâche Thévoz Tissot Vauthey Vonlanthen Wenger Zbinden Zurcher Ferreira Silva Santos Rodrigues Gomes Bianchi Ricci Morina Krasniqi Nguyen Diallo".split(" ");
  const PRENOMS_F = "Marie Anne Sophie Isabelle Nathalie Christine Sandra Valérie Céline Laura Julie Sarah Emma Léa Chloé Manon Odette Monique Jacqueline Françoise Josiane Ana Fatima Linh Elena Martina Aurélie Mélanie Patricia Carole".split(" ");
  const PRENOMS_M = "Jean Pierre Michel Daniel Philippe Christian Laurent Olivier Nicolas David Thomas Lucas Julien Kevin Luca Noah Gabriel Jacques André Bernard Claude Marco Pedro Ahmed Arben Stéphane Patrick Alain Yves Fabien".split(" ");
  const MEDECINS = ["Dr Vuilleumier", "Dre Martinet", "Dr Bovay", "Dre Kessler", "Dr Rouiller", "Dre Amstutz", "Dr Pellet", ""];
  const DIAG = {
    pied: ["Entorse cheville droite", "Fasciite plantaire gauche", "Tendinopathie d'Achille"],
    genou: ["Gonalgie droite", "Suite de LCA gauche", "Syndrome fémoro-patellaire", "Gonarthrose bilatérale"],
    hanche: ["Coxalgie gauche", "Suite de PTH droite", "Pubalgie", "Syndrome du piriforme"],
    dos: ["Lombalgie chronique", "Lombosciatalgie droite", "Hernie discale L5-S1", "Dorsalgie"],
    nuque: ["Cervicalgie", "Suite de coup du lapin", "Céphalées de tension"],
    epaule: ["Épaule gelée gauche", "Tendinopathie de la coiffe", "Conflit sous-acromial droit"],
    main: ["Rhizarthrose du pouce", "Suite de fracture du poignet", "Canal carpien droit"]
  };
  const REGIONS = Object.keys(DIAG);
  const exOfRegion = (r) => DEF.exercises.filter((e) => e.region === r && !/^ex-t/.test(e.id)).map((e) => e.id);

  const iso = (d) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const dayISO = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  const weekday = (s) => {
    const g = new Date(s + "T12:00:00").getDay();
    return g !== 0 && g !== 6;
  };
  const nextWorkday = (n) => {
    while (!weekday(dayISO(n))) n++;
    return n;
  };

  function flexFor(region) {
    const f = {};
    const tests = DEF.flex.filter((t) => t.region === region || chance(0.08));
    tests.slice(0, int(5, 14)).forEach((t) => {
      const side = () => (chance(0.55) ? { d: "ok" } : chance(0.75) ? { d: "short", g: int(1, 3) } : { d: "long", g: int(1, 2) });
      f[t.n] = { D: side(), G: side() };
    });
    return f;
  }

  function seed(tools) {
    R = rng(20261217);
    const today = tools.todayISO();
    const therapists = PHYSIOS.map(([id, name, role, pin], i) => ({ id, name, role: role || "physio", pin: pin || String(6000 + i * 37), active: true }));
    therapists.push({ id: "t-paul", name: "Paul Martin", role: "physio", pin: "4444", active: false });
    const team = therapists.filter((t) => t.active);
    // Certains physios travaillent à temps partiel : moins de patients.
    const weight = team.map((t, i) => (i === 0 ? 0.6 : [1, 1, 0.8, 0.5, 1.2][i % 5]));
    const W = weight.reduce((a, b) => a + b, 0);
    const lead = () => {
      let x = R() * W;
      for (let i = 0; i < team.length; i++) if ((x -= weight[i]) <= 0) return team[i].id;
      return team[1].id;
    };
    const patients = [];
    for (let i = 1; i <= 650; i++) {
      const F = chance(0.55);
      const y = int(1936, 2006);
      patients.push({
        id: "s-" + i,
        sexe: F ? "F" : "M",
        createdBy: "",
        nom: pick(NOMS),
        prenom: pick(F ? PRENOMS_F : PRENOMS_M),
        naissance: `${y}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`,
        telephone: "",
        medecin: pick(MEDECINS)
      });
    }
    const bilans = [];
    const exShown = {};
    let n = 0;
    patients.forEach((p) => {
      const owner = lead();
      p.createdBy = owner;
      // Un ou deux collègues qui voient aussi ce patient (remplacements, vacances).
      const mates = [owner, lead(), lead()];
      // Premier bilan dans les ~6 derniers mois ; quelques anciens patients pas revus depuis longtemps.
      let start = chance(0.06) ? -int(190, 400) : -int(0, 180);
      const count = start < -120 ? int(1, 3) : int(1, 2);
      for (let k = 0; k < count && start <= 0; k++) {
        const d0 = nextWorkday(start);
        if (d0 > 0) break;
        const region = pick(REGIONS);
        const by0 = k === 0 ? owner : pick(mates);
        const b = tools.emptyBilan(p.id, by0);
        b.id = "b-s" + ++n;
        b.date = dayISO(d0);
        b.type = k === 0 ? "Bilan initial" : "Bilan de suivi";
        b.assurance = chance(0.8) ? "maladie" : "accident";
        b.diagnostic.text = pick(DIAG[region]);
        b.header.f1 = region;
        b.flex = flexFor(region);
        const exs = exOfRegion(region);
        b.exercises = exs.filter(() => chance(0.6)).slice(0, 4);
        // Visites de ce bilan : le physio principal, parfois un collègue.
        const visits = [];
        let d = d0;
        // Une série de séances (ordonnance : souvent 9), une à deux par semaine ; chaque séance = une visite notée.
        const nv = chance(0.15) ? int(1, 4) : int(6, 9);
        for (let v = 0; v < nv && d <= 0; v++) {
          d = nextWorkday(d);
          if (d > 0) break;
          visits.push({ date: dayISO(d), by: v === 0 ? by0 : chance(0.75) ? by0 : pick(mates) });
          d += int(3, 8);
        }
        b.visits = visits;
        b.seances = visits.map((x) => x.date);
        b.editors = [...new Set([by0].concat(visits.map((x) => x.by)))];
        const last = visits.length ? visits[visits.length - 1].date : b.date;
        const age = Math.round((new Date(today) - new Date(last)) / 864e5);
        // Brouillon = bilan commencé ces 3 derniers jours et pas encore terminé (pas de date notée),
        // plus quelques rares brouillons oubliés.
        const startAge = Math.round((new Date(today) - new Date(b.date)) / 864e5);
        const draft = (startAge <= 3 && chance(0.35)) || chance(0.006);
        b.status = draft ? "brouillon" : "termine";
        if (draft) {
          b.visits = [];
          visits.length = 0;
        }
        b.createdAt = new Date(b.date + "T08:00:00").getTime();
        b.updatedAt = new Date(last + "T" + String(int(8, 18)).padStart(2, "0") + ":00:00").getTime();
        // Exercices montrés au patient : presque tous pour les anciens bilans, environ la moitié pour les récents.
        const m = (exShown[p.id] = exShown[p.id] || {});
        b.exercises.forEach((id) => (m[id] = chance(age > 14 ? 0.97 : 0.75)));
        bilans.push(b);
        start = start < -185 ? 1 : d + int(20, 90);
      }
    });
    // Les deux dernières semaines : une journée réaliste par physio (5 à 9 séances, moins à temps partiel),
    // aujourd'hui à moitié (la journée est en cours). Parfois sur le patient d'un collègue.
    team.forEach((t, i) => {
      for (let d = -13; d <= 0; d++) {
        const day = dayISO(d);
        if (!weekday(day)) continue;
        let target = Math.round(int(5, 9) * weight[i]);
        if (d === 0) target = Math.round(target * 0.55);
        const has = (b) => b.visits.some((v) => v.date === day);
        let done = bilans.reduce((s, b) => s + b.visits.filter((v) => v.date === day && v.by === t.id).length, 0);
        const own = bilans.filter((b) => b.status === "termine" && b.date <= day && b.visits.length < 12 && (b.therapistId === t.id || b.editors.includes(t.id)) && !has(b));
        const other = bilans.filter((b) => b.status === "termine" && b.date <= day && b.date >= dayISO(d - 60) && !has(b));
        while (done < target) {
          const b = own.length && chance(0.85) ? own.splice(Math.floor(R() * own.length), 1)[0] : pick(other);
          if (!b || has(b)) break;
          b.visits.push({ date: day, by: t.id });
          if (!b.editors.includes(t.id)) b.editors.push(t.id);
          done++;
        }
      }
    });
    bilans.forEach((b) => {
      b.visits.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
      b.seances = b.visits.map((x) => x.date);
      b.lastBy = b.visits.length ? b.visits[b.visits.length - 1].by : b.therapistId;
      const last = b.visits.length ? b.visits[b.visits.length - 1].date : b.date;
      b.updatedAt = Math.max(b.updatedAt, new Date(last + "T" + String(int(8, 18)).padStart(2, "0") + ":00:00").getTime());
    });
    return { therapists, currentUserId: null, patients, bilans, exShown, demo: true, simulation: true, simDay: today };
  }

  /* ---------- Activité en direct ---------- */
  const LIVE = { on: true, timer: null, last: "La simulation démarre…", count: 0 };
  function nameOf(S, id) {
    return S.therapist(id).name;
  }
  function patientLabel(S, pid) {
    const p = S.patient(pid);
    return p ? `${p.nom.toUpperCase()} ${p.prenom.charAt(0)}.` : "";
  }
  function step() {
    const S = window.Store;
    const A = window.DINO_APP;
    if (!S || !A || !S.state.simulation) return;
    const st = S.state;
    const today = S.todayISO();
    const busy = A.bilanId(); // on ne touche jamais le bilan ouvert à l'écran
    // Journée réaliste : au plus 10 séances et 2 nouveaux bilans par physio et par jour.
    const visitsToday = (id) => st.bilans.reduce((s, b) => s + (b.visits || []).filter((v) => v.date === today && v.by === id).length, 0);
    const newToday = (id) => st.bilans.filter((b) => b.therapistId === id && b.date === today).length;
    const team = st.therapists.filter((t) => t.active !== false && visitsToday(t.id) < 10);
    if (!team.length) {
      LIVE.last = "Journée terminée : tous les physios ont fait leurs séances. Revenez demain ou touchez « Recommencer ».";
      LIVE.on = false;
      return paint();
    }
    const by = pick(team).id;
    const open = st.bilans.filter((b) => b.id !== busy);
    const drafts = open.filter((b) => b.status === "brouillon");
    const r = R();
    let msg = "";
    if (r < 0.35) {
      // Un physio note une visite sur un bilan en cours (parfois celui d'un collègue).
      const pool = open.filter((b) => b.visits && b.visits.length && b.visits[b.visits.length - 1].date >= dayISO(-30));
      const b = pick(pool);
      if (b && !b.visits.some((v) => v.date === today && v.by === by)) {
        b.visits.push({ date: today, by });
        if (!b.editors.includes(by)) b.editors.push(by);
        b.updatedAt = Date.now();
        b.lastBy = by;
        msg = `${nameOf(S, by)} a noté une visite · ${patientLabel(S, b.patientId)}`;
      }
    } else if (r < 0.55 && newToday(by) < 2) {
      // Nouveau bilan (brouillon) pour un patient existant ou nouveau.
      const p = pick(st.patients);
      const region = pick(REGIONS);
      const b = S.emptyBilan(p.id, by);
      b.type = S.bilansOf(p.id).length ? "Bilan de suivi" : "Bilan initial";
      b.diagnostic.text = pick(DIAG[region]);
      b.header.f1 = region;
      b.flex = flexFor(region);
      b.exercises = exOfRegion(region).slice(0, int(1, 3));
      b.visits = [];
      b.lastBy = by;
      st.bilans.push(b);
      msg = `${nameOf(S, by)} a commencé un bilan · ${patientLabel(S, p.id)}`;
    } else if (r < 0.8 && drafts.length) {
      // Un brouillon est terminé : la date et le nom s'ajoutent.
      const b = pick(drafts);
      const who = chance(0.7) && visitsToday(b.therapistId) < 10 ? b.therapistId : by;
      b.status = "termine";
      if (!b.visits.some((v) => v.date === today && v.by === who)) b.visits.push({ date: today, by: who });
      if (!b.editors.includes(who)) b.editors.push(who);
      b.updatedAt = Date.now();
      b.lastBy = who;
      msg = `${nameOf(S, who)} a terminé le bilan · ${patientLabel(S, b.patientId)}`;
    } else {
      // Un exercice est montré au patient.
      const cand = [];
      st.bilans.forEach((b) => b.exercises.forEach((id) => !(((st.exShown || {})[b.patientId] || {})[id]) && cand.push([b, id])));
      const c = pick(cand);
      if (c) {
        const m = ((st.exShown = st.exShown || {})[c[0].patientId] = st.exShown[c[0].patientId] || {});
        m[c[1]] = true;
        const ex = DEF.exercises.find((e) => e.id === c[1]);
        msg = `${nameOf(S, by)} a montré « ${ex ? ex.title : "un exercice"} » · ${patientLabel(S, c[0].patientId)}`;
      }
    }
    if (!msg) return;
    LIVE.count++;
    const t = new Date();
    LIVE.last = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")} — ${msg}`;
    S.save();
    if (["kpi", "hub", "physios", "physio"].includes(A.view())) A.refresh();
    paint();
  }
  function paint() {
    const S = window.Store;
    let bar = document.getElementById("sim-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "sim-bar";
      bar.setAttribute("role", "status");
      document.body.appendChild(bar);
      bar.addEventListener("click", (e) => {
        const a = e.target.closest("[data-sim]");
        if (!a) return;
        if (a.dataset.sim === "pause") {
          LIVE.on = !LIVE.on;
          paint();
        } else if (a.dataset.sim === "restart") {
          S.reset();
          location.reload();
        } else if (a.dataset.sim === "quit") {
          location.href = location.pathname + (CFG.simulation ? "?demo" : "");
        }
      });
    }
    const st = S.state;
    const nPh = st.therapists.filter((t) => t.active !== false).length;
    bar.className = LIVE.on ? "on" : "";
    bar.innerHTML = `
      <span class="sim-dot" aria-hidden="true"></span>
      <div class="sim-txt"><b>Simulation ${LIVE.on ? "en direct" : "en pause"}</b> · ${nPh} physios · ${st.patients.length} patients · ${st.bilans.length} bilans
        <small>${LIVE.last}</small></div>
      <button class="btn small" data-sim="pause">${LIVE.on ? "Pause" : "Reprendre"}</button>
      <button class="btn small" data-sim="restart">Recommencer</button>
      <button class="btn small" data-sim="quit">Petite démo</button>`;
  }
  function start() {
    paint();
    LIVE.timer = setInterval(() => LIVE.on && step(), 3500);
  }

  window.DINO_SIM = { seed, start, key: "dino-bilan-sim-v1" };
  window.addEventListener("load", () => setTimeout(start, 300));
})();
