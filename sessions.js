// =========================================================================
// REGISTRE PARTAGÉ DES SESSIONS (bêta : 10 sessions maximum)
// Dialogue avec server/sessions-server.js via /api/sessions.
// Si le serveur ne répond pas, le jeu continue en mode local (comme avant).
// Chargé après ui.js : il enrichit enterGameConsole, openPostesScreen,
// clearSession, showPortal et la modale « Sessions actives ».
// =========================================================================
(function(){
  const API = "api/sessions";
  const HEARTBEAT_MS = 20000;
  let hbTimer = null;
  let lastList = null;

  async function api(method, path, body, extraHeaders){
    try{
      const accTok = (() => { try{ return localStorage.getItem("r14_acc_token") || ""; }catch(e){ return ""; } })();
      const headers = Object.assign({}, body ? { "Content-Type": "application/json" } : {}, accTok ? { "X-Account-Token": accTok } : {}, extraHeaders || {});
      const r = await fetch(API + (path || ""), {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store"
      });
      const ct = r.headers.get("content-type") || "";
      if(!ct.includes("application/json")) return { offline: true };
      return { status: r.status, data: await r.json() };
    }catch(e){
      return { offline: true };
    }
  }

  async function listSessions(){
    const r = await api("GET", "");
    if(r.offline || r.status !== 200) return null;
    lastList = r.data;
    return r.data;
  }

  const me = () => getCurrentUser();
  const regId = () => (G.session && G.session.regId) || null;
  const accToken = () => { try{ return localStorage.getItem("r14_acc_token") || ""; }catch(e){ return ""; } };

  // ---------------------------------------------------------------------
  // Modale « quota atteint » : proposer les postes libres des sessions ouvertes
  // ---------------------------------------------------------------------
  function ensureQuotaDialog(){
    let d = document.getElementById("quotaModal");
    if(d) return d;
    d = document.createElement("dialog");
    d.id = "quotaModal";
    d.className = "custom-dialog";
    d.innerHTML = `
      <div class="sessions-box">
        <div class="sessions-header">
          <h3>🚦 Sessions complètes</h3>
          <button class="auth-close" type="button" data-close>✖</button>
        </div>
        <p id="quotaIntro" class="quota-intro"></p>
        <div id="quotaList" class="sessions-list"></div>
        <div class="sessions-footer" style="margin-top:16px;display:flex;justify-content:flex-end">
          <button class="btn" type="button" data-close>Fermer</button>
        </div>
      </div>`;
    document.body.appendChild(d);
    d.querySelectorAll("[data-close]").forEach(b => b.onclick = () => d.close());
    return d;
  }

  function seatButtons(s){
    const creator = s.createdBy || s.openedBy || s.host;
    const mine = sameUser(creator, me()) || sameUser(s.host, me());
    // le créateur ou l'hôte peut toujours reprendre sa session (y compris son ancien poste)
    const free = s.postes.filter(p => !p.user || sameUser(p.user, me()));
    if(!free.length) return `<div class="quota-full">Aucun poste libre dans cette session.</div>`;
    return (mine ? `<div style="font-size:11px;color:#86efac;margin:6px 0 2px">Reprendre ma session sur le poste :</div>` : "") + `<div class="quota-seats">` + free.map(p =>
      `<button class="btn acc-green btn-sm" type="button" data-join="${esc(s.id)}" data-poste="${p.poste}">▶ ${esc(p.role)}</button>`
    ).join("") + `</div>`;
  }

  function sessionCardHTML(s, opts){
    const creator = s.createdBy || s.openedBy || s.host;
    const opener = s.openedBy || creator;
    const connected = Array.isArray(s.connectedUsers)
      ? s.connectedUsers
      : (s.postes || []).filter(p => p.user);
    const occupied = connected.map(p => `${p.badgeIcon ? esc(p.badgeIcon) + " " : ""}${esc(p.user)}${p.rank ? ` <small style="color:#93c5fd">(${esc(p.rank)})</small>` : ""} [P${p.poste}]`).join(", ");
    const isCreator = sameUser(creator, me());
    const canDel = isCreator || isAdminUser();
    const openerDiff = opener && s.host && !sameUser(opener, s.host);
    const delWarn = connected.length > 0;
    const delTitle = delWarn
      ? `⚠ Attention : ${connected.length} joueur(s) encore connecté(s) (${connected.map(p => p.user).join(", ")})`
      : (isCreator ? "Créateur de la session : supprimer définitivement" : "Administrateur : supprimer définitivement cette session");
    const hospTotal = Number(s.hospTotalCount) || 0;
    const hospReady = Number(s.hospReadyCount) || 0;
    const hospAction = Number(s.hospActionCount) || 0;
    const hospStr = hospTotal > 0
      ? ` · 🏥 ${hospTotal} patient(s) hospitalisé(s)${hospReady ? ` (${hospReady} prêt(s) pour sortie)` : (hospAction ? ` (${hospAction} action(s))` : "")}`
      : "";
    return `<div class="session-card-item reg-session">
      <div style="flex:1;min-width:0">
        <div class="session-card-title">${esc(s.name)} ${isCreator ? '<span class="beta-badge" style="background:#22c55e">VOTRE SESSION</span>' : ""}</div>
        <div class="session-card-meta">${esc(deptLabel(s.dept))} · Créée par : <b>${esc(opener)}</b>${openerDiff ? ` · Hôte actuel : <b>${esc(s.host)}</b>` : ""}${s.hostOnline === false ? " (absent)" : ""} · ${s.free} poste(s) libre(s) sur 6</div>
        <div class="session-card-meta" style="font-size:11px;margin-top:5px">${connected.length
          ? `<span class="sess-online-badge on">🟢 ${connected.length} joueur(s) en ligne</span>${occupied}${hospStr ? `<span style="color:#cbd5e1">${hospStr}</span>` : ""}`
          : (s.paused
            ? `<span class="sess-online-badge off" style="background:rgba(245,158,11,.15);border-color:rgba(245,158,11,.45);color:#fcd34d">⏸ Session en pause</span><span style="color:#cbd5e1">${(s.openIntsCount || 0) > 0 ? `${s.openIntsCount} intervention(s) en cours conservée(s)` : "Interventions mises en pause"}${(s.activeCrisesCount || 0) > 0 ? ` · ${s.activeCrisesCount} crise(s)` : ""}${hospStr} · Ouverte indéfiniment (suivi hospitalier continu · suppression réservée au créateur ou à l'admin)</span>`
            : `<span class="sess-online-badge off">⚪ Aucun joueur connecté</span><span style="color:#94a3b8">Session ouverte indéfiniment${hospStr} · Suppression réservée au créateur ou à l'admin</span>`)}</div>
        ${opts && opts.join ? seatButtons(s) : ""}
      </div>
      ${canDel && opts && opts.canDelete ? `<button class="btn red ${delWarn ? "sess-del-warn" : ""}" type="button" data-del="${esc(s.id)}" data-mine="${isCreator ? 1 : 0}" title="${esc(delTitle)}">${delWarn ? "⚠ 🗑" : "🗑"}</button>` : ""}
    </div>`;
  }
  window.buildSessionCardHTML = sessionCardHTML;

  function isAdminUser(){ return typeof isCurrentUserAdmin === "function" && isCurrentUserAdmin(); }
  function adminToken(){ try{ return localStorage.getItem("r14_bug_admin_token") || ""; }catch(e){ return ""; } }

  function deptLabel(code){
    const d = window.DEPARTEMENTS && DEPARTEMENTS[code || "14"];
    return d ? d.nom + " (" + d.code + ")" : "Département " + (code || "14");
  }

  // ---------------------------------------------------------------------
  // Choix du département / centre de coordination
  // ---------------------------------------------------------------------
  function ensureDeptDialog(){
    let d = document.getElementById("deptModal");
    if(d) return d;
    d = document.createElement("dialog");
    d.id = "deptModal";
    d.className = "custom-dialog dept-dialog";
    d.innerHTML = `
      <div class="sessions-box">
        <div class="sessions-header">
          <h3 id="deptTitle">🗺 Choisir le centre de coordination</h3>
          <button class="auth-close" type="button" data-close>✖</button>
        </div>
        <p id="deptIntro" class="quota-intro"></p>
        <div id="deptProgress" class="dept-progress" style="display:none"></div>
        <input id="deptSearch" class="dept-search" type="search" placeholder="Rechercher un département (nom ou numéro)…" autocomplete="off">
        <div id="deptList" class="dept-list"></div>
        <div class="sessions-footer" style="margin-top:14px;display:flex;justify-content:space-between;align-items:center">
          <span class="dept-legend"><span class="dept-dot on"></span> jouable <span class="dept-dot"></span> bientôt</span>
          <button class="btn" type="button" data-close>Fermer</button>
        </div>
      </div>`;
    document.body.appendChild(d);
    d.querySelectorAll("[data-close]").forEach(b => b.onclick = () => d.close());
    d.querySelector("#deptSearch").oninput = () => renderDeptList(d);
    return d;
  }
  let deptPickCb = null;
  let genProg = null, hospUpdProg = null, progTimer = null;
  // Administrateur : avancement de la génération automatique des départements & MAJ nocturne hôpitaux
  async function refreshGenProgress(d){
    const box = d.querySelector("#deptProgress");
    const admin = typeof isCurrentUserAdmin === "function" && isCurrentUserAdmin();
    if(!admin){ box.style.display = "none"; return; }
    try{
      const r = await fetch("departements/progress.json?t=" + Date.now(), { cache: "no-store" });
      genProg = r.ok ? await r.json() : null;
    }catch(e){ genProg = null; }
    try{
      const rh = await fetch("departements/hopitaux-update.json?t=" + Date.now(), { cache: "no-store" });
      hospUpdProg = rh.ok ? await rh.json() : null;
    }catch(e){ hospUpdProg = null; }
    if((!genProg || !genProg.total) && !hospUpdProg){ box.style.display = "none"; return; }
    const hospLine = hospUpdProg
      ? `<div class="dept-prog-foot" style="margin-top:4px;color:#93c5fd">🏥 Capacités hospitalières (MAJ nocturne 03h30 · DREES SAE) : ${hospUpdProg.updatedDepts || 0} dépt(s), ${hospUpdProg.totalHospitals || 0} établissement(s)${hospUpdProg.matchedSaeCount ? ` (${hospUpdProg.matchedSaeCount} appariés SAE)` : ""}${hospUpdProg.lastRunAt ? " le " + new Date(hospUpdProg.lastRunAt).toLocaleString("fr-FR") : ""}</div>`
      : "";
    if(!genProg || !genProg.total){
      box.style.display = "";
      box.innerHTML = `<div class="dept-prog-head"><b>🏥 Hôpitaux des départements (admin)</b></div>${hospLine}`;
      renderDeptList(d);
      return;
    }
    const st = genProg.status || {};
    const ok = Object.values(st).filter(v => v === "ok").length;
    const ko = Object.values(st).filter(v => v === "echec").length;
    const pct = Math.round(100 * (ok + ko) / genProg.total);
    const cur = genProg.current && DEPARTEMENTS[genProg.current] ? DEPARTEMENTS[genProg.current].nom + " (" + genProg.current + ")" : genProg.current;
    const since = genProg.updatedAt ? Math.round((Date.now() - genProg.updatedAt) / 60000) : 0;
    const waiting = genProg.running && genProg.nextPassAt && genProg.nextPassAt > Date.now() && !genProg.current;
    const stalled = genProg.running && since >= 15 && !waiting;
    const hm = t => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    box.style.display = "";
    box.innerHTML = `<div class="dept-prog-head"><b>🛠 Génération des départements (admin)</b>
        <span>${ok} généré(s)${ko ? " · " + ko + " en échec" : ""} / ${genProg.total}</span></div>
      <div class="dept-prog-bar"><div style="width:${pct}%"></div></div>
      <div class="dept-prog-foot">${genProg.running
        ? (waiting ? "⏳ Serveurs de cartes saturés : nouvelle tentative des " + ko + " échec(s) à " + hm(genProg.nextPassAt) + " (passage " + genProg.pass + "/5)"
          : stalled ? "⚠ Aucune nouvelle depuis " + since + " min : le générateur est peut-être arrêté."
          : "En cours : " + esc(cur || "…") + (genProg.pass >= 2 ? " (passage " + genProg.pass + "/5 des échecs)" : ""))
        : "Terminé le " + new Date(genProg.finishedAt || genProg.updatedAt).toLocaleString("fr-FR") + (ko ? " · en échec : " + (genProg.failed || []).join(", ") + " · nouvelle tentative automatique chaque nuit à 4 h" : "")}
        · rechargez la page pour jouer les nouveaux départements</div>${hospLine}`;
    renderDeptList(d);
  }

  function renderDeptList(d){
    const q = d.querySelector("#deptSearch").value.trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const norm = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const all = Object.values(DEPARTEMENTS).filter(x => !q || norm(x.nom).includes(q) || x.code.toLowerCase().startsWith(q) || norm(x.region).includes(q));
    const actifs = all.filter(x => x.statut === "actif");
    const regions = {};
    all.filter(x => x.statut !== "actif").forEach(x => { (regions[x.region] = regions[x.region] || []).push(x); });
    const btn = x => `<button type="button" class="dept-item ${x.statut === "actif" ? "on" : ""}" data-dept="${esc(x.code)}" ${x.statut === "actif" ? "" : "disabled"} title="${x.statut === "actif" ? esc(x.centre || "") : "Bientôt disponible"}">
        <span class="dept-code">${esc(x.code)}</span><span class="dept-name">${esc(x.nom)}</span>${x.statut === "actif" ? `<span class="dept-centre">${esc(x.centre || "")}</span>${x.genere ? `<span class="dept-soon" title="Casernes, hôpitaux et forces de l'ordre réels (OpenStreetMap) ; parc d'engins estimé">données automatiques</span>` : ""}` : `<span class="dept-soon">${genLabel(x.code)}</span>`}
      </button>`;
    let html = "";
    if(actifs.length) html += `<div class="dept-group"><div class="reg-sessions-title">Centres disponibles</div><div class="dept-grid">${actifs.map(btn).join("")}</div></div>`;
    Object.keys(regions).sort((a, b) => a.localeCompare(b, "fr")).forEach(r => {
      html += `<div class="dept-group"><div class="reg-sessions-title">${esc(r)}</div><div class="dept-grid">${regions[r].map(btn).join("")}</div></div>`;
    });
    d.querySelector("#deptList").innerHTML = html || `<div class="empty">Aucun département trouvé.</div>`;
    d.querySelectorAll("[data-dept]:not([disabled])").forEach(b => b.onclick = () => {
      d.close();
      if(deptPickCb) deptPickCb(b.dataset.dept);
    });
  }
  function genLabel(code){
    const v = genProg && genProg.status && genProg.status[code];
    if(v === "en_cours") return "⏳ génération…";
    if(v === "echec") return "⚠ échec génération";
    if(v === "ok") return "✅ prêt (recharger)";
    return "bientôt";
  }
  function showDeptPicker(mode, cb){
    const d = ensureDeptDialog();
    deptPickCb = cb;
    const nb = DEPT_ACTIFS().length;
    d.querySelector("#deptTitle").textContent = mode === "create" ? "🗺 Quel centre voulez-vous ouvrir ?" : "🗺 Centres de coordination";
    d.querySelector("#deptIntro").innerHTML = mode === "create"
      ? "Choisissez le département de votre garde. Pendant la bêta, " + nb + " centre(s) jouable(s) : les autres départements arrivent progressivement."
      : nb + " centre(s) jouable(s) pour l'instant sur " + Object.keys(DEPARTEMENTS).length + " départements. Cliquez sur un centre disponible pour y ouvrir une session.";
    d.querySelector("#deptSearch").value = "";
    renderDeptList(d);
    try{ d.showModal(); }catch(e){}
    clearInterval(progTimer);
    refreshGenProgress(d);
    progTimer = setInterval(() => { if(!d.open){ clearInterval(progTimer); return; } refreshGenProgress(d); }, 5000);
  }
  // Après le choix : même département -> choix du poste ; sinon rechargement avec ses données
  function afterDeptChosen(code){
    if(window.DEPT && code === DEPT.code){
      if(!G.session || !G.session.regId){
        G.session = Object.assign(G.session || {}, { dept: code });
        const nameInput = document.getElementById("inpSessionName");
        if(nameInput && (!nameInput.value || /Garde opérationnelle$/.test(nameInput.value))) nameInput.value = (DEPT.sdis || ("Dépt " + code)) + " - Garde opérationnelle";
      }
      return _origOpenPostes();
    }
    try{ sessionStorage.setItem("r14_after_reload", "create"); }catch(e){}
    location.href = location.pathname + "?dept=" + encodeURIComponent(code);
  }
  window.showDeptPicker = showDeptPicker;

  function sameUser(a, b){ return String(a||"").trim().toLowerCase() === String(b||"").trim().toLowerCase(); }

  function bindJoinButtons(root, onDone){
    root.querySelectorAll("[data-join]").forEach(b => {
      b.onclick = async () => {
        const ok = await joinSession(b.dataset.join, +b.dataset.poste);
        if(ok && onDone) onDone();
      };
    });
  }

  function showQuotaDialog(list){
    if(list) lastList = list;
    const d = ensureQuotaDialog();
    const intro = d.querySelector("#quotaIntro");
    const el = d.querySelector("#quotaList");
    const withSeats = list.sessions.filter(s => s.free > 0);
    intro.innerHTML = `Pendant la bêta, <b>${list.max} sessions</b> peuvent être ouvertes en même temps et ce nombre est atteint. ` +
      (withSeats.length ? "Vous pouvez prendre un poste libre dans l'une des sessions ci-dessous :" : "Tous les postes sont occupés pour le moment. Réessayez un peu plus tard.");
    el.innerHTML = list.sessions.map(s => sessionCardHTML(s, { join: true })).join("");
    bindJoinButtons(el, () => d.close());
    try{ d.showModal(); }catch(e){}
  }

  // ---------------------------------------------------------------------
  // Rejoindre un poste libre dans la session d'un autre opérateur
  // ---------------------------------------------------------------------
  async function joinSession(id, poste){
    const user = me();
    if(!user){ showAuthModal("login"); return false; }
    // Session d'un autre département : on recharge le jeu avec les bonnes données
    const target = lastList && lastList.sessions.find(x => x.id === id);
    if(target && window.DEPT && target.dept && target.dept !== DEPT.code){
      try{ sessionStorage.setItem("r14_pending_join", JSON.stringify({ id, poste })); }catch(e){}
      location.href = location.pathname + "?dept=" + encodeURIComponent(target.dept);
      return false;
    }
    const summary = getSavedSessionSummary();
    const isSameSession = !!(G.session && G.session.regId && G.session.regId === id);
    if(!isSameSession && summary && summary.handled > 0 && !confirm("Rejoindre cette session démarre une nouvelle garde sur ce poste.\nVotre garde locale en cours (" + summary.handled + " intervention(s), " + summary.score + " pts) sera remplacée. Continuer ?")) return false;

    const r = await api("POST", "/" + encodeURIComponent(id) + "/join", { user, poste });
    if(r.offline){ alert("Le serveur des sessions ne répond pas. Réessayez dans un instant."); return false; }
    if(r.status === 409){ alert("Ce poste vient d'être pris par un autre opérateur. Choisissez-en un autre."); return false; }
    if(r.status !== 200){ alert("Impossible de rejoindre cette session (" + ((r.data && r.data.error) || r.status) + ")."); return false; }

    const s = r.data.session;
    const oldPlayers = window.R14_PLAYERS || 1;
    window.R14_PLAYERS = Math.max(1, (s.postes || []).filter(p => p.user).length);
    const leaveOld = regId() && regId() !== s.id ? regId() : null;
    if(leaveOld){
      const leavePayload = { user };
      if((window.NET_ROLE !== "guest" || oldPlayers <= 1) && typeof window.netBuildLeaveState === "function"){
        const stLeave = window.netBuildLeaveState(oldPlayers <= 1);
        if(stLeave) leavePayload.state = stLeave;
      }
      api("POST", "/" + encodeURIComponent(leaveOld) + "/leave", leavePayload);
    }
    _origClear();                            // nouvelle garde locale, sans fermer la session de l'hôte
    if(window.netReset) netReset();
    G.session = { name: s.name, operator: user, poste, role: s.postes.find(p => p.poste === poste).role, regId: s.id, host: s.host, createdBy: s.createdBy || s.openedBy || s.host, dept: s.dept };
    curPoste = poste;
    // Reprise de l'état partagé sur le serveur (hôte qui revient OU premier joueur rouvrant une session mise en pause)
    if((sameUser(s.host, user) || r.data.wasEmpty) && window.netApplyState){
      const st = await api("GET", "/" + encodeURIComponent(s.id) + "/state?since=0");
      if(st.status === 200 && st.data && st.data.state){
        try{
          window.netApplyState(st.data.state, {
            pausedAt: r.data.pausedAt || st.data.pausedAt || 0,
            stateAt: st.data.stateAt || 0,
            wasEmpty: !!r.data.wasEmpty
          });
        }catch(e){ console.warn("reprise état", e); }
      }
    }
    const nameInput = document.getElementById("inpSessionName");
    if(nameInput) nameInput.value = s.name;
    if(document.getElementById("sessionsModal")) try{ document.getElementById("sessionsModal").close(); }catch(e){}
    await _origEnter();
    startHeartbeat();
    return true;
  }

  // ---------------------------------------------------------------------
  // Battement de cœur : garde le poste réservé tant que le joueur est en console
  // ---------------------------------------------------------------------
  function startHeartbeat(){
    clearInterval(hbTimer);
    hbTimer = setInterval(async () => {   // (sert aussi à compter les opérateurs connectés)
      if(!sessionActive || !regId() || !me()) return;
      const r = await api("POST", "/" + encodeURIComponent(regId()) + "/heartbeat", { user: me() });
      if(r.data && r.data.players) window.R14_PLAYERS = r.data.players;
      if(r.status === 410 && r.data && r.data.error === "poste_perdu"){ // poste libéré (veille/inactivité) : on tente de le reprendre
        const re = await api("POST", "/" + encodeURIComponent(regId()) + "/join", { user: me(), poste: curPoste });
        if(re.status === 404 || (re.status === 410 && re.data && re.data.error === "session_fermee")) sessionClosed(re.data || {});
      }else if(r.status === 404 || r.status === 410){ // session fermée par l'hôte ou expirée
        sessionClosed(r.data || {});
      }
    }, HEARTBEAT_MS);
  }

  function leaveSeat(){
    if(!regId() || !me()) return;
    const asPaused = (window.R14_PLAYERS || 1) <= 1;
    const wasPaused = !!(typeof simPaused !== "undefined" && simPaused);
    if(sessionActive && !sessionDeleted){
      const now = Date.now();
      if(typeof simPaused !== "undefined"){ simPaused = true; window.simPaused = true; }
      if(typeof pauseStartedAt !== "undefined" && !pauseStartedAt){ pauseStartedAt = now; window.pauseStartedAt = now; }
      window._pausedByEmpty = true;
      if(typeof saveSession === "function") saveSession();
    }
    let payloadObj = { user: me() };
    if((window.NET_ROLE !== "guest" || asPaused) && typeof window.netBuildLeaveState === "function"){
      const stLeave = window.netBuildLeaveState(asPaused || wasPaused);
      if(stLeave){
        const candidate = JSON.stringify({ user: me(), state: stLeave });
        // Limite keepalive/sendBeacon (~64 Ko) : si trop volumineux, le serveur utilise le dernier état reçu (< 2 s) et le met en pause
        if(candidate.length <= 58000) payloadObj = { user: me(), state: stLeave };
      }
    }
    const payload = JSON.stringify(payloadObj);
    const url = API + "/" + encodeURIComponent(regId()) + "/leave";
    const tok = accToken();
    try{
      if(typeof fetch === "function"){
        const headers = Object.assign({ "Content-Type": "application/json" }, tok ? { "X-Account-Token": tok } : {});
        fetch(url, { method: "POST", headers, body: payload, keepalive: true }).catch(() => {});
        return;
      }
    }catch(e){}
    if(navigator.sendBeacon) navigator.sendBeacon(url, payload);
    else api("POST", "/" + encodeURIComponent(regId()) + "/leave", payloadObj);
  }
  window.addEventListener("pagehide", leaveSeat);

  // ---------------------------------------------------------------------
  // Session supprimée par l'hôte (ou expirée) : les autres opérateurs
  // sont renvoyés à l'accueil et leur copie de la garde est effacée
  // ---------------------------------------------------------------------
  function sessionClosed(info){
    if(!G.session || !G.session.regId) return;
    info = info || {};
    const name = G.session.name || "la session";
    const byMe = info.by && sameUser(info.by, me());
    clearInterval(hbTimer);
    _origClear();
    _origShowPortal();
    if(byMe) return;
    const why = info.reason === "expiree" ? "a expiré (plus aucun opérateur connecté)"
      : info.reason === "admin" ? "a été fermée par l'administrateur" + (info.by ? " (" + String(info.by).replace(/ \(administrateur\)$/, "") + ")" : "")
      : "a été fermée" + (info.by ? " par " + info.by : " par l'hôte");
    showClosedNotice("La session « " + name + " » " + why + ". Vous êtes revenu à l'accueil : créez une nouvelle session ou rejoignez-en une autre.");
  }
  window.sessionClosed = sessionClosed;
  function showClosedNotice(text){
    let d = document.getElementById("closedModal");
    if(!d){
      d = document.createElement("dialog");
      d.id = "closedModal"; d.className = "custom-dialog";
      d.innerHTML = `<div class="sessions-box"><div class="sessions-header"><h3>🔌 Session fermée</h3><button class="auth-close" type="button" data-close>✖</button></div>
        <p class="quota-intro" id="closedText"></p>
        <div class="sessions-footer" style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">
          <button class="btn" type="button" id="closedSessions">🌐 Voir les sessions</button>
          <button class="btn acc" type="button" data-close>OK</button></div></div>`;
      document.body.appendChild(d);
      d.querySelectorAll("[data-close]").forEach(b => b.onclick = () => d.close());
      d.querySelector("#closedSessions").onclick = () => { d.close(); const b = document.getElementById("btnNavSessions"); if(b) b.click(); };
    }
    d.querySelector("#closedText").textContent = text;
    try{ d.showModal(); }catch(e){ alert(text); }
  }

  // ---------------------------------------------------------------------
  // Enrichissement des fonctions existantes de ui.js / sim.js
  // ---------------------------------------------------------------------
  const _origEnter = enterGameConsole;
  const _origOpenPostes = openPostesScreen;
  const _origClear = clearSession;
  const _origShowPortal = showPortal;
  const _origRenderSessions = renderSessionsList;

  // Choisir un poste puis entrer en console : réserve le poste ou crée la session
  enterGameConsole = async function(){
    if(!isUserLoggedIn() || (typeof isMaintenanceActive === "function" && isMaintenanceActive() && !isCurrentUserAdmin())){
      return _origEnter();
    }
    const user = me();
    const poste = curPoste || 1;
    if(!G.session) G.session = { name: "SDIS 14 - Garde opérationnelle", operator: user, poste };
    const nameInput = document.getElementById("inpSessionName");
    const name = (nameInput && nameInput.value) || G.session.name;

    let r;
    if(regId()){
      r = await api("POST", "/" + encodeURIComponent(regId()) + "/join", { user, poste });
      if(r.status === 404 || r.status === 410){ delete G.session.regId; r = null; } // session fermée : on en rouvre une
    }
    if(!r) r = await api("POST", "", { name, user, poste, dept: (window.DEPT && DEPT.code) || "14" });

    if(r.offline){
      console.warn("[sessions] serveur injoignable : mode local");
      return _origEnter();
    }
    if(r.status === 409 && r.data && r.data.error === "quota"){
      showQuotaDialog(r.data);
      return;
    }
    if(r.status === 409 && r.data && r.data.error === "poste_occupe"){
      const who = (r.data.session.postes.find(p => p.poste === poste) || {}).user;
      alert("Le poste " + poste + " est déjà occupé par " + who + " dans cette session. Choisissez un autre poste.");
      _origOpenPostes();
      return;
    }
    if(r.status === 200 || r.status === 201){
      const s = r.data.session;
      const changedReg = G.session.regId !== s.id;
      if(changedReg && window.netReset) netReset();
      G.session.regId = s.id;
      G.session.host = s.host;
      G.session.createdBy = s.createdBy || s.openedBy || s.host;
      G.session.dept = s.dept;
      window.R14_PLAYERS = Math.max(1, (s.postes || []).filter(p => p.user).length);
      if(r.data.reused && s.name) G.session.name = s.name;
      // Si la session était en pause sur le serveur (dernier joueur parti) ou réutilisée : restaurer l'état exact et décaler tous les chronos
      if((r.data.wasEmpty || r.data.reused || changedReg) && sameUser(s.host, user) && window.netApplyState){
        const st = await api("GET", "/" + encodeURIComponent(s.id) + "/state?since=0");
        if(st.status === 200 && st.data && st.data.state){
          try{
            window.netApplyState(st.data.state, {
              pausedAt: r.data.pausedAt || st.data.pausedAt || 0,
              stateAt: st.data.stateAt || 0,
              wasEmpty: !!r.data.wasEmpty
            });
          }catch(e){ console.warn("reprise état", e); }
        }
      }
    }
    _origEnter();
    startHeartbeat();
  };
  window.enterGameConsole = enterGameConsole;
  const bJoinBtn = document.getElementById("bJoinSession");
  if(bJoinBtn) bJoinBtn.onclick = () => enterGameConsole();

  // « Créer une nouvelle session » : vérifier le quota avant le choix du poste
  openPostesScreen = async function(){
    if(isUserLoggedIn() && !regId()){
      const list = await listSessions();
      if(list){
        const mine = list.sessions.find(s => sameUser(s.createdBy || s.openedBy || s.host, me()));
        if(!mine && list.count >= list.max){ showQuotaDialog(list); return; }
        if(mine) return _origOpenPostes(); // le créateur retrouve sa session existante
      }
      // Nouvelle session : choix du département d'abord
      return showDeptPicker("create", afterDeptChosen);
    }
    return _origOpenPostes();
  };
  window.openPostesScreen = openPostesScreen;
  const bOpen = document.getElementById("bOpenSession");
  if(bOpen) bOpen.onclick = () => openPostesScreen();

  // Supprimer la garde : seul le créateur de la session ou un administrateur supprime la session partagée ; les autres libèrent leur poste
  clearSession = function(){
    const id = regId(), user = me();
    if(id && user){
      const creator = G.session && (G.session.createdBy || G.session.host);
      if((creator && sameUser(creator, user)) || isAdminUser()){
        let headers = null;
        if(!(creator && sameUser(creator, user))){
          const tok = adminToken();
          if(tok) headers = { "X-Admin-Token": tok };
        }
        api("DELETE", "/" + encodeURIComponent(id), { user, force: true }, headers);
      } else {
        api("POST", "/" + encodeURIComponent(id) + "/leave", { user });
      }
    }
    clearInterval(hbTimer);
    return _origClear();
  };
  window.clearSession = clearSession;

  // Retour à l'accueil : le poste est libéré, l'état est figé et la session passe en pause si plus aucun joueur n'est connecté
  showPortal = function(){
    const wasActive = sessionActive;
    if(wasActive){
      const now = Date.now();
      const asPaused = (window.R14_PLAYERS || 1) <= 1;
      const wasPaused = !!(typeof simPaused !== "undefined" && simPaused);
      if(typeof simPaused !== "undefined"){ simPaused = true; window.simPaused = true; }
      if(typeof pauseStartedAt !== "undefined" && !pauseStartedAt){ pauseStartedAt = now; window.pauseStartedAt = now; }
      window._pausedByEmpty = true;
      if(typeof saveSession === "function") saveSession();
      if(regId() && me()){
        const leavePayload = { user: me() };
        if((window.NET_ROLE !== "guest" || asPaused) && typeof window.netBuildLeaveState === "function"){
          const stLeave = window.netBuildLeaveState(asPaused || wasPaused);
          if(stLeave) leavePayload.state = stLeave;
        }
        api("POST", "/" + encodeURIComponent(regId()) + "/leave", leavePayload);
      }
    }
    clearInterval(hbTimer);
    return _origShowPortal.apply(this, arguments);
  };
  window.showPortal = showPortal;
  ["btnNavHome","portalBrandLogo","bHomeFromPostes"].forEach(id => {
    const el = document.getElementById(id);
    if(el){ el.removeEventListener("click", _origShowPortal); el.addEventListener("click", () => showPortal()); }
  });

  // Modale « Sessions actives » : garde locale + sessions ouvertes sur le serveur
  renderSessionsList = async function(){
    _origRenderSessions();
    const el = document.getElementById("sessionsList"); if(!el) return;
    const list = await listSessions();
    const box = document.createElement("div");
    box.className = "reg-sessions-block";
    if(!list){
      box.innerHTML = `<div class="reg-sessions-title">Sessions partagées</div><div class="empty">Serveur des sessions injoignable : seule votre garde locale est disponible.</div>`;
    }else{
      box.innerHTML = `<div class="reg-sessions-title">Sessions ouvertes sur le serveur · ${list.count}/${list.max} (bêta)</div>` +
        (list.sessions.length ? list.sessions.map(s => sessionCardHTML(s, { join: true, canDelete: true })).join("")
                              : `<div class="empty">Aucune session ouverte pour le moment.</div>`);
    }
    el.appendChild(box);
    bindJoinButtons(box);
    box.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
      const id = b.dataset.del;
      const mine = b.dataset.mine === "1";
      const fresh = await listSessions();
      const sObj = ((fresh && fresh.sessions) || (lastList && lastList.sessions) || []).find(x => x.id === id);
      const connectedNames = (sObj ? (Array.isArray(sObj.connectedUsers) ? sObj.connectedUsers : (sObj.postes || []).filter(p => p.user)) : []).map(p => p.user);
      const confirmMsg = connectedNames.length > 0
        ? `⚠️ ATTENTION : ${connectedNames.length} joueur(s) sont actuellement connecté(s) à la session « ${(sObj && sObj.name) || id} » :\n• ${connectedNames.join(", ")}\n\nFermer cette session déconnectera immédiatement ces opérateurs et interrompra leur partie.\n\nVoulez-vous vraiment la fermer ?`
        : `${mine ? "Fermer cette session ?" : "ADMINISTRATEUR : fermer cette session ?"}\nAucun utilisateur n'est actuellement connecté sur cette session.`;
      if(!confirm(confirmMsg)) return;
      let headers = null;
      if(!mine){
        // un compte administrateur suffit ; la clé n'est demandée qu'en dernier recours
        let tok = adminToken();
        if(!tok && !isAdminUser()){ tok = (prompt("Clé d'administration (la même que pour le suivi des bugs) :") || "").trim(); if(!tok) return; try{ localStorage.setItem("r14_bug_admin_token", tok); }catch(e){} }
        headers = tok ? { "X-Admin-Token": tok } : null;
      }
      let r = await api("DELETE", "/" + encodeURIComponent(id), { user: me(), force: connectedNames.length > 0 }, headers);
      if(r.status === 409 && r.data && r.data.error === "joueurs_connectes"){
        const who = (r.data.players || []).join(", ");
        if(!confirm(`⚠️ Un joueur vient de se connecter entre-temps (${who}).\nConfirmer la fermeture forcée ?`)) return;
        r = await api("DELETE", "/" + encodeURIComponent(id), { user: me(), force: true }, headers);
      }
      if(r.status === 403){
        if(r.data && r.data.error === "reserve_au_createur_ou_admin"){
          alert("Suppression impossible : seul le joueur ayant initié cette session (" + (r.data.createdBy || "créateur") + ") ou un administrateur peut la supprimer.");
          return;
        }
        try{ localStorage.removeItem("r14_bug_admin_token"); }catch(e){}
        alert(isAdminUser() ? "Droits administrateur non reconnus par le serveur : déconnectez-vous puis reconnectez-vous, et réessayez." : "Clé d'administration incorrecte : session non fermée.");
        return;
      }
      if(r.offline || (r.status !== 200 && r.status !== 410 && r.status !== 404)){ alert("Fermeture impossible pour le moment."); return; }
      if(G.session && G.session.regId === id) sessionClosed({ by: me() }); // c'était ma session : retour à l'accueil
      renderSessionsList();
    });

    // Mise à jour discrète de la carte joueurs en ligne sur l'accueil si visible
    if(typeof window.refreshPortalOnlinePlayers === "function") window.refreshPortalOnlinePlayers();
  };
  window.renderSessionsList = renderSessionsList;

  // Vérification des joueurs en ligne et droits créateur/admin avant suppression depuis la carte du portail
  const bDelPortal = document.getElementById("btnDeleteResumeSession");
  if(bDelPortal){
    const cloneDel = bDelPortal.cloneNode(true);
    bDelPortal.parentNode.replaceChild(cloneDel, bDelPortal);
    cloneDel.addEventListener("click", async () => {
      const creator = G.session && (G.session.createdBy || G.session.host);
      const isCreatorOrAdmin = !regId() || (creator && sameUser(creator, me())) || isAdminUser();
      let msg = isCreatorOrAdmin
        ? "Voulez-vous vraiment supprimer définitivement cette session en cours ?\nToutes les interventions et les scores de cette garde seront effacés."
        : `Cette session partagée a été créée par ${creator || "un autre joueur"} : seule la personne qui l'a initiée ou un administrateur peut la supprimer.\n\nVoulez-vous simplement quitter la session sur cet appareil (elle restera ouverte sur le serveur) ?`;
      const id = regId();
      if(id && isCreatorOrAdmin){
        const fresh = await listSessions();
        const sObj = fresh && fresh.sessions && fresh.sessions.find(x => x.id === id);
        const others = (sObj ? (Array.isArray(sObj.connectedUsers) ? sObj.connectedUsers : (sObj.postes || []).filter(p => p.user)) : [])
          .map(p => p.user).filter(u => !sameUser(u, me()));
        if(others.length){
          msg = `⚠️ ATTENTION : ${others.length} autre(s) joueur(s) sont encore connecté(s) à cette session (${others.join(", ")}) !\n\nLa supprimer fermera la partie pour tout le monde.\n\nVoulez-vous vraiment continuer ?`;
        }
      }
      if(confirm(msg)){
        clearSession();
        const resCard = document.getElementById("portalResumeCard");
        if(resCard) resCard.style.display = "none";
        showPortal();
      }
    });
  }

  // « Créer une nouvelle session » depuis la modale : même contrôle de quota
  const bCreate = document.getElementById("btnCreateFromSessions");
  if(bCreate){
    const clone = bCreate.cloneNode(true);
    bCreate.parentNode.replaceChild(clone, bCreate);
    clone.addEventListener("click", () => {
      try{ document.getElementById("sessionsModal").close(); }catch(e){}
      if(!isUserLoggedIn()){ showAuthModal(getAccounts().length === 0 ? "register" : "login"); return; }
      openPostesScreen();
    });
  }

  // Menu « Centres de coordination »
  const bCentres = document.getElementById("btnNavCentres");
  if(bCentres) bCentres.onclick = () => showDeptPicker("browse", code => {
    if(!isUserLoggedIn()){ showAuthModal(getAccounts().length === 0 ? "register" : "login"); return; }
    if(G.session && G.session.regId && sessionActive){ alert("Quittez d'abord votre session en cours."); return; }
    afterDeptChosen(code);
  });

  // Actions en attente après un changement de département (rechargement de la page)
  setTimeout(async () => {
    let pj = null, ar = null;
    try{ pj = JSON.parse(sessionStorage.getItem("r14_pending_join") || "null"); sessionStorage.removeItem("r14_pending_join"); }catch(e){}
    try{ ar = sessionStorage.getItem("r14_after_reload"); sessionStorage.removeItem("r14_after_reload"); }catch(e){}
    if(pj && isUserLoggedIn()){ await listSessions(); joinSession(pj.id, pj.poste); }
    else if(ar === "create" && isUserLoggedIn()) afterDeptChosen(DEPT.code);
  }, 600);

  // Reprise automatique en console au chargement : réclamer le poste et réactiver le battement
  if(sessionActive && regId()){
    if(me()){
      api("POST", "/" + encodeURIComponent(regId()) + "/join", { user: me(), poste: curPoste || (G.session && G.session.poste) || 1 }).then(r => {
        if(r && r.status === 200 && r.data && r.data.session){
          G.session.host = r.data.session.host;
          G.session.createdBy = r.data.session.createdBy || r.data.session.openedBy || r.data.session.host;
          window.R14_PLAYERS = Math.max(1, (r.data.session.postes || []).filter(p => p.user).length);
        }
      }).catch(() => {});
    }
    startHeartbeat();
  }
})();
