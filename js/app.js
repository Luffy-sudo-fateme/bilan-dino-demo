/*
 * Prototype « Bilan DINO » — interface iPad pour physiothérapeutes.
 * Vanilla JS, aucune dépendance, aucun build : ouvrir index.html suffit.
 * Écrans : Patients → Patient → Bilan (+ aperçu impression), Direction, Portail patient.
 */
(function () {
  const DEF = window.DINO_DEF;
  const S = window.Store;
  const Ink = window.Ink;
  const app = document.getElementById("app");
  // Configuration de la démo publique (définie dans la page qui charge le prototype).
  try {
    if (/[?&]reset\b/.test(location.search)) {
      const q = location.search.replace(/[?&]reset\b/, "").replace(/^&/, "?");
      history.replaceState(null, "", location.pathname + (q && q !== "?" ? (q[0] === "?" ? q : "?" + q) : ""));
    }
  } catch (e) {}
  const CFG = Object.assign({ publicDemo: false, feedbackUrl: "", device: "ipad", noPrint: false }, window.DINO_CONFIG || {});
  const overlay = document.getElementById("overlay");


  /* ---------- Icônes au trait (style Lucide, licence ISC) : toujours accompagnées d'un libellé ---------- */
  const ICON_PATHS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><path d="M12 18v4"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    expand: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',
    eraser: '<path d="m7 21-4.3-4.3a2.4 2.4 0 0 1 0-3.4l9.6-9.6a2.4 2.4 0 0 1 3.4 0l5.6 5.6a2.4 2.4 0 0 1 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    play: '<path d="M7 4v16l13-8Z" fill="currentColor" stroke="none"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
    chart: '<path d="M3 3v18h18"/><path d="M8 17v-4"/><path d="M13 17V8"/><path d="M18 17v-7"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'
  };
  const ic = (name, cls = "") =>
    `<svg class="ic ${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[name]}</svg>`;

  /* ---------- Préférences d'affichage (confort visuel) ---------- */
  const PREF_KEY = "dino-proto-prefs";
  let prefs = { fs: 2, autoNext: true, fingerDraws: false };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || "{}"));
  } catch (e) {}
  function savePrefs() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }
  function applyPrefs() {
    // Taille du texte unique (le réglage A A A a été retiré : la taille « grand » convient à tous).
    prefs.fs = 2;
    document.documentElement.dataset.fs = prefs.fs;
    Ink.fingerDraws = prefs.fingerDraws;
    document.body.classList.toggle("finger-draws", prefs.fingerDraws);
  }
  applyPrefs();

  /* ---------- Utilitaires ---------- */
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (iso) => (iso ? iso.split("-").reverse().join(".") : "");
  // « née » / « né » selon le sexe, « né(e) » s'il n'est pas saisi.
  const neLe = (p) => (p.sexe === "F" ? "née" : p.sexe === "M" ? "né" : "né(e)");
  const SEXES = { F: "Femme", M: "Homme" };
  // Cases Femme / Homme (une seule cochée ; toucher à nouveau décoche).
  const sexeHTML = (cur) => `<div class="span2 sexe-pick" role="group" aria-label="Sexe"><span class="sexe-t">Sexe</span>${Object.keys(SEXES)
    .map((k) => `<button type="button" class="check ${cur === k ? "on" : ""}" data-sexe="${k}" aria-pressed="${cur === k}"><span class="box-tick" aria-hidden="true">${cur === k ? "✓" : ""}</span>${SEXES[k]}</button>`)
    .join("")}</div>`;
  function bindSexe(el) {
    $$("[data-sexe]", el).forEach(
      (btn) =>
        (btn.onclick = () => {
          const on = !btn.classList.contains("on");
          $$("[data-sexe]", el).forEach((x) => {
            x.classList.remove("on");
            x.setAttribute("aria-pressed", "false");
            x.querySelector(".box-tick").textContent = "";
          });
          if (on) {
            btn.classList.add("on");
            btn.setAttribute("aria-pressed", "true");
            btn.querySelector(".box-tick").textContent = "✓";
          }
        })
    );
  }
  const sexeOf = (el) => ($("[data-sexe].on", el) || { dataset: {} }).dataset.sexe || "";

  function age(iso) {
    if (!iso) return "";
    const b = new Date(iso), n = new Date();
    let a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return a;
  }
  const fullName = (p) => (p ? `${p.prenom} ${p.nom}` : "");
  // Recherche tolérante : sans accents ni majuscules, nom et prénom dans n'importe quel ordre.
  // « 1 bilan », « 4 bilans » : pas de parenthèses (17.12.2026)
  const plur = (n, one, many) => (n ? `${n} ${n > 1 ? many : one}` : `Aucun ${one}`);
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  // Une date de naissance écrite « 12.1.57 », « 12.01.1957 », « 12/1/57 » ou « 12 1 57 ».
  function parseDateQuery(q) {
    const m = q.match(/^(\d{1,2})[.\/ -]+(\d{1,2})(?:[.\/ -]+(\d{2}|\d{4}))?$/);
    if (!m) return null;
    let y = m[3] || "";
    if (y.length === 2) y = (+y > new Date().getFullYear() % 100 ? "19" : "20") + y;
    return { d: +m[1], m: +m[2], y: y ? +y : null };
  }
  function matchPatient(p, q) {
    q = q.trim();
    if (!q) return true;
    // « Dupont 12.1.58 » : on sépare le nom et la date.
    const dateMatch = q.match(/(\d{1,2}[.\/ -]+\d{1,2}(?:[.\/ -]+\d{2,4})?)\s*$/);
    let textPart = q, datePart = null;
    if (dateMatch) {
      datePart = parseDateQuery(dateMatch[1].trim());
      if (datePart) textPart = q.slice(0, dateMatch.index).trim();
    }
    if (datePart) {
      if (!p.naissance) return false;
      const [y, mo, d] = p.naissance.split("-").map(Number);
      if (!(d === datePart.d && mo === datePart.m && (!datePart.y || y === datePart.y))) return false;
    }
    if (!textPart) return true;
    const hay = norm(`${p.nom} ${p.prenom} ${fmt(p.naissance)}`);
    return norm(textPart).split(/\s+/).every((w) => hay.includes(w));
  }
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---------- Feuilles modales (remplacent confirm()/prompt()) ---------- */
  function openSheet(html, cls) {
    overlay.innerHTML = `<div class="sheet ${cls || ""}" role="dialog" aria-modal="true">${html}</div>`;
    overlay.hidden = false;
    overlay.onclick = (e) => {
      if (e.target === overlay) closeSheet();
    };
    return overlay.firstElementChild;
  }
  function closeSheet() {
    overlay.hidden = true;
    overlay.innerHTML = "";
  }
  function confirmSheet(title, text, okLabel, onOk, danger) {
    const el = openSheet(`
      <h2>${esc(title)}</h2>
      <p class="lead">${esc(text)}</p>
      <div class="sheet-actions">
        <button class="btn big ghost" data-act="no">Annuler</button>
        <button class="btn big ${danger ? "danger" : "primary"}" data-act="ok">${esc(okLabel)}</button>
      </div>`);
    $("[data-act=no]", el).onclick = closeSheet;
    $("[data-act=ok]", el).onclick = () => {
      closeSheet();
      onOk();
    };
  }
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  /* ---------- Navigation ---------- */
  let route = { view: "home" };
  // Pour le mode simulation (js/simulation.js) : savoir quel écran est affiché et le rafraîchir.
  window.DINO_APP = {
    view: () => (S.state.currentUserId ? route.view : "lock"),
    bilanId: () => (route.view === "bilan" ? route.bilanId : null),
    refresh: () => render()
  };
  function go(view, params) {
    // Nouveau bilan ouvert : l'onglet Exercices repart replié, sans recherche.
    if (view === "bilan" && (params || {}).bilanId !== route.bilanId) (exOpen = undefined), (exQuery = "");
    route = Object.assign({ view }, params || {});
    closeSheet();
    window.scrollTo(0, 0);
    render();
  }
  function render() {
    // iPad partagé : tant que personne n'a tapé son code, on affiche le clavier.
    if (!S.state.currentUserId) {
      document.body.dataset.view = "lock";
      return renderLock();
    }
    if (S.state.currentUserId === "portal") {
      document.body.dataset.view = "portal";
      return renderPortal();
    }
    document.body.dataset.view = route.view;
    ({
      home: renderHome,
      hub: renderHub,
      physios: renderPhysios,
      physio: renderPhysio,
      kpi: renderKpi,
      patient: renderPatient,
      bilan: renderBilan,
      direction: renderHub,
      portal: renderPortal
    }[route.view] || renderHome)();
  }

  /* ---------- Barre d'en-tête commune ---------- */
  function brandBar(right) {
    const me = S.me();
    return `
      <header class="appbar">
        <button class="brand" id="btn-home" aria-label="Accueil"><img src="assets/dino-logo.png" alt="DINO" /><span><small>Bilans</small></span></button>
        ${navHTML()}
        <div class="appbar-right">
          ${right || ""}
          ${CFG.feedbackUrl ? `<a class="btn feedback" href="${esc(CFG.feedbackUrl)}" target="_blank" rel="noopener">Donner mon avis</a>` : ""}
          <button class="btn big primary" id="btn-done">${ic("logout")} Déconnexion</button>
        </div>
      </header>`;
  }
  // Onglets toujours visibles : on passe d'une partie à l'autre sans revenir à l'accueil.
  // « Activité » (vue d'ensemble du cabinet) est réservée à la Direction.
  function navTabs() {
    const tabs = [
      { id: "patients", label: "Patients", views: ["home", "patient"] },
      { id: "physios", label: "Physios", views: ["physios", "physio"] }
    ];
    if (canSeeAll()) tabs.push({ id: "kpi", label: "Activité", views: ["kpi"] });
    return tabs;
  }
  function navHTML() {
    const onHub = route.view === "hub" || (route.view === "home" && canSeeAll() && !route.list);
    return `<nav class="topnav" aria-label="Parties de l'application">${navTabs()
      .map((t) => {
        const on = !onHub && t.views.includes(route.view);
        return `<button class="topnav-tab ${on ? "on" : ""}" data-nav="${t.id}" ${on ? 'aria-current="page"' : ""}>${t.label}</button>`;
      })
      .join("")}</nav>`;
  }
  function bindBrandBar() {
    $$("[data-nav]").forEach(
      (b) =>
        (b.onclick = () => {
          const id = b.dataset.nav;
          if (id === "patients") go("home", canSeeAll() ? { list: true } : {});
          else go(id);
        })
    );
    const home = $("#btn-home");
    if (home) home.onclick = () => go(canSeeAll() ? "hub" : "home");
    const b = $("#btn-done");
    if (b) b.onclick = lock;
  }
  const homeParams = () => (S.me() && S.me().role === "direction" ? { list: true } : {});

  /* ---------- iPad partagé : code personnel, verrouillage, « Bonjour » ----------
   * Chaque personne tape son code à 4 chiffres. L'iPad revient au clavier quand elle touche
   * « Déconnexion », ou tout seul après quelques minutes sans activité. */
  const AUTO_LOCK_MS = 5 * 60 * 1000;
  // Connexion : on touche son nom. Les physios entrent directement ;
  // la Direction (qui voit tout le cabinet) tape en plus son code à 4 chiffres.
  let pickedId = null;
  function enterAs(user) {
    lastActivity = Date.now();
    S.state.currentUserId = user.id;
    rememberUser(user.id);
    S.save();
    go(user.role === "direction" ? "hub" : "home");
    showWelcome(user.role);
  }
  let lastActivity = Date.now();
  function lock() {
    pickedId = null;
    S.state.currentUserId = null;
    S.save();
    closeSheet();
    route = { view: "home" };
    window.scrollTo(0, 0);
    render();
  }
  ["pointerdown", "keydown"].forEach((ev) =>
    document.addEventListener(ev, () => {
      lastActivity = Date.now();
    }, true)
  );
  setInterval(() => {
    if (S.state.currentUserId && Date.now() - lastActivity > AUTO_LOCK_MS) {
      lock();
      toast("iPad verrouillé après quelques minutes sans activité");
    }
  }, 15000);

  const firstName = (t) => t.name.split(" ")[0];
  // Case « Date » : les visites de CE bilan (plusieurs physios peuvent y travailler).
  // Une ligne « date + physio » s'ajoute quand le physio touche « Terminer » ;
  // on peut aussi ajouter un physio et sa date à la main (« + Ajouter un physio »).
  const whoOf = (b) => (b.editors || [b.therapistId]).map((id) => S.therapist(id).name).join(" · ");
  function visitsOf(b) {
    if (!b.visits) b.visits = b.status === "termine" ? [{ date: b.date, by: b.therapistId }] : [];
    return b.visits.slice().sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  }
  const hasVisit = (b, date, by) => visitsOf(b).some((v) => v.date === date && v.by === by);
  function addVisit(b, date, by) {
    visitsOf(b);
    if (!hasVisit(b, date, by)) b.visits.push({ date, by });
  }
  function visitsHTML(b) {
    const list = visitsOf(b);
    return `${
      list.length
        ? `<ol class="visits">${list.map((v) => `<li><span class="v-date">${fmt(v.date)}</span><span class="v-who">${esc(S.therapist(v.by).name)}</span></li>`).join("")}</ol>`
        : `<p class="v-empty">Pas encore de visite notée. La date et votre nom s'ajoutent quand vous touchez « Terminer ».</p>`
    }
      <button class="btn small v-add" id="btn-add-visit">+ Ajouter un physio</button>`;
  }

  // Les dernières personnes connectées sur cet iPad (en haut de la page de connexion).
  function rememberUser(id) {
    const r = (S.state.recentUsers || []).filter((x) => x !== id);
    S.state.recentUsers = [id].concat(r).slice(0, 4);
  }
  let pickLetter = null;
  const initial = (t) => norm(t.name).charAt(0).toUpperCase();
  // Fiche patient (liste) : quand le dossier a été modifié pour la dernière fois, et par qui.
  const isoOf = (ms) => {
    const d = new Date(ms);
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  function lastChange(pid) {
    let best = null;
    S.bilansOf(pid).forEach((b) => {
      const v = visitsOf(b);
      const lastV = v[v.length - 1];
      const at = Math.max(b.updatedAt || 0, lastV ? new Date(lastV.date + "T12:00:00").getTime() : 0);
      const by = b.lastBy || (lastV ? lastV.by : b.therapistId);
      if (!best || at > best.at) best = { at, by, iso: b.updatedAt >= at ? isoOf(b.updatedAt) : lastV.date };
    });
    return best;
  }
  function lastChangeHTML(pid) {
    const c = lastChange(pid);
    if (!c) return `<span class="pc-last"><span class="muted">Aucun bilan</span></span>`;
    const today = S.todayISO();
    const dd = daysBetween(c.iso, today);
    const when = dd === 0 ? "aujourd'hui" : dd === 1 ? "hier" : `le ${fmt(c.iso)}`;
    const who = S.me() && c.by === S.me().id ? "vous" : S.therapist(c.by).name;
    return `<span class="pc-last"><span>Modifié <b>${when}</b></span><span class="pc-by">par ${esc(who)}</span></span>`;
  }
  function renderPickName() {
    const everyone = S.state.therapists
      .filter((t) => t.active !== false)
      .sort((a, b) => a.name.localeCompare(b.name));
    // Dès 5 personnes : « Dernières personnes sur cet iPad » + lettres A–Z pour trouver son nom vite.
    const many = everyone.length > 4;
    const recent = many ? (S.state.recentUsers || []).map((id) => everyone.find((t) => t.id === id)).filter(Boolean) : [];
    const letters = [...new Set(everyone.map(initial))].sort();
    if (pickLetter && !letters.includes(pickLetter)) pickLetter = null;
    const people = many && pickLetter ? everyone.filter((t) => initial(t) === pickLetter) : everyone;
    app.innerHTML = `
      <main class="lock">
        <div class="lock-card pick-card">
          <img class="login-logo" src="assets/dino-logo.png" alt="DINO" /><p class="lock-brand">Cabinet Dino · Bilan de physiothérapie</p>
          <h1>Qui êtes-vous ?</h1>
          ${
            recent.length
              ? `<p class="pick-label">Dernières personnes sur cet iPad</p>
          <div class="pick-grid pick-recent">${recent.map((t) => `<button class="pick" data-pick-user="${t.id}"><span>${esc(t.name)}</span></button>`).join("")}</div>`
              : ""
          }
          ${
            many
              ? `<p class="pick-label">${recent.length ? "Ou cherchez votre prénom" : "Touchez la première lettre de votre prénom"}</p>
          <div class="pick-letters" role="group" aria-label="Première lettre du prénom">
            <button class="${pickLetter ? "" : "on"}" data-letter="" aria-pressed="${!pickLetter}">Tous</button>
            ${letters.map((l) => `<button class="${pickLetter === l ? "on" : ""}" data-letter="${l}" aria-pressed="${pickLetter === l}">${l}</button>`).join("")}
          </div>`
              : ""
          }
          <div class="pick-grid">
            ${people
              .map(
                (t) => `<button class="pick" data-pick-user="${t.id}"><span>${esc(t.name)}</span></button>`
              )
              .join("")}
          </div>
        </div>
      </main>`;
    $$("[data-letter]").forEach((b) => (b.onclick = () => ((pickLetter = b.dataset.letter || null), renderPickName())));
    $$("[data-pick-user]").forEach(
      (b) =>
        (b.onclick = () => {
          pickLetter = null;
          const t = S.therapist(b.dataset.pickUser);
          if (t.role !== "direction") return enterAs(t);
          pickedId = t.id;
          renderLock();
        })
    );
  }

  function renderLock() {
    if (!pickedId) return renderPickName();
    const picked = S.therapist(pickedId);
    let code = "";
    app.innerHTML = `
      <main class="lock">
        <div class="lock-card">
          <img class="login-logo" src="assets/dino-logo.png" alt="DINO" /><p class="lock-brand">Cabinet Dino · Bilan de physiothérapie</p>
          ${picked ? `<p class="pick-who">${esc(picked.name)}</p>` : ""}
          <h1>Tapez votre code</h1>
          <div class="pin-dots" aria-live="polite" aria-label="Chiffres tapés">${"<i></i>".repeat(4)}</div>
          <p class="login-err" id="pin-err" role="alert"></p>
          <div class="keypad">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="key" data-key="${n}">${n}</button>`).join("")}
            <button class="key key-del" data-key="del" aria-label="Effacer le dernier chiffre">Effacer</button>
            <button class="key" data-key="0">0</button>
            <span></span>
          </div>
          ${picked ? `<button class="btn big" id="btn-not-me">${ic("back")}Retour à la liste</button>` : ""}
        </div>
      </main>`;
    const notMe = $("#btn-not-me");
    if (notMe)
      notMe.onclick = () => {
        pickedId = null;
        document.removeEventListener("keydown", onKey);
        renderLock();
      };
    const dots = $$(".pin-dots i");
    const show = () => dots.forEach((d, i) => d.classList.toggle("on", i < code.length));
    const press = (k) => {
      $("#pin-err").textContent = "";
      if (k === "del") code = code.slice(0, -1);
      else if (code.length < 4) code += k;
      show();
      if (code.length < 4) return;
      let acc = S.byPin(code);
      // Le code doit être celui de la personne choisie (0000 = aperçu de l'espace patient).
      if (acc && acc.user && acc.user.id !== picked.id) acc = null;
      if (!acc) {
        code = "";
        show();
        $("#pin-err").textContent = "Code incorrect. Réessayez.";
        return;
      }
      document.removeEventListener("keydown", onKey);
      lastActivity = Date.now();
      route = { view: "home" };
      if (acc.portal) {
        S.state.currentUserId = "portal";
        S.save();
        return go("portal", { patientId: "p-1" });
      }
      S.state.currentUserId = acc.user.id;
      rememberUser(acc.user.id);
      S.save();
      go(acc.user.role === "direction" ? "hub" : "home");
      showWelcome(acc.user.role);
    };
    const onKey = (e) => {
      if (S.state.currentUserId) return document.removeEventListener("keydown", onKey);
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("del");
    };
    document.addEventListener("keydown", onKey);
    $$("[data-key]").forEach((b) => (b.onclick = () => press(b.dataset.key)));
  }

  /* ---------- Droits (simulés) ---------- */
  function canSeeAll() {
    return S.me().role === "direction";
  }
  // Tous les physios voient tous les patients et tous les bilans de tout le monde.
  function visiblePatients() {
    return S.state.patients.slice();
  }
  function visibleBilans(patientId) {
    return S.bilansOf(patientId);
  }

  /* =========================================================
   * ÉCRAN 1 : Mes patients
   * ========================================================= */
  function renderHome() {
    if (S.me().role === "direction" && !route.list) return renderHub();
    const me = S.me();
    const q = route.q || "";
    // Les patients que cette personne a vus en dernier viennent en tête, puis les autres.
    const mine = {};
    S.state.bilans
      .filter((b) => (b.editors || [b.therapistId]).includes(me.id))
      .forEach((b) => (mine[b.patientId] = Math.max(mine[b.patientId] || 0, b.updatedAt || 0)));
    const patients = visiblePatients()
      .filter((p) => matchPatient(p, q))
      .map((p) => ({ p, last: visibleBilans(p.id)[0] }))
      .sort(
        (a, b) =>
          (mine[b.p.id] || 0) - (mine[a.p.id] || 0) ||
          ((b.last ? b.last.updatedAt : 0) - (a.last ? a.last.updatedAt : 0)) ||
          a.p.nom.localeCompare(b.p.nom)
      );
    const drafts = S.state.bilans.filter((b) => b.therapistId === me.id && b.status === "brouillon");
    // ~1 000 nouveaux patients par an : sans recherche, on ne montre que les plus récents.
    const RECENT = 10;
    const shown = q ? patients : patients.slice(0, RECENT);

    app.innerHTML = `
      ${brandBar()}
      <main class="page">
        <div class="page-head home-head">
          <label class="search home-search" for="search">
            ${ic("search")}
            <input id="search" type="search" placeholder="Chercher un patient : nom ou date de naissance (ex. 12.1.57)" value="${esc(route.q || "")}" autocomplete="off" />
          </label>
          <button class="btn big primary" id="btn-new-patient"><span class="plus">+</span> Nouveau patient</button>
        </div>

        ${
          drafts.length
            ? `<section class="drafts">
            <h2>Bilans incomplets</h2>
            <div class="draft-list">
              ${drafts
                .map((b) => {
                  const p = S.patient(b.patientId);
                  return `<button class="draft" data-bilan="${b.id}">
                    <span class="pill warn">Incomplet</span>
                    <b>${esc(p.prenom)}</b>
                    <span class="muted">${esc(b.type)} du ${fmt(b.date)}</span>
                    <span class="go">Reprendre ›</span>
                  </button>`;
                })
                .join("")}
            </div>
          </section>`
            : ""
        }

        <h2 class="list-t">${q ? plur(patients.length, "patient trouvé", "patients trouvés") : "Patients récents"}</h2>

        <div class="patient-list">
          ${
            shown.length
              ? shown
                  .map(
                    ({ p, last }) => `
            <button class="patient-card" data-patient="${p.id}">
              <span class="pc-main">
                <b>${esc(p.nom.toUpperCase())} ${esc(p.prenom)}</b>
                <small>${[SEXES[p.sexe], p.naissance ? `${neLe(p)} le ${fmt(p.naissance)}` : "Date de naissance non saisie"].filter(Boolean).join(" · ")}</small>
              </span>
              ${lastChangeHTML(p.id)}
              <span class="go" aria-hidden="true">›</span>
            </button>`
                  )
                  .join("")
              : `<p class="empty-state">Aucun patient trouvé. <button class="btn" id="btn-new-patient-2">Créer « ${esc(route.q || "")} »</button></p>`
          }
        </div>
        ${!q && patients.length > RECENT ? `<p class="list-more">Les ${patients.length - RECENT} autres patients : écrivez un nom ou une date de naissance dans la recherche.</p>` : ""}
      </main>`;

    bindBrandBar();
    const dash = $("#btn-dash");
    if (dash) dash.onclick = () => go("hub");
    $("#btn-new-patient").onclick = () => openNewPatient();
    const b2 = $("#btn-new-patient-2");
    if (b2) b2.onclick = () => openNewPatient(route.q);
    const search = $("#search");
    search.oninput = () => {
      route.q = search.value;
      const pos = search.selectionStart;
      renderHome();
      const s2 = $("#search");
      s2.focus();
      s2.setSelectionRange(pos, pos);
    };
    $$("[data-patient]").forEach((b) => (b.onclick = () => go("patient", { patientId: b.dataset.patient })));
    $$("[data-bilan]").forEach((b) => (b.onclick = () => go("bilan", { bilanId: b.dataset.bilan })));
  }

  // Date de naissance tapée au clavier chiffres (pas de roulette) : « 12041958 » → « 12.04.1958 ».
  function bindDob(el) {
    $$(".dob", el).forEach((inp) => {
      inp.oninput = () => {
        const v = inp.value;
        // Points tapés à la main ailleurs qu'aux places habituelles (ex. « 3.7.85 ») : on laisse tel quel.
        if (/[^\d.]/.test(v) || [...v].some((ch, i) => ch === "." && i !== 2 && i !== 5)) return;
        const d = v.replace(/\D/g, "").slice(0, 8);
        inp.value = d.length > 4 ? `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}.${d.slice(2)}` : d;
      };
    });
  }
  // « 12.04.1958 », « 12.4.58 » ou « 12041958 » → « 1958-04-12 » ; vide → "" ; incorrect → null.
  function parseDob(v) {
    v = (v || "").trim();
    if (!v) return "";
    let m = v.match(/^(\d{1,2})[.\/ -](\d{1,2})[.\/ -](\d{2}|\d{4})$/) || v.match(/^(\d{2})(\d{2})(\d{4})$/);
    if (!m) return null;
    let [dd, mm, yy] = [+m[1], +m[2], m[3]];
    if (yy.length === 2) yy = (+yy > new Date().getFullYear() % 100 ? "19" : "20") + yy;
    const iso = `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    const t = new Date(iso + "T12:00:00");
    if (isNaN(t) || t.getDate() !== dd || t.getMonth() + 1 !== mm || t > new Date()) return null;
    return iso;
  }
  function dobError(el) {
    const inp = $(".dob", el);
    inp.setCustomValidity("Date de naissance incorrecte : écrivez par exemple 12.04.1958");
    inp.reportValidity();
    inp.addEventListener("input", () => inp.setCustomValidity(""), { once: true });
  }
  // Physios qui suivent principalement le patient (e-mail de Daniel, 27.12.2026).
  function suiviHTML(ids) {
    return `<div class="span2 suivi" role="group" aria-label="Suivi par">
        <span class="suivi-l">Suivi par</span>
        <div class="suivi-list">${physiosList()
          .filter((t) => t.active !== false)
          .map((t) => `<button type="button" class="check ${ids.includes(t.id) ? "on" : ""}" data-suivi="${t.id}" aria-pressed="${ids.includes(t.id)}"><span class="box-tick" aria-hidden="true">${ids.includes(t.id) ? "✓" : ""}</span>${esc(t.name)}</button>`)
          .join("")}</div>
      </div>`;
  }
  function bindSuivi(el) {
    $$("[data-suivi]", el).forEach(
      (c) =>
        (c.onclick = () => {
          const on = !c.classList.contains("on");
          c.classList.toggle("on", on);
          c.setAttribute("aria-pressed", on);
          c.querySelector(".box-tick").textContent = on ? "✓" : "";
        })
    );
  }
  const suiviOf = (el) => $$("[data-suivi].on", el).map((c) => c.dataset.suivi);
  const suiviText = (p) => (p.suivi || []).map((id) => S.therapist(id).name).filter((n) => n !== "?").join(", ");

  function openNewPatient(prefill) {
    const parts = (prefill || "").trim().split(/\s+/);
    const el = openSheet(`
      <h2>Nouveau patient</h2>
      <p class="muted">Écrivez directement au stylo dans les cases : l'iPad transforme l'écriture en texte.</p>
      <form id="np-form" class="form-grid">
        ${sexeHTML("")}
        <label>Nom<input id="np-nom" required autocomplete="off" value="${esc(parts[0] || "")}" /></label>
        <label>Prénom<input id="np-prenom" required autocomplete="off" value="${esc(parts.slice(1).join(" "))}" /></label>
        <label>Date de naissance<input id="np-naissance" class="dob" inputmode="numeric" placeholder="JJ.MM.AAAA" maxlength="10" autocomplete="off" /></label>
        <label>Téléphone<input id="np-tel" type="tel" autocomplete="off" /></label>
        <label class="span2">Médecin prescripteur<input id="np-med" autocomplete="off" /></label>
        ${suiviHTML([S.me().id])}
        <div class="sheet-actions span2">
          <button type="button" class="btn big ghost" data-act="no">Annuler</button>
          <button type="submit" class="btn big primary">Créer et commencer le bilan</button>
        </div>
      </form>`);
    $("[data-act=no]", el).onclick = closeSheet;
    bindSexe(el);
    bindDob(el);
    bindSuivi(el);
    $("#np-form", el).onsubmit = (e) => {
      e.preventDefault();
      const dob = parseDob($("#np-naissance").value);
      if (dob === null) return dobError(el);
      const p = {
        id: S.uid("p"),
        createdBy: S.me().id,
        nom: $("#np-nom").value.trim(),
        prenom: $("#np-prenom").value.trim(),
        sexe: sexeOf(el),
        naissance: dob,
        telephone: $("#np-tel").value.trim(),
        medecin: $("#np-med").value.trim(),
        suivi: suiviOf(el)
      };
      if (!p.nom || !p.prenom) return;
      S.state.patients.push(p);
      startBilan(p.id, null);
    };
  }

  function openEditPatient(p) {
    const el = openSheet(`
      <h2>Modifier les données du patient</h2>
      <p class="muted">La correction s'applique à tout le dossier, anciens bilans compris.</p>
      <form id="ep-form" class="form-grid">
        ${sexeHTML(p.sexe)}
        <label>Nom<input id="ep-nom" required autocomplete="off" value="${esc(p.nom)}" /></label>
        <label>Prénom<input id="ep-prenom" required autocomplete="off" value="${esc(p.prenom)}" /></label>
        <label>Date de naissance<input id="ep-naissance" class="dob" inputmode="numeric" placeholder="JJ.MM.AAAA" maxlength="10" autocomplete="off" value="${p.naissance ? fmt(p.naissance) : ""}" /></label>
        <label>Téléphone<input id="ep-tel" type="tel" autocomplete="off" value="${esc(p.telephone || "")}" /></label>
        <label class="span2">Médecin prescripteur<input id="ep-med" autocomplete="off" value="${esc(p.medecin || "")}" /></label>
        ${suiviHTML(p.suivi || [])}
        <div class="sheet-actions span2">
          <button type="button" class="btn big ghost" data-act="no">Annuler</button>
          <button type="submit" class="btn big primary">Enregistrer</button>
        </div>
      </form>`);
    $("[data-act=no]", el).onclick = closeSheet;
    bindSexe(el);
    bindDob(el);
    bindSuivi(el);
    $("#ep-form", el).onsubmit = (e) => {
      e.preventDefault();
      const dob = parseDob($("#ep-naissance").value);
      if (dob === null) return dobError(el);
      const nom = $("#ep-nom").value.trim();
      const prenom = $("#ep-prenom").value.trim();
      if (!nom || !prenom) return;
      Object.assign(p, {
        nom,
        prenom,
        sexe: sexeOf(el),
        naissance: dob,
        telephone: $("#ep-tel").value.trim(),
        medecin: $("#ep-med").value.trim(),
        suivi: suiviOf(el),
        updatedAt: new Date().toISOString(),
        updatedBy: S.me().id
      });
      S.save();
      closeSheet();
      render();
      toast("Données du patient enregistrées");
    };
  }

  function startBilan(patientId, fromBilan) {
    const p = S.patient(patientId);
    const b = S.emptyBilan(patientId, S.me().id);
    // Tout ce qui est déjà connu est pré-rempli : le physio ne fait que corriger.
    if (fromBilan) {
      b.type = "Re-bilan";
      b.diagnostic = { text: fromBilan.diagnostic.text, ink: fromBilan.diagnostic.ink.slice() };
      b.anamnese = { text: fromBilan.anamnese.text, ink: fromBilan.anamnese.ink.slice() };
      b.flex = JSON.parse(JSON.stringify(fromBilan.flex));
      b.checks = Object.assign({}, fromBilan.checks);
      b.exercises = fromBilan.exercises.slice();
      b.fiches = (fromBilan.fiches || []).slice();
      // Remarques, Admin et les 4 petites cases restent vides à chaque nouveau bilan : ils dépendent de la visite (Daniel, 27.12.2026).
      b.header = Object.assign({}, fromBilan.header, { info: "", admin: "", f1: "", f2: "", f3: "", f4: "" });
      b.assurance = fromBilan.assurance || "";
      b.stat = JSON.parse(JSON.stringify(fromBilan.stat || {}));
      b.treat = JSON.parse(JSON.stringify(fromBilan.treat || {}));
      b.previousId = fromBilan.id;
    }
    S.state.bilans.push(b);
    S.save();
    go("bilan", { bilanId: b.id, tab: "patient" });
  }

  /* =========================================================
   * ÉCRAN 2 : Dossier d'un patient
   * ========================================================= */
  function renderPatient() {
    const p = S.patient(route.patientId);
    if (!p) return go("home", homeParams());
    const bilans = visibleBilans(p.id);
    app.innerHTML = `
      ${brandBar()}
      <main class="page">
        <button class="btn back" id="btn-back">${ic("back")}Retour</button>
        <div class="patient-head">
          <div>
            <h1>${esc(p.nom.toUpperCase())} ${esc(p.prenom)}</h1>
            <p class="muted">${[SEXES[p.sexe], p.naissance ? `${neLe(p)} le ${fmt(p.naissance)}` : "Date de naissance non saisie"].filter(Boolean).join(" · ")}${p.telephone ? ` · ${esc(p.telephone)}` : ""}${p.medecin ? ` · ${esc(p.medecin)}` : ""}</p>
            ${suiviText(p) ? `<p class="suivi-by">Suivi par <b>${esc(suiviText(p))}</b></p>` : ""}
            <button class="btn edit-patient" id="btn-edit-patient">${ic("pen")} Modifier</button>
          </div>
          <button class="btn huge primary" id="btn-new-bilan"><span class="plus">+</span> Nouveau bilan</button>
        </div>

        <h2>${bilans.length ? plur(bilans.length, "bilan", "bilans") : "Aucun bilan"}</h2>
        <div class="bilan-list">
          ${
            bilans.length
              ? bilans
                  .map(
                    (b) => `
            <div class="bilan-row">
              <div class="br-date"><b>${fmt(b.date)}</b><small>${esc(b.type)}</small></div>
              <div class="br-meta">
                <span class="pill ${b.status === "termine" ? "ok" : "warn"}">${b.status === "termine" ? "Terminé" : "Incomplet"}</span>
                <span class="muted">par ${esc(S.therapist(b.therapistId).name)}</span>
                ${b.diagnostic.text ? `<span class="br-diag">${esc(b.diagnostic.text)}</span>` : ""}
                ${visitsOf(b).length ? `<span class="br-visits">Visites : ${visitsOf(b).map((v) => `${fmt(v.date)} ${esc(S.therapist(v.by).name)}`).join(" · ")}</span>` : ""}
              </div>
              <div class="br-actions">
                <button class="btn" data-preview="${b.id}">PDF</button>
                <button class="btn primary" data-open="${b.id}">Ouvrir</button>
              </div>
            </div>`
                  )
                  .join("")
              : `<p class="empty-state">Pas encore de bilan pour ce patient.</p>`
          }
        </div>
      </main>`;
    bindBrandBar();
    $("#btn-back").onclick = () => go("home", homeParams());
    $$("[data-open]").forEach((b) => (b.onclick = () => go("bilan", { bilanId: b.dataset.open })));
    $$("[data-preview]").forEach((b) => (b.onclick = () => openPrintPreview(S.bilan(b.dataset.preview))));
    $("#btn-edit-patient").onclick = () => openEditPatient(p);
    $("#btn-new-bilan").onclick = () => {
      const last = bilans[0];
      if (!last) return startBilan(p.id, null);
      const el = openSheet(`
        <h2>Nouveau bilan pour ${esc(fullName(p))}</h2>
        <div class="choice-list">
          <button class="choice" data-c="re">
            <b>Re-bilan</b>
            <span>Reprend les valeurs du bilan du ${fmt(last.date)}. Vous ne modifiez que ce qui a changé.</span>
          </button>
          <button class="choice" data-c="new">
            <b>Bilan vierge</b>
            <span>Nouvelle feuille vide, datée d'aujourd'hui.</span>
          </button>
        </div>
        <div class="sheet-actions"><button class="btn big ghost" data-act="no">Annuler</button></div>`);
      $("[data-act=no]", el).onclick = closeSheet;
      $("[data-c=re]", el).onclick = () => startBilan(p.id, last);
      $("[data-c=new]", el).onclick = () => startBilan(p.id, null);
    };
  }

  /* =========================================================
   * ÉCRAN 3 : Le bilan
   * La feuille papier, découpée en 4 onglets qui tiennent chacun sur un écran d'iPad en paysage
   * (1 Patient · 2 Statique · 3 Flexibilité · 4 Exercices), avec les titres et l'ordre du PDF.
   * Rien ne s'ouvre par-dessus : on écrit, on touche, c'est enregistré.
   * ========================================================= */
  let pads = {};
  let lastPad = null;

  // --- Code de flexibilité du papier -------------------------------------------------------
  // Décision Dino : on peut cocher plusieurs cases parmi 1, 2, 3 (ex. 1 et 2) ; la 4e coche les 4 d'un coup.
  // `g` = liste des cases cochées, ex. [1, 2]. Un ancien bilan peut contenir un nombre (une seule case).
  const FULL_AT_4 = true;
  const isGraded = (v) => !!v && (v.d === "short" || v.d === "long");
  function boxesOf(v) {
    if (!isGraded(v)) return [];
    if (Array.isArray(v.g)) return v.g;
    if (!v.g) return [];
    return FULL_AT_4 && v.g === 4 ? [1, 2, 3, 4] : [v.g];
  }
  const boxOn = (v, i) => boxesOf(v).includes(i);
  const flagsHTML = (v) => (v && v.N ? `<b class="flag">N</b>` : "") + (v && v.a ? `<b class="flag">ɑ</b>` : "");
  const markHTML = (d) => (d === "long" ? `<u class="bar"></u>` : "+");
  function glyph(v) {
    if (!v || !v.d) return `<span class="glyph empty"><i></i><i></i><i></i><i></i></span>${flagsHTML(v)}`;
    if (v.d === "ok") return `<span class="glyph ok">OK</span>${flagsHTML(v)}`;
    let boxes = "";
    for (let i = 1; i <= 4; i++) boxes += `<i class="${boxOn(v, i) ? "on" : ""}">${boxOn(v, i) ? markHTML(v.d) : ""}</i>`;
    return `<span class="glyph ${v.d}">${boxes}</span>${flagsHTML(v)}`;
  }
  function flexWords(v) {
    const bx = boxesOf(v);
    if (!bx.length) return "non testé";
    const label = (v.d === "short" ? DEF.scale.short : DEF.scale.long)[Math.max(...bx) - 1];
    return bx.length > 1 && bx.length < 4 ? `${label} (cases ${bx.join(" et ")})` : label;
  }
  function describe(v) {
    let t = !v || !v.d ? "non testé" : v.d === "ok" ? "OK, longueur optimale" : flexWords(v);
    if (v && v.N) t += ", N";
    if (v && v.a) t += ", ɑ";
    return t;
  }

  // Les 51 tests sur une seule liste qui défile (réponse de Daniel, 02.01.2027) : le bilan suit les muscles,
  // pas les articulations ; on doit voir tous les tests d'un coup d'œil pour ne pas en oublier.
  // Les boutons de région ne coupent plus la liste : ils y sautent (raccourcis), aux lignes pointillées du papier.
  const FLEX_GROUPS = [
    { from: "01", to: "05", label: "Pied" },
    { from: "06", to: "12", label: "Genou" },
    { from: "13", to: "23", label: "Hanche" },
    { from: "24", to: "27", label: "Dos" },
    { from: "28", to: "31", label: "Nuque" },
    { from: "32", to: "45", label: "Épaule" },
    { from: "46", to: "51", label: "Main" }
  ];
  let flexScroll = 0; // position de la liste des tests, gardée quand l'écran est redessiné
  // Paysage : tout l'onglet tient dans l'écran et seule la liste défile. Debout : le cadre des tests remplit
  // le bas de l'écran sous les schémas. Recalculé si l'iPad tourne.
  function fitFlex() {
    const sf = document.querySelector(".tab-sf .sf2");
    if (!sf) return;
    const flex = sf.querySelector(".sf-flex");
    const absTop = (el) => el.getBoundingClientRect().top + window.scrollY;
    const pad = parseFloat(getComputedStyle(sf.parentElement).paddingBottom) || 0;
    if (window.innerWidth > 1100) {
      flex.style.height = "";
      const h = Math.max(480, window.innerHeight - absTop(sf) - pad - 4);
      sf.style.height = h + "px";
      // Marges sous la page : on retire ce qui dépasse encore de l’écran.
      const over = document.documentElement.scrollHeight - window.innerHeight;
      if (over > 0) sf.style.height = Math.max(480, h - over) + "px";
    } else {
      sf.style.height = "";
      flex.style.height = Math.max(520, window.innerHeight - absTop(flex) - 12) + "px";
    }
  }
  window.addEventListener("resize", fitFlex);

  // Outil choisi pour la flexibilité (comme la couleur du stylo) : ce qu'on écrit en touchant une case.
  const FLEX_TOOLS = [
    { id: "short", label: "+ Court", hint: "raccourci" },
    { id: "long", label: "| Long", hint: "trop long" },
    { id: "ok", label: "OK", hint: "longueur optimale" },
    { id: "erase", label: "Effacer", hint: "vider la case" }
  ];

  /* Règles de saisie (fonction pure, sans écran) : toucher la case `g` d'un côté avec l'outil `tool`.
   * Renvoie la nouvelle valeur du côté. */
  function flexTap(v, tool, g) {
    v = Object.assign({}, v);
    if (tool === "short" || tool === "long") {
      // Changer de symbole (Court ↔ Long) repart de zéro ; sinon chaque case se coche / décoche.
      let set = v.d === tool ? boxesOf(v).slice() : [];
      if (g === 4 && FULL_AT_4) set = set.includes(4) ? [] : [1, 2, 3, 4];
      else if (set.includes(g)) set = set.filter((x) => x !== g && x !== 4); // la 4 veut dire « tout » : on l'enlève aussi
      else set.push(g);
      set.sort((a, b) => a - b);
      if (set.length) {
        v.d = tool;
        v.g = set;
      } else {
        delete v.d;
        delete v.g;
      }
    } else if (tool === "ok") {
      if (v.d === "ok") delete v.d;
      else v.d = "ok";
      delete v.g;
    } else if (tool === "a") {
      if (v.a) delete v.a;
      else v.a = true;
    } else if (tool === "erase") v = {};
    return v;
  }

  // --- Traitement (à gauche du numéro) et vidéos ---------------------------------------------
  // ✕ = le physio étire ce muscle ; → = des exercices ont été donnés (les vidéos du test se choisissent sur la ligne).
  const exById = (id) => DEF.exercises.find((e) => e.id === id);
  const exercisesFor = (n) => DEF.exercises.filter((e) => e.tests.includes(n));
  const hasArrow = (b, n) => !!((b.treat || {})[n] || {}).f;
  // Programme du patient = vidéos choisies dont au moins un test porte la flèche.
  const programmeIds = (b) => b.exercises.filter((id) => !!exById(id));
  const shown = (pid, exId) => !!(((S.state.exShown || {})[pid] || {})[exId]);
  // Fiches d'exercices A4 en PDF (e-mail de Daniel, point 7) : choisies dans l'onglet Exercices, vues par le patient.
  const ficheById = (id) => (DEF.fiches || []).find((f) => f.id === id);
  const ficheIds = (b) => (b.fiches || []).filter((id) => !!ficheById(id));
  const ficheUrl = (f) => `assets/fiches/${f.id}.pdf`;
  const fichePages = (f) => plur(f.pages || 1, "page", "pages");
  const exCountText = (b) => {
    const n = programmeIds(b).length, f = ficheIds(b).length;
    if (!n && !f) return "Aucun exercice choisi";
    const parts = [n ? plur(n, "exercice", "exercices") : "", f ? plur(f, "fiche A4", "fiches A4") : ""].filter(Boolean);
    return `${parts.join(" + ")} · ${n + f > 1 ? "visibles" : "visible"} par le patient`;
  };

  function previousBilan(b) {
    return S.bilansOf(b.patientId).find((x) => x.id !== b.id && (x.date < b.date || (x.date === b.date && x.createdAt < b.createdAt)));
  }
  function suggestedRegions(b) {
    const set = new Set();
    DEF.flex.forEach((it) => ["D", "G"].forEach((s) => isGraded((b.flex[it.n] || {})[s]) && set.add(it.region)));
    return set;
  }

  // --- Zones stylo / texte -------------------------------------------------------------------
  // Diagnostic et Anamnèse : même largeur logique → mêmes lignes, même quadrillage (17.12.2026).
  const padW = () => 700;
  // U, SP, M : petites lignes où l'on écrit au stylo, comme sur le papier (Daniel, 27.12.2026).
  const LINE_PADS = ["u", "sp", "m"];
  const LINE_W = 600;
  const LINE_H = 110;
  // Proportions des cases du papier ; « + Plus de place » allonge le diagnostic.
  const padH = (key, b) => Math.max(330, (b[key] && b[key].h) || 0);
  const GROW_MARGIN = 70; // un trait à moins de 70 points du bas → la zone s'allonge
  const GROW_STEP = 260;
  function textInkBlock(key, title, b) {
    const f = b[key];
    const mode = f.mode || "ink";
    return `
      <section class="box" id="sec-${key}">
        <div class="box-head">
          <h3>${esc(title)}</h3>
          <div class="head-tools">
            ${
              mode === "ink"
                ? `<button class="btn small" data-dictate="${key}">${ic("mic")} Dicter</button>`
                : `<button class="btn small" data-mode="ink" data-field="${key}">${ic("pen")} Stylo</button>`
            }
          </div>
        </div>
        <div class="ink-host lined" data-pad="${key}" style="aspect-ratio:${padW(key)}/${padH(key, b)};--rows:${padH(key, b) / 55}" ${mode === "text" ? "hidden" : ""}></div>
        <textarea id="ta-${key}" data-text="${key}" placeholder="Écrivez ou dictez ici" ${mode === "ink" ? "hidden" : ""}>${esc(f.text)}</textarea>
        ${mode === "ink" && f.text ? `<p class="also-text"><b>Texte :</b> ${esc(f.text)}</p>` : ""}
      </section>`;
  }
  function drawingBlock(key, b) {
    const d = DEF.drawings[key];
    return `
      <section class="box drawing" id="sec-${key}">
        <div class="box-head"><h3>${esc(d.title)}</h3><button class="btn small ghost" data-clear="${key}">Effacer</button></div>
        <div class="ink-host img ${route.tab === "sf" && !route.zoom ? "stretch" : ""}" data-pad="${key}" style="aspect-ratio:${d.w}/${d.h};--ar:${(d.w / d.h).toFixed(4)}">
          <img src="${d.img}" alt="Schéma ${esc(d.title)}" draggable="false" />
        </div>
      </section>`;
  }

  // --- Statique : abréviations du papier (OX, PS, L, T, SI) ----------------------------------
  function statValue(b, k, side) {
    const v = ((b.stat || {})[k] || {})[side];
    if (!v) return "";
    if (k === "genou") return v.t.repeat(v.g || 1);
    if (k === "pied") return v;
    return k;
  }
  function statiqueHTML(b) {
    const st = b.stat || {};
    const btn = (k, s, val, label, on, aria) =>
      `<button class="st-btn ${on ? "on" : ""}" data-st="${k}" data-s="${s}" data-v="${val}" aria-pressed="${on}" aria-label="${esc(aria)}">${label}</button>`;
    const sideTxt = (s) => (s === "D" ? "droite" : "gauche");
    const genou = (s) => {
      const v = (st.genou || {})[s] || {};
      return `<div class="st-cell"><span class="st-s" title="${s === "D" ? "Droite" : "Gauche"}">${s}</span>
        ${["O", "X"].map((t) => btn("genou-t", s, t, t, v.t === t, `${DEF.statique.genou[t]} ${sideTxt(s)}`)).join("")}
        <span class="st-sep"></span>
        ${[1, 2, 3, 4].map((g) => btn("genou-g", s, g, g, v.g === g, `Degré ${g} ${sideTxt(s)}`)).join("")}
</div>`;
    };
    const feet = (s) => `<div class="st-cell"><span class="st-s" title="${s === "D" ? "Droite" : "Gauche"}">${s}</span>
        ${Object.keys(DEF.statique.pied).map((t) => btn("pied", s, t, t, (st.pied || {})[s] === t, `${DEF.statique.pied[t]} ${sideTxt(s)}`)).join("")}
        <span class="st-sep"></span>
        ${["L", "T"].map((k) => btn(k, s, "1", k, !!(st[k] || {})[s], `${DEF.statique.voute[k]} ${sideTxt(s)}`)).join("")}
        <span class="st-sep"></span>
        ${btn("SI", s, "1", "SI", !!(st.SI || {})[s], `${DEF.statique.SI} ${sideTxt(s)}`)}</div>`;
    return `
      <section class="box statique" id="sec-statique">
        <div class="st-row"><span class="st-l"><b>OX</b><small>degré 1–4</small></span>${genou("D")}${genou("G")}</div>
        <div class="st-row"><span class="st-l"><b>PS L T SI</b></span>${feet("D")}${feet("G")}</div>
      </section>`;
  }
  function applyStat(b, k, s, v) {
    b.stat = b.stat || {};
    if (k === "genou-t" || k === "genou-g") {
      const cur = Object.assign({}, (b.stat.genou || {})[s]);
      if (k === "genou-t") {
        if (cur.t === v) b.stat.genou = Object.assign({}, b.stat.genou, { [s]: null });
        else b.stat.genou = Object.assign({}, b.stat.genou, { [s]: { t: v, g: cur.g || 1 } });
      } else {
        const g = +v;
        b.stat.genou = Object.assign({}, b.stat.genou, { [s]: cur.g === g && cur.t ? null : { t: cur.t || "O", g } });
      }
      return;
    }
    b.stat[k] = Object.assign({}, b.stat[k]);
    if (k === "pied") b.stat[k][s] = b.stat[k][s] === v ? null : v;
    else b.stat[k][s] = !b.stat[k][s];
  }

  // --- Flexibilité : une ligne par test, sans rien qui s'ouvre --------------------------------
  function flexSideHTML(it, v, side) {
    const where = `${it.n} ${it.label}, ${side === "D" ? "droite" : "gauche"}`;
    const boxes = [1, 2, 3, 4]
      .map((i) => `<button class="fbox ${boxOn(v, i) ? "on" : ""}" data-act="g" data-g="${i}" aria-label="${esc(where)}, case ${i}">${boxOn(v, i) ? markHTML(v.d) : ""}</button>`)
      .join("");
    return `<div class="fside ${v.d ? "is-" + v.d : ""}" data-s="${side}" role="group" aria-label="${esc(where)} : ${esc(describe(v))}">
      <div class="fboxes">${boxes}${v.d === "ok" ? `<span class="fok-mark" aria-hidden="true">OK</span>` : ""}</div>
      <button class="fn ${v.N ? "on" : ""}" data-act="N" aria-pressed="${!!v.N}" aria-label="${esc(where)} : ${esc(DEF.scale.flags.N)}">N</button>
      <button class="fn fa ${v.a ? "on" : ""}" data-act="a" aria-pressed="${!!v.a}" aria-label="${esc(where)} : ${esc(DEF.scale.flags.a)}">ɑ</button>
    </div>`;
  }
  function flexRowHTML(b, prev, it, openN) {
    const v = b.flex[it.n] || {};
    const t = (b.treat || {})[it.n] || {};
    const tb = (k) =>
      `<button class="tbtn ${t[k] ? "on" : ""}" data-act="${k}" aria-pressed="${!!t[k]}" aria-label="${it.n} ${esc(it.label)} : ${esc(DEF.treat[k].label)}">${DEF.treat[k].symbol}</button>`;
    return `<div class="frow ${it.sep ? "sep" : ""}" id="f-${it.n}" data-n="${it.n}">
        <div class="ftreat">${tb("x")}${tb("f")}</div>
        <div class="flabel"><span><span class="fnum">${it.n}</span> ${esc(it.label)}</span></div>
        ${flexSideHTML(it, v.D || {}, "D")}${flexSideHTML(it, v.G || {}, "G")}
      </div>`;
  }
  function legendSheet() {
    const items = [
      [{ d: "ok" }, DEF.scale.ok.label],
      ...DEF.scale.short.map((l, i) => [{ d: "short", g: i + 1 }, l]),
      ...DEF.scale.long.map((l, i) => [{ d: "long", g: i + 1 }, l])
    ];
    const el = openSheet(`
      <h2>Légende de la flexibilité</h2>
      <div class="legend">
        ${items.map(([v, l]) => `<div class="lg-item">${glyph(v)}<span>${esc(l)}</span></div>`).join("")}
        <div class="lg-item"><b class="flag">N</b><span>${esc(DEF.scale.flags.N)}</span></div>
        <div class="lg-item"><b class="flag">ɑ</b><span>${esc(DEF.scale.flags.a)}</span></div>
        ${["x", "f"].map((k) => `<div class="lg-item"><b class="lg-sym">${DEF.treat[k].symbol}</b><span>${esc(DEF.treat[k].label)}</span></div>`).join("")}
      </div>
      <div class="sheet-actions"><button class="btn big primary" data-act="close">Fermer</button></div>`);
    $("[data-act=close]", el).onclick = closeSheet;
  }

  // --- Programme d'exercices (onglet 3) --------------------------------------------------------
  // Onglet Exercices : pour chaque test marqué → dans la flexibilité, on choisit ici les vidéos à donner.
  const exCard = (b, e, testNums) => {
    const on = b.exercises.includes(e.id);
    return `<button class="ex-card ${on ? "on" : ""}" data-pick="${e.id}" aria-pressed="${on}"><span class="ex-thumb" aria-hidden="true">${ic("play")}</span><span class="ex-text"><b>${esc(e.title)}</b><small>${testNums ? `Test ${testNums} · ` : ""}${esc(e.dose)}</small></span><span class="ex-check" aria-hidden="true">${on ? "✓" : ""}</span></button>`;
  };
  // Onglet Exercices : 1) les vidéos des tests marqués → en premier ; 2) toute la bibliothèque, par région,
  // où l'on peut choisir librement d'autres vidéos ; 3) ce qui est donné au patient.
  // Recherche dans les vidéos : titre, région, numéro ou nom du test (« mollet », « 03 », « épaule »…).
  let exQuery = "";
  let exOpen; // titre ouvert dans l'onglet Exercices (undefined = choix automatique)
  const exMatches = (e, q) => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const hay = norm([e.title, DEF.regions[e.region], ...e.tests, ...e.tests.map((n) => (DEF.flex.find((it) => it.n === n) || {}).label)].join(" "));
    return words.every((w) => hay.includes(w));
  };
  // Onglet Exercices en 3 zones bien séparées (demande de Fati, 01.01.2027) :
  // ① bandeau de couleur sous la barre : les régions (reste en place) ; ② les vidéos de la région choisie ;
  // ③ encadré vert : ce qui est donné au patient.
  const ficheRow = (b, f, inLib) => {
    const on = (b.fiches || []).includes(f.id);
    return `<div class="fi-row"><span class="fi-ic" aria-hidden="true">PDF</span>
      <span class="ex-text"><b>${esc(f.title)}</b><small>Fiche A4 · ${fichePages(f)}${inLib ? "" : ` · ${esc(DEF.regions[f.region] || "")}`}</small></span>
      <a class="btn fi-see" href="${ficheUrl(f)}" target="_blank" rel="noopener">Voir</a>
      ${inLib ? `<button class="check ${on ? "on" : ""}" data-fiche="${f.id}" aria-pressed="${on}"><span class="box-tick" aria-hidden="true">${on ? "✓" : ""}</span>${on ? "Choisie" : "Choisir"}</button>` : ""}</div>`;
  };
  const fichesBlock = (b, list, title) =>
    list.length
      ? `<div class="fi-block"><h3 class="ex-zone-t">${title}</h3>
        <p class="ex-zone-help">« Voir » ouvre la fiche ; « Choisir » la donne au patient.</p>
        <div class="fi-list">${list.map((f) => ficheRow(b, f, true)).join("")}</div></div>`
      : "";
  function exGroups(b) {
    const tests = DEF.flex.filter((it) => hasArrow(b, it.n));
    const suggested = [];
    tests.forEach((it) => exercisesFor(it.n).forEach((e) => !suggested.includes(e.id) && suggested.push(e.id)));
    const testsOf = (e) => tests.filter((it) => e.tests.includes(it.n)).map((it) => it.n).join(" · ");
    const groups = [
      ...(suggested.length ? [{ key: "arrow", arrow: true, title: `Pour les tests marqués ${DEF.treat.f.symbol}`, list: suggested.map(exById) }] : []),
      ...Object.keys(DEF.regions)
        .filter((r) => DEF.exercises.some((e) => e.region === r) || (DEF.fiches || []).some((f) => f.region === r))
        .map((r) => ({ key: "r" + r, title: esc(DEF.regions[r]), list: DEF.exercises.filter((e) => e.region === r), fiches: (DEF.fiches || []).filter((f) => f.region === r) }))
    ];
    if (!exOpen || !groups.some((g) => g.key === exOpen)) exOpen = groups[0] ? groups[0].key : null;
    return { groups, testsOf };
  }
  function exRubsHTML(b) {
    const { groups } = exGroups(b);
    const searching = !!exQuery.trim();
    return groups
      .map((g) => {
        const open = !searching && exOpen === g.key;
        const fl = g.fiches || [];
        const n = g.list.filter((e) => b.exercises.includes(e.id)).length + fl.filter((f) => (b.fiches || []).includes(f.id)).length;
        return `<button class="ex-rub ${open ? "on" : ""} ${g.arrow ? "arrow" : ""}" data-exopen="${g.key}" aria-pressed="${open}">
          <span class="ex-rub-t">${g.title}</span>
          <span class="ex-rub-n">${g.list.length} vidéo${g.list.length > 1 ? "s" : ""}${fl.length ? ` · ${plur(fl.length, "fiche", "fiches")}` : ""}${n ? ` · <b>${n} ✓</b>` : ""}</span>
        </button>`;
      })
      .join("");
  }
  function exLibHTML(b) {
    if (exQuery.trim()) {
      const found = DEF.exercises.filter((e) => exMatches(e, exQuery));
      const words = norm(exQuery).split(/\s+/).filter(Boolean);
      const fFound = (DEF.fiches || []).filter((f) => { const hay = norm(f.title + " " + (DEF.regions[f.region] || "")); return words.every((w) => hay.includes(w)); });
      return `<h3 class="ex-zone-t">Recherche « ${esc(exQuery.trim())} » · ${plur(found.length, "vidéo", "vidéos")}</h3>
        ${found.length ? `<div class="ex-cards">${found.map((e) => exCard(b, e)).join("")}</div>` : `<p class="empty-state">Aucune vidéo trouvée.</p>`}
        ${fichesBlock(b, fFound, `Fiches A4 · ${plur(fFound.length, "fiche", "fiches")}`)}`;
    }
    const { groups, testsOf } = exGroups(b);
    const g = groups.find((x) => x.key === exOpen);
    if (!g) return `<p class="empty-state">Aucune vidéo.</p>`;
    return `<h3 class="ex-zone-t">${g.title} · ${plur(g.list.length, "vidéo", "vidéos")}</h3>
      <p class="ex-zone-help">Touchez une vidéo pour la donner au patient ; touchez-la encore pour l'enlever.</p>
      <div class="ex-cards">${g.list.map((e) => exCard(b, e, g.arrow ? testsOf(e) : "")).join("")}</div>
      ${fichesBlock(b, g.fiches || [], `Fiches A4 · ${g.title} · ${plur((g.fiches || []).length, "fiche", "fiches")}`)}`;
  }
  function programmeHTML(b) {
    return `
      <div class="ex-cols">
        <section class="ex-zone ex-lib" id="ex-lib" aria-label="Vidéos">${exLibHTML(b)}</section>
        <aside class="ex-zone ex-given" id="ex-given" aria-label="Donné au patient">${recapHTML(b)}</aside>
      </div>`;
  }
  function recapHTML(b) {
    const chosen = programmeIds(b).map(exById);
    const fis = ficheIds(b).map(ficheById);
    if (!chosen.length && !fis.length) return `<h3 class="ex-zone-t">Donné au patient</h3><p class="ex-zone-help">Aucun exercice pour l'instant. Choisissez une région en haut, puis touchez une vidéo ou une fiche.</p>`;
    const fichesGiven = fis.length ? `<h3 class="ex-zone-t fi-given-t">Fiches A4 · ${plur(fis.length, "fiche", "fiches")}</h3><div class="fi-list">${fis.map((f) => ficheRow(b, f, false)).join("")}</div>` : "";
    return `<h3 class="ex-zone-t">Donné au patient · ${[chosen.length ? plur(chosen.length, "exercice", "exercices") : "", fis.length ? plur(fis.length, "fiche A4", "fiches A4") : ""].filter(Boolean).join(" + ")}</h3>
      ${
        chosen.length
          ? `<div class="prog-list">${chosen
              .map(
                (e) => `<div class="prog-row"><span class="ex-thumb" aria-hidden="true">${ic("play")}</span>
          <span class="ex-text"><b>${esc(e.title)}</b><small>${esc(e.dose)} · ${esc(DEF.regions[e.region] || "")}</small></span>
          <button class="check ${shown(b.patientId, e.id) ? "on" : ""}" data-shown="${e.id}" aria-pressed="${shown(b.patientId, e.id)}"><span class="box-tick" aria-hidden="true">${shown(b.patientId, e.id) ? "✓" : ""}</span>Montré au patient</button></div>`
              )
              .join("")}</div>`
          : ""
      }${fichesGiven}`;
  }

  // Cases « Assurance » (une seule cochée à la fois).
  // Assurances (e-mail de Daniel, 27.12.2026) : une seule par bilan (décision D11).
  const ASSUR = {
    maladie: "Maladie (LAMal)",
    accident: "Accident (LAMal)",
    laa: "Accident (LAA)",
    ai: "Assurance-invalidité (AI)",
    am: "Assurance militaire",
    sans: "Sans assurance"
  };

  const BILAN_TABS = [
    { id: "patient", label: "Anamnèse" },
    { id: "sf", label: "Examen" },
    { id: "ex", label: "Exercices" }
  ];

  let sfPen = null;
  function renderBilan() {
    const b = S.bilan(route.bilanId);
    if (!b) return go("home", homeParams());
    const p = S.patient(b.patientId);
    const prev = previousBilan(b);
    // Statique et flexibilité se remplissent ensemble : un seul onglet (anciens liens « statique » / « flex » compris).
    let tab = route.tab || "patient";
    if (tab === "statique" || tab === "flex") tab = "sf";
    const curTool = () => (FLEX_TOOLS.some((t) => t.id === prefs.flexTool) ? prefs.flexTool : "short");
    const tool = curTool();
    b.stat = b.stat || {};
    b.treat = b.treat || {};
    pads = {};
    lastPad = null;
    const drawTab = tab === "patient" || tab === "sf";
    // Les couleurs ne servent que sur les schémas (onglet 2). Onglet Anamnèse : stylo noir seulement.
    if (tab === "patient") {
      if (Ink.pen !== DEF.pens[0].color) sfPen = Ink.pen;
      Ink.pen = DEF.pens[0].color;
    } else if (tab === "sf" && sfPen) {
      Ink.pen = sfPen;
      sfPen = null;
    }
    const progCount = programmeIds(b).length;

    let panel = "";
    if (tab === "patient") {
      panel = `
        <section class="box header-block hb2" id="sec-infos">
          <label class="hb-field hb-rem"><span class="hb-lab">Remarques</span>
            <textarea id="h-info" data-h="info" rows="2" placeholder="Profession, sport, hyperlaxité, envoyé par, droitier / gaucher…">${esc(b.header.info)}</textarea></label>
          <label class="hb-field hb-admin"><span class="hb-lab">Admin</span>
            <textarea data-h="admin" rows="2" autocomplete="off">${esc(b.header.admin || "")}</textarea></label>
          <div class="hb-prio" role="group" aria-label="Régions douloureuses par priorité">
            <span class="hb-lab">Priorités de douleur</span>
            ${[1, 2, 3, 4].map((i) => `<label class="prio"><b>${i}</b><input data-h="f${i}" value="${esc(b.header["f" + i])}" placeholder="Région" aria-label="Région douloureuse priorité ${i}" autocomplete="off" /></label>`).join("")}
          </div>
          <div class="assur hb-assur" role="group" aria-label="Assurance">
            <span class="hb-lab">Assurance</span>
            ${Object.keys(ASSUR).map((a) => `<button class="check ${b.assurance === a ? "on" : ""}" data-assur="${a}" aria-pressed="${b.assurance === a}"><span class="box-tick" aria-hidden="true">${b.assurance === a ? "✓" : ""}</span>${ASSUR[a]}</button>`).join("")}
          </div>
        </section>
        <div class="row-3">
          ${textInkBlock("diagnostic", "Diagnostic :", b)}
          <div class="stack">
            ${textInkBlock("anamnese", "Anamnèse :", b)}
          </div>
          <section class="box date-box">
            <h3>Date :</h3>
            <p class="bilan-date">${fmt(b.date)}</p>
          </section>
        </div>`;
    } else if (tab === "sf" && route.zoom) {
      // Un schéma agrandi pour dessiner : « Réduire » ramène à l'écran complet.
      panel = `<div class="stat-layout zoomed"><div class="draw-row zoomed">${drawingBlock(route.zoom, b)}</div></div>`;
    } else if (tab === "sf") {
      panel = `
        <div class="sf sf2">
          <div class="sf-draw stat-layout">
            <div class="draw-row">${["douleur", "mobilite", "trigger"].map((k) => drawingBlock(k, b)).join("")}</div>
          </div>
          <div class="sf-bottom">
            <section class="box stat-foot stat-ink" aria-label="U, SP, M : à écrire au stylo">
              ${LINE_PADS.map((k) => `<div class="line-pad"><span class="lp-l">${k.toUpperCase()} :</span><div class="ink-host line" data-pad="${k}" style="aspect-ratio:${LINE_W}/${LINE_H}"></div></div>`).join("")}
            </section>
            <div class="checks sf-checks">
              ${DEF.checks.map((c) => `<button class="check ${b.checks[c.id] ? "on" : ""}" data-check="${c.id}" aria-pressed="${!!b.checks[c.id]}"><span class="box-tick" aria-hidden="true">${b.checks[c.id] ? "✓" : ""}</span>${esc(c.label)}</button>`).join("")}
            </div>
          </div>
          <section class="flex-main sf-flex" aria-label="Flexibilité">
            <div class="sf-flex-top">
              <div class="ftools" role="toolbar" aria-label="Ce qu'on écrit en touchant une case">
                <span class="ftools-t">Écrire :</span>
                ${FLEX_TOOLS.map((t) => `<button class="ftool ${tool === t.id ? "on" : ""} t-${t.id}" data-tool="${t.id}" aria-pressed="${tool === t.id}" aria-label="${esc(t.label)} : ${esc(t.hint)}">${esc(t.label)}</button>`).join("")}
              </div>
              <button class="btn small" id="btn-legend">Légende</button>
            </div>
            <div class="fgroups fjump" role="group" aria-label="Aller directement à une région">
              ${FLEX_GROUPS.map((x, i) => `<button class="fgroup ${i === 0 ? "on" : ""}" data-jump="${i}" aria-current="${i === 0}"><b class="fg-name">${esc(x.label)}</b><small>${x.from}–${x.to}</small></button>`).join("")}
            </div>
            <div class="fhead" aria-hidden="true"><span></span><span></span><span>Droite</span><span>Gauche</span></div>
            <div class="ftable fscroll" id="ftable" tabindex="-1" aria-label="Les ${DEF.flex.length} tests de flexibilité">${DEF.flex.map((it) => flexRowHTML(b, prev, it, route.vid)).join("")}</div>
          </section>
        </div>`;
    } else {
      panel = `
        <section class="box exercises" id="sec-ex">
          <div class="box-head"><h3>Programme d'exercices à domicile</h3><span class="muted" id="ex-count">${exCountText(b)}</span></div>
          <div class="ex-band" role="group" aria-label="Régions des vidéos">
            <div class="ex-band-top">
              <h3 class="ex-band-t">Vidéos et fiches par région</h3>
              <label class="search ex-search" for="ex-search">${ic("search")}<input id="ex-search" type="search" placeholder="Chercher : mollet, épaule, 03…" value="${esc(exQuery)}" autocomplete="off" /></label>
            </div>
            <div class="ex-rubs" id="ex-rubs">${exRubsHTML(b)}</div>
          </div>
          <div id="ex-wrap">${programmeHTML(b)}</div>
        </section>`;
    }

    app.innerHTML = `
      <header class="bilanbar">
        <button class="btn back" id="btn-back">${ic("back")}Retour</button>
        <div class="bb-title">
          <b>${esc(p.nom.toUpperCase())} ${esc(p.prenom)}${p.naissance ? ` <span class="bb-birth">${age(p.naissance)} ans</span>` : ""}</b>
        </div>
        <span class="save-state" id="save-state" aria-live="polite">✓ Enregistré</span>
        <button class="btn" id="btn-print">${ic("file")} PDF</button>
        <button class="btn primary" id="btn-finish">${hasVisit(b, S.todayISO(), S.me().id) ? "✓ Terminé" : "Terminer"}</button>
      </header>
      <nav class="btabs" aria-label="Parties du bilan">
        ${BILAN_TABS.map((t, i) => `<button class="btab ${tab === t.id ? "on" : ""}" data-tab="${t.id}" ${tab === t.id ? 'aria-current="page"' : ""}>${t.label}${t.id === "ex" && progCount ? ` <span class="btab-n">${progCount}</span>` : ""}</button>`).join("")}
        ${
          drawTab
            ? `<div class="pens" role="toolbar" aria-label="Stylo">
          ${(tab === "sf" ? DEF.pens : []).map((pn) => `<button class="pen ${Ink.pen === pn.color && Ink.mode === "draw" ? "on" : ""}" data-pen="${pn.color}" aria-label="${pn.label} (${pn.hint})"><span style="background:${pn.color}"></span><small>${pn.hint}</small></button>`).join("")}
          <button class="tool ${Ink.mode === "erase" ? "on" : ""}" id="tool-erase">${ic("eraser")}<small>Gomme</small></button>
          <button class="tool" id="tool-undo">${ic("undo")}<small>Annuler</small></button>
        </div>`
            : ""
        }
      </nav>
      <main class="bilan tab-${tab}">${panel}</main>`;
    // Hauteur de la barre du bilan (elle varie avec la taille du texte) : sert à caler les onglets et les schémas.
    document.documentElement.style.setProperty("--bb-h", $(".bilanbar").offsetHeight + "px");
    document.documentElement.style.setProperty("--bt-h", $(".btabs").offsetHeight + "px");

    const touch = () => {
      b.updatedAt = Date.now();
      b.lastBy = S.me().id;
      b.editors = b.editors || [b.therapistId];
      if (!b.editors.includes(S.me().id)) b.editors.push(S.me().id);
      $("#save-state").textContent = "Enregistrement…";
      $("#save-state").classList.add("pending");
      S.save();
    };
    const goTab = (patch) => {
      route = Object.assign({}, route, patch);
      window.scrollTo(0, 0);
      renderBilan();
    };

    // Barre du bilan et onglets
    $("#btn-back").onclick = () => go("patient", { patientId: p.id });
    $$("[data-tab]").forEach((t) => (t.onclick = () => goTab({ tab: t.dataset.tab, zoom: null, vid: null })));
    $("#btn-print").onclick = () => openPrintPreview(b);
    $("#btn-finish").onclick = () => {
      const me = S.me();
      if (hasVisit(b, S.todayISO(), me.id)) return toast("Votre visite d'aujourd'hui est déjà notée");
      const el = openSheet(`
        <h2>Terminé par ${esc(me.name)} ?</h2>
        <p class="lead">La visite du ${fmt(S.todayISO())} sera notée à votre nom dans la case Date.</p>
        <div class="sheet-actions yes-no">
          <button class="btn huge ghost" data-act="no">Non</button>
          <button class="btn huge primary" data-act="yes">Oui</button>
        </div>`);
      $("[data-act=yes]", el).onclick = () => {
        closeSheet();
        b.status = "termine";
        addVisit(b, S.todayISO(), me.id);
        touch();
        // Une fois terminé, retour à l'accueil (la liste des patients).
        go("home", homeParams());
        toast("Visite notée : " + fmt(S.todayISO()) + " · " + me.name);
      };
      $("[data-act=no]", el).onclick = () => {
        const el2 = openSheet(`
          <h2>Ce n'est pas vous ?</h2>
          <p class="lead">Rien n'est perdu : le bilan reste enregistré comme incomplet. Touchez « Changer de personne », puis tapez votre code.</p>
          <div class="sheet-actions">
            <button class="btn big ghost" data-act="back">Revenir au bilan</button>
            <button class="btn big primary" data-act="switch">Changer de personne</button>
          </div>`);
        $("[data-act=back]", el2).onclick = closeSheet;
        $("[data-act=switch]", el2).onclick = lock;
      };
    };

    // Stylo (onglets 1 et 2)
    $$("[data-pen]").forEach(
      (btn) =>
        (btn.onclick = () => {
          Ink.pen = btn.dataset.pen;
          Ink.mode = "draw";
          $$(".pens .on").forEach((x) => x.classList.remove("on"));
          btn.classList.add("on");
        })
    );
    const er = $("#tool-erase");
    if (er)
      er.onclick = (e) => {
        Ink.mode = "erase";
        $$(".pens .on").forEach((x) => x.classList.remove("on"));
        e.currentTarget.classList.add("on");
      };
    const un = $("#tool-undo");
    if (un) un.onclick = () => (lastPad ? lastPad.undo() : toast("Rien à annuler"));
    $$("[data-pad]").forEach((host) => {
      const key = host.dataset.pad;
      if (host.hidden) return;
      const isText = key === "diagnostic" || key === "anamnese";
      const isLine = LINE_PADS.includes(key);
      if (isLine) b.ink[key] = b.ink[key] || [];
      const pad = new Ink.Pad(host, {
        w: isText ? padW(key) : isLine ? LINE_W : DEF.drawings[key].w,
        h: isText ? padH(key, b) : isLine ? LINE_H : DEF.drawings[key].h,
        strokes: isText ? b[key].ink : b.ink[key],
        baseWidth: isText ? 2.6 : 3.4,
        onChange: (strokes) => {
          if (isText) b[key].ink = strokes;
          else b.ink[key] = strokes;
          touch();
          // Diagnostic et anamnèse : on écrit près du bas → la feuille se rallonge d'elle-même (jamais de raccourcissement).
          if (isText) {
            const h = padH(key, b);
            const low = strokes.some((st) => st.p.some((q) => q[1] > h - GROW_MARGIN));
            if (low) {
              b[key].h = h + GROW_STEP;
              touch();
              const y = window.scrollY;
              setTimeout(() => (renderBilan(), window.scrollTo(0, y)), 0);
            }
          }
        }
      });
      pads[key] = pad;
      host.addEventListener("pointerdown", () => (lastPad = pad));
    });

    // Onglet 1 : patient
    $$("[data-h]").forEach((inp) => (inp.oninput = () => ((b.header[inp.dataset.h] = inp.value), touch())));
    const addV = $("#btn-add-visit");
    if (addV)
      addV.onclick = () => {
        const team = S.state.therapists.filter((t) => t.active !== false).sort((x, y) => x.name.localeCompare(y.name, "fr"));
        let pick = S.me().id;
        const el = openSheet(`
          <h2>Ajouter un physio</h2>
          <p class="muted">Pour noter une visite faite par un collègue, ou oubliée.</p>
          <div class="choice-list v-team">${team
            .map((t) => `<button type="button" class="check ${t.id === pick ? "on" : ""}" data-vt="${t.id}" aria-pressed="${t.id === pick}"><span class="box-tick" aria-hidden="true">${t.id === pick ? "✓" : ""}</span>${esc(t.name)}</button>`)
            .join("")}</div>
          <label class="v-when">Date de la visite<input type="date" id="vt-date" value="${S.todayISO()}" /></label>
          <div class="sheet-actions">
            <button class="btn big ghost" data-act="no">Annuler</button>
            <button class="btn big primary" data-act="yes">Ajouter</button>
          </div>`);
        $$("[data-vt]", el).forEach(
          (btn) =>
            (btn.onclick = () => {
              pick = btn.dataset.vt;
              $$("[data-vt]", el).forEach((x) => {
                const on = x === btn;
                x.classList.toggle("on", on);
                x.setAttribute("aria-pressed", on);
                x.querySelector(".box-tick").textContent = on ? "✓" : "";
              });
            })
        );
        $("[data-act=no]", el).onclick = closeSheet;
        $("[data-act=yes]", el).onclick = () => {
          const d = $("#vt-date", el).value || S.todayISO();
          if (hasVisit(b, d, pick)) return toast("Cette visite est déjà notée");
          addVisit(b, d, pick);
          touch();
          closeSheet();
          renderBilan();
          toast("Visite ajoutée : " + fmt(d) + " · " + S.therapist(pick).name);
        };
      };
    $$("[data-assur]").forEach(
      (c) =>
        (c.onclick = () => {
          b.assurance = b.assurance === c.dataset.assur ? "" : c.dataset.assur;
          touch();
          $$("[data-assur]").forEach((x) => {
            const on = b.assurance === x.dataset.assur;
            x.classList.toggle("on", on);
            x.setAttribute("aria-pressed", on);
            $(".box-tick", x).textContent = on ? "✓" : "";
          });
        })
    );
    $$("[data-mode]").forEach((btn) => (btn.onclick = () => ((b[btn.dataset.field].mode = btn.dataset.mode), touch(), renderBilan())));
    $$("[data-dictate]").forEach(
      (btn) =>
        (btn.onclick = () => {
          const key = btn.dataset.dictate;
          b[key].mode = "text";
          touch();
          renderBilan();
          const ta = $("#ta-" + key);
          ta.focus();
          toast("Touchez le micro du clavier de l'iPad, puis parlez");
        })
    );
    $$("[data-text]").forEach((ta) => (ta.oninput = () => ((b[ta.dataset.text].text = ta.value), touch())));

    // Onglet 2 : statique et flexibilité
    $$("[data-clear]").forEach(
      (btn) =>
        (btn.onclick = () =>
          confirmSheet("Effacer ce dessin ?", "Tout ce qui est dessiné sur « " + DEF.drawings[btn.dataset.clear].title + " » sera effacé.", "Effacer", () => pads[btn.dataset.clear].clear(), true))
    );
    $$(".drawing .box-head").forEach((head) => {
      const key = head.parentElement.id.replace("sec-", "");
      const z = document.createElement("button");
      z.className = "btn small zoom-btn";
      const short = { douleur: "Douleur", mobilite: "Mobilité", trigger: "Trigger­points" }[key] || DEF.drawings[key].title;
      z.innerHTML = route.zoom ? "Réduire" : ic("expand") + " " + short;
      if (!route.zoom) z.setAttribute("aria-label", "Agrandir " + DEF.drawings[key].title);
      z.onclick = () => goTab({ zoom: route.zoom ? null : key });
      head.insertBefore(z, head.lastElementChild);
    });
    const statSec = $("#sec-statique");
    if (statSec)
      statSec.addEventListener("click", (e) => {
        const c = e.target.closest("[data-st]");
        if (!c) return;
        applyStat(b, c.dataset.st, c.dataset.s, c.dataset.v);
        touch();
        const fresh = document.createElement("div");
        fresh.innerHTML = statiqueHTML(b);
        statSec.innerHTML = fresh.firstElementChild.innerHTML;
      });
    [["b-u", "u"], ["b-sp", "sp"], ["b-m", "m"]].forEach(([id, k]) => {
      const el = $("#" + id);
      if (el) el.oninput = (e) => ((b[k] = e.target.value), touch());
    });
    $$("[data-check]").forEach(
      (c) =>
        (c.onclick = () => {
          const id = c.dataset.check;
          b.checks[id] = !b.checks[id];
          c.classList.toggle("on", b.checks[id]);
          c.setAttribute("aria-pressed", b.checks[id]);
          $(".box-tick", c).textContent = b.checks[id] ? "✓" : "";
          touch();
        })
    );

    // Onglet 2 (suite) : flexibilité
    $$("[data-tool]").forEach(
      (t) =>
        (t.onclick = () => {
          prefs.flexTool = t.dataset.tool;
          savePrefs();
          $$("[data-tool]").forEach((x) => {
            const on = x === t;
            x.classList.toggle("on", on);
            x.setAttribute("aria-pressed", on);
          });
        })
    );
    // Liste des tests : hauteur calée sur l'écran, raccourcis vers les régions, région visible allumée.
    const ftList = $("#ftable");
    if (ftList) {
      fitFlex();
      ftList.scrollTop = flexScroll;
      const jumps = $$("[data-jump]");
      const spy = () => {
        flexScroll = ftList.scrollTop;
        const top = ftList.getBoundingClientRect().top + 4;
        const first = $$(".frow", ftList).find((r) => r.getBoundingClientRect().bottom > top);
        const n = first ? first.dataset.n : "01";
        const atEnd = ftList.scrollTop + ftList.clientHeight >= ftList.scrollHeight - 2;
        const gi = atEnd ? FLEX_GROUPS.length - 1 : FLEX_GROUPS.findIndex((g) => n >= g.from && n <= g.to);
        jumps.forEach((j, i) => {
          j.classList.toggle("on", i === gi);
          j.setAttribute("aria-current", i === gi);
        });
      };
      ftList.addEventListener("scroll", spy, { passive: true });
      jumps.forEach(
        (j) =>
          (j.onclick = () => {
            const row = document.getElementById("f-" + FLEX_GROUPS[+j.dataset.jump].from);
            if (row) ftList.scrollTo({ top: row.offsetTop - ftList.firstElementChild.offsetTop, behavior: "smooth" });
          })
      );
      spy();
    }
    const lg = $("#btn-legend");
    if (lg) lg.onclick = legendSheet;
    const redrawRow = (n) => {
      const row = document.getElementById("f-" + n);
      if (!row) return;
      row.outerHTML = flexRowHTML(b, prev, DEF.flex.find((it) => it.n === n), route.vid);
    };
    const ft = $("#ftable");
    if (ft)
      ft.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-act]");
        if (!btn) return;
        const row = btn.closest(".frow");
        const n = row.dataset.n;
        const act = btn.dataset.act;
        b.flex[n] = b.flex[n] || {};
        if (act === "g") {
          const s = btn.closest(".fside").dataset.s;
          b.flex[n][s] = flexTap(b.flex[n][s], curTool(), +btn.dataset.g);
        } else if (act === "N" || act === "a") {
          const s = btn.closest(".fside").dataset.s;
          const v = Object.assign({}, b.flex[n][s]);
          if (v[act]) delete v[act];
          else v[act] = true;
          b.flex[n][s] = v;
        } else if (act === "x" || act === "f") {
          const t = (b.treat[n] = Object.assign({}, b.treat[n]));
          if (t[act]) delete t[act];
          else t[act] = true;
        }
        touch();
        // La ligne touchée et celle dont la bande vidéo était ouverte sont redessinées.
        redrawRow(n);
        const tabEx = $('[data-tab="ex"]');
        if (tabEx) tabEx.innerHTML = `Exercices${programmeIds(b).length ? ` <span class="btab-n">${programmeIds(b).length}</span>` : ""}`;
      });

    // Onglet 3 : exercices
    const exw = $("#ex-wrap");
    const exs = $("#ex-search");
    const exRubs = $("#ex-rubs");
    const exRefresh = () => {
      exw.innerHTML = programmeHTML(b);
      if (exRubs) exRubs.innerHTML = exRubsHTML(b);
    };
    if (exs && exw) exs.oninput = () => ((exQuery = exs.value), exRefresh());
    if (exRubs && exw)
      exRubs.addEventListener("click", (e) => {
        const op = e.target.closest("[data-exopen]");
        if (!op) return;
        exOpen = op.dataset.exopen;
        if (exQuery) {
          exQuery = "";
          if (exs) exs.value = "";
        }
        exRefresh();
        // On remonte au début des vidéos, juste sous le bandeau.
        const band = $(".ex-band");
        const lib = $("#ex-lib");
        if (band && lib && lib.getBoundingClientRect().top < band.getBoundingClientRect().bottom)
          window.scrollTo({ top: window.scrollY + lib.getBoundingClientRect().top - band.getBoundingClientRect().bottom - 8, behavior: "smooth" });
      });
    if (exw)
      exw.addEventListener("click", (e) => {
        const pick = e.target.closest("[data-pick]");
        if (pick) {
          const id = pick.dataset.pick;
          const i = b.exercises.indexOf(id);
          if (i >= 0) b.exercises.splice(i, 1);
          else b.exercises.push(id);
          touch();
          exRefresh();
          const cnt = $("#ex-count");
          if (cnt) cnt.textContent = exCountText(b);
          const tabEx = $('[data-tab="ex"]');
          if (tabEx) tabEx.innerHTML = `Exercices${programmeIds(b).length ? ` <span class="btab-n">${programmeIds(b).length}</span>` : ""}`;
          return;
        }
        const fi = e.target.closest("[data-fiche]");
        if (fi) {
          const list = (b.fiches = b.fiches || []);
          const i = list.indexOf(fi.dataset.fiche);
          if (i >= 0) list.splice(i, 1);
          else list.push(fi.dataset.fiche);
          touch();
          exRefresh();
          const cnt = $("#ex-count");
          if (cnt) cnt.textContent = exCountText(b);
          return;
        }
        const c = e.target.closest("[data-shown]");
        if (!c) return;
        const m = ((S.state.exShown = S.state.exShown || {})[b.patientId] = S.state.exShown[b.patientId] || {});
        m[c.dataset.shown] = !m[c.dataset.shown];
        touch();
        exRefresh();
      });
  }

  function renderKeepScroll() {
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }

  S.onSaved(() => {
    const el = $("#save-state");
    if (el) {
      const d = new Date();
      el.textContent = `✓ Enregistré ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      el.classList.remove("pending");
    }
  });

  /* =========================================================
   * APERÇU / IMPRESSION : feuille A4 paysage identique au papier
   * ========================================================= */
  function statPrint(b) {
    const parts = [["OX", "genou"], ["PS", "pied"], ["L", "L"], ["T", "T"], ["SI", "SI"]]
      .map(([lbl, k]) => {
        const d = statValue(b, k, "D"), g = statValue(b, k, "G");
        return d || g ? `${lbl} D : ${d || "–"} · G : ${g || "–"}` : "";
      })
      .filter(Boolean);
    return parts.length ? esc(parts.join("   |   ")) + "<br />" : "";
  }

  function printSheetHTML(b) {
    const p = S.patient(b.patientId);
    // Schéma + calque d'encre superposés : on ne dessine jamais l'image dans le canvas,
    // sinon toDataURL échoue quand la page est ouverte en file:// (canvas « contaminé »).
    const draw = (k) => {
      const d = DEF.drawings[k];
      const inkLayer = b.ink[k].length ? `<img src="${Ink.renderToDataURL(b.ink[k], d.w, d.h, null, 1.5, true)}" alt="" />` : "";
      return `<span class="ps-stack"><img src="${d.img}" alt="" />${inkLayer}</span>`;
    };
    const lineInk = (k) => ((b.ink[k] || []).length ? `<img class="ps-line-ink" src="${Ink.renderToDataURL(b.ink[k], LINE_W, LINE_H, null, 1.5, true)}" alt="" />` : "");
    const textZone = (key, w) => {
      const f = b[key];
      const img = f.ink && f.ink.length ? `<img src="${Ink.renderToDataURL(f.ink, w, padH(key, b), null, 1)}" alt="" />` : "";
      return `${f.text ? `<p>${esc(f.text)}</p>` : ""}${img}`;
    };
    const flexRows = DEF.flex
      .map((it) => {
        const v = b.flex[it.n] || {};
        const t = (b.treat || {})[it.n] || {};
        const tr = (t.x ? DEF.treat.x.symbol : "") + (t.f ? DEF.treat.f.symbol : "");
        return `<div class="ps-frow ${it.sep ? "sep" : ""}"><span class="ps-tr">${tr}</span><span>${it.n} ${esc(it.label)}</span><span>${glyph(v.D)}</span><span>${glyph(v.G)}</span></div>`;
      })
      .join("");
    const ex = programmeIds(b).map(exById);
    const page1 = `
      <div class="ps">
        <div class="ps-left">
          <div class="ps-h-logo"><img src="assets/dino-logo.png" alt="" /></div>
          <div class="ps-h-name"><div class="ps-box"><span class="ps-l">Nom :</span> <b>${esc(p.nom.toUpperCase())} ${esc(p.prenom)}</b>${p.naissance ? ` · ${fmt(p.naissance)}` : ""}${b.assurance ? ` · ${ASSUR[b.assurance] || ""}` : ""}${b.header.admin ? `<div class="ps-admin"><span class="ps-l"><u>Admin</u> :</span> ${esc(b.header.admin)}</div>` : ""}</div><div class="ps-box">${b.header.info ? `<span class="ps-l">Remarques :</span> ${esc(b.header.info)}` : ""}</div></div>
          <div class="ps-h-small">${["f1", "f2", "f3", "f4"].map((k, i) => `<div class="ps-box sm"><span class="ps-l">${i + 1}</span> ${esc(b.header[k])}</div>`).join("")}</div>
          <div class="ps-box ps-diag"><span class="ps-l">Diagnostic :</span>${textZone("diagnostic", padW("diagnostic"))}</div>
          <div class="ps-box ps-anam"><span class="ps-l">Anamnèse :</span>${textZone("anamnese", padW("anamnese"))}</div>
          <div class="ps-box ps-date"><span class="ps-l">Date :</span> <b>${fmt(b.date)}</b></div>
          <div class="ps-box ps-img ps-douleur"><span class="ps-l">Statique – Douleur – Irradiations</span>${draw("douleur")}<span class="ps-u">${statPrint(b)}U : ${lineInk("u")}${esc(b.u || "")}</span></div>
          <div class="ps-box ps-img ps-mob"><span class="ps-l">Statique – Mobilité</span>${draw("mobilite")}</div>
          <div class="ps-box ps-img ps-trig"><span class="ps-l">Triggerpoints</span>${draw("trigger")}</div>
          <div class="ps-box ps-checks">${DEF.checks.map((c) => `<span class="ps-cb">${b.checks[c.id] ? "☑" : "☐"} ${esc(c.label)}</span>`).join("")}</div>
          <div class="ps-box ps-spm"><div>SP : ${lineInk("sp")}${esc(b.sp || "")}</div><div>M : ${lineInk("m")}${esc(b.m || "")}</div></div>
        </div>
        <div class="ps-right">
          <div class="ps-legend">
            <span><b>OK</b> Longueur optimale</span>
            ${DEF.scale.short.map((l, i) => `<span>${glyph({ d: "short", g: i + 1 })} ${esc(l)}</span>`).join("")}
            ${DEF.scale.long.map((l, i) => `<span>${glyph({ d: "long", g: i + 1 })} ${esc(l)}</span>`).join("")}
            <span><b>N</b> Léger particip. du nerf</span><span><b>ɑ</b> L'articulation empêche le mouvement</span>
            ${["x", "f"].map((k) => `<span><b>${DEF.treat[k].symbol}</b> ${esc(DEF.treat[k].label)}</span>`).join("")}
          </div>
          <div class="ps-box ps-flex">
            <div class="ps-frow head"><span></span><span>Flexibilité</span><span>Droite</span><span>Gauche</span></div>
            ${flexRows}
          </div>
        </div>
        <div class="ps-foot">© Copyright 2022 MEDI-ACADEMIE GmbH, DINO Physiothérapie et rééducation, Rue de Lausanne 60, 1020 Renens · Bilan établi par ${esc(S.therapist(b.therapistId).name)} · ${esc(b.type)} · réf. ${esc(b.id)}</div>
      </div>`;
    const fis = ficheIds(b).map(ficheById);
    const page2 = ex.length || fis.length
      ? `<div class="ps ps-page2">
          <h2>Programme d'exercices à domicile — ${esc(p.prenom)} ${esc(p.nom)}</h2>
          <p>Préparé par ${esc(S.therapist(b.therapistId).name)} le ${fmt(b.date)}. ${fis.length ? "Les vidéos et les fiches sont disponibles" : "Les vidéos sont disponibles"} dans votre espace patient.</p>
          ${ex.length ? `<ol>${ex.map((e) => `<li><b>${esc(e.title)}</b> — ${esc(e.dose)} <small>(${esc(DEF.regions[e.region])})</small></li>`).join("")}</ol>` : ""}
          ${fis.length ? `<h3>Fiches d'exercices A4</h3><ul>${fis.map((f) => `<li><b>${esc(f.title)}</b> — ${fichePages(f)}</li>`).join("")}</ul>` : ""}
        </div>`
      : "";
    return page1 + page2;
  }

  // Aperçu du PDF comme une vraie visionneuse : plein écran, feuilles blanches sur fond sombre,
  // numéro de page, zoom par gros boutons (et à deux doigts), rendu net à toutes les tailles.
  function openPrintPreview(b) {
    const p = S.patient(b.patientId);
    const root = document.getElementById("print-root");
    root.innerHTML = printSheetHTML(b);
    const fileName = `${b.date}_${p.nom}_${p.prenom}_${b.type}`.replace(/\s+/g, "-");
    const MM = 96 / 25.4;
    const PW = 297 * MM, PH = 210 * MM; // A4 paysage
    const tmp = document.createElement("div");
    tmp.innerHTML = printSheetHTML(b);
    const pages = [...tmp.children];
    overlay.innerHTML = `
      <div class="pdfv" role="dialog" aria-modal="true" aria-label="Aperçu du PDF">
        <header class="pdfv-bar">
          <button class="pdfv-btn" data-act="close">${ic("back")}Fermer</button>
          <div class="pdfv-title">
            <b>${esc(fileName)}.pdf</b>
            <span id="pv-page" aria-live="polite">Page 1 sur ${pages.length}</span>
          </div>
          <button class="pdfv-btn primary" id="pv-print">${ic("file")}Imprimer / Enregistrer en PDF</button>
        </header>
        <div class="pdfv-stage" id="pv-stage">
          <div class="pdfv-pages">
            ${pages.map((_, n) => `<div class="pdfv-page" data-n="${n + 1}" aria-label="Page ${n + 1} sur ${pages.length}"></div>`).join("")}
            <p class="pdfv-hint">Sur iPad : touchez « Imprimer / Enregistrer en PDF », puis « Imprimer » et écartez deux doigts sur l'aperçu : le PDF s'ouvre, prêt à partager ou à enregistrer dans Fichiers.</p>
          </div>
        </div>
        <div class="pdfv-zoom" role="toolbar" aria-label="Taille de l'aperçu">
          <button class="pdfv-btn" data-z="page">Page entière</button>
          <button class="pdfv-btn" data-z="width">Pleine largeur</button>
          <span class="pdfv-sep" aria-hidden="true"></span>
          <button class="pdfv-btn round" data-z="out" aria-label="Plus petit">−</button>
          <span class="pdfv-pct" id="pv-pct">100 %</span>
          <button class="pdfv-btn round" data-z="in" aria-label="Plus grand">+</button>
        </div>
      </div>`;
    overlay.hidden = false;
    overlay.onclick = null;
    const el = overlay.firstElementChild;
    const stage = $("#pv-stage", el);
    $$(".pdfv-page", el).forEach((holder, n) => holder.appendChild(pages[n]));
    let k = 1;
    let mode = "width"; // "page", "width" ou "free"
    const PAD = 24;
    const fitK = (m) =>
      m === "page"
        ? Math.min((stage.clientWidth - 2 * PAD) / PW, (stage.clientHeight - PAD - 110) / PH)
        : (stage.clientWidth - 2 * PAD) / PW;
    function apply(newK, keepCenter) {
      newK = Math.max(0.3, Math.min(3, newK));
      const cx = (stage.scrollLeft + stage.clientWidth / 2) / (stage.scrollWidth || 1);
      const cy = (stage.scrollTop + stage.clientHeight / 2) / (stage.scrollHeight || 1);
      k = newK;
      $$(".pdfv-page", el).forEach((h) => {
        h.style.width = PW * k + "px";
        h.style.height = PH * k + "px";
        h.firstElementChild.style.transform = `scale(${k})`;
      });
      $("#pv-pct", el).textContent = Math.round(k * 100) + " %";
      $$("[data-z=page], [data-z=width]", el).forEach((x) => x.classList.toggle("on", x.dataset.z === mode));
      if (keepCenter) {
        stage.scrollLeft = cx * stage.scrollWidth - stage.clientWidth / 2;
        stage.scrollTop = cy * stage.scrollHeight - stage.clientHeight / 2;
      }
      pageNow();
    }
    function pageNow() {
      const mid = stage.getBoundingClientRect().top + stage.clientHeight / 2;
      let cur = 1;
      $$(".pdfv-page", el).forEach((h) => {
        if (h.getBoundingClientRect().top <= mid) cur = +h.dataset.n;
      });
      $("#pv-page", el).textContent = `Page ${cur} sur ${pages.length}`;
    }
    const refit = () => {
      if (!document.body.contains(el)) return window.removeEventListener("resize", refit);
      if (mode !== "free") apply(fitK(mode), false);
    };
    window.addEventListener("resize", refit);
    stage.addEventListener("scroll", pageNow, { passive: true });
    $$("[data-z]", el).forEach(
      (btn) =>
        (btn.onclick = () => {
          const z = btn.dataset.z;
          if (z === "page" || z === "width") {
            mode = z;
            apply(fitK(z), false);
            stage.scrollTo({ left: 0 });
          } else {
            mode = "free";
            apply(z === "in" ? k * 1.25 : k / 1.25, true);
          }
        })
    );
    // Zoom à deux doigts, en plus des boutons (jamais le seul moyen).
    let pinch = null;
    stage.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length === 2) pinch = { d: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY), k };
      },
      { passive: true }
    );
    stage.addEventListener(
      "touchmove",
      (e) => {
        if (!pinch || e.touches.length !== 2) return;
        e.preventDefault();
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        mode = "free";
        apply(pinch.k * (d / pinch.d), true);
      },
      { passive: false }
    );
    stage.addEventListener("touchend", (e) => e.touches.length < 2 && (pinch = null), { passive: true });
    requestAnimationFrame(() => apply(fitK(mode), false));
    $("[data-act=close]", el).onclick = () => {
      window.removeEventListener("resize", refit);
      closeSheet();
    };
    $("#pv-print", el).onclick = () => {
      if (CFG.noPrint) {
        return toast("Démonstration en ligne : l'impression est désactivée ici. Dans la vraie application, ce bouton imprime la feuille ou crée le PDF.");
      }
      const old = document.title;
      document.title = fileName;
      try {
        window.print();
      } catch (e) {}
      document.title = old;
    };
  }

  /* =========================================================
   * ÉCRAN DIRECTION : tous les bilans + suivi du cabinet
   * ========================================================= */
  /* ---------- Accueil de la Direction : 3 grandes fenêtres ---------- */
  // Toute l'équipe (physios et Direction) ; les inactifs (partis du cabinet) restent dans la liste, en dernier, marqués « Inactif ».
  const physiosList = () => S.state.therapists.filter((t) => t.active !== false);
  const formerList = () => S.state.therapists.filter((t) => t.active === false);
  const roleLabel = (t) => (t.role === "direction" ? "Direction" : "");
  const bilansOfTherapist = (id) => S.state.bilans.filter((b) => b.therapistId === id);
  const statusPill = (b) => `<span class="pill ${b.status === "termine" ? "ok" : "warn"}">${b.status === "termine" ? "Terminé" : "Incomplet"}</span>`;

  function renderHub() {
    const st = S.state;
    const drafts = st.bilans.filter((b) => b.status === "brouillon").length;
    app.innerHTML = `
      ${brandBar()}
      <main class="page">
        <h1>Que voulez-vous consulter ?</h1>
        <div class="hub">
          <button class="hub-card" data-go="patients">
            <span class="hub-ico">${ic("folder")}</span>
            <span class="hub-label">Patients</span>
            <span class="hub-text">Chercher un patient par son nom ou sa date de naissance</span>
            <span class="hub-big"><b>${st.patients.length}</b> patients</span>
            <span class="hub-open">Ouvrir ${ic("arrow")}</span>
          </button>
          <button class="hub-card" data-go="physios">
            <span class="hub-ico">${ic("users")}</span>
            <span class="hub-label">Physios</span>
            <span class="hub-text">L'équipe et les bilans de chacun</span>
            <span class="hub-big"><b>${physiosList().length}</b> personnes</span>
            <span class="hub-open">Ouvrir ${ic("arrow")}</span>
          </button>
          <button class="hub-card" data-go="kpi">
            <span class="hub-ico">${ic("chart")}</span>
            <span class="hub-label">Activité</span>
            <span class="hub-text">Les visites du jour et de la semaine, les bilans incomplets, les exercices à montrer</span>
            <span class="hub-big ${drafts ? "warn" : ""}"><b>${drafts}</b> ${drafts > 1 ? "bilans incomplets" : "bilan incomplet"}</span>
            <span class="hub-open">Ouvrir ${ic("arrow")}</span>
          </button>
        </div>
      </main>`;
    bindBrandBar();
    $$("[data-patient]").forEach((b) => (b.onclick = () => go("patient", { patientId: b.dataset.patient })));
    $$("[data-go]").forEach(
      (c) => (c.onclick = () => go({ patients: "home", physios: "physios", kpi: "kpi" }[c.dataset.go], c.dataset.go === "patients" ? { list: true } : {}))
    );
  }

  /* ---------- Fenêtre « Physiothérapeutes » : l'équipe (gérée par la Direction) ---------- */
  function physioCardHTML(t) {
    const mine = bilansOfTherapist(t.id).sort((a, b) => b.updatedAt - a.updatedAt);
    const todo = mine.filter((b) => b.status === "brouillon").length;
    return `<button class="patient-card ${t.active === false ? "former" : ""}" data-physio="${t.id}">
      <span class="pc-main"><b>${esc(t.name)}${t.active === false ? ` <span class="pill">Inactif</span>` : ""}</b><small>${[roleLabel(t), plur(mine.length, "bilan", "bilans"), todo ? `${todo} incomplet${todo > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ")}</small></span>
      <span class="pc-last">${mine[0] ? `Dernier bilan<br /><b>${fmt(mine[0].date)}</b>` : `<span class="muted">Aucun bilan</span>`}</span>
      <span class="go" aria-hidden="true">›</span>
    </button>`;
  }
  function renderPhysios() {
    const q = norm(route.q || "");
    const match = (t) => !q || norm(t.name).includes(q);
    const list = physiosList().filter(match);
    const former = formerList().filter(match);
    app.innerHTML = `
      ${brandBar()}
      <main class="page">
        <div class="page-head">
          ${canSeeAll() ? `<button class="btn big primary" id="btn-add-member"><span class="plus">+</span> Ajouter une personne</button>` : ""}
        </div>
        <label class="search" for="search">
          ${ic("search")}
          <input id="search" type="search" placeholder="Chercher par nom" value="${esc(route.q || "")}" autocomplete="off" />
        </label>
        <div class="patient-list">
          ${list.length + former.length ? list.concat(former).map(physioCardHTML).join("") : `<p class="empty-state">Personne trouvée avec ce nom.</p>`}
        </div>
      </main>`;
    bindBrandBar();
    const add = $("#btn-add-member");
    if (add) add.onclick = openAddMember;
    const search = $("#search");
    search.oninput = () => {
      route.q = search.value;
      const pos = search.selectionStart;
      renderPhysios();
      const s2 = $("#search");
      s2.focus();
      s2.setSelectionRange(pos, pos);
    };
    $$("[data-physio]").forEach((c) => (c.onclick = () => go("physio", { physioId: c.dataset.physio })));
  }

  // Affiche un code en grand, à donner à la personne.
  function showPin(t, isNew) {
    const el = openSheet(`
      <h2>${isNew ? `${esc(t.name)} est ajouté(e)` : `Nouveau code de ${esc(t.name)}`}</h2>
      <p class="lead">Donnez ce code à ${esc(firstName(t))}. Il sert à se reconnaître sur les iPad du cabinet.</p>
      <p class="pin-show" aria-label="Code ${t.pin.split("").join(" ")}">${t.pin}</p>
      <div class="sheet-actions"><button class="btn huge primary" data-act="ok">C'est noté</button></div>`);
    $("[data-act=ok]", el).onclick = () => {
      closeSheet();
      render();
    };
  }
  function openAddMember() {
    let role = "physio";
    const el = openSheet(`
      <h2>Ajouter une personne</h2>
      <form id="mb-form" class="form-grid">
        <label class="span2">Prénom et nom<input id="mb-name" required autocomplete="off" /></label>
        <div class="span2 choice-row" role="group" aria-label="Rôle">
          <button type="button" class="check on" data-role="physio"><span class="box-tick" aria-hidden="true">✓</span>Physiothérapeute</button>
          <button type="button" class="check" data-role="direction"><span class="box-tick" aria-hidden="true"></span>Direction</button>
        </div>
        <div class="sheet-actions span2">
          <button type="button" class="btn big ghost" data-act="no">Annuler</button>
          <button type="submit" class="btn big primary">Ajouter</button>
        </div>
      </form>`);
    $$("[data-role]", el).forEach(
      (b) =>
        (b.onclick = () => {
          role = b.dataset.role;
          $$("[data-role]", el).forEach((x) => {
            const on = x === b;
            x.classList.toggle("on", on);
            $(".box-tick", x).textContent = on ? "✓" : "";
          });
        })
    );
    $("[data-act=no]", el).onclick = closeSheet;
    $("#mb-form", el).onsubmit = (e) => {
      e.preventDefault();
      const name = $("#mb-name").value.trim();
      if (!name) return;
      const t = { id: S.uid("t"), name, role, pin: role === "direction" ? S.newPin() : "", active: true };
      S.state.therapists.push(t);
      S.save();
      if (role === "direction") showPin(t, true);
      else {
        closeSheet();
        render();
        toast(`${name} est ajouté(e) à la liste des noms`);
      }
    };
    setTimeout(() => $("#mb-name", el).focus(), 50);
  }

  function bilanRowsHTML(bilans, showWho) {
    if (!bilans.length) return `<p class="empty-state">Aucun bilan.</p>`;
    return `<div class="bilan-list">${bilans
      .map((b) => {
        const p = S.patient(b.patientId);
        return `<div class="bilan-row">
          <div class="br-date"><b>${fmt(b.date)}</b><small>${esc(b.type)}</small></div>
          <div class="br-meta">
            ${statusPill(b)}
            <b>${esc(p.nom.toUpperCase())} ${esc(p.prenom)}</b>
            <span class="muted">${p.naissance ? neLe(p) + " le " + fmt(p.naissance) : ""}${showWho ? " · par " + esc(S.therapist(b.therapistId).name) : ""}</span>
          </div>
          <div class="br-actions">
            <button class="btn" data-preview="${b.id}">PDF</button>
            <button class="btn primary" data-open="${b.id}">Ouvrir</button>
          </div>
        </div>`;
      })
      .join("")}</div>`;
  }
  function bindBilanRows() {
    $$("[data-open]").forEach((c) => (c.onclick = () => go("bilan", { bilanId: c.dataset.open })));
    $$("[data-preview]").forEach((c) => (c.onclick = () => openPrintPreview(S.bilan(c.dataset.preview))));
  }

  function renderPhysio() {
    const t = S.therapist(route.physioId);
    const bilans = bilansOfTherapist(t.id).sort((a, b) => (a.date < b.date ? 1 : -1));
    app.innerHTML = `
      ${brandBar()}
      <main class="page">
        <button class="btn back" id="btn-back-physios">${ic("back")}Retour</button>
        <div class="patient-head">
          <div><h1>${esc(t.name)}</h1><p class="muted">${[t.active === false ? "Inactif" : "", roleLabel(t), plur(bilans.length, "bilan", "bilans")].filter(Boolean).join(" · ")}</p></div>
        </div>
        <div class="member-actions">
          ${
            !canSeeAll()
              ? ""
              : t.active === false
              ? `<button class="btn big" data-member="back">Rendre actif</button>`
              : `${t.role === "direction" ? `<button class="btn big" data-member="pin">Nouveau code</button>` : ""}
                 <button class="btn big" data-member="rename">Changer le nom</button>
                 <button class="btn big danger-ghost" data-member="left">Rendre inactif</button>`
          }
        </div>
        <h2>Ses bilans</h2>
        ${bilanRowsHTML(bilans, false)}
      </main>`;
    bindBrandBar();
    $("#btn-back-physios").onclick = () => go("physios");
    const act = (k, fn) => {
      const b = $(`[data-member=${k}]`);
      if (b) b.onclick = fn;
    };
    act("pin", () =>
      confirmSheet(`Nouveau code pour ${t.name} ?`, "L'ancien code ne marchera plus.", "Créer un nouveau code", () => {
        t.pin = S.newPin();
        S.save();
        showPin(t, false);
      })
    );
    act("rename", () => {
      const el = openSheet(`
        <h2>Changer le nom</h2>
        <form id="rn-form" class="form-grid">
          <label class="span2">Prénom et nom<input id="rn-name" required autocomplete="off" value="${esc(t.name)}" /></label>
          <div class="sheet-actions span2">
            <button type="button" class="btn big ghost" data-act="no">Annuler</button>
            <button type="submit" class="btn big primary">Enregistrer</button>
          </div>
        </form>`);
      $("[data-act=no]", el).onclick = closeSheet;
      $("#rn-form", el).onsubmit = (e) => {
        e.preventDefault();
        const name = $("#rn-name").value.trim();
        if (!name) return;
        t.name = name;
        S.save();
        closeSheet();
        render();
      };
    });
    act("left", () => {
      const directions = S.state.therapists.filter((x) => x.role === "direction" && x.active !== false);
      if (t.role === "direction" && directions.length <= 1)
        return toast("Impossible : il faut toujours au moins une personne de la Direction");
      if (t.id === S.state.currentUserId) return toast("Vous ne pouvez pas vous désactiver vous-même");
      confirmSheet(`Rendre ${t.name} inactif ?`, "Son code ne marchera plus. Son nom reste sur tous ses bilans.", "Oui, rendre inactif", () => {
        t.active = false;
        S.save();
        render();
      }, true);
    });
    act("back", () => {
      t.active = true;
      if (t.role === "direction") {
        t.pin = S.newPin();
        S.save();
        showPin(t, false);
      } else {
        S.save();
        render();
      }
    });
    bindBilanRows();
  }

  /* ---------- Fenêtre « Activité » : on touche un chiffre pour voir la liste ---------- */
  // Activité (Direction) : vue d'ensemble du jour / de la semaine / du mois (17.12.2026).
  // La semaine commence le lundi (à confirmer avec Daniel).
  function kpiPeriod(p) {
    const today = S.todayISO();
    const d = new Date(today + "T12:00:00");
    const back = (d.getDay() + 6) % 7; // lundi = 0
    const monday = new Date(d);
    monday.setDate(d.getDate() - back);
    const mon = monday.toISOString().slice(0, 10);
    if (p === "semaine") return { from: mon, to: today, label: "cette semaine" };
    if (p === "mois") return { from: today.slice(0, 7) + "-01", to: today, label: "ce mois-ci" };
    return { from: today, to: today, label: "aujourd'hui" };
  }
  const daysBetween = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
  // phId : quand la Direction touche un physio, les chiffres et la liste ne montrent que lui.
  function kpiData(per, phId) {
    const st = S.state;
    const inP = (iso) => iso >= per.from && iso <= per.to;
    const visits = [];
    st.bilans.forEach((b) => visitsOf(b).forEach((v) => inP(v.date) && (!phId || v.by === phId) && visits.push({ b, v })));
    // Terminé dans la période = la première date notée (quand le bilan a été terminé) tombe dans la période.
    const finished = st.bilans.filter((b) => {
      const first = b.status === "termine" && visitsOf(b)[0];
      return first && inP(first.date) && (!phId || first.by === phId);
    });
    const drafts = st.bilans.filter((b) => b.status === "brouillon" && (!phId || b.therapistId === phId));
    // Exercices pas encore montrés : dans le dernier bilan de chaque patient qui a un programme.
    const notShown = [];
    st.patients.forEach((p) => {
      const b = S.bilansOf(p.id).find((x) => programmeIds(x).length);
      if (!b || (phId && b.therapistId !== phId)) return;
      const n = programmeIds(b).filter((id) => !shown(p.id, id)).length;
      if (n) notShown.push({ p, b, n });
    });
    return { visits, finished, drafts, notShown };
  }
  function renderKpi() {
    if (!canSeeAll()) return go("home");
    const st = S.state;
    const today = S.todayISO();
    const pk = ["jour", "semaine", "mois"].includes(route.p) ? route.p : "jour";
    const per = kpiPeriod(pk);
    const phId = route.ph && S.therapist(route.ph).name !== "?" ? route.ph : null;
    const all = kpiData(per, null);
    const d = phId ? kpiData(per, phId) : all;
    const t = ["finished", "drafts", "notShown"].includes(route.k) ? route.k : "finished";
    // 3 chiffres, libellés courts : la période est déjà écrite dans le choix au-dessus.
    const exN = d.notShown.reduce((s, x) => s + x.n, 0);
    const tiles = [
      { k: "finished", n: d.finished.length, label: d.finished.length > 1 ? "bilans terminés" : "bilan terminé" },
      { k: "drafts", n: d.drafts.length, label: d.drafts.length > 1 ? "bilans incomplets" : "bilan incomplet", warn: d.drafts.length > 0 },
      { k: "notShown", n: exN, label: exN > 1 ? "exercices à montrer" : "exercice à montrer", sub: d.notShown.length ? `chez ${plur(d.notShown.length, "patient", "patients")}` : "", warn: exN > 0 }
    ];
    // Visites par physio : juste indicatif, les 5 plus actifs de la période (calculé sur tout le cabinet).
    const everyPh = physiosList()
      .map((ph) => ({ ph, n: all.visits.filter((x) => x.v.by === ph.id).length }))
      .sort((a, b) => b.n - a.n || a.ph.name.localeCompare(b.ph.name));
    const byPhysio = everyPh.slice(0, 5);
    const max = Math.max(1, ...byPhysio.map((x) => x.n));
    const total = everyPh.reduce((s, x) => s + x.n, 0);
    const none = everyPh.filter((x) => !x.n).length;
    const avg = everyPh.length ? (total / everyPh.length).toFixed(1).replace(".", ",").replace(",0", "") : "0";
    // À surveiller : résumé en 3 familles ; on touche une famille pour voir les patients.
    const age = (iso) => daysBetween(iso, today);
    const W = [
      {
        k: "draft",
        label: "Incomplets depuis plus d'un jour",
        rows: d.drafts
          .filter((b) => age(b.date) >= 1)
          .sort((a, b) => (a.date < b.date ? -1 : 1))
          .map((b) => ({ p: S.patient(b.patientId), why: `depuis ${age(b.date)} jour${age(b.date) > 1 ? "s" : ""} · ${S.therapist(b.therapistId).name}` }))
      },
      {
        k: "ex",
        label: "Exercices pas encore montrés",
        rows: d.notShown.map((x) => ({ p: x.p, why: `${plur(x.n, "exercice", "exercices")} · ${S.therapist(x.b.therapistId).name}` }))
      },
      {
        k: "old",
        label: "Pas de bilan depuis plus de 6 mois",
        rows: phId
          ? []
          : st.patients
              .map((p) => ({ p, last: S.bilansOf(p.id)[0] }))
              .filter((x) => x.last && age(x.last.date) > 182)
              .map((x) => ({ p: x.p, why: `dernier bilan le ${fmt(x.last.date)}` }))
      }
    ].filter((w) => !(phId && w.k === "old"));
    const wOpen = W.find((w) => w.k === route.wCat);
    const wShow = wOpen ? (route.wAll ? wOpen.rows : wOpen.rows.slice(0, 8)) : [];
    // Liste sous les chiffres : selon la carte choisie (et le physio choisi).
    const uniq = (arr) => [...new Map(arr.map((b) => [b.id, b])).values()].sort((x, y) => (x.date < y.date ? 1 : -1));
    const lists = {
      finished: { title: `Bilans terminés ${per.label}`, bilans: uniq(d.finished) },
      drafts: { title: "Bilans incomplets", bilans: uniq(d.drafts) },
      notShown: { title: "Bilans avec des exercices pas encore montrés", bilans: uniq(d.notShown.map((x) => x.b)) }
    };
    const L = lists[t];
    const shownN = route.more || 20;
    const P = [
      ["jour", "Aujourd'hui"],
      ["semaine", "Cette semaine"],
      ["mois", "Ce mois-ci"]
    ];
    const phName = phId ? S.therapist(phId).name : "";

    app.innerHTML = `
      ${brandBar()}
      <main class="page kpi-page">
        <div class="kpi-top">
          <div class="kpi-seg" role="group" aria-label="Période">
            ${P.map(([k, l]) => `<button class="${pk === k ? "on" : ""}" data-p="${k}" aria-pressed="${pk === k}">${l}</button>`).join("")}
          </div>
          ${phId ? `<div class="kpi-who"><span>Chiffres de <b>${esc(phName)}</b></span><button class="btn small" id="kpi-all">Voir tout le cabinet</button></div>` : ""}
        </div>
        <div class="kpi-tiles">
          ${tiles.map((x) => `<button class="kpi-tile ${t === x.k ? "on" : ""} ${x.warn ? "warn" : ""}" data-k="${x.k}" aria-pressed="${t === x.k}"><b>${x.n}</b><span>${x.label}</span>${x.sub ? `<small>${x.sub}</small>` : ""}</button>`).join("")}
        </div>
        <div class="kpi-grid ${byPhysio.length > 6 ? "many" : ""}">
          <section class="box kpi-card">
            <h3>${everyPh.length > 5 ? `Les 5 physios avec le plus de visites ${per.label}` : `Visites ${per.label} par physio`}</h3>
            <p class="kpi-sum">${
              total
                ? `En moyenne <b>${avg}</b> par physio${none ? ` · <b>${none}</b> sans visite` : ""}`
                : "Aucune visite notée pour l'instant."
            }</p>
            <div class="kpi-cols" role="list" style="--n:${Math.min(byPhysio.length, 10)};--np:${Math.min(byPhysio.length, 7)}">
              ${byPhysio
                .map(
                  ({ ph, n }) =>
                    `<button class="kpi-col ${phId === ph.id ? "on" : ""}" role="listitem" data-kphysio="${ph.id}" aria-pressed="${phId === ph.id}" aria-label="${esc(ph.name)} : ${n ? plur(n, "visite", "visites") : "aucune visite"}"><b>${n}</b><span class="kpi-col-bar"><i style="height:${n ? Math.max(6, Math.round((n / max) * 100)) : 0}%"></i></span><span class="kpi-col-name">${esc(ph.name.split(" ")[0])}<small>${esc(ph.name.split(" ").slice(1).join(" "))}</small></span></button>`
                )
                .join("")}
            </div>
            <p class="kpi-hint">Touchez un physio pour voir ses chiffres.${everyPh.length > 5 ? ` Les autres : onglet <button class="link-btn" id="kpi-physios">Physios</button>.` : ""}</p>
          </section>
          <section class="box kpi-card">
            <h3>À surveiller${phId ? ` · ${esc(phName)}` : ""}</h3>
            ${W.map(
              (w) => `<button class="kpi-wcat ${wOpen === w ? "on" : ""}" data-wcat="${w.k}" aria-expanded="${wOpen === w}" ${w.rows.length ? "" : "disabled"}>
                <span>${w.label}</span><b class="${w.rows.length ? "warn" : ""}">${w.rows.length}</b><span class="go" aria-hidden="true">${w.rows.length ? (wOpen === w ? "▾" : "›") : ""}</span>
              </button>
              ${
                wOpen === w
                  ? `<div class="kpi-wlist">${wShow
                      .map((x) => `<button class="kpi-watch" data-kpatient="${x.p.id}"><b>${esc(x.p.nom.toUpperCase())} ${esc(x.p.prenom)}</b><small>${esc(x.why)}</small></button>`)
                      .join("")}${w.rows.length > 8 ? `<button class="btn small kpi-more" id="kpi-wall">${route.wAll ? "Afficher moins" : `Voir les ${w.rows.length - 8} autres`}</button>` : ""}</div>`
                  : ""
              }`
            ).join("")}
          </section>
        </div>
        <h2 class="kpi-list-t">${esc(L.title)}${phId ? ` · ${esc(phName)}` : ""}</h2>
        ${L.bilans.length ? bilanRowsHTML(L.bilans.slice(0, shownN), true) : `<p class="empty-state">Aucun bilan.</p>`}
        ${L.bilans.length > shownN ? `<button class="btn big kpi-more" id="kpi-more">Voir les bilans suivants · ${L.bilans.length - shownN} de plus</button>` : ""}
      </main>`;
    bindBrandBar();
    const on = (sel, fn) => document.querySelectorAll(sel).forEach((c) => (c.onclick = () => fn(c)));
    on("[data-p]", (c) => ((route.p = c.dataset.p), (route.more = 0), renderKpi()));
    on("[data-k]", (c) => ((route.k = c.dataset.k), (route.more = 0), renderKpi()));
    on("[data-kphysio]", (c) => ((route.ph = route.ph === c.dataset.kphysio ? null : c.dataset.kphysio), (route.more = 0), (route.wAll = false), renderKpi()));
    on("#kpi-physios", () => go("physios"));
    on("#kpi-all", () => ((route.ph = null), (route.more = 0), renderKpi()));
    on("[data-wcat]", (c) => ((route.wCat = route.wCat === c.dataset.wcat ? null : c.dataset.wcat), (route.wAll = false), renderKpi()));
    on("#kpi-wall", () => ((route.wAll = !route.wAll), renderKpi()));
    on("#kpi-more", () => ((route.more = shownN + 20), renderKpi()));
    on("[data-kpatient]", (c) => go("patient", { patientId: c.dataset.kpatient }));
    bindBilanRows();
  }

  /* =========================================================
   * PORTAIL PATIENT (aperçu phase 4) : exercices choisis par le physio
   * ========================================================= */
  function renderPortal() {
    const p = S.patient(route.patientId || "p-1");
    const b = S.bilansOf(p.id).find((x) => programmeIds(x).length || ficheIds(x).length);
    const ex = b ? programmeIds(b).map(exById) : [];
    const fis = b ? ficheIds(b).map(ficheById) : [];
    const regions = [...new Set([...ex.map((e) => e.region), ...fis.map((f) => f.region)])];
    app.innerHTML = `
      <main class="portal">
        <button class="btn back" id="btn-back">${ic("back")}Quitter l'aperçu patient</button>
        <div class="phone">
          <div class="ph-top"><img src="assets/dino-logo.png" alt="" /><span>Mon programme</span></div>
          <h1>Bonjour ${esc(p.prenom)}</h1>
          ${
            b
              ? `<p class="muted">Programme préparé par <b>${esc(S.therapist(b.therapistId).name)}</b> le ${fmt(b.date)}.</p>
            <div class="region-chips">${regions.map((r) => `<span class="chip on">${esc(DEF.regions[r])}</span>`).join("")}</div>
            ${fis.length ? `<section class="ph-fiches"><h2>${fis.length > 1 ? "Vos fiches d'exercices" : "Votre fiche d'exercices"}</h2>
              ${fis.map((f) => `<div class="ph-fiche"><span class="fi-ic" aria-hidden="true">PDF</span><span><b>${esc(f.title)}</b><br><span class="muted">Fiche A4 · ${fichePages(f)}</span></span>
                <a class="btn ph-fi-open" href="${ficheUrl(f)}" target="_blank" rel="noopener">Ouvrir la fiche</a></div>`).join("")}
              <p class="muted">Pour l'imprimer : ouvrez la fiche, puis touchez « Imprimer » ou « Partager ».</p></section>` : ""}
            <div class="ph-list">
              ${ex
                .map(
                  (e, i) => `
                <article class="ph-ex">
                  <div class="ph-video"><span class="play" aria-hidden="true">${ic("play")}</span><small>Vidéo de l'exercice</small></div>
                  <div class="ph-ex-body">
                    <span class="muted small">${i + 1} / ${ex.length} · ${esc(DEF.regions[e.region])}</span>
                    <b>${esc(e.title)}</b>
                    <span>${esc(e.dose)}</span>
                    <button class="btn done" data-done="${e.id}">Fait aujourd'hui</button>
                  </div>
                </article>`
                )
                .join("")}
            </div>`
              : `<p>Votre physiothérapeute n'a pas encore choisi d'exercices.</p>`
          }
        </div>
      </main>`;
    $("#btn-back").onclick = lock;
    $$("[data-done]").forEach(
      (btn) =>
        (btn.onclick = () => {
          btn.classList.toggle("on");
          btn.textContent = btn.classList.contains("on") ? "✓ Fait aujourd'hui" : "Fait aujourd'hui";
        })
    );
  }

  /* ---------- Démarrage ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.hidden) closeSheet();
  });
  render();

  // Démo publique : bandeau permanent + accueil à la première connexion.
  function showWelcome(role) {
    if (!CFG.publicDemo) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem("dino-demo-welcome") === "1";
    } catch (e) {}
    if (seen) return;
    const pc = CFG.device === "ordinateur";
    const touch = pc ? "Clique sur" : "Touche";
    const first =
      role === "direction"
        ? `${touch} une des 3 grandes cases : <b>Patients</b>, <b>Physios</b> ou <b>Activité</b>.`
        : `${touch} <b>« DUPONT Marie »</b>, puis ${pc ? "sur " : ""}<b>« Ouvrir »</b> pour voir un bilan rempli.`;
    const el = openSheet(`
      <h2>Bienvenue dans la démonstration</h2>
      <p class="lead">Essaie librement : rien ne peut être cassé, les patients sont fictifs.</p>
      <ol class="welcome-steps">
        <li>${first}</li>
        <li><b>Dessine</b> sur les squelettes ${pc ? "avec la souris (bouton gauche enfoncé)" : "avec l'Apple Pencil"}. La couleur se choisit en haut de l'écran.</li>
        <li>Dans un bilan, les 3 onglets suivent ta feuille : <b>Anamnèse</b>, <b>Examen</b> (schémas, statique, flexibilité), <b>Exercices</b>. En flexibilité, ${pc ? "clique" : "touche"} directement une case.</li>
      </ol>
      <p class="muted">Quand tu as fini, touche <b>« Déconnexion »</b> en haut à droite : l'iPad revient au clavier pour la personne suivante.</p>
      <div class="sheet-actions"><button class="btn huge primary" data-act="go">Commencer</button></div>`);
    $("[data-act=go]", el).onclick = () => {
      try {
        sessionStorage.setItem("dino-demo-welcome", "1");
      } catch (e) {}
      closeSheet();
    };
  }
  if (CFG.publicDemo) {
    const banner = document.createElement("div");
    banner.className = "demo-banner";
    banner.innerHTML = `<span><b>Démonstration</b> · patients fictifs, tu peux tout essayer</span>${
      CFG.feedbackUrl ? `<a href="${esc(CFG.feedbackUrl)}" target="_blank" rel="noopener">Donner mon avis ›</a>` : ""
    }`;
    document.body.insertBefore(banner, app);
    if (S.me()) showWelcome(S.me().role);
  }
})();
