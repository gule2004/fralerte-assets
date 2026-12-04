// =========================================================================
// SUIVI DES BUGS (bêta)
// Signalement, liste partagée, votes « moi aussi », commentaires.
// Le statut se change en mode administrateur (clé lue sur le serveur).
// =========================================================================
(function(){
  const API = "api/bugs";
  const TOKEN_KEY = "r14_bug_admin_token";
  const CAT = { affichage: "Affichage / interface", appel_ia: "Appel / appelant IA", carte: "Carte / itinéraires",
    engins_radio: "Engins / radio", fiche: "Fiche d'intervention", sessions: "Sessions / multijoueur", comptes: "Comptes / connexion", autre: "Autre" };
  const SEV = { mineur: "Mineur", genant: "Gênant", bloquant: "Bloquant" };
  const STA = { nouveau: "Nouveau", confirme: "Confirmé", en_cours: "En cours", corrige: "Corrigé", rejete: "Rejeté" };
  let state = { bugs: [], admin: false, filter: "ouverts", cat: "", q: "", open: null };

  const token = () => { try{ return localStorage.getItem(TOKEN_KEY) || ""; }catch(e){ return ""; } };
  const user = () => (typeof getCurrentUser === "function" && getCurrentUser()) || "Anonyme";
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); if(m < 1) return "à l'instant"; if(m < 60) return "il y a " + m + " min"; const h = Math.round(m / 60); if(h < 24) return "il y a " + h + " h"; return new Date(t).toLocaleDateString("fr-FR"); };
  const e = s => (typeof esc === "function" ? esc(s) : String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])));

  async function api(method, path, body){
    try{
      const headers = {};
      if(body) headers["Content-Type"] = "application/json";
      if(token()) headers["X-Admin-Token"] = token();
      try{ const at = localStorage.getItem("r14_acc_token"); if(at) headers["X-Account-Token"] = at; }catch(err){}
      const r = await fetch(API + (path || ""), { method, headers, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
      if(!(r.headers.get("content-type") || "").includes("application/json")) return { offline: true };
      return { status: r.status, data: await r.json() };
    }catch(err){ return { offline: true }; }
  }

  function ensureDialog(){
    let d = document.getElementById("bugsModal");
    if(d) return d;
    d = document.createElement("dialog");
    d.id = "bugsModal";
    d.className = "custom-dialog bugs-dialog";
    d.innerHTML = `
      <div class="sessions-box bugs-box">
        <div class="sessions-header">
          <h3>🐞 Suivi des bugs <span class="beta-badge">BÊTA</span></h3>
          <button class="auth-close" type="button" data-close>✖</button>
        </div>
        <div class="bugs-tabs">
          <button type="button" class="bugs-tab active" data-btab="list">📋 Bugs signalés</button>
          <button type="button" class="bugs-tab" data-btab="new">➕ Signaler un bug</button>
        </div>

        <div id="bugsPaneList">
          <div class="bugs-filters">
            <select id="bugFilter">
              <option value="ouverts">Ouverts</option>
              <option value="corrige">Corrigés</option>
              <option value="rejete">Rejetés</option>
              <option value="tous">Tous</option>
            </select>
            <select id="bugCatFilter"><option value="">Toutes catégories</option>${Object.entries(CAT).map(([k,v]) => `<option value="${k}">${v}</option>`).join("")}</select>
            <input id="bugSearch" type="search" placeholder="Rechercher…">
          </div>
          <div id="bugsList" class="bugs-list"></div>
        </div>

        <form id="bugsPaneNew" style="display:none" autocomplete="off">
          <p class="quota-intro">Décrivez ce qui s'est passé et comment le reproduire. Les informations techniques (version, poste, navigateur) sont ajoutées automatiquement.</p>
          <div class="f"><label for="bugTitle">Titre *</label><input id="bugTitle" maxlength="120" required placeholder="Ex : la fiche ne se remplit pas après l'adresse"></div>
          <div class="bugs-row">
            <div class="f"><label for="bugCat">Catégorie</label><select id="bugCat">${Object.entries(CAT).map(([k,v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
            <div class="f"><label for="bugSev">Gravité</label><select id="bugSev">${Object.entries(SEV).map(([k,v]) => `<option value="${k}" ${k==="genant"?"selected":""}>${v}</option>`).join("")}</select></div>
          </div>
          <div class="f"><label for="bugDesc">Description</label><textarea id="bugDesc" rows="6" maxlength="4000" placeholder="1. Ce que je faisais&#10;2. Ce qui s'est passé&#10;3. Ce que j'attendais"></textarea></div>
          <div id="bugNewFeedback" class="bug-feedback"></div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">
            <button type="submit" class="btn acc">📨 Envoyer le signalement</button>
          </div>
        </form>

        <div class="sessions-footer bugs-footer">
          <button type="button" class="btn btn-sm" id="bugAdminBtn">🔑 Mode admin</button>
          <button class="btn" type="button" data-close>Fermer</button>
        </div>
      </div>`;
    document.body.appendChild(d);
    d.querySelectorAll("[data-close]").forEach(b => b.onclick = () => d.close());
    d.querySelectorAll("[data-btab]").forEach(b => b.onclick = () => showTab(b.dataset.btab));
    d.querySelector("#bugFilter").onchange = ev => { state.filter = ev.target.value; renderList(); };
    d.querySelector("#bugCatFilter").onchange = ev => { state.cat = ev.target.value; renderList(); };
    d.querySelector("#bugSearch").oninput = ev => { state.q = ev.target.value.trim().toLowerCase(); renderList(); };
    d.querySelector("#bugsPaneNew").onsubmit = submitBug;
    d.querySelector("#bugAdminBtn").onclick = toggleAdmin;
    return d;
  }

  function showTab(t){
    const d = ensureDialog();
    d.querySelectorAll("[data-btab]").forEach(b => b.classList.toggle("active", b.dataset.btab === t));
    d.querySelector("#bugsPaneList").style.display = t === "list" ? "" : "none";
    d.querySelector("#bugsPaneNew").style.display = t === "new" ? "" : "none";
    if(t === "list") load();
  }

  async function load(){
    const el = ensureDialog().querySelector("#bugsList");
    el.innerHTML = `<div class="empty">Chargement…</div>`;
    const r = await api("GET", "");
    if(r.offline || r.status !== 200){ el.innerHTML = `<div class="empty">Le serveur du suivi des bugs ne répond pas.</div>`; return; }
    state.bugs = r.data.bugs || [];
    state.admin = !!r.data.admin;
    updateAdminBtn();
    renderList();
  }

  function updateAdminBtn(){
    const b = ensureDialog().querySelector("#bugAdminBtn");
    b.textContent = state.admin ? "🔓 Admin actif (quitter)" : "🔑 Mode admin";
  }

  function renderList(){
    const el = ensureDialog().querySelector("#bugsList");
    let list = state.bugs.slice();
    if(state.filter === "ouverts") list = list.filter(b => !["corrige", "rejete"].includes(b.status));
    else if(state.filter !== "tous") list = list.filter(b => b.status === state.filter);
    if(state.cat) list = list.filter(b => b.category === state.cat);
    if(state.q) list = list.filter(b => (b.title + " " + b.desc + " #" + b.id).toLowerCase().includes(state.q));
    if(!list.length){ el.innerHTML = `<div class="empty">Aucun bug dans cette liste. 👍</div>`; return; }
    el.innerHTML = list.map(b => {
      const openB = state.open === b.id;
      return `<div class="bug-item ${openB ? "open" : ""}" data-bug="${b.id}">
        <div class="bug-head" data-toggle="${b.id}">
          <span class="bug-id">#${b.id}</span>
          <span class="bug-title">${e(b.title)}</span>
          <span class="bug-badge sev-${e(b.severity)}">${e(SEV[b.severity] || b.severity)}</span>
          <span class="bug-badge st-${e(b.status)}">${e(STA[b.status] || b.status)}</span>
          <button type="button" class="bug-vote" data-vote="${b.id}" title="Moi aussi j'ai ce problème">👍 ${b.votes || 0}</button>
        </div>
        <div class="bug-meta">${e(CAT[b.category] || b.category)} · signalé par <b>${e(b.user)}</b> ${ago(b.createdAt)}${b.comments && b.comments.length ? " · 💬 " + b.comments.length : ""}</div>
        ${openB ? detailHTML(b) : ""}
      </div>`;
    }).join("");
    el.querySelectorAll("[data-toggle]").forEach(h => h.onclick = ev => {
      if(ev.target.closest("[data-vote]")) return;
      const id = +h.dataset.toggle; state.open = state.open === id ? null : id; renderList();
    });
    el.querySelectorAll("[data-vote]").forEach(b => b.onclick = async () => {
      const r = await api("POST", "/" + b.dataset.vote + "/vote", { user: user() });
      if(r.status === 200) replaceBug(r.data.bug);
    });
    el.querySelectorAll("[data-comment]").forEach(f => f.onsubmit = async ev => {
      ev.preventDefault();
      const ta = f.querySelector("textarea");
      if(!ta.value.trim()) return;
      const r = await api("POST", "/" + f.dataset.comment + "/comment", { user: user(), text: ta.value });
      if(r.status === 200) replaceBug(r.data.bug);
    });
    el.querySelectorAll("[data-status]").forEach(s => s.onchange = async () => {
      const r = await api("PATCH", "/" + s.dataset.status, { status: s.value });
      if(r.status === 200) replaceBug(r.data.bug);
    });
    el.querySelectorAll("[data-delbug]").forEach(b => b.onclick = async () => {
      if(!confirm("Supprimer définitivement le bug #" + b.dataset.delbug + " ?")) return;
      const r = await api("DELETE", "/" + b.dataset.delbug);
      if(r.status === 200){ state.bugs = state.bugs.filter(x => x.id !== +b.dataset.delbug); renderList(); }
    });
  }

  function detailHTML(b){
    const comments = (b.comments || []).map(c => `<div class="bug-comment ${c.admin ? "admin" : ""}"><b>${e(c.user)}</b>${c.admin ? ' <span class="beta-badge" style="background:#3b82f6;color:#fff">ÉQUIPE</span>' : ""} · <span class="mut">${ago(c.at)}</span><div>${e(c.text).replace(/\n/g, "<br>")}</div></div>`).join("");
    return `<div class="bug-detail">
      ${b.desc ? `<div class="bug-desc">${e(b.desc).replace(/\n/g, "<br>")}</div>` : ""}
      ${b.context ? `<div class="bug-context">🧾 ${e(b.context)}</div>` : ""}
      ${state.admin ? `<div class="bug-admin">Statut :
        <select data-status="${b.id}">${Object.entries(STA).map(([k,v]) => `<option value="${k}" ${k===b.status?"selected":""}>${v}</option>`).join("")}</select>
        <button type="button" class="btn red btn-sm" data-delbug="${b.id}">🗑 Supprimer</button>
        ${b.ip ? `<span class="mut">IP : ${e(b.ip)}</span>` : ""}</div>` : ""}
      ${comments ? `<div class="bug-comments">${comments}</div>` : ""}
      <form class="bug-comment-form" data-comment="${b.id}">
        <textarea rows="2" maxlength="2000" placeholder="${state.admin ? "Répondre en tant qu'équipe…" : "Ajouter une précision…"}"></textarea>
        <button type="submit" class="btn btn-sm">💬 Envoyer</button>
      </form>
    </div>`;
  }

  function replaceBug(b){
    const i = state.bugs.findIndex(x => x.id === b.id);
    if(i >= 0) state.bugs[i] = b; else state.bugs.unshift(b);
    renderList();
  }

  function contextLine(){
    const parts = ["v" + (typeof APP_VERSION !== "undefined" ? APP_VERSION : "?")];
    try{
      if(window.DEPT) parts.push("dépt " + DEPT.code);
      if(typeof sessionActive !== "undefined" && sessionActive){
        parts.push("console poste " + (typeof curPoste !== "undefined" ? curPoste : "?"));
        if(window.NET_ROLE && window.NET_ROLE !== "solo") parts.push("multijoueur " + window.NET_ROLE);
        if(typeof cur !== "undefined" && cur) parts.push("intervention " + cur);
      }else parts.push("accueil");
      if(typeof SET !== "undefined" && SET && SET.aiProvider) parts.push("IA " + SET.aiProvider);
    }catch(err){}
    parts.push(navigator.userAgent.replace(/^Mozilla\/5\.0 /, "").slice(0, 160));
    parts.push(window.innerWidth + "x" + window.innerHeight);
    return parts.join(" · ");
  }

  async function submitBug(ev){
    ev.preventDefault();
    const d = ensureDialog();
    const fb = d.querySelector("#bugNewFeedback");
    const title = d.querySelector("#bugTitle").value.trim();
    if(title.length < 4){ fb.textContent = "Le titre doit faire au moins 4 caractères."; fb.className = "bug-feedback bad"; return; }
    const r = await api("POST", "", {
      user: user(), title, desc: d.querySelector("#bugDesc").value,
      category: d.querySelector("#bugCat").value, severity: d.querySelector("#bugSev").value, context: contextLine()
    });
    if(r.status === 201){
      d.querySelector("#bugTitle").value = ""; d.querySelector("#bugDesc").value = "";
      fb.textContent = "Merci ! Bug #" + r.data.bug.id + " enregistré."; fb.className = "bug-feedback ok";
      state.open = r.data.bug.id;
      setTimeout(() => { fb.textContent = ""; showTab("list"); }, 1200);
    }else if(r.status === 429){
      fb.textContent = "Trop de signalements envoyés depuis votre connexion. Réessayez dans une heure."; fb.className = "bug-feedback bad";
    }else{
      fb.textContent = "Envoi impossible pour le moment (" + (r.offline ? "serveur injoignable" : (r.data && r.data.error) || r.status) + ")."; fb.className = "bug-feedback bad";
    }
  }

  async function toggleAdmin(){
    if(state.admin){ try{ localStorage.removeItem(TOKEN_KEY); }catch(err){} state.admin = false; updateAdminBtn(); renderList(); return; }
    // compte administrateur connecté : pas besoin de clé
    const chk = await api("GET", "/admin-check");
    if(chk.status === 200){ load(); return; }
    const t = prompt("Clé d'administration du suivi des bugs :");
    if(!t) return;
    try{ localStorage.setItem(TOKEN_KEY, t.trim()); }catch(err){}
    const r = await api("GET", "/admin-check");
    if(r.status !== 200){ try{ localStorage.removeItem(TOKEN_KEY); }catch(err){} alert("Clé incorrecte."); return; }
    load();
  }

  function openBugs(tab, prefill){
    const d = ensureDialog();
    try{ d.showModal(); }catch(err){}
    showTab(tab || "list");
    if(prefill && tab === "new"){
      const t = d.querySelector("#bugTitle");
      if(prefill.category) d.querySelector("#bugCat").value = prefill.category;
      setTimeout(() => t.focus(), 50);
    }
  }
  window.openBugs = openBugs;

  const nav = document.getElementById("btnNavBugs");
  if(nav) nav.onclick = () => openBugs("list");
  const top = document.getElementById("bReportBug");
  if(top) top.onclick = () => openBugs("new");
})();
