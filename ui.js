const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let cur=null,curCrise=null,tab="res",dictation=null,sideHidden=false,curPoste=1;
window.selectIntervention = id => { cur = id; };
let isPointerDown = false;
document.addEventListener("pointerdown", () => { isPointerDown = true; }, true);
document.addEventListener("pointerup", () => { setTimeout(() => { isPointerDown = false; }, 60); }, true);
document.addEventListener("pointercancel", () => { isPointerDown = false; }, true);

const TABS=[["res","Ressources"],["intradio","📡 Suivi intervention"],["ints","Interventions en cours"],["eng","Engins engagés"],["radio","Radio"],["hosp","Hôpitaux"],["sec","Transports & SOS"],["enq","⚖️ Enquêtes"],["crise","🏛️ Cellule de Crise"],["flotte","🛒 Flotte & Budget"],["as_hub","⭐ Opérations & Groupement"],["admin_units","🔧 Véhicules bloqués"],["hist","Historique"],["log","Événements"]];
const PRIMARY_DOCK_TABS = ["ints", "res", "eng", "radio", "hosp", "flotte", "as_hub"];
let adminUnitsFilter = "all";
let paneMode = (function(){ try { return (typeof localStorage !== "undefined" && localStorage.getItem("r14_pane_mode")) || "modal"; } catch(e){ return "modal"; } })();
let paneModalOpen = false;
let moreMenuOpen = false;

function _bindWorkModalChrome(){
  if(typeof document === "undefined" || window._fr112PaneChromeBound) return;
  window._fr112PaneChromeBound = true;
  document.getElementById("paneBackdrop")?.addEventListener("click", () => closePaneModal());
  document.getElementById("btnClosePaneModal")?.addEventListener("click", () => closePaneModal());
  document.getElementById("btnTogglePaneDock")?.addEventListener("click", () => togglePaneDockMode());
  document.addEventListener("click", e => {
    if(!moreMenuOpen) return;
    if(e.target && typeof e.target.closest === "function" && (e.target.closest("#tabsMoreMenu") || e.target.closest("[data-tabs-more]"))) return;
    moreMenuOpen = false;
    syncWorkModalState();
  });
  document.addEventListener("keydown", e => {
    if(e.key !== "Escape") return;
    const md = document.getElementById("mapDetailModal");
    if(md && !md.hidden && typeof closeMapInspector === "function"){ closeMapInspector(); return; }
    if(moreMenuOpen){ moreMenuOpen = false; syncWorkModalState(); return; }
    if(paneMode !== "pinned" && paneModalOpen) closePaneModal();
  });
}

function syncWorkModalState(){
  if(typeof document === "undefined") return;
  _bindWorkModalChrome();
  const work = document.getElementById("workArea") || (document.querySelector && document.querySelector(".work"));
  const isPinned = paneMode === "pinned";
  const isOpen = isPinned || paneModalOpen;
  if(work && work.classList){
    work.classList.toggle("modal-mode", !isPinned);
    work.classList.toggle("pinned-mode", isPinned);
    work.classList.toggle("pane-open", isOpen);
  }
  const moreEl = document.getElementById("tabsMoreMenu");
  if(moreEl) moreEl.hidden = !moreMenuOpen;
  const togBtn = document.getElementById("btnTogglePaneDock");
  if(togBtn){
    togBtn.textContent = isPinned ? "🪟 Mode Popup" : "📌 Épingler en bas";
    togBtn.title = isPinned ? "Revenir aux grandes fenêtres popup avec carte plein écran" : "Épingler ce panneau en permanence sous la carte";
  }
  const titleEl = document.getElementById("paneModalTitle");
  const quickEl = document.getElementById("paneModalQuick");
  const ci = typeof curInt === "function" ? curInt() : null;
  const kw = ci && ci.fiche && typeof KW_BY_ID !== "undefined" ? KW_BY_ID[ci.fiche.kw] : null;
  if(titleEl){
    const titleMap = {
      ints: "🚨 Interventions en cours",
      intradio: ci ? `📡 Intervention #${ci.id}${kw ? " · " + kw.l : ""}` : "📡 Suivi d'intervention",
      res: ci ? `🚒 Moyens & Ressources · #${ci.id}${kw ? " · " + kw.l : ""}` : "🚒 Ressources disponibles",
      eng: "🚛 Engins engagés",
      radio: "📻 Transmissions Radio",
      hosp: "🏥 Hôpitaux & Services RMED",
      sec: "🚑 Transports sanitaires & SOS Médecins",
      enq: "⚖️ Enquêtes judiciaires, Tribunaux & Prisons",
      crise: "🏛️ Cellule de Crise Préfectorale (COD)",
      flotte: "🛒 Flotte, Boutique & Budget",
      as_hub: "⭐ Opérations, Groupements & Pass",
      admin_units: "🔧 Gestion Admin · Véhicules bloqués",
      hist: "📋 Historique des interventions",
      log: "🗒️ Journal des événements"
    };
    titleEl.textContent = titleMap[tab] || "Console opérationnelle";
  }
  if(quickEl){
    const intWorkflow = ["ints", "intradio", "res", "eng", "radio", "hosp"];
    const suite = intWorkflow.includes(tab)
      ? [["ints","🚨 Inters"],["intradio","📡 Suivi"],["res","🚒 Ressources"],["eng","🚛 Engins"],["radio","📻 Radio"],["hosp","🏥 Hôpitaux"]]
      : [["crise","🏛️ Crise COD"],["enq","⚖️ Enquêtes"],["sec","🚑 Transports"],["flotte","🛒 Flotte"],["as_hub","⭐ Opérations"]];
    quickEl.innerHTML = suite.map(([k, lbl]) => {
      const nT = (k === "radio" && typeof nTalk === "function") ? nTalk() : 0;
      return `<button type="button" class="pmh-qbtn ${k === tab ? "on" : ""} ${nT ? "alert" : ""}" data-tab="${k}">${lbl}${nT ? ` (${nT})` : ""}</button>`;
    }).join("");
  }
}

function openPaneModal(tabId, opts){
  if(tabId) tab = tabId;
  paneModalOpen = true;
  moreMenuOpen = false;
  if(typeof closeMapInspector === "function") closeMapInspector();
  if(typeof window !== "undefined" && window.R14Mobile && typeof R14Mobile.setTab === "function" && !(opts && opts.skipMobile)){
    R14Mobile.setTab("moyens");
  }
  syncWorkModalState();
  if(!(opts && opts.noDraw)) draw();
}

function closePaneModal(){
  paneModalOpen = false;
  moreMenuOpen = false;
  syncWorkModalState();
  drawTabs();
  if(typeof document !== "undefined" && document.body && document.body.classList.contains("mob-console") && typeof window !== "undefined" && window.R14Mobile && typeof R14Mobile.setTab === "function"){
    R14Mobile.setTab("carte");
  }
}

function togglePaneDockMode(){
  paneMode = paneMode === "pinned" ? "modal" : "pinned";
  try { if(typeof localStorage !== "undefined") localStorage.setItem("r14_pane_mode", paneMode); } catch(e){}
  if(paneMode === "pinned") paneModalOpen = true;
  moreMenuOpen = false;
  syncWorkModalState();
  draw();
  if(typeof resizeMap === "function") setTimeout(resizeMap, 80);
}

if(typeof window !== "undefined"){
  window.PRIMARY_DOCK_TABS = PRIMARY_DOCK_TABS;
  window.openPaneModal = openPaneModal;
  window.closePaneModal = closePaneModal;
  window.togglePaneDockMode = togglePaneDockMode;
  window.syncWorkModalState = syncWorkModalState;
}
const QUICK=[
  "Quelle est l'adresse exacte ?",
  "Quel est votre nom ?",
  "Votre numéro de téléphone ?",
  "Que se passe-t-il ?",
  "Comment s'appelle la victime ?",
  "Quel est l'âge de la victime ?",
  "Est-elle consciente ?",
  "Respire-t-elle ?",
  "👥 Y a-t-il d'autres blessés ?",
  "Comment s'appelle la 2ème victime ?",
  "Quel est l'âge de la 2ème victime ?",
  "La 2ème victime est-elle consciente et respire-t-elle ?",
  "Y a-t-il un repère près de chez vous ?"
];
const curInt=()=>G.ints.find(i=>i.id===cur);
const curCriseObj=()=>(typeof G!=="undefined"&&Array.isArray(G.crises))?G.crises.find(x=>x.id===curCrise):null;
function selectIntervention(intId, opts){
  const list = (typeof G !== "undefined" && Array.isArray(G.ints)) ? G.ints : [];
  const it = list.find(i => i && String(i.id) === String(intId));
  if(!it) return false;
  cur = it.id;
  curCrise = null;
  it.unreadUpdates = 0;
  if(typeof focus !== "undefined") focus = { t: "i", id: it.id };
  if(sideHidden && typeof document !== "undefined"){
    sideHidden = false;
    const mEl = $(".main");
    if(mEl) mEl.classList.remove("hide-side");
    const b = $("#bToggleSide");
    if(b){ b.textContent = "⮌ Agrandir la carte"; b.className = "btn"; }
    if(typeof resizeMap === "function") resizeMap();
  }
  if(typeof closePaneModal === "function" && !(opts && opts.keepModal)) closePaneModal();
  if(typeof window !== "undefined" && window.R14Mobile && typeof R14Mobile.setTab === "function"){
    R14Mobile.setTab("fiche");
  }
  const l = (typeof locOf === "function" && locOf(it)) || it.pos;
  if(!(opts && opts.noPan) && l && Array.isArray(l) && typeof map !== "undefined" && map && typeof map.setView === "function"){
    try { map.setView(l, 14); } catch(e){}
  }
  if(!(opts && opts.noDraw)) sync();
  return true;
}
window.curInt = curInt;
window.selectIntervention = selectIntervention;
function openCriseFiche(criseId, opts){
  const list = (typeof G !== "undefined" && Array.isArray(G.crises)) ? G.crises : [];
  const c = list.find(x => String(x.id) === String(criseId)) || list.find(x => x.stage === "active") || list[0];
  if(!c) return false;
  curCrise = c.id;
  cur = null;
  if(typeof acknowledgeCrise === "function") acknowledgeCrise(c.id);
  if(sideHidden){
    sideHidden = false;
    const m = $(".main");
    if(m) m.classList.remove("hide-side");
    const b = $("#bToggleSide");
    if(b){ b.textContent = "⮌ Agrandir la carte"; b.className = "btn"; }
    if(typeof resizeMap === "function") resizeMap();
  }
  if(opts && opts.paneTab) openPaneModal(opts.paneTab, { noDraw: true, skipMobile: true });
  else if(opts && opts.openCriseTab) openPaneModal("crise", { noDraw: true, skipMobile: true });
  else if(tab !== "crise" && tab !== "hosp" && tab !== "radio" && tab !== "eng" && tab !== "res") openPaneModal("crise", { noDraw: true, skipMobile: true });
  else if(opts && opts.openModal !== false) openPaneModal(tab, { noDraw: true, skipMobile: true });
  if(typeof window !== "undefined" && window.R14Mobile && typeof R14Mobile.setTab === "function"){
    R14Mobile.setTab(opts && opts.openCriseTab ? "moyens" : "fiche");
  }
  if(!opts || !opts.noPan){
    const p = Array.isArray(c.convoyPos) ? c.convoyPos : c.pos;
    if(p && typeof map !== "undefined" && map){
      if(typeof stopUnitFollow === "function") stopUnitFollow({ closePopup: false });
      map.setView(p, c.isEscort ? 12 : 13);
    }
  }
  if(!opts || !opts.deferDraw){
    window._criseForceFicheDraw = true;
    try { sync(); } finally { window._criseForceFicheDraw = false; }
  }
  return true;
}
window.openCriseFiche = openCriseFiche;
window.onCriseSpawnedSelect = criseId => {
  openCriseFiche(criseId, { openCriseTab: true, noPan: false });
};
// Questions rapides adaptées à la nature de l'appel (transport, police, technique, secours à personne)
function quickFor(it){
  const call = it && it.call;
  const kwId = (call && call.kw && call.kw.id) || (it && it.fiche && it.fiche.kw) || "";
  const fam = (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[kwId]) || "";
  const base = ["Quelle est l'adresse exacte ?", "Quel est votre nom ?", "Votre numéro de téléphone ?"];
  if (call && call.transport) {
    return (call.transport.type === "sortie" ? ["🏠 Quelle est l'adresse de retour du patient ?"] : []).concat(base, [
      "Quel est le motif du transport ?", "Comment s'appelle le patient ?", "Quel est l'âge du patient ?",
      "Le patient est-il conscient ?", "Le patient respire-t-il normalement ?"
    ]);
  }
  const nV = call && call.dossier && Array.isArray(call.dossier.patients) ? call.dossier.patients.length : 0;
  const victimQ = ["Comment s'appelle la victime ?", "Quel est l'âge de la victime ?", "Est-elle consciente ?", "Respire-t-elle ?"];
  const multiQ = ["👥 Y a-t-il d'autres blessés ?", "👥 Combien y a-t-il de blessés ?"];
  // victimes supplémentaires : une fois connues (ajoutées à la fiche), on peut questionner chacune
  const known = (it && it.victims ? it.victims.length : 0);
  for (let n = 2; n <= Math.min(known, 5); n++) {
    multiQ.push(`Victime ${n} : comment s'appelle-t-elle et quel âge a-t-elle ?`, `Victime ${n} : est-elle consciente et respire-t-elle ?`);
  }
  if (known >= 2 && !(call && call.dossier && call.dossier._vAllDone)) multiQ.push("➡ Parlez-moi de la victime suivante");
  if (fam === "police") return base.concat(["Que se passe-t-il ?", "Pouvez-vous décrire les individus ?", "Dans quelle direction sont-ils partis ?", "Sont-ils armés ?", "Y a-t-il des blessés ?"], nV ? victimQ.slice(1, 4) : [], ["Y a-t-il un repère près de chez vous ?"]);
  if (!kwId || fam === "materiel" || (!nV && ["feu", "gaz", "eau", "route"].includes(fam))) {
    return base.concat(["Que se passe-t-il ?", "Y a-t-il des blessés ?", "Y a-t-il des personnes en danger ?", "Y a-t-il un repère près de chez vous ?"]);
  }
  return base.concat(["Que se passe-t-il ?"], victimQ, ["avp", "feu", "rixe"].includes(fam) || nV > 1 ? multiQ : [], ["Y a-t-il un repère près de chez vous ?"]);
}

function safeCall(fn,name){try{fn();}catch(e){console.error("Erreur "+name+":",e);}}

// Alertes d'une intervention = uniquement ce qui attend une réponse de l'opérateur
// (demande à parler : renfort, choix de l'hôpital, victime découverte, bilan à acquitter).
// Les simples rapports radio d'information ne sont plus comptés.
function intActions(it){
  if(!it || it.closed) return 0;
  return (G.units || []).filter(u => u.talk && u.mission && (u.mission === it || u.mission.id === it.id)).length;
}
function intActionsTitle(n){
  return n ? n + " demande(s) radio ou action engin en attente (renfort, hôpital, victime, ordre Expert)" : "";
}
window.intActions = intActions;

function drawCalls(){
  const el=$("#calls");if(!el)return;
  const r=G.calls.filter(c=>c.state==="ringing");
  const bTake=$("#bTakeNext");
  if(bTake){
    bTake.textContent="📞 Prendre l'appel suivant ("+r.length+")";
    bTake.className="btn acc-green" + (r.length?" pulse":"");
    bTake.disabled=r.length===0;
  }
  let h="";
  if(typeof renderCriseBannerHtml === "function"){
    const cb = renderCriseBannerHtml();
    if(cb) h += cb;
  }
  if(typeof renderHospFullBannerHtml === "function"){
    const hb = renderHospFullBannerHtml();
    if(hb) h += hb;
  }
  if(typeof renderSecAlertBannerHtml === "function"){
    const sb = renderSecAlertBannerHtml();
    if(sb) h += sb;
  }
  if(typeof callsPaused !== "undefined" && callsPaused){
    h += `<span class="call-paused-pill" title="L'arrivée de nouveaux appels d'urgence est suspendue (le jeu continue) · Mode test Admin">📵 Appels en pause (Tests Admin)</span>`;
  }
  if(typeof nTalk==="function" && nTalk()){
    const talkUnits = (G.units || []).filter(u => u.talk && (typeof radioMineUnit !== "function" || radioMineUnit(u)));
    h += `<div class="radio-alert-strip">`;
    talkUnits.forEach(u => {
      const mId = u.mission ? (u.mission.id || u.mission) : null;
      const isExp = !!(u.talk && u.talk.expertAction);
      h += `
        <div class="radio-call-strip ring" title="${isExp ? "Action demandée (Mode Expert)" : "Appel radio en attente"} : ${esc(u.name)}">
          ${mId && isExp ? `
            <button class="btn btn-sm btn-radio-strip-goto" data-open-fiche="${esc(String(mId))}" title="Gérer l'action demandée par ${esc(u.name)} sur l'intervention #${esc(String(mId))}">
              🎓 <b>${esc(u.name)}</b> : ${esc((u.talk.text||'Action attendue').slice(0, 34))}…
            </button>
          ` : `
            <button class="btn btn-sm btn-radio-strip-goto" data-tab="radio" data-radio-call="${esc(String(u.id))}" title="Écouter la radio et répondre à ${esc(u.name)}">
              ${isExp ? "🎓" : "📻"} <b>${esc(u.name)}</b> : ${esc((u.talk.text||'Demande à parler').slice(0, 32))}…
            </button>
          `}
          ${mId ? (() => {
            const isCod = /^COD-/i.test(String(mId));
            const label = isCod ? `🏛️ Fiche ${String(mId)}` : `📂 Fiche #${String(mId).slice(-4)}`;
            const title = isCod ? `Ouvrir la fiche catastrophe ${String(mId)}` : `Ouvrir la fiche de l'intervention #${mId}`;
            return `<button class="btn btn-sm ${isCod ? "acc-crise" : "acc"} btn-radio-strip-fiche" data-open-fiche="${esc(String(mId))}" title="${esc(title)}">${esc(label)}</button>`;
          })() : ''}
        </div>
      `;
    });
    h += `</div>`;
  }
  
  if(r.length){
    h+=`<span class="call-badge-lignes">Lignes <b>${r.length}</b></span>`;
    const callMaxSec = (typeof getCallTimeoutSec === "function") ? getCallTimeoutSec() : 300;
    const warnSec = Math.round(callMaxSec * 0.5);
    const critSec = Math.round(callMaxSec * 0.2);
    const currentNow = (typeof simPaused !== "undefined" && simPaused && typeof pauseStartedAt !== "undefined" && pauseStartedAt) ? pauseStartedAt : Date.now();
    h+=r.map(c=>{
      const elapsed = Math.floor((currentNow - c.born)/1000);
      const remainSec = Math.max(0, callMaxSec - elapsed);
      const remM = Math.floor(remainSec/60), remS = remainSec%60;
      const pct = Math.min(100, Math.round((elapsed / callMaxSec) * 100));
      const col = remainSec < critSec ? "#ef5b4c" : (remainSec < warnSec ? "#f5b301" : "#3fbf7f");
      const callPrio = (c.kw && c.kw.pr) || 1;
      const prioBadge = callPrio === 3 ? '<span class="call-badge-p1">🔴 P1 VITALE</span>' : (callPrio === 2 ? '<span class="call-badge-p2">🟠 P2</span>' : '');
      return `<div class="call-card ringing">
        <div class="call-card-info">
          <div class="call-card-title">${prioBadge} Abonné inconnu · ${esc(c.phone)}</div>
          <div class="call-card-sub"><span>${esc(c.commune||"Lieu inconnu")}</span><span style="color:${col};font-weight:600">Attente ${remM}m ${remS<10?'0':''}${remS}s</span></div>
          <div class="call-card-bar"><div class="call-card-fill" style="width:${pct}%;background:${col}"></div></div>
        </div>
        <div class="call-card-actions">
          <button class="btn-call-ok" data-call="${c.id}" title="Décrocher la ligne">📞</button>
          <button class="btn-call-no" data-reject="${c.id}" title="Rejeter l'appel">✖</button>
        </div>
      </div>`;
    }).join("");
  }
  
  const allActive = G.ints.filter(i=>!i.closed);
  const SALLE = window.R14Salle && R14Salle.multi() ? R14Salle : null;
  const activeInts = (SALLE && !SALLE.viewAll()) ? allActive.filter(SALLE.isMine) : allActive;
  if(SALLE && allActive.length > activeInts.length || SALLE && SALLE.viewAll()){
    h+=SALLE.toggleChip(allActive);
  }
  if(activeInts.length){
    h+=activeInts.map(i=>{
      const unread = intActions(i);
      const unreadBadge = unread > 0 ? `<span class="chip-notify" title="${intActionsTitle(unread)}">${unread}</span>` : "";
      return `<button class="chip ${i.id===cur?"on":""} ${unread>0?"has-updates":""}" data-int="${i.id}" title="${intActionsTitle(unread)}">#${i.id}<small>${esc(i.fiche.commune||"lieu ?")} · ${i.units.length} moy.${SALLE && !SALLE.isMine(i) ? " · " + ownerBadgeIcon(i) + " " + esc(i.owner) : ""}</small>${unreadBadge}</button>`;
    }).join("");
  }
  
  if(!r.length && !activeInts.length){
    h+='<span class="stat">Aucun appel en attente · Lignes disponibles</span>';
  }
  el.innerHTML=h;
}

const _UA_STR = (typeof navigator !== "undefined" && navigator.userAgent) ? navigator.userAgent : "";
const _IS_WEBKIT_SAFARI = /AppleWebKit/i.test(_UA_STR) && !/Chrome|Chromium|Edg|OPR|Vivaldi|Brave|Firefox|FxiOS|CriOS/i.test(_UA_STR);
const _IS_TOUCH_IOS = /iPhone|iPad|iPod/i.test(_UA_STR) || (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1);
const _NOFILL_AC_TOKEN = _IS_WEBKIT_SAFARI ? "off" : "one-time-code";
const _NOFILL_RO_ATTR = _IS_TOUCH_IOS ? "" : ' readonly data-fr-unlock="1"';
const NO_AUTOFILL_INPUT_ATTRS = `autocomplete="${_NOFILL_AC_TOKEN}" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" data-ms-editor="false"${_NOFILL_RO_ATTR}`;
const NO_AUTOFILL_FIELD_ATTRS = NO_AUTOFILL_INPUT_ATTRS + ' aria-autocomplete="none"';
const _noFillFormWrap = inner => '<form class="fr-nofill-form" autocomplete="off" novalidate>' + inner + '</form>';
const _nfName = tag => 'fr112_slot_' + String(tag || 'x');
const fld=(it,k,l,o={})=>{const f=it.fiche,a=f.auto[k]&&Date.now()-f.auto[k]<1800;const nfNm=_nfName('fld_'+k.length+'_'+(k.charCodeAt(0)||0));
  const ctrl=o.sel?_noFillFormWrap(`<select id="f_${k}" name="${nfNm}" data-k="${k}" autocomplete="${_NOFILL_AC_TOKEN}">${o.sel}</select>`):_noFillFormWrap(`<input id="f_${k}" name="${nfNm}" data-k="${k}" value="${esc(f[k])}" ${o.list?`list="${o.list}"`:""} ${o.list?NO_AUTOFILL_INPUT_ATTRS:NO_AUTOFILL_FIELD_ATTRS}>`);
  return `<div class="f ${o.req&&!f[k]?"req":""} ${a?"auto":""}"><span class="f-lbl" data-focus-for="f_${k}">${l}</span>${ctrl}</div>`;};
const opts=(arr,v)=>arr.map(a=>`<option value="${esc(a[0])}" ${String(a[0])===String(v||"")?"selected":""}>${esc(a[1])}</option>`).join("");

const FLOOR_PRESETS = [
  ["", "-- Étage --"],
  ["Sous-sol (-2)", "Sous-sol (-2)"],
  ["Sous-sol (-1)", "Sous-sol (-1)"],
  ["RDC", "RDC (Rez-de-chaussée)"],
  ["Entresol", "Entresol / Mezzanine"],
  ["1er étage", "1er étage"],
  ["2e étage", "2e étage"],
  ["3e étage", "3e étage"],
  ["4e étage", "4e étage"],
  ["5e étage", "5e étage"],
  ["6e étage", "6e étage"],
  ["7e étage", "7e étage"],
  ["8e étage", "8e étage"],
  ["9e étage", "9e étage"],
  ["10e étage+", "10e étage ou +"],
  ["Combles", "Combles / Dernier étage"]
];
function buildFloorOptionsHtml(val){
  const cur = String(val || "").trim();
  const list = FLOOR_PRESETS.slice();
  if (cur && !list.some(x => x[0] === cur)) list.push([cur, cur]);
  return opts(list, cur);
}
const KW_GROUPS = [
  { label: "🩺 Secours à personne & Détresses médicales", ids: ["acr", "detresse_resp", "detresse_medicale_sssm", "urgence_pediatrique_neonat", "evasan_aerienne_longue_distance", "decontamination_hopital_umdh", "relevage_bariatrique", "poste_secours_evenement", "afflux_sang_plan_blanc", "fausse_route", "thorax", "avc", "convulsions", "allergie", "malaise", "hypoglycemie", "douleur_abdo", "intoxication_co", "intoxication", "coup_chaleur", "accouchement", "crise_angoisse", "colique_renale", "transport", "transport_sanitaire_vsl"] },
  { label: "🩹 Plaies, Traumatismes & Secours spécialisés", ids: ["hemorragie", "accident_travail", "chute", "chute_falaise", "sauvetage_grande_hauteur", "secours_montagne_hors_piste", "secours_neige_chenille", "avalanche_chenillette_montagne", "secours_difficile", "traumatisme_membre", "brulure", "morsure_piqure", "disparition", "risque_animalier_veto", "faune_sauvage_errante", "porte_ouverture", "nid_guepes"] },
  { label: "🚗 Accidents de la route, Rail & Viabilité", ids: ["avp", "avp_voie_rapide", "balisage_autoroute_tma", "avp_desincarceration", "desincarceration_poids_lourd", "levage_charge_lourde", "avp_bus", "accident_bus_novi", "accident_ferroviaire", "secours_voie_ferree_lorry", "incident_catenaire_rail", "verglas_neige", "chaussee_souillee", "curage_voirie", "enlevement_vehicule_genant", "hydro", "arbre", "animal"] },
  { label: "🔥 Incendies, NRBC, Risques techniques & Réseaux", ids: ["incendie_immeuble", "incendie_igh_42m", "incendie", "feu_rural_isole", "feu_entrepot_hydro", "feu_tunnel_parking", "feu_foret_aerien", "feu_foret_genie", "commandement_mega_fdf", "incident_aeroport_sslia", "crash_aeroport_panther", "alimentation_hydraulique_rurale", "grand_sinistre_logistique", "feu_vehicule", "feu_poubelle", "cheminee", "vegetation", "feu_industriel", "fuite_chimique_nrbc", "alerte_radiologique", "pollution_hydrocarbures_riviere", "gaz", "gaz_odeur", "electrique", "panne_electrique_hopital", "coupure_eau_potable_commune", "bache_toiture_tempete", "inondation", "inondation_pompage", "crue_pompage_extreme", "eau_fuite", "ascenseur", "effondrement", "effondrement_usar", "deblaiement_eboulement_lourd"] },
  { label: "🚓 Forces de l'ordre & Sécurité publique", ids: ["individu_arme", "operation_tactique_fdo", "alerte_vigipirate_site", "incident_gare_suge", "tentative_homicide", "attentat", "prise_otages", "forcene", "stupefiants", "emeute_prison", "emeute_barricades_lourdes", "maintien_ordre_barrage", "trouble_ordre_public", "violences_conjugales", "rixe", "vol_violence", "vol_cambriolage", "vol_vehicule", "refus_obtemperer", "rodeo", "exces_vitesse", "operation_securite_routiere", "controle_douanes_trafic", "patrouille_zone_pietonne", "tapage", "degradations", "colis_suspect", "colis_explosif_fdo", "engin_explosif", "enquete_subaquatique_fdo", "scene_crime"] },
  { label: "⚓ Secours & Police maritime, lacs & rivières", ids: ["sauvetage_mer", "sauvetage_bande_300m", "navire_detresse", "assistance_navire_haute_mer", "vehicule_immerge_sonar", "controle_maritime", "pollution_maritime", "embarcation_derive_lac", "controle_nautique_riviere", "noyade"] }
];
window._kwFilterDraft = window._kwFilterDraft || {};
function kwMatchesFilter(kw, qNorm){
  if (!qNorm) return true;
  const nrm = s => (typeof norm === "function") ? norm(s) : String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const lbl = nrm((kw.l || "") + " " + (kw.id || ""));
  if (lbl.includes(qNorm)) return true;
  const syns = (typeof SYN !== "undefined" && SYN[kw.id]) || [];
  return syns.some(s => {
    const raw = typeof s === "string" ? s : (s && (s.w || s.text || s.label)) || "";
    return nrm(raw.replace(/^\*/, "")).includes(qNorm);
  });
}
function buildKwSelectOptionsHtml(selectedKw, filterQuery){
  const list = (typeof KEYWORDS !== "undefined" && Array.isArray(KEYWORDS)) ? KEYWORDS : [];
  const cur = String(selectedKw || "");
  const nrm = s => (typeof norm === "function") ? norm(s) : String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const qNorm = nrm(filterQuery || "").trim();
  const matched = list.filter(x => {
    if (x.id === cur) return true;
    if (typeof fleetHasUnlockedKeyword === "function" && !fleetHasUnlockedKeyword(x)) return false;
    return kwMatchesFilter(x, qNorm);
  });
  const used = new Set();
  const optHtml = x => `<option value="${esc(x.id)}" ${x.id === cur ? "selected" : ""}>${esc(x.l)}</option>`;
  let html = `<option value="" ${cur === "" ? "selected" : ""}>${qNorm ? `-- ${matched.length} motif(s) trouvé(s) --` : "-- Choisir le motif --"}</option>`;
  KW_GROUPS.forEach(grp => {
    const grpSet = new Set(grp.ids);
    const items = matched.filter(x => { if (!grpSet.has(x.id)) return false; used.add(x.id); return true; });
    if (items.length) html += `<optgroup label="${esc(grp.label)}">${items.map(optHtml).join("")}</optgroup>`;
  });
  const rest = matched.filter(x => !used.has(x.id));
  if (rest.length) html += `<optgroup label="📌 Autres motifs">${rest.map(optHtml).join("")}</optgroup>`;
  return html;
}
function getBuildingTypeOptionsList(){
  if (typeof BUILDING_TYPES !== "undefined" && Array.isArray(BUILDING_TYPES)) {
    return BUILDING_TYPES.map(x => [x[0], x[1]]);
  }
  return [
    ["", "-- Non précisé --"],
    ["maison", "🏡 Maison individuelle (plain-pied)"],
    ["maison_etage", "🏠 Maison individuelle (à étages)"],
    ["immeuble", "🏢 Immeuble collectif / Résidence"],
    ["erp", "🏛 ERP (Établissement recevant du public)"],
    ["batiment_public", "🏫 Bâtiment public (mairie, école, gymnase…)"],
    ["restaurant", "🍽 Restaurant / Bar / Hôtel"],
    ["commerce", "🛒 Commerce / Supermarché / Galerie"],
    ["entreprise", "🏭 Entreprise / Bureau / Entrepôt"],
    ["sante", "🏥 Établissement de santé / EHPAD"],
    ["voie_publique", "🛣 Voie publique / Extérieur / Chantier"]
  ];
}
function isLieuMultiFloor(buildingType){
  if (typeof isMultiFloorBuildingType === "function") return isMultiFloorBuildingType(buildingType);
  return ["maison_etage", "immeuble", "erp", "batiment_public", "restaurant", "commerce", "entreprise", "sante"].includes(String(buildingType || ""));
}
function renderLieuCommuneInnerHtml(it){
  const f = (it && it.fiche) || {};
  const cp = String(f.postalCode || "").replace(/\D/g, "");
  const cpMatches = (cp.length === 5 && it._cpForCommunes === cp && Array.isArray(it._cpCommunes)) ? it._cpCommunes : null;
  if (cpMatches && cpMatches.length > 0 && !it._communeFreeInput) {
    const hasCur = !!(f.commune && cpMatches.some(x => x.name === f.commune));
    const options = `<option value="">-- Choisir (${cpMatches.length} pour ${esc(cp)}) --</option>`
      + cpMatches.map(c => `<option value="${esc(c.name)}" ${c.name === f.commune ? "selected" : ""}>${esc(c.name)}${c.inDept ? "" : " (hors dépt)"}</option>`).join("")
      + (f.commune && !hasCur ? `<option value="${esc(f.commune)}" selected>${esc(f.commune)}</option>` : "");
    return _noFillFormWrap(`<select id="f_commune" name="${_nfName('c2')}" data-k="commune" autocomplete="${_NOFILL_AC_TOKEN}">${options}</select>`)
      + `<div class="lieu-cp-hint"><span>📮 ${cpMatches.length} commune(s) · ${esc(cp)}</span><button type="button" class="lieu-link-btn" data-commune-mode="free" title="Revenir à la saisie libre sur tout le département">Saisie libre</button></div>`;
  }
  if (cpMatches && cpMatches.length === 0 && !it._communeFreeInput) {
    return _noFillFormWrap(`<input id="f_commune" name="${_nfName('c2')}" data-k="commune" value="${esc(f.commune || "")}" list="dl" placeholder="Commune..." ${NO_AUTOFILL_INPUT_ATTRS}>`)
      + `<div class="lieu-cp-hint err"><span>Aucune commune pour ${esc(cp)}</span></div>`;
  }
  const backBtn = (cpMatches && cpMatches.length > 0 && it._communeFreeInput)
    ? `<div class="lieu-cp-hint"><span>Saisie libre</span><button type="button" class="lieu-link-btn" data-commune-mode="list">↩ Liste ${esc(cp)}</button></div>`
    : "";
  return _noFillFormWrap(`<input id="f_commune" name="${_nfName('c2')}" data-k="commune" value="${esc(f.commune || "")}" list="dl" placeholder="Commune..." ${NO_AUTOFILL_INPUT_ATTRS}>`) + backBtn;
}
function clearFicheInputsBeforeWipe(container){
  if (!container || typeof container.querySelectorAll !== "function") return;
  try {
    container.querySelectorAll("input, textarea").forEach(inp => {
      inp.readOnly = true;
      inp.defaultValue = "";
      inp.value = "";
    });
  } catch (e) {}
}
function refreshLieuCommuneUi(it){
  const wrap = document.querySelector("#communeFieldWrap");
  if (!wrap || !it) return;
  const f = it.fiche || {};
  wrap.classList.toggle("req", !f.commune);
  clearFicheInputsBeforeWipe(wrap);
  wrap.innerHTML = `<span class="f-lbl" data-focus-for="f_commune">Commune</span>${renderLieuCommuneInnerHtml(it)}`;
}
window.refreshLieuCommuneUi = refreshLieuCommuneUi;
function getDisplayStreetParts(f){
  if (f && (f.streetNum || f.streetName)) {
    return { streetNum: String(f.streetNum || ""), streetName: String(f.streetName || "") };
  }
  if (f && f.address && typeof splitFrenchAddress === "function") {
    return splitFrenchAddress(f.address);
  }
  return { streetNum: "", streetName: String((f && f.address) || "") };
}
function fmtLieuSummary(f){
  if (!f) return "Lieu non renseigné";
  const comm = [f.postalCode, f.commune].filter(Boolean).join(" ").trim() || "Lieu non renseigné";
  const addr = f.address || (typeof composeFrenchAddress === "function" ? composeFrenchAddress(f.streetNum, f.streetName) : "");
  const fl = f.floor ? ` (${f.floor})` : "";
  return comm + (addr ? " · " + addr + fl : fl);
}

function drawFiche(){
  const it=curInt(),el=$("#fiche");if(!el)return;
  if(!it){
    const c=curCriseObj();
    if(c && typeof renderCriseFicheHtml === "function"){
      const html = renderCriseFicheHtml(c);
      if(el._criseId === c.id && el._criseFicheHtml === html) return;
      if(el._criseId === c.id && typeof document !== "undefined" && document.activeElement && el.contains(document.activeElement) && document.activeElement.tagName === "SELECT" && !window._criseForceFicheDraw) return;
      const prevTop = el._criseId === c.id ? (el.scrollTop || 0) : 0;
      const prevList = el._criseId === c.id && el.querySelector ? el.querySelector(".crise-victim-list") : null;
      const prevListTop = prevList ? (prevList.scrollTop || 0) : 0;
      el._criseId = c.id;
      el._criseFicheHtml = html;
      clearFicheInputsBeforeWipe(el);
      el.innerHTML = html;
      el.scrollTop = prevTop;
      const newList = el.querySelector ? el.querySelector(".crise-victim-list") : null;
      if(newList) newList.scrollTop = prevListTop;
      return;
    }
    el._criseId = null;
    el._criseFicheHtml = null;
    clearFicheInputsBeforeWipe(el);
    el.innerHTML='<div class="empty">Décrochez un appel entrant pour ouvrir la fiche opérationnelle.</div>';return;
  }
  el._criseId = null;
  el._criseFicheHtml = null;
  it.unreadUpdates = 0; // Réinitialise les notifications non lues quand l'opérateur consulte la fiche

  const prevAct = typeof document !== "undefined" ? document.activeElement : null;
  const focusKeep = (prevAct && el.contains && el.contains(prevAct) && prevAct.id)
    ? { id: prevAct.id, s: prevAct.selectionStart, e: prevAct.selectionEnd }
    : null;

  // Sauvegarde des positions de défilement (fiche et boîte de main courante)
  const prevTimelineBox = el.querySelector(".timeline-box");
  let timelinePrevScroll = 0;
  let timelineWasAtBottom = true;
  let userManuallyScrolled = false;
  if (prevTimelineBox) {
    timelinePrevScroll = prevTimelineBox.scrollTop;
    const distFromBottom = prevTimelineBox.scrollHeight - prevTimelineBox.scrollTop - prevTimelineBox.clientHeight;
    timelineWasAtBottom = distFromBottom <= 35;
    userManuallyScrolled = prevTimelineBox.dataset.userScrolled === "1";
  }
  const prevFicheScroll = el.scrollTop;

  const f=it.fiche,k=KW_BY_ID[f.kw];

  // Initialisation sécurisée de la liste des victimes
  if(!it.victims || !Array.isArray(it.victims)){
    it.victims = [];
  }

  const nowUi = Date.now();
  const intDisc = it.victimDiscovery && typeof it.victimDiscovery === "object" ? it.victimDiscovery : null;
  const intSearching = !!(intDisc && !intDisc.done && Array.isArray(intDisc.pending) && intDisc.pending.length > 0);
  const intInZoneCount = it.victims.filter(v => v && v.rescueStatus === "en_zone").length;
  const intSecuringCount = it.victims.filter(v => v && v.rescueStatus === "en_securisation").length;
  const intSecuredCount = it.victims.filter(v => v && (!v.rescueStatus || v.rescueStatus === "en_securite")).length;
  const showRescueTracking = !!(intDisc || intInZoneCount > 0 || intSecuringCount > 0 || it.victims.some(v => v && v.rescueStatus === "en_securite"));
  let intSearchBanner = "";
  if (intSearching || intInZoneCount > 0 || intSecuringCount > 0) {
    intSearchBanner = `
      <div class="int-search-banner">
        <div><b>🔍 Reconnaissance &amp; Mise en sécurité en cours</b> · ${it.victims.length} victime(s) localisée(s) (${intSecuredCount} en sécurité · ${intInZoneCount + intSecuringCount} en zone / extraction)</div>
        <small>${intSearching ? "Les équipes de secours et pompiers progressent sur zone : de nouvelles victimes peuvent être découvertes." : "Extraction et mise en sécurité par les pompiers requises avant orientation et évacuation sanitaire."}</small>
      </div>
    `;
  } else if (intDisc && intDisc.done && (intDisc.wave || 1) > 1) {
    intSearchBanner = `
      <div class="int-search-banner done">
        <div><b>✅ Recherches terminées</b> · Bilan consolidé : ${it.victims.length} victime(s) prise(s) en charge (${intSecuredCount} en sécurité).</div>
      </div>
    `;
  }

  // Rendu des cartes de chaque victime
  let victimsHtml = "";
  if(it.victims.length === 0){
    victimsHtml = `<div style="font-size:12px;color:var(--mut);padding:12px 14px;background:rgba(255,255,255,0.02);border:1px dashed var(--bdr);border-radius:6px;font-style:italic">ℹ️ Aucune victime signalée pour cette intervention. Si une victime est découverte, cliquez sur « ➕ Ajouter une victime ».</div>`;
  } else {
    victimsHtml = it.victims.map(v => {
    const vHospOpts = hospList(it, v.pzc).map(x => [
      x.h.id,
      (x.ok ? "✔ " : "✖ ") + x.h.n + " · " + x.d + " km" + (x.full ? " (saturé)" : "")
    ]);
    const assignedUnit = v.transportUnitId ? G.units.find(u => u.id === v.transportUnitId) : null;
    const hdOf = id => (typeof homeDestOf === "function" ? homeDestOf(it, id) : null);
    const assignedHosp = v.hospitalId ? (HOSPITALS.find(h => h.id === v.hospitalId) || hdOf(v.hospitalId)) : (v.dest ? (HOSPITALS.find(h => h.id === v.dest) || hdOf(v.dest)) : null);
    const vUnsecured = (typeof isIntVictimSecured === "function") ? !isIntVictimSecured(v) : (v.rescueStatus === "en_zone" || v.rescueStatus === "en_securisation");
    let vRescueBadge = "";
    let vRescueBar = "";
    if (v.rescueStatus === "en_zone") {
      vRescueBadge = `<span class="v-rescue-pill zone">🚨 En zone / piégée</span>`;
    } else if (v.rescueStatus === "en_securisation") {
      const remSec = v.rescueEndAt ? Math.max(1, Math.ceil((v.rescueEndAt - nowUi) / 1000)) : 0;
      const pctSec = (v.rescueStartedAt && v.rescueEndAt && v.rescueEndAt > v.rescueStartedAt)
        ? Math.max(5, Math.min(99, Math.round(((nowUi - v.rescueStartedAt) / (v.rescueEndAt - v.rescueStartedAt)) * 100)))
        : 35;
      vRescueBadge = `<span class="v-rescue-pill sec">🚒 Mise en sécurité${v.rescueUnitName ? " (" + esc(v.rescueUnitName) + ")" : ""}${remSec ? " · " + remSec + "s" : ""}</span>`;
      vRescueBar = `<div class="cv-rescue-bar" style="margin:4px 0 6px"><i style="width:${pctSec}%"></i></div>`;
    } else if (showRescueTracking && v.rescueStatus === "en_securite" && (!v.status || v.status === "sur_place")) {
      vRescueBadge = `<span class="v-rescue-pill ok">🟢 En sécurité</span>`;
    }

    // Devenir de la victime quand elle n'est pas évacuée (compte pour la clôture automatique du dossier)
    const ISSUES = [["sur_place","Sur place (prise en charge en cours)"],["laisse_sur_place","✔ Laissée sur place après soins"],["refus","✔ Refus de transport"],["decede","✔ Décédée sur place"]];
    let statusBadge = `<select class="v-status-select ${v.status && v.status !== "sur_place" ? "done" : ""}" data-vid="${v.id}" data-vk="status" title="Devenir de la victime si elle n'est pas transportée">
      ${ISSUES.map(([k,l]) => `<option value="${k}" ${(v.status || "sur_place") === k ? "selected" : ""}>${l}</option>`).join("")}</select>`;
    if (v.status === "en_transport") {
      statusBadge = `<span class="v-status-badge transport">En transport (${assignedUnit ? esc(assignedUnit.name) : "Ambulance"}) ➔ ${assignedHosp ? esc(assignedHosp.n) : "Hôpital"}</span>`;
    } else if (v.status === "arrive_domicile") {
      statusBadge = `<span class="v-status-badge arrive">🏠 Raccompagné${v.sex === "femme" ? "e" : ""} (${assignedHosp ? esc(assignedHosp.n) : "domicile"})</span>`;
    } else if (v.status === "arrive_hopital") {
      statusBadge = `<span class="v-status-badge arrive">Arrivé aux urgences (${assignedHosp ? esc(assignedHosp.n) : "Hôpital"})</span>`;
    }

    return `
      <div class="victim-card">
        <div class="victim-header">
          <div class="victim-title">
            <span class="victim-badge">Victime #${v.id}</span>
            <b>${esc(v.name || "Identité non renseignée")}</b>
            ${vRescueBadge}
          </div>
          <div class="victim-header-right">
            ${statusBadge}
            ${it.victims.length > 1 ? `<button type="button" class="btn-del-victim" data-del-vid="${v.id}" title="Retirer cette victime">✖</button>` : ""}
          </div>
        </div>
        ${typeof renderVictimXabcdeHtml === "function" ? renderVictimXabcdeHtml(v, it) : ""}
        <div class="victim-body">
          <div class="f">
            <span class="f-lbl">Identité (Prénom Nom)</span>
            ${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_n')}" data-vid="${v.id}" data-vk="name" value="${esc(v.name || '')}" placeholder="Inconnue / À demander à l'appelant" ${NO_AUTOFILL_FIELD_ATTRS}>`)}
          </div>
          <div class="row">
            <div class="f">
              <span class="f-lbl">Âge</span>
              ${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_a')}" data-vid="${v.id}" data-vk="age" value="${esc(v.age || '')}" placeholder="Inconnu / Ex: 45 ans" ${NO_AUTOFILL_FIELD_ATTRS}>`)}
            </div>
            <div class="f">
              <span class="f-lbl">Sexe</span>
              ${_noFillFormWrap(`<select name="${_nfName('v_'+v.id+'_s')}" data-vid="${v.id}" data-vk="sex" autocomplete="${_NOFILL_AC_TOKEN}">
                ${opts([["","-- Non renseigné --"],["homme","Homme"],["femme","Femme"]], v.sex || "")}
              </select>`)}
            </div>
          </div>
          <div class="row">
            <div class="f">
              <span class="f-lbl">Conscient</span>
              ${_noFillFormWrap(`<select name="${_nfName('v_'+v.id+'_c')}" data-vid="${v.id}" data-vk="conscious" autocomplete="${_NOFILL_AC_TOKEN}">
                ${opts([["","-- Non renseigné --"],["oui","Oui (Conscient)"],["non","Non (Inconscient)"]], v.conscious || "")}
              </select>`)}
            </div>
            <div class="f">
              <span class="f-lbl">Respire</span>
              ${_noFillFormWrap(`<select name="${_nfName('v_'+v.id+'_b')}" data-vid="${v.id}" data-vk="breathing" autocomplete="${_NOFILL_AC_TOKEN}">
                ${opts([["","-- Non renseigné --"],["oui","Oui (Respire)"],["difficile","Difficilement (détresse)"],["non","Non (Arrêt respiratoire)"]], v.breathing || "")}
              </select>`)}
            </div>
          </div>
          <div class="f">
            <span class="f-lbl">Plainte / Lésions constatées</span>
            ${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_cp')}" data-vid="${v.id}" data-vk="complaint" value="${esc(v.complaint || '')}" placeholder="Ex: Douleur thoracique, fracture, traumatisme..." ${NO_AUTOFILL_FIELD_ATTRS}>`)}
          </div>
          <div class="row">
            <div class="f">
              <span class="f-lbl">PZC (Code régulation SAMU)</span>
              ${_noFillFormWrap(`<select name="${_nfName('v_'+v.id+'_pzc')}" data-vid="${v.id}" data-vk="pzc" autocomplete="${_NOFILL_AC_TOKEN}">
                ${opts([["","-- À déterminer (bilan / motif) --"], ...PZCS.map(x=>[x.c, x.c + " · " + x.l])], v.pzc || "")}
              </select>`)}
              ${(()=>{
                const curKw = (it.fiche && it.fiche.kw) || "";
                const sugCode = (!v.pzc && curKw)
                  ? (String(v.breathing || "").toLowerCase() === "non" ? "C02" : ((typeof KW_PZC !== "undefined" && KW_PZC[curKw]) || ""))
                  : "";
                if(!sugCode) return "";
                const sugObj = (typeof PZ !== "undefined") ? PZ[sugCode] : null;
                return `<button type="button" class="btn-pzc-hint" data-apply-suggested-pzc="${v.id}:${sugCode}" title="Suggestion basée uniquement sur le motif que vous avez saisi (non-spoiler)">💡 PZC conseillé : ${esc(sugCode)}${sugObj ? " · " + esc(sugObj.dep.toUpperCase()) : ""}</button>`;
              })()}
            </div>
            <div class="f">
              <span class="f-lbl">Destination Hôpital / Clinique</span>
              ${vRescueBar}
              ${_noFillFormWrap(`<select name="${_nfName('v_'+v.id+'_dst')}" data-vid="${v.id}" data-vk="dest" autocomplete="${_NOFILL_AC_TOKEN}" ${vUnsecured ? "disabled" : ""}>
                ${opts([[ "", vUnsecured ? "🔒 En attente mise en sécurité pompiers" : "-- Choisir l'hôpital d'accueil --" ], ...(it.homeDest ? [["DOMICILE", "🏠 Retour : " + it.homeDest.label + " · " + [it.homeDest.address, it.homeDest.commune].filter(Boolean).join(", ")]] : []), ...vHospOpts], v.dest || "")}
              </select>`)}
              ${vUnsecured ? `<div style="font-size:10.5px;color:#fcd34d;margin-top:4px">⏳ Mise en sécurité par les pompiers / spécialistes requise avant orientation.</div>` : `
              <div class="victim-hosp-quick">
                ${vHospOpts.slice(0, 4).map(([hid, hlbl]) => `
                  <button type="button" class="btn-vhosp ${v.dest === hid ? 'selected' : ''}" data-victim-dest="${v.id}:${hid}" title="Orienter ${esc(v.name || 'Victime #' + v.id)} vers ${esc(hlbl)}">
                    🏥 ${esc(hlbl.replace(/^[✔✖]\s*/, ''))}
                  </button>
                `).join("")}
              </div>`}
            </div>
          </div>
          <div class="v-constants-sec">
            <div class="v-const-head">🩺 Constantes vitales & Prise en charge</div>
            <div class="v-const-grid">
              <div class="v-const-item"><span class="v-const-lbl">TA (mmHg)</span>${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_ta')}" data-vid="${v.id}" data-vk="ta" value="${esc(v.ta||'')}" placeholder="120/80" ${NO_AUTOFILL_FIELD_ATTRS}>`)}</div>
              <div class="v-const-item"><span class="v-const-lbl">FC (bpm)</span>${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_fc')}" data-vid="${v.id}" data-vk="fc" value="${esc(v.fc||'')}" placeholder="75" ${NO_AUTOFILL_FIELD_ATTRS}>`)}</div>
              <div class="v-const-item"><span class="v-const-lbl">SpO2 (%)</span>${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_spo2')}" data-vid="${v.id}" data-vk="spo2" value="${esc(v.spo2||'')}" placeholder="98%" ${NO_AUTOFILL_FIELD_ATTRS}>`)}</div>
              <div class="v-const-item"><span class="v-const-lbl">FR (cpm)</span>${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_fr')}" data-vid="${v.id}" data-vk="fr" value="${esc(v.fr||'')}" placeholder="16" ${NO_AUTOFILL_FIELD_ATTRS}>`)}</div>
              <div class="v-const-item"><span class="v-const-lbl">Glycémie</span>${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_gly')}" data-vid="${v.id}" data-vk="gly" value="${esc(v.gly||'')}" placeholder="1.05 g/L" ${NO_AUTOFILL_FIELD_ATTRS}>`)}</div>
              <div class="v-const-item"><span class="v-const-lbl">Glasgow (GCS)</span>${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_gcs')}" data-vid="${v.id}" data-vk="gcs" value="${esc(v.gcs||'')}" placeholder="15/15" ${NO_AUTOFILL_FIELD_ATTRS}>`)}</div>
              <div class="v-const-item"><span class="v-const-lbl">Temp (°C)</span>${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_tmp')}" data-vid="${v.id}" data-vk="temp" value="${esc(v.temp||'')}" placeholder="36.8°C" ${NO_AUTOFILL_FIELD_ATTRS}>`)}</div>
              <div class="v-const-item"><span class="v-const-lbl">EVA Douleur</span>${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_eva')}" data-vid="${v.id}" data-vk="eva" value="${esc(v.eva||'')}" placeholder="0 à 10" ${NO_AUTOFILL_FIELD_ATTRS}>`)}</div>
            </div>
            <div class="f" style="margin-top:6px">
              <span class="f-lbl">Gestes de secours & Médicalisation</span>
              ${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_gst')}" data-vid="${v.id}" data-vk="gestes" value="${esc(v.gestes||'')}" placeholder="Ex: Collier cervical, O2 9L/min, VVP, attelle..." ${NO_AUTOFILL_FIELD_ATTRS}>`)}
            </div>
            <div class="f" style="margin-top:4px">
              <span class="f-lbl">Prescription / Orientation médicale SAMU</span>
              ${_noFillFormWrap(`<input type="text" name="${_nfName('v_'+v.id+'_med')}" data-vid="${v.id}" data-vk="med" value="${esc(v.med||'')}" placeholder="Ex: Admission déchocage CHU, avis neuro H24..." ${NO_AUTOFILL_FIELD_ATTRS}>`)}
            </div>
          </div>
        </div>
      </div>
    `;
    }).join("");
  }

  const lastLog = (it.timeline && it.timeline.length) ? it.timeline[it.timeline.length - 1] : null;
  const recentRadioBanner = (lastLog && (lastLog.icon === "📻" || lastLog.icon === "🩺" || lastLog.icon === "📍" || lastLog.icon === "⚠️" || lastLog.icon === "🚑" || lastLog.icon === "🏥")) ? `
    <div class="fiche-radio-update-banner" title="Dernier rapport radio reçu pour cette intervention">
      <span class="frub-icon">${lastLog.icon}</span>
      <span class="frub-text"><b>Dernière mise à jour radio (${esc(lastLog.time)}) :</b> ${esc(lastLog.text)}</span>
    </div>
  ` : '';

  const prioEval = typeof getIntPriorityMeta === "function"
    ? getIntPriorityMeta(it)
    : (() => {
        const p = typeof getIntPriority === "function" ? getIntPriority(it) : ((k && k.pr) || 1);
        const info = typeof getPriorityInfo === "function" ? getPriorityInfo(p) : { code: "P" + (4 - p), badge: "P" + (4 - p), cls: "p" + p };
        return { pr: p, autoPr: p, manual: false, reason: "Évaluation régulation", info };
      })();
  const fichePrio = prioEval.pr;
  const prioMeta = prioEval.info;
  const autoCodeInfo = typeof getPriorityInfo === "function" ? getPriorityInfo(prioEval.autoPr) : { code: "P" + (4 - prioEval.autoPr) };

  const dvUnit = (it.units || []).find(u => u.talk && u.talk.discoveredVictim);
  let discoveredBanner = "";
  if (dvUnit && dvUnit.talk && dvUnit.talk.discoveredVictim) {
    const dv = dvUnit.talk.discoveredVictim;
    discoveredBanner = `
      <div class="discovered-victim-banner">
        <div class="dv-title">
          <span>⚠️ VICTIME DÉCOUVERTE SUR LES LIEUX PAR ${esc(dvUnit.name)} :</span>
          <b>${esc(dv.name)}</b> (${esc(dv.age)} ans, ${esc(dv.sex || "sexe non précisé")})
        </div>
        <div class="dv-body">
          ${esc(dv.complaint)} · Conscient : <b>${esc(dv.conscious || 'non précisé')}</b> · Respire : <b>${esc(dv.breathing || 'non précisé')}</b>
        </div>
        ${dv.ta ? `<div class="dv-vitals">🩺 Constantes relevées : TA ${esc(dv.ta)}, FC ${esc(dv.fc)} bpm, SpO2 ${esc(dv.spo2)}%, GCS ${esc(dv.gcs)}/15 · ${esc(dv.gestes || '')}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          ${dvUnit.talk.ask ? `
            <button type="button" class="btn acc-green" data-register-discovered-victim="${dvUnit.id}:grant" title="Enregistrer cette victime dans la fiche d'intervention et déclencher un renfort">
              ➕ Enregistrer la victime & Engager renfort (${Object.entries(dvUnit.talk.ask).map(([t,n])=>n+' '+t).join(', ')})
            </button>
            <button type="button" class="btn" data-register-discovered-victim="${dvUnit.id}:only" title="Enregistrer la victime dans la fiche sans envoyer de moyen supplémentaire">
              📋 Enregistrer la victime seule
            </button>
          ` : `
            <button type="button" class="btn acc-green" data-register-discovered-victim="${dvUnit.id}:only" title="Enregistrer la victime dans la fiche d'intervention">
              📋 Enregistrer la victime dans la fiche
            </button>
          `}
        </div>
      </div>
    `;
  }

  // Bannière d'alerte pour renfort demandé par les intervenants (ex: SMUR demandé par VSAV)
  let reinforcementBanner = "";
  if (it.requestedReinforcements && Object.keys(it.requestedReinforcements).length > 0) {
    const missingReinforcements = (typeof computeMissingReinforcements === "function") ? computeMissingReinforcements(it) : (() => {
      const m = {};
      const { c } = covered(it);
      for (const [t, needed] of Object.entries(it.requestedReinforcements)) {
        const baseAtReq = (it.reinfBase && it.reinfBase[t] != null) ? it.reinfBase[t] : 0;
        const totalNeeded = baseAtReq + needed;
        if ((c[t] || 0) < totalNeeded) m[t] = totalNeeded - (c[t] || 0);
      }
      return m;
    })();
    const reinfEnRoute = [];
    for (const [t] of Object.entries(it.requestedReinforcements)) {
      const enRouteU = (it.units || []).filter(u => !u.canceled && (u.phase === "alert" || u.phase === "go") && (
        typeof unitMatchesNeedType === "function" ? unitMatchesNeedType(u, t) : (u.t === t)
      ));
      if (enRouteU.length) reinfEnRoute.push(`${enRouteU.length} ${t} (${enRouteU.map(u => u.name).join(", ")})`);
    }
    if (Object.keys(missingReinforcements).length > 0) {
      const ppReinforce = typeof nearestFor === "function" ? nearestFor(it, missingReinforcements) : [];
      reinforcementBanner = `
        <div class="reinforcement-request-banner" style="background:#451a03;border:2px solid #f59e0b;border-radius:8px;padding:10px 14px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:24px">🚨</span>
            <div>
              <div style="font-weight:700;color:#fef08a;font-size:13px">RENFORT SOLLICITÉ PAR LES ÉQUIPES SUR LES LIEUX :</div>
              <div style="font-size:12px;color:#fde68a">
                Demande en cours : ${Object.entries(missingReinforcements).map(([t, n]) => `<b>${n} ${t}</b>`).join(", ")}
                ${reinfEnRoute.length ? `<div style="color:#93c5fd;margin-top:2px">🚨 Déjà en route : ${esc(reinfEnRoute.join(", "))}</div>` : ""}
              </div>
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            ${ppReinforce.length ? `
              <button type="button" class="btn acc-green" data-eng-reinforcements="${esc(it.id)}" style="font-weight:700" title="Engager les renforts demandés">
                ⚡ Engager le renfort (${ppReinforce.map(x => esc(x.u.name) + ' - ' + esc(String(x.d)) + ' km').join(", ")})
              </button>
            ` : `
              <span style="color:#f87171;font-size:11px;font-weight:600">⚠️ Aucun moyen disponible immédiatement en caserne</span>
            `}
          </div>
        </div>
      `;
    } else if (reinfEnRoute.length > 0) {
      reinforcementBanner = `
        <div class="reinforcement-request-banner" style="background:#0c2a4d;border:2px solid #38bdf8;border-radius:8px;padding:10px 14px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:22px">🚨</span>
            <div>
              <div style="font-weight:700;color:#bae6fd;font-size:13px">RENFORT SOLLICITÉ DÉJÀ EN ROUTE :</div>
              <div style="font-size:12px;color:#e0f2fe">${reinfEnRoute.map(s => `<b>${esc(s)}</b>`).join(", ")}</div>
            </div>
          </div>
          <span style="color:#7dd3fc;font-size:11px;font-weight:700">⏱ Transit en cours vers les lieux</span>
        </div>
      `;
    }
  }

  const motorwayBanner = it.maritimeSpot ? `
    <div class="fiche-maritime-badge" style="background:linear-gradient(90deg,rgba(30,58,138,0.28),rgba(2,132,199,0.16));border:1px solid #38bdf8;border-radius:6px;padding:7px 10px;margin-bottom:8px;font-size:12px;display:flex;align-items:center;gap:8px">
      <span style="font-size:20px">🛟</span>
      <div style="flex:1">
        <div style="font-weight:700;color:#7dd3fc">Zone Maritime / Large certifiée</div>
        <div style="font-size:11px;color:var(--txt)">Positionné en mer / chenal au large · ${esc(it.maritimeSpot.landmark || '')}</div>
      </div>
    </div>
  ` : (it.motorwaySpot ? `
    <div class="fiche-motorway-badge" style="background:linear-gradient(90deg,rgba(3,105,161,0.22),rgba(2,132,199,0.12));border:1px solid #0284c7;border-radius:6px;padding:7px 10px;margin-bottom:8px;font-size:12px;display:flex;align-items:center;gap:8px">
      <span style="font-size:20px">🛣️</span>
      <div style="flex:1">
        <div style="font-weight:700;color:#38bdf8">${esc(it.motorwaySpot.axis || "Axe autoroutier vérifié")} · Axe certifié</div>
        <div style="font-size:11px;color:var(--txt)">Positionné sur l'axe routier réel (hors centre-ville) · ${esc(it.motorwaySpot.landmark || '')}</div>
      </div>
    </div>
  ` : (it.waterSpot ? (() => {
    const wk = it.waterSpot.waterKind || it.waterSpot.type;
    const wBadge = wk === "mer" ? "Zone Littorale / Mer certifiée" : (wk === "lac" ? "Lac / Plan d'eau vérifié" : (wk === "canal" ? "Canal / Bassin vérifié" : "Rivière vérifiée"));
    return `
    <div class="fiche-waterspot-badge" style="background:linear-gradient(90deg,rgba(14,116,144,0.22),rgba(6,182,212,0.12));border:1px solid #06b6d4;border-radius:6px;padding:7px 10px;margin-bottom:8px;font-size:12px;display:flex;align-items:center;gap:8px">
      <span style="font-size:20px">🌊</span>
      <div style="flex:1">
        <div style="font-weight:700;color:#22d3ee">${esc(wBadge)}</div>
        <div style="font-size:11px;color:var(--txt)">Positionné sur le lieu aquatique réel · ${esc(it.waterSpot.landmark || '')}</div>
      </div>
    </div>`;
  })() : ''));

  const expertChecklistHtml = (typeof isExpertMode === "function" && isExpertMode() && typeof getExpertFicheStatus === "function" && !(it.call && it.call.transport)) ? (() => {
    const st = getExpertFicheStatus(it);
    const pill = (ok, lbl) => `<span class="ecb-pill ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${lbl}</span>`;
    return `<div class="expert-checklist-bar">
      <span class="ecb-title">🎓 Fiche Expert :</span>
      ${pill(st.commune, "Commune")}
      ${pill(st.address, "Adresse")}
      ${pill(st.caller, "Appelant")}
      ${pill(st.kw, "Motif")}
      ${pill(st.victims, "Victime")}
      ${pill(st.pzc, "PZC")}
      ${pill(st.units, "Moyens")}
    </div>`;
  })() : "";

  const fireFicheHtml = (typeof firePanelHtml === "function") ? firePanelHtml(it) : "";
  const expertFicheHtml = (typeof expertActionPanelHtml === "function") ? expertActionPanelHtml(it) : "";
  const pendingRadioFicheHtml = (typeof pendingRadioPanelHtml === "function") ? pendingRadioPanelHtml(it, { inFiche: true, excludeDiscovered: true }) : "";

  clearFicheInputsBeforeWipe(el);
  el.innerHTML=`<datalist id="dl">${Object.keys(COMMUNES).map(c=>`<option>${c}</option>`).join("")}</datalist>
  ${expertChecklistHtml}
  ${fireFicheHtml}
  ${recentRadioBanner}
  ${expertFicheHtml}
  ${pendingRadioFicheHtml}
  <div class="sec">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
      <h3 style="margin:0">Appelant</h3>
      <button type="button" class="btn btn-sm ${it.hung ? 'btn-fiche-recall' : 'btn-live-btn'}" data-recall-call="${it.id}" title="${it.hung ? 'Composer le numéro de rappel de l\'appelant' : 'Communication téléphonique en cours'}">
        📞 ${it.hung ? "Rappeler l'appelant" : "En ligne"}
      </button>
    </div>
    ${fld(it,"callerName","Nom")}${fld(it,"callerPhone","Rappel")}
  </div>
  ${(() => {
    const isA = k => f.auto[k] && Date.now() - f.auto[k] < 1800;
    const sp = getDisplayStreetParts(f);
    const hasAddr = !!(f.address || sp.streetName);
    const showFloor = !!(isLieuMultiFloor(f.buildingType) || (f.floor && String(f.floor).trim()));
    return `<div class="sec" id="lieuSec">
      <h3>Lieu <i>*</i></h3>
      ${motorwayBanner}
      <div class="lieu-cp-row">
        <div class="f ${isA("postalCode")?"auto":""}">
          <span class="f-lbl" data-focus-for="f_postalCode">Code postal</span>
          ${_noFillFormWrap(`<input id="f_postalCode" name="${_nfName('c1')}" data-k="postalCode" value="${esc(f.postalCode||"")}" maxlength="5" inputmode="numeric" placeholder="14000" ${NO_AUTOFILL_FIELD_ATTRS}>`)}
        </div>
        <div class="f ${!f.commune?"req":""} ${isA("commune")?"auto":""}" id="communeFieldWrap">
          <span class="f-lbl" data-focus-for="f_commune">Commune</span>
          ${renderLieuCommuneInnerHtml(it)}
        </div>
      </div>
      <div class="lieu-addr-wrap" id="addrWrap">
        <div class="lieu-addr-row">
          <div class="f ${isA("streetNum")?"auto":""}">
            <span class="f-lbl" data-focus-for="f_streetNum">N°</span>
            ${_noFillFormWrap(`<input id="f_streetNum" name="${_nfName('c3')}" data-k="streetNum" value="${esc(sp.streetNum)}" placeholder="N°" ${NO_AUTOFILL_FIELD_ATTRS}>`)}
          </div>
          <div class="f ${!hasAddr?"req":""} ${isA("streetName")||isA("address")?"auto":""}" id="streetFieldWrap">
            <span class="f-lbl" data-focus-for="f_streetName">Adresse (voie / rue)</span>
            ${_noFillFormWrap(`<input id="f_streetName" name="${_nfName('c4')}" data-k="streetName" value="${esc(sp.streetName)}" placeholder="Ex: rue des Cerisiers..." ${NO_AUTOFILL_FIELD_ATTRS}>`)}
          </div>
        </div>
        <div id="addrSuggestList" class="lieu-suggest-list" hidden role="listbox" aria-label="Adresses proposées"></div>
      </div>
      <div class="lieu-bat-row ${showFloor?"has-floor":""}" id="batRow">
        <div class="f ${isA("buildingType")?"auto":""}">
          <span class="f-lbl" data-focus-for="f_buildingType">Type de bâtiment</span>
          ${_noFillFormWrap(`<select id="f_buildingType" name="${_nfName('c5')}" data-k="buildingType" autocomplete="${_NOFILL_AC_TOKEN}">${opts(getBuildingTypeOptionsList(), f.buildingType)}</select>`)}
        </div>
        <div class="f ${isA("floor")?"auto":""}" id="floorFieldWrap" ${showFloor?"":"hidden"}>
          <span class="f-lbl" data-focus-for="f_floor">Étage</span>
          ${_noFillFormWrap(`<select id="f_floor" name="${_nfName('c6')}" data-k="floor" autocomplete="${_NOFILL_AC_TOKEN}">${buildFloorOptionsHtml(f.floor)}</select>`)}
        </div>
      </div>
      ${fld(it,"landmark","Repère")}
    </div>`;
  })()}
  <div class="sec">
    <h3>Mot-clé & Priorité <i>*</i></h3>
    <div class="fiche-priority-banner ${prioMeta.cls}">
      <div class="fpb-main">
        <span class="fpb-code">${prioMeta.code}</span>
        <div class="fpb-meta">
          <div class="fpb-label"><b>${prioMeta.badge}</b></div>
          <div class="fpb-reason">${prioEval.manual ? "📌 Manuel" : "🤖 Auto"} · ${esc(prioEval.reason)}</div>
        </div>
      </div>
      <div class="fpb-controls" role="group" aria-label="Modifier manuellement la priorité">
        <button type="button" class="fpb-btn p1 ${fichePrio===3?'on':''}" data-set-prio="${it.id}:3" title="Forcer la priorité en P1 (Urgence Vitale)">P1</button>
        <button type="button" class="fpb-btn p2 ${fichePrio===2?'on':''}" data-set-prio="${it.id}:2" title="Forcer la priorité en P2 (Urgence Relative)">P2</button>
        <button type="button" class="fpb-btn p3 ${fichePrio===1?'on':''}" data-set-prio="${it.id}:1" title="Forcer la priorité en P3 (Standard)">P3</button>
        ${prioEval.manual ? `<button type="button" class="fpb-btn auto" data-set-prio="${it.id}:auto" title="Revenir à l'évaluation automatique selon l'appel (${autoCodeInfo.code})">↺ Auto (${autoCodeInfo.code})</button>` : ""}
      </div>
    </div>
    ${(()=>{
      const kwQ=(window._kwFilterDraft&&window._kwFilterDraft[it.id])||"";
      const fAuto=f.auto&&f.auto.kw&&Date.now()-f.auto.kw<1800;
      return `<div class="f ${!f.kw?"req":""} ${fAuto?"auto":""}">
        <span class="f-lbl" data-focus-for="f_kw">Motif</span>
        ${_noFillFormWrap(`<input id="f_kw_filter" name="${_nfName('k1')}" class="kw-filter-input" type="search" value="${esc(kwQ)}" placeholder="🔎 Rechercher un motif (ex: tronçonneuse, neige, sablage…)" ${NO_AUTOFILL_FIELD_ATTRS}>`)}
        ${_noFillFormWrap(`<select id="f_kw" name="${_nfName('k2')}" data-k="kw" autocomplete="${_NOFILL_AC_TOKEN}">${buildKwSelectOptionsHtml(f.kw, kwQ)}</select>`)}
      </div>`;
    })()}
    ${k?`<div class="stat">Dotation type : ${Object.entries(k.n||{}).map(([t,n])=>n+" "+(t==="FDO"?(typeof fdoTypeFor==="function"?fdoTypeFor(it):"POLICE/GEND/PM"):t)).join(", ")}</div>`:""}
    ${reinforcementBanner}
    <div style="margin-top:8px">
      ${(() => {
        const ppFiche = typeof propose === "function" ? propose(it) : [];
        if (ppFiche.length > 0) {
          return `<button type="button" class="btn-fiche-auto-eng" data-auto-int="${it.id}">
            ⚡ DÉCLENCHER LES SECOURS LES PLUS PROCHES (${ppFiche.length})
          </button>`;
        } else if (it.removedPropUnitIds && it.removedPropUnitIds.length) {
          return `<div style="display:flex;justify-content:space-between;align-items:center;background:#0d1829;border:1px dashed #334155;border-radius:6px;padding:6px 10px;font-size:11px">
            <span style="color:#94a3b8">Moyens retirés de la sélection (${it.removedPropUnitIds.length})</span>
            <button type="button" class="btn btn-sm" data-reset-prop="${it.id}" style="font-size:10px;padding:3px 8px">↺ Rétablir</button>
          </div>`;
        } else if (!it.units.length) {
          return `<button type="button" class="btn-fiche-auto-eng" data-auto-int="${it.id}">
            ⚡ DÉCLENCHER LES SECOURS LES PLUS PROCHES (1 CLIC)
          </button>`;
        }
        return '';
      })()}
    </div>
  </div>
  <div class="sec">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <h3 style="margin:0">Victimes & Prise en charge (${it.victims.length}${intSearching ? "+" : ""})</h3>
      <button type="button" class="btn-add-victim" data-add-victim="${it.id}">➕ Ajouter une victime</button>
    </div>
    ${intSearchBanner}
    ${discoveredBanner}
    ${victimsHtml}
  </div>
  <div class="sec"><h3>Remarques</h3><div class="f">${_noFillFormWrap(`<textarea id="f_remarks" name="${_nfName('rem')}" data-k="remarks" rows="2" autocomplete="${_NOFILL_AC_TOKEN}" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" data-ms-editor="false"${_NOFILL_RO_ATTR}>${esc(f.remarks)}</textarea>`)}</div></div>
  <div class="sec">
    <div class="timeline-title">
      <div style="display:flex;align-items:center;gap:6px">
        <span>📋 Main courante & Rapport en direct</span>
        <button type="button" class="btn-timeline-scroll" id="btnTimelineBottom" title="Aller tout en bas aux derniers rapports reçus">⬇ Fin</button>
        <button type="button" class="btn-timeline-scroll" id="btnTimelineTop" title="Remonter au premier message">⬆ Début</button>
      </div>
      <small style="color:var(--mut);font-weight:normal">${(it.timeline||[]).length} événement(s)</small>
    </div>
    <div class="timeline-box" data-user-scrolled="${userManuallyScrolled ? '1' : '0'}">
      ${(it.timeline && it.timeline.length) ? it.timeline.map((e, idx, arr) => `
        <div class="timeline-row ${idx === arr.length - 1 ? 'latest' : ''}">
          <span class="timeline-time">${esc(e.time)}</span>
          <span class="timeline-icon">${e.icon || "📌"}</span>
          <span class="timeline-text">${esc(e.text)}</span>
        </div>
      `).join("") : `<div style="color:var(--mut);font-size:11px;font-style:italic">En attente d'événements opérationnels...</div>`}
    </div>
  </div>`;

  // Rétablissement transparent du scroll sans saut vers le haut
  el.scrollTop = prevFicheScroll;
  if (focusKeep && focusKeep.id) {
    const nextEl = el.querySelector("#" + focusKeep.id);
    if (nextEl && typeof nextEl.focus === "function") {
      try {
        if (typeof nextEl.hasAttribute === "function" && nextEl.hasAttribute("data-fr-unlock")) {
          nextEl.readOnly = false;
        }
        nextEl.focus({ preventScroll: true });
        if (typeof focusKeep.s === "number" && typeof nextEl.setSelectionRange === "function") {
          nextEl.setSelectionRange(focusKeep.s, typeof focusKeep.e === "number" ? focusKeep.e : focusKeep.s);
        }
      } catch (e) {}
    }
  }
  const newTimelineBox = el.querySelector(".timeline-box");
  if (newTimelineBox) {
    if (userManuallyScrolled && !timelineWasAtBottom) {
      // Si l'opérateur a délibérément scrollé vers le haut pour relire l'historique : conserver sa position exacte
      newTimelineBox.scrollTop = timelinePrevScroll;
    } else {
      // Par défaut et en temps normal : toujours rester positionné à la fin (derniers messages et bilans)
      newTimelineBox.scrollTop = newTimelineBox.scrollHeight;
    }

    newTimelineBox.addEventListener("scroll", () => {
      const atBottom = (newTimelineBox.scrollHeight - newTimelineBox.scrollTop - newTimelineBox.clientHeight) <= 35;
      newTimelineBox.dataset.userScrolled = atBottom ? "0" : "1";
    }, { passive: true });

    const btnBottom = el.querySelector("#btnTimelineBottom");
    if (btnBottom) {
      btnBottom.onclick = (e) => {
        e.preventDefault();
        newTimelineBox.scrollTop = newTimelineBox.scrollHeight;
        newTimelineBox.dataset.userScrolled = "0";
      };
    }
    const btnTop = el.querySelector("#btnTimelineTop");
    if (btnTop) {
      btnTop.onclick = (e) => {
        e.preventDefault();
        newTimelineBox.scrollTop = 0;
        newTimelineBox.dataset.userScrolled = "1";
      };
    }
  }
}

function drawAsk(){const it=curInt(),el=$("#ask");if(el)el.hidden=!(it&&!it.hung&&!it.closed);}
function drawTabs(){
  const el=$("#tabs");if(!el)return;
  const nSec=(G.secondary||[]).filter(s=>s.status==="pending"||s.status==="partial").length;
  const nEnq=(typeof enqTabBadgeCount==="function")?enqTabBadgeCount():0;
  const nCrise=(typeof criseTabBadgeCount==="function")?criseTabBadgeCount():0;
  const nEng=(G.units||[]).filter(u=>(u.mission || (u.status !== 1 && u.status !== 2) || u.phase) && (typeof radioMineUnit !== "function" || radioMineUnit(u))).length;
  const nInts=(G.ints||[]).filter(i=>!i.closed).length;
  const SALLE_T = window.R14Salle && R14Salle.multi() && !R14Salle.viewAll() ? R14Salle : null;
  const totalUnreadInts = (G.ints||[]).filter(i => !SALLE_T || SALLE_T.isMine(i)).reduce((acc, i) => acc + intActions(i), 0);
  const isAdmin = typeof isCurrentUserAdmin === "function" ? isCurrentUserAdmin() : true;
  const nStuck = (G.units||[]).filter(u => typeof isUnitStuckOrWaiting === "function" ? isUnitStuckOrWaiting(u) : (u && (u.talk || u.hold))).length;
  const nAllOut = (G.units||[]).filter(u => u && (u.mission || (u.status !== 2) || u.phase)).length;
  const pSum = (typeof getPrisonsSummary === "function") ? getPrisonsSummary() : null;
  const riots = pSum ? pSum.riotCount : 0;
  const visibleTabs = TABS.filter(([k]) => k !== "admin_units" || isAdmin || tab === "admin_units");
  const isPaneShown = (paneMode === "pinned" || paneModalOpen);

  const shortMap = {
    ints: "🚨 Interventions",
    res: "🚒 Ressources",
    eng: "🚛 Engins",
    radio: "📻 Radio",
    hosp: "🏥 Hôpitaux",
    flotte: "🛒 Flotte",
    as_hub: "⭐ Opérations"
  };

  function tabInfo(k, l0, shortMode){
    let l = (shortMode && shortMap[k]) ? shortMap[k] : l0;
    let badge = "";
    let cls = "";
    let hasAlert = false;
    if(k==="intradio"){
      const ci=curInt();
      l = ci ? "📡 #" + String(ci.id).slice(-4) + " · Suivi" : "📡 Suivi intervention";
      if(ci){
        const nT=(G.units||[]).filter(u=>u.talk && u.mission && u.mission.id===ci.id).length;
        const nU=(G.units||[]).filter(u=>u.mission && u.mission.id===ci.id).length;
        badge=` (${nU}${nT?` · 📻 ${nT}`:""})`;
        if(nT){ cls="alert"; hasAlert=true; }
      }
    } else if(k==="radio" && typeof nTalk==="function" && nTalk()){
      badge=` (${nTalk()})`; cls="alert"; hasAlert=true;
    } else if(k==="ints" && nInts){
      badge=` (${nInts}${totalUnreadInts > 0 ? ` · 📻 ${totalUnreadInts}` : ''})`;
      cls=totalUnreadInts > 0 ? "alert-ints-pulse" : "alert-ints";
      if(totalUnreadInts > 0) hasAlert=true;
    } else if(k==="sec" && nSec){
      badge=` (${nSec})`; cls="alert-sec"; hasAlert=true;
    } else if(k==="hosp" && typeof getHospitalDischargeAlerts === "function"){
      const hAlerts = getHospitalDischargeAlerts();
      if(hAlerts.hasCriticalFull){
        badge=` (🚨 ${hAlerts.fullAlerts.length} plein)`; cls="alert"; hasAlert=true;
      } else {
        const hPend = hAlerts.totalReadyDischarge + hAlerts.totalWaitingMut;
        if(hPend > 0){ badge=` (${hPend})`; cls="alert-sec"; hasAlert=true; }
      }
    } else if(k==="enq"){
      if(riots > 0){ badge = ` (${nEnq ? nEnq + " · " : ""}🚨 ${riots})`; cls = "alert"; hasAlert=true; }
      else if(nEnq){ badge=` (${nEnq})`; cls="alert-enq"; hasAlert=true; }
    } else if(k==="crise" && nCrise){
      badge=` (${nCrise})`; cls="alert-crise"; hasAlert=true;
    } else if(k==="flotte"){
      const m = (typeof G !== "undefined" && G && typeof G.money === "number") ? G.money : 0;
      badge = ` (${typeof fmtEur === "function" ? fmtEur(m) : (m + " €")})`;
    } else if(k==="as_hub"){
      const nHub = typeof asHubBadgeCount === "function" ? asHubBadgeCount() : 0;
      if(nHub > 0){ badge = ` (${nHub})`; cls = "alert-sec"; hasAlert=true; }
    } else if(k==="eng" && nEng){
      badge=` (${nEng})`; cls="alert-eng";
    } else if(k==="admin_units"){
      if(nStuck > 0){ badge=` (${nStuck} ⚠️)`; cls="alert"; hasAlert=true; }
      else if(nAllOut > 0){ badge=` (${nAllOut})`; }
    }
    return { l, badge, cls, hasAlert };
  }

  const primaryHtml = PRIMARY_DOCK_TABS.map(k => {
    const def = visibleTabs.find(x => x[0] === k);
    if(!def) return "";
    const info = tabInfo(k, def[1], true);
    const active = isPaneShown && k === tab;
    return `<button type="button" class="tab ${active ? "on" : ""} ${info.cls}" data-tab="${k}">${info.l}${info.badge}</button>`;
  }).join("");

  const overflowTabs = visibleTabs.filter(([k]) => !PRIMARY_DOCK_TABS.includes(k));
  let overflowAlerts = 0;
  let overflowActive = false;
  const moreHtml = overflowTabs.map(([k, l0]) => {
    const info = tabInfo(k, l0, false);
    const active = isPaneShown && k === tab;
    if(active) overflowActive = true;
    if(info.hasAlert) overflowAlerts++;
    return `<button type="button" class="more-tab-item ${active ? "on" : ""} ${info.cls}" data-tab="${k}"><span>${info.l}</span>${info.badge ? `<span style="opacity:.9;font-size:11.5px">${info.badge.trim()}</span>` : ""}</button>`;
  }).join("");

  const moreEl = $("#tabsMoreMenu");
  if(moreEl) moreEl.innerHTML = moreHtml;

  const urgentOverflow = riots > 0 || nCrise > 0 || nStuck > 0 || nSec > 0;
  const moreBtn = `<button type="button" class="tab tab-more-btn ${(overflowActive || moreMenuOpen) ? "on" : ""} ${urgentOverflow ? "alert" : ""}" data-tabs-more="1" title="Afficher les onglets secondaires">${moreMenuOpen ? "✕ Fermer" : "⋯ Plus ▴"}${overflowAlerts ? ` (${overflowAlerts})` : ""}</button>`;
  el.innerHTML = primaryHtml + moreBtn;
}

function historyPane(){
  const closed=G.ints.filter(i=>i.closed);
  if(!closed.length)return '<div class="empty">Aucune intervention clôturée pour le moment.<br>Clôturez une fiche pour la retrouver archivée ici avec son bilan détaillé.</div>';
  return `<div style="margin-bottom:10px;font-weight:600;color:var(--mut);display:flex;justify-content:space-between;align-items:center"><span>${closed.length} intervention(s) archivée(s)</span><span class="stat">Score total : <b style="color:var(--ok)">${G.score} pts</b></span></div>`
    + '<div style="display:flex;flex-direction:column;gap:10px">'
    + closed.slice().reverse().map(i=>{
      const durSec=Math.round(((i.closedAt||Date.now())-i.t0)/1000);
      const m=Math.floor(durSec/60),s=durSec%60;
      const pts=i.totalScore||0;
      const t=i.truth||KEYWORDS[0],f=i.fiche;
      const kwOk=f.kw===t.id;
      return `<div style="background:var(--pan);border:1px solid var(--line);border-radius:6px;padding:10px 14px;box-shadow:0 2px 4px rgba(0,0,0,.2)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap">
          <div><b style="color:var(--blue);font-size:14px">#${i.id}</b> · <span class="stat">${new Date(i.t0).toTimeString().slice(0,8)} → ${new Date(i.closedAt||Date.now()).toTimeString().slice(0,8)} (${m}m ${s<10?'0':''}${s}s)</span></div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            ${i.rewardSummary && i.rewardSummary.xpGain ? `<span class="hist-xp-badge">+${i.rewardSummary.xpGain} XP</span>` : ""}
            <span style="font-weight:700;font-size:13px;padding:2px 8px;border-radius:4px;background:${pts>=0?'#174028':'#4d1818'};color:${pts>=0?'var(--ok)':'var(--bad)'}">${pts>=0?'+':''}${pts} pts</span>
          </div>
        </div>
        ${i.rewardSummary && Array.isArray(i.rewardSummary.badges) && i.rewardSummary.badges.length ? `<div class="hist-badges-row">${i.rewardSummary.badges.map(b => `<span class="hist-rw-tag">${esc(b)}</span>`).join("")}</div>` : ""}
        <div style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px;font-size:12px;margin-bottom:8px;display:grid">
          <div><b>Lieu :</b> ${esc(fmtLieuSummary(f))}</div>
          <div><b>Motif :</b> <span style="color:${kwOk?'var(--ok)':'var(--bad)'}">${esc(KW_BY_ID[f.kw]?KW_BY_ID[f.kw].l:'Non renseigné')}</span> ${!kwOk?'<small style="color:var(--mut)">(réel: '+esc(t.l)+')</small>':''}</div>
          ${f.pzc?`<div><b>PZC :</b> ${esc(f.pzc)}</div>`:''}
          ${i.hospital?`<div><b>Hôpital :</b> ${esc(i.hospital.n)}</div>`:''}
        </div>
        <div style="font-size:12px;color:var(--mut);margin-bottom:6px"><b>Moyens engagés (${i.units.length}) :</b> ${i.units.map(u=>`<span class="tb" data-veh-tip="${esc(u.t)}" style="background:${TYPES[u.t]?.c||'#555'};margin-right:4px">${esc(u.name)}</span>`).join('')||'<i>Aucun</i>'}</div>
        ${i.scoreDetails?`<div style="font-size:11px;font-family:var(--fm);color:var(--mut);background:#0a1a33;padding:4px 8px;border-radius:4px;display:flex;flex-wrap:wrap;gap:8px">${i.scoreDetails.map(d=>`<span style="color:${d.n>=0?'var(--ok)':'var(--bad)'}">${d.n>=0?'+':''}${d.n} ${esc(d.why)}</span>`).join('')}</div>`:''}
        <details class="hist-details" data-hist="${i.id}" ${HIST_OPEN.has(String(i.id))?"open":""}>
          <summary>📋 Consulter le rapport d'intervention & main courante (${(i.timeline||[]).length} événements)</summary>
          ${(i.victims && i.victims.length) ? `
            <div class="hist-victims-box">
              <b style="color:#9bc5f5;font-size:11px">🩺 BILAN VICTIMES & CONSTANTES :</b>
              <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px">
                ${i.victims.map(v => `
                  <div style="background:#0c1e36;padding:6px 8px;border-radius:4px;border:1px solid #1a3c66;font-size:11px">
                    <b>${esc(v.name || 'Victime')}</b> (${esc(v.age || 'Âge non précisé')} · ${esc(v.sex || '')}) - PZC: <b>${esc(v.pzc || '')}</b>
                    ${v.ta ? `<div style="font-family:var(--fm);color:#4aa3ff;margin-top:2px">TA: ${esc(v.ta)} | FC: ${esc(v.fc)} bpm | SpO2: ${esc(v.spo2)}% | FR: ${esc(v.fr)} | Gly: ${esc(v.gly)} | GCS: ${esc(v.gcs)}/15 | Temp: ${esc(v.temp)}°C | EVA: ${esc(v.eva)}/10</div>` : ''}
                    ${v.gestes ? `<div style="color:#cadbee;margin-top:2px"><b>Gestes :</b> ${esc(v.gestes)}</div>` : ''}
                    ${v.med ? `<div style="color:#f5b301;margin-top:2px"><b>Médicalisation :</b> ${esc(v.med)}</div>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
          <div class="hist-timeline">
            ${(i.timeline && i.timeline.length) ? i.timeline.map(e => `
              <div class="timeline-row">
                <span class="timeline-time">${esc(e.time)}</span>
                <span class="timeline-icon">${e.icon || "📌"}</span>
                <span class="timeline-text">${esc(e.text)}</span>
              </div>
            `).join('') : '<div style="color:var(--mut);font-size:11px;font-style:italic">Aucun événement enregistré sur cette intervention.</div>'}
          </div>
        </details>
      </div>`;
    }).join('')
    + '</div>';
}

const HIST_OPEN=new Set();
const ENQ_HIST_OPEN=(typeof window!=="undefined"?(window._ENQ_HIST_OPEN=window._ENQ_HIST_OPEN||new Set()):new Set());
let _paneUserScrollUntil=0;
let _paneProgScroll=false;
window._radioMsgDrafts=window._radioMsgDrafts||{};

function bindPaneScrollStabilizer(el){
  if(!el||el._scrollBound||typeof el.addEventListener!=="function")return;
  el._scrollBound=true;
  const mark=()=>{ if(!_paneProgScroll) _paneUserScrollUntil=Date.now()+900; };
  el.addEventListener("wheel",mark,{passive:true});
  el.addEventListener("touchmove",mark,{passive:true});
  el.addEventListener("scroll",mark,{passive:true,capture:true});
}

function syncOpenDetailsInPane(el){
  if(!el||typeof el.querySelectorAll!=="function")return;
  if(el._paneTab==="hist"){
    el.querySelectorAll("details.hist-details[data-hist]").forEach(d=>{
      if(d.open)HIST_OPEN.add(d.dataset.hist);else HIST_OPEN.delete(d.dataset.hist);
    });
  }else if(el._paneTab==="enq"){
    el.querySelectorAll("details.enq-hist-details[data-enq-hist]").forEach(d=>{
      if(d.open)ENQ_HIST_OPEN.add(d.dataset.enqHist);else ENQ_HIST_OPEN.delete(d.dataset.enqHist);
    });
  }
}

document.addEventListener("toggle",e=>{
  const d=e.target;if(!d||!d.matches)return;
  if(d.matches("details.hist-details[data-hist]")){
    if(d.open)HIST_OPEN.add(d.dataset.hist);else HIST_OPEN.delete(d.dataset.hist);
    const el=$("#pane");if(el){el._histHtml=null;el._paneHtml=null;}
  }else if(d.matches("details.enq-hist-details[data-enq-hist]")){
    if(d.open)ENQ_HIST_OPEN.add(d.dataset.enqHist);else ENQ_HIST_OPEN.delete(d.dataset.enqHist);
    const el=$("#pane");if(el)el._paneHtml=null;
  }
},true);

function openEnqTab(){ openPaneModal("enq"); }
window.openEnqTab = openEnqTab;
function openFlotteTab(){ openPaneModal("flotte"); }
window.openFlotteTab = openFlotteTab;
function openTabById(id){ if(!id) return; openPaneModal(id); }
window.openTabById = openTabById;
function openCriseTab(criseId){
  if(criseId && openCriseFiche(criseId, { openCriseTab: true })) return;
  if(criseId && typeof acknowledgeCrise === "function") acknowledgeCrise(criseId);
  openPaneModal("crise");
}
window.openCriseTab = openCriseTab;

function buildPaneHtml(it){
  if(tab==="ints") return intsPane();
  if(tab==="sec") return secPane();
  if(tab==="enq") return typeof enqPane==="function"?enqPane():"";
  if(tab==="crise") return typeof crisePane==="function"?crisePane():"";
  if(tab==="flotte") return typeof renderFlotteBudgetPane==="function"?renderFlotteBudgetPane():"";
  if(tab==="as_hub") return typeof renderAsHubPane==="function"?renderAsHubPane():'<div class="empty">Module Opérations & Groupement en chargement…</div>';
  if(tab==="admin_units") return adminUnitsPane();
  if(tab==="eng") return engagedPane();
  if(tab==="hosp") return hospPane(it);
  if(tab==="radio") return typeof radioPane==="function"?radioPane(it):"";
  if(tab==="intradio") return intRadioPane(it);
  if(tab==="hist") return historyPane();
  if(tab==="log"){
    return '<div class="log">'+(G.log.map(l=>{
      const cls = ["ok", "warn", "bad", "info", "mut"].includes(l.cls) ? l.cls : "info";
      const pRaw = l.prio || (cls === "bad" ? "p1" : (cls === "warn" ? "p2" : "p3"));
      const p = ["p1", "p2", "p3"].includes(pRaw) ? pRaw : "p3";
      const pTag = p === "p1" ? '<span class="log-prio-tag p1">P1</span>' : (p === "p2" ? '<span class="log-prio-tag p2">P2</span>' : '<span class="log-prio-tag p3">P3</span>');
      return `<div class="log-item ${cls} prio-${p}"><b>${esc(l.t)}</b>${pTag}<span class="log-msg">${esc(l.msg)}</span></div>`;
    }).join("")||'<div class="empty">Rien pour l\'instant.</div>')+"</div>";
  }
  if(!it){
    const c = curCriseObj();
    if(c && tab === "res" && typeof criseResPane === "function") return criseResPane(c);
    if(tab === "res") return resPane(null);
    return '<div class="empty">Aucune fiche ouverte.</div>';
  }
  if(tab==="res") return resPane(it);
  return "";
}

function drawPane(opts){
  const it=curInt(),el=$("#pane");if(!el)return;
  bindPaneScrollStabilizer(el);
  if(opts&&opts.fromTick){
    if(Date.now()<_paneUserScrollUntil) return;
    const act=typeof document!=="undefined"?document.activeElement:null;
    if(act&&el.contains&&el.contains(act)&&act.matches&&act.matches("input,select,textarea")) return;
  }
  syncOpenDetailsInPane(el);
  const html=buildPaneHtml(it);
  const cObj = curCriseObj();
  const intId=it?it.id:(cObj?cObj.id:null);
  const sameView=(el._paneTab===tab)&&((tab==="intradio"||tab==="res")?el._paneIntId===intId:true);
  if(sameView&&el._paneHtml===html) return;

  const prevTop=sameView?(el.scrollTop||0):0;
  const prevLeft=sameView?(el.scrollLeft||0):0;
  const prevLog=sameView&&el.querySelector?el.querySelector("[data-radio-log]"):null;
  const prevLogTop=prevLog?(prevLog.scrollTop||0):0;
  const prevEng=sameView&&el.querySelector?el.querySelector(".eng-table-wrap"):null;
  const prevEngLeft=prevEng?(prevEng.scrollLeft||0):0;
  const prevEnqLogTops=sameView&&tab==="enq"&&el.querySelectorAll?(()=>{const m={};el.querySelectorAll("details.enq-hist-details[data-enq-hist] .enq-timeline").forEach(n=>{const d=n.closest("[data-enq-hist]");const k=d?d.dataset.enqHist:null;if(k&&n.scrollTop)m[k]=n.scrollTop;});return m;})():null;
  const prevInp=el.querySelector?el.querySelector("#inpRadioMsg"):null;
  const hadInpFocus=!!(prevInp&&typeof document!=="undefined"&&document.activeElement===prevInp);
  const prevSelStart=hadInpFocus?prevInp.selectionStart:null;
  const prevSelEnd=hadInpFocus?prevInp.selectionEnd:null;
  if(prevInp){
    const uKey=prevInp.dataset?.unitTarget||String(typeof radioUnit!=="undefined"?radioUnit:"");
    window._radioMsgDrafts[uKey]=prevInp.value;
  }
  const prevShopInp=el.querySelector?el.querySelector("#shopSearchInp"):null;
  const hadShopFocus=!!(prevShopInp&&typeof document!=="undefined"&&document.activeElement===prevShopInp);
  const prevShopStart=hadShopFocus?prevShopInp.selectionStart:null;
  const prevShopEnd=hadShopFocus?prevShopInp.selectionEnd:null;
  const prevResInp=el.querySelector?el.querySelector("#resSearchInp"):null;
  const hadResFocus=!!(prevResInp&&typeof document!=="undefined"&&document.activeElement===prevResInp);
  const prevResStart=hadResFocus?prevResInp.selectionStart:null;
  const prevResEnd=hadResFocus?prevResInp.selectionEnd:null;

  let anchorInfo=null;
  if(sameView&&prevTop>0&&typeof el.getBoundingClientRect==="function"&&el.querySelector){
    const paneRect=el.getBoundingClientRect();
    const cands=["[data-radio-composer]","[data-radio-log]",".expert-actions-box",".pending-radio-panel","#ru"];
    for(const sel of cands){
      const aEl=el.querySelector(sel);
      if(aEl&&typeof aEl.getBoundingClientRect==="function"){
        const r=aEl.getBoundingClientRect();
        if(r.bottom>paneRect.top+8&&r.top<paneRect.bottom-8){
          anchorInfo={sel,relTop:r.top-paneRect.top};
          break;
        }
      }
    }
  }

  el._paneTab=tab;
  el._paneIntId=intId;
  el._paneHtml=html;
  el._histHtml=tab==="hist"?html:null;

  _paneProgScroll=true;
  el.innerHTML=html;
  el.scrollTop=prevTop;
  el.scrollLeft=prevLeft;

  if(anchorInfo&&el.querySelector&&typeof el.getBoundingClientRect==="function"){
    const newA=el.querySelector(anchorInfo.sel);
    if(newA&&typeof newA.getBoundingClientRect==="function"){
      const paneRect=el.getBoundingClientRect();
      const newRelTop=newA.getBoundingClientRect().top-paneRect.top;
      const delta=newRelTop-anchorInfo.relTop;
      if(Math.abs(delta)>=1) el.scrollTop=Math.max(0,(el.scrollTop||0)+delta);
    }
  }

  const newLog=sameView&&el.querySelector?el.querySelector("[data-radio-log]"):null;
  if(newLog) newLog.scrollTop=prevLogTop;
  const newEng=sameView&&el.querySelector?el.querySelector(".eng-table-wrap"):null;
  if(newEng) newEng.scrollLeft=prevEngLeft;
  if(prevEnqLogTops&&el.querySelectorAll){
    el.querySelectorAll("details.enq-hist-details[data-enq-hist]").forEach(d=>{
      const top=prevEnqLogTops[d.dataset.enqHist];
      if(top){const tl=d.querySelector(".enq-timeline");if(tl)tl.scrollTop=top;}
    });
  }

  const newInp=el.querySelector?el.querySelector("#inpRadioMsg"):null;
  if(newInp){
    const uKey=newInp.dataset?.unitTarget||String(typeof radioUnit!=="undefined"?radioUnit:"");
    if(Object.prototype.hasOwnProperty.call(window._radioMsgDrafts,uKey)){
      newInp.value=window._radioMsgDrafts[uKey];
    }
    if(hadInpFocus&&typeof newInp.focus==="function"){
      newInp.focus({preventScroll:true});
      if(prevSelStart!=null&&typeof newInp.setSelectionRange==="function"){
        try{newInp.setSelectionRange(prevSelStart,prevSelEnd);}catch(_){}
      }
    }
  }
  const newShopInp=el.querySelector?el.querySelector("#shopSearchInp"):null;
  if(newShopInp&&hadShopFocus&&typeof newShopInp.focus==="function"){
    newShopInp.focus({preventScroll:true});
    if(prevShopStart!=null&&typeof newShopInp.setSelectionRange==="function"){
      try{newShopInp.setSelectionRange(prevShopStart,prevShopEnd);}catch(_){}
    }
  }
  const newResInp=el.querySelector?el.querySelector("#resSearchInp"):null;
  if(newResInp&&hadResFocus&&typeof newResInp.focus==="function"){
    newResInp.focus({preventScroll:true});
    if(prevResStart!=null&&typeof newResInp.setSelectionRange==="function"){
      try{newResInp.setSelectionRange(prevResStart,prevResEnd);}catch(_){}
    }
  }
  setTimeout(()=>{_paneProgScroll=false;},0);
}

function drawCallPanel(){
  const it=curInt(),h=$("#callhead"),el=$("#callbody");if(!h||!el)return;
  if(!it){
    const c=curCriseObj();
    if(c && typeof renderCriseCallHeadHtml === "function" && typeof renderCriseCallBodyHtml === "function"){
      const msgs = Array.isArray(c.messages) ? c.messages : [];
      const talks = (typeof G !== "undefined" && Array.isArray(G.units))
        ? G.units.filter(u => u.talk && u.mission && u.mission.isCrise && u.mission.criseId === c.id)
        : [];
      const ph = (c.phases && c.phases[c.phaseIdx]) || null;
      const pend = ph ? ph.slots.filter(s => s.state === "pending").length : 0;
      const talkSig = talks.map(u => u.id + ":" + (u.talk.text || u.talk.txt || "").slice(0, 24) + ":" + (u.talk.expertAction ? u.talk.expertAction.kind : Object.keys(u.talk.ask || {}).join(","))).join(";");
      const hKey = `CRISE_H|${c.id}|${c.stage}|${msgs.length}|${talkSig}`;
      const bKey = `CRISE_B|${c.id}|${c.stage}|${c.phaseIdx}|${pend}|${c.planBlancActive ? 1 : 0}|${msgs.length}|${talkSig}`;
      if(h.dataset.headKey !== hKey){
        h.dataset.headKey = hKey;
        h.innerHTML = renderCriseCallHeadHtml(c);
      }
      if(el.dataset.chatKey !== bKey){
        const prevInp = el.querySelector ? el.querySelector("#inpCriseRadioMsg") : null;
        const hadFocus = !!(prevInp && typeof document !== "undefined" && document.activeElement === prevInp);
        const selS = hadFocus ? prevInp.selectionStart : null;
        const selE = hadFocus ? prevInp.selectionEnd : null;
        if(prevInp){
          window._criseRadioDrafts = window._criseRadioDrafts || {};
          window._criseRadioDrafts[c.id] = prevInp.value;
        }
        el.dataset.chatKey = bKey;
        el.innerHTML = renderCriseCallBodyHtml(c);
        const chatBox = el.querySelector ? el.querySelector(".crise-chat") : null;
        if(chatBox) chatBox.scrollTop = chatBox.scrollHeight;
        const newInp = el.querySelector ? el.querySelector("#inpCriseRadioMsg") : null;
        if(newInp && hadFocus && typeof newInp.focus === "function"){
          newInp.focus({ preventScroll: true });
          if(selS != null && typeof newInp.setSelectionRange === "function"){
            try{ newInp.setSelectionRange(selS, selE); }catch(_){}
          }
        }
      }
      return;
    }
    delete h.dataset.headKey;
    h.innerHTML='<span class="dot off"></span><b>Aucun appel en ligne</b>';
    el.innerHTML='<div class="empty">Décrochez une ligne en attente pour démarrer la communication.</div>';
    delete el.dataset.chatKey;
    return;
  }
  h.dataset.headKey = "INT|" + it.id;
  const live=!it.hung&&!it.closed;
  h.innerHTML=`
    <span class="dot ${live?"":"off"}"></span>
    <b>Ligne ${it.call?it.call.id:it.id}</b>
    <span class="stat">${live?"en ligne":"raccroché"}</span>
    <span class="sp"></span>
    ${live ? `
      <button class="btn btn-hang-secours" data-hang-secours="1" title="Rassurer l'appelant (« Les secours arrivent ») et raccrocher la ligne">🚨 J'envoie les secours</button>
      <button class="btn red" data-hang="1" title="Raccrocher la ligne">Raccrocher</button>
    ` : (!it.closed ? `
      <button class="btn btn-recall-caller" data-recall-call="${it.id}" title="Recontacter immédiatement l'appelant">📞 Rappeler l'appelant</button>
    ` : "")}
  `;

  const chatKey = it.id + "_" + (it.chat ? it.chat.length : 0) + "_" + (it.busy ? 1 : 0) + "_" + (it.thinking || "") + "_" + (it.hung ? 1 : 0) + "_" + (it.bystanderCprStage || 0) + "_" + quickFor(it).length;
  if(el.dataset.chatKey === chatKey) return; // Ne réinitialise PAS le scroll si aucun message n'a changé

  const wasAtBottom = (el.scrollHeight - el.scrollTop - el.clientHeight) < 60;
  const callerPhoneNum = it.fiche?.callerPhone || it.call?.phone || "06 xx xx xx xx";
  
  el.innerHTML = '<div class="chat">'
    + (it.chat.length ? "" : `<div class="msg ap"><small>Appelant</small>${esc(it.call?.dossier?.opening || it.call?.kw?.t[0] || "Bonjour, j'ai besoin des secours !")}</div>`)
    + it.chat.map(m => `<div class="msg ${m.who}"><small>${m.who==="op"?"Vous":"Appelant"}</small>${esc(m.t)}</div>`).join("")
    + (it.busy ? `<div class="msg ap msg-thinking"><small>Appelant</small><span class="dots"><i></i><i></i><i></i></span>${it.thinking ? ` <em>(${esc(it.thinking)}…)</em>` : ""}</div>` : "")
    + '</div>'
    + (live ? `
        <div class="qs">
          <button class="qs-btn-secours" data-hang-secours="1">🚨 « Ne quittez pas, j'envoie les secours ! » (Fin d'appel)</button>
          ${quickFor(it).map(q => `<button${/^(🫀|⚡)\s*MCE/.test(q) ? ' class="qs-btn-cpr"' : ""} data-q="${esc(q)}">${esc(q)}</button>`).join("")}
        </div>
      ` : (!it.closed ? `
        <div class="call-hung-box">
          <div class="chb-info">
            <span class="chb-dot">🔴</span>
            <span>Communication terminée (ligne raccrochée)</span>
            <span class="chb-sep">·</span>
            <span>Numéro de rappel : <b>${esc(callerPhoneNum)}</b></span>
          </div>
          <button class="btn btn-recall-caller-full" data-recall-call="${it.id}" title="Recontacter immédiatement l'appelant sur son mobile">
            📞 Rappeler l'appelant (${esc(callerPhoneNum)})
          </button>
        </div>
      ` : ""));

  el.dataset.chatKey = chatKey;
  if(wasAtBottom || it.chat.length <= 1){
    el.scrollTop = el.scrollHeight;
  }
}

let resCategory = "all";
let engCategory = "all";
let resSearchQuery = "";
let resAvailOnly = true;
let resIntFilter = "all";

function formatUnitMissionBadge(u){
  if (!u) return "";
  if (u.mission && u.mission.isCrise) {
    const cid = u.mission.criseId || u.mission.id;
    const c = (typeof G !== "undefined" && Array.isArray(G.crises)) ? G.crises.find(x => x && String(x.id) === String(cid)) : null;
    const title = (c && c.title) || "Crise COD";
    return `<button type="button" class="res-mission-link crise" data-open-crise="${esc(cid)}" title="Ouvrir la Cellule de Crise ${esc(cid)}">🏛️ ${esc(cid)} · ${esc(title)}</button>`;
  }
  if (u.mission && u.mission.id) {
    const mInt = (typeof G !== "undefined" && Array.isArray(G.ints)) ? (G.ints.find(x => x && x.id === u.mission.id) || u.mission) : u.mission;
    const kwId = (mInt.fiche && mInt.fiche.kw) || (mInt.truth && mInt.truth.id);
    const kwLbl = (kwId && typeof KW_BY_ID !== "undefined" && KW_BY_ID[kwId] && KW_BY_ID[kwId].l) || (mInt.truth && mInt.truth.l) || "Intervention";
    const comm = (mInt.fiche && mInt.fiche.commune) || "";
    return `<button type="button" class="res-mission-link" data-open-int="${mInt.id}" title="Ouvrir l'intervention #${mInt.id}">🚨 #${mInt.id} · ${esc(kwLbl)}${comm ? ` (${esc(comm)})` : ""}</button>`;
  }
  if (u.enqId) {
    return `<span class="res-mission-link enq">⚖️ Enquête ${esc(u.enqId)}</span>`;
  }
  return "";
}
if (typeof window !== "undefined") window.formatUnitMissionBadge = formatUnitMissionBadge;

function getResGroup(u){
  if (typeof resGroupOf === "function") return resGroupOf(u);
  const cat = (TYPES[u.t] && TYPES[u.t].cat) || "fire";
  if (cat === "health") return ["AMB", "ASSU", "VSL", "PF"].includes(u.t) ? "amb" : "smur";
  return cat;
}

function buildResTableHtml(it, p, pids){
  const q = String(resSearchQuery || "").trim();
  const itUnits = (it && Array.isArray(it.units)) ? it.units : [];
  const canEngage = !!(it && p);
  const pidSet = pids instanceof Set ? pids : new Set();
  const row=(u,d,own)=>{
    const stLabel = typeof sd==="function" ? sd(u) : u.status;
    const stDesc = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, stLabel) : (STL[stLabel] || ""));
    const col = (TYPES[u.t]&&TYPES[u.t].c)||"#4aa3ff";
    const hasD = d !== null && d !== undefined && Number.isFinite(d);
    const distTxt = hasD ? (d < 10 ? d.toFixed(1) + " km" : Math.round(d) + " km") : "—";
    const wMini = (!own && u.waterCap > 0) ? `<br><small style="color:#7dd3fc">💧 ${Math.round(u.waterLevel || 0).toLocaleString("fr-FR")} / ${u.waterCap.toLocaleString("fr-FR")} L</small>` : "";
    const enBadge = (own && typeof renderUnitEnergyHtml === "function") ? " " + renderUnitEnergyHtml(u) : "";
    const brkTag = u.brokenDown ? ` <span class="as-broken-pill">🔧 PANNE</span>` : "";
    const attTag = u.pairedCarrierId ? ` <span class="as-attelage-pill">🔗 Attelé</span>` : "";
    const missionTag = (u.mission || u.enqId) ? `<div class="res-mission-tag">${formatUnitMissionBadge(u)}</div>` : "";
    return `<tr class="${pidSet.has(u.id)?"pr":""}">
      <td><span class="st s${stLabel}">${stLabel}</span> ${stDesc}${brkTag}${attTag}</td>
      <td><b data-veh-tip="${u.t}" style="cursor:help">${esc(u.name)}</b>${enBadge}<br><small style="color:var(--mut)">${esc(u.st||"")}</small>${missionTag}${wMini}</td>
      <td>${typeof vehChip==="function"?vehChip(u):`<span class="tb" style="background:${col}">${u.t}</span>`}</td>
      <td>${own&&typeof unitActivityHtml==="function"?unitActivityHtml(u):own?(u.phase==="alert"?("<b style='color:var(--acc)'>Alerte · départ dans "+fmtMinSec(remain(u))+"</b>"+(fmtDistRemain(u)?" · "+fmtDistRemain(u):"")):(u.phase==="scene"?(u.waitingFor||u.waitingForReinforcement?("<b style='color:#f59e0b'>Attente "+esc(u.waitingFor||"renfort")+" ⏳</b>"):(u.medicalized?"<b style='color:#38bdf8'>Médicalisation 🩺</b>":"sur place")):fmtMinSec(remain(u))+(fmtDistRemain(u)?" · "+fmtDistRemain(u):""))):(hasD?`<b>${distTxt}</b> · ~${fmtMinSec(etaSec(d, u, true))}`:`<span class="mut">—</span>`)}</td>
      <td>${own?`
        <div style="display:flex;gap:4px;justify-content:flex-end;flex-wrap:wrap">
          ${u.brokenDown ? `<button class="btn btn-sm acc" data-as-repair-unit="${u.id}" title="Dépanner cet engin (VAT / rATELIER / Atelier)">🔧 Réparer</button>` : ""}
          <button class="btn btn-sm" data-radio-call="${u.id}" title="Contacter cet engin par radio">📻</button>
          <button class="btn btn-sm ${focus&&focus.t==="u"&&focus.id===u.id?"follow":""}" data-follow="${u.id}">Suivre</button>
          ${(() => {
            const holdWhy = (it && typeof getSceneHoldReason === "function") ? getSceneHoldReason(it, u, { forRecall: true }) : "";
            return `<button class="btn btn-sm btn-cancel-eng" data-cancel-eng="${u.id}" title="${holdWhy ? esc("Maintenu sur place : " + holdWhy) : "Annuler l'engagement (rappel caserne)"}"${holdWhy ? ' style="opacity:0.65"' : ""}>${holdWhy ? "🛡️ Maintenu" : "↩ Annuler"}</button>`;
          })()}
        </div>
      `:(unitFree(u) ? (canEngage ? (() => {
        const marChk = (typeof canMaritimeUnitReach === "function") ? canMaritimeUnitReach(u, it, p) : { ok: true };
        return marChk.ok
          ? `<button class="btn acc-green" data-eng="${u.id}">Engager</button>`
          : `<button class="btn" disabled title="⚓ ${esc(marChk.reason)}">⚓ Eau seul.</button>`;
      })() : `<button class="btn" disabled title="${!it ? "Ouvrez une fiche d'intervention pour engager" : "Renseignez d'abord la commune / l'adresse dans la fiche"}">Engager</button>`) : `<div style="display:flex;gap:4px;justify-content:flex-end;align-items:center"><button class="btn btn-sm ${focus&&focus.t==="u"&&focus.id===u.id?"follow":""}" data-follow="${u.id}">Suivre</button><span style="font-size:11px;color:var(--mut)">Engagé</span></div>`)}</td>
    </tr>`;
  };

  let activeFilter = String(resIntFilter || "all");
  if (activeFilter !== "all" && activeFilter !== "engaged_all") {
    if (activeFilter.startsWith("crise:")) {
      const cid = activeFilter.slice(6);
      const okC = (G.crises || []).some(c => c && String(c.id) === cid && c.stage === "active");
      if (!okC) { activeFilter = "all"; resIntFilter = "all"; }
    } else {
      const okI = (G.ints || []).some(i => i && !i.closed && String(i.id) === activeFilter);
      if (!okI) { activeFilter = "all"; resIntFilter = "all"; }
    }
  }

  let out = "";
  const matchFilter = u => {
    if (q) return (typeof matchesVehicleSearch === "function" ? matchesVehicleSearch(u, q) : String(u.name + " " + u.t).toLowerCase().includes(q.toLowerCase()));
    if (resCategory !== "all") return getResGroup(u) === resCategory;
    return true;
  };

  if (activeFilter !== "all") {
    let targetUnits = [];
    let filterLabel = "Tous les engins engagés";
    if (activeFilter === "engaged_all") {
      targetUnits = G.units.filter(u => u && (u.mission || u.enqId || (u.status !== 2 && u.status !== 1)) && matchFilter(u));
    } else if (activeFilter.startsWith("crise:")) {
      const cid = activeFilter.slice(6);
      const cr = (G.crises || []).find(c => c && String(c.id) === cid);
      filterLabel = cr ? `🏛️ ${cr.id} · ${cr.title}` : `Crise ${cid}`;
      targetUnits = G.units.filter(u => u && u.mission && u.mission.isCrise && String(u.mission.criseId || u.mission.id) === cid && matchFilter(u));
    } else {
      const ti = (G.ints || []).find(i => i && String(i.id) === activeFilter);
      const kwL = ti && ti.fiche && KW_BY_ID[ti.fiche.kw] ? KW_BY_ID[ti.fiche.kw].l : (ti && ti.truth ? ti.truth.l : "Intervention");
      filterLabel = ti ? `#${ti.id} · ${kwL}` : `Intervention #${activeFilter}`;
      targetUnits = G.units.filter(u => u && u.mission && !u.mission.isCrise && String(u.mission.id) === activeFilter && matchFilter(u));
    }
    const rankedFiltered = targetUnits.map(u => ({ u, d: p ? km(u.pos, p) : null, own: !!(it && u.mission && !u.mission.isCrise && u.mission.id === it.id) }))
      .sort((a, b) => (b.own - a.own) || ((a.d != null && b.d != null) ? (a.d - b.d) : String(a.u.name || "").localeCompare(String(b.u.name || ""), "fr")));
    out += `<div class="res-search-hint" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <span>🎯 Filtre intervention : <b>${rankedFiltered.length}</b> engin(s) engagé(s) sur <b>${esc(filterLabel)}</b></span>
      <button type="button" class="btn btn-sm" data-res-clear-int="1">✖ Tous les engins</button>
    </div>`;
    out += "<table><tr><th>Statut</th><th>Engin / Caserne / Intervention</th><th>Corps / Service</th><th>Distance / Trajet</th><th></th></tr>";
    rankedFiltered.forEach(x => { out += row(x.u, x.d, x.own); });
    if (!rankedFiltered.length) {
      out += `<tr><td colspan="5" style="text-align:center;color:var(--mut);padding:14px">Aucun véhicule engagé correspondant sur ${esc(filterLabel)}.<br><button type="button" class="btn btn-sm acc-green" data-res-clear-int="1" style="margin-top:8px">🚑 Afficher tous les véhicules disponibles</button></td></tr>`;
    }
    return out + "</table>";
  }

  const engagedList = q
    ? itUnits.filter(u => (typeof matchesVehicleSearch === "function" ? matchesVehicleSearch(u, q) : true))
    : (resCategory === "all" ? itUnits : itUnits.filter(u => getResGroup(u) === resCategory));

  let pool = G.units.filter(u => !itUnits.includes(u) && (resAvailOnly ? unitFree(u) : true));
  if (q) {
    pool = pool.filter(u => (typeof matchesVehicleSearch === "function" ? matchesVehicleSearch(u, q) : String(u.name + " " + u.t).toLowerCase().includes(q.toLowerCase())));
  } else if (resCategory !== "all") {
    pool = pool.filter(u => getResGroup(u) === resCategory);
  }

  const ranked = pool.map(u => ({ u, d: p ? km(u.pos, p) : null }))
    .sort((a, b) => (a.d != null && b.d != null) ? (a.d - b.d) : String(a.u.name || "").localeCompare(String(b.u.name || ""), "fr"));
  const limit = q ? 120 : 45;
  if (q) {
    out += `<div class="res-search-hint">🔍 <b>${ranked.length}</b> véhicule(s) ${resAvailOnly ? "disponible(s) " : ""}trouvé(s) pour « <b>${esc(q)}</b> » · triés par ${p ? `distance à ${esc((it && it.fiche && it.fiche.commune) || "l'intervention")}` : "nom"}</div>`;
  }
  out += "<table><tr><th>Statut</th><th>Engin / Caserne</th><th>Corps / Service</th><th>Distance / Trajet</th><th></th></tr>";
  engagedList.forEach(u => { out += row(u, 0, true); });
  ranked.slice(0, limit).forEach(x => { out += row(x.u, x.d, false); });
  if (!engagedList.length && !ranked.length) {
    out += `<tr><td colspan="5" style="text-align:center;color:var(--mut);padding:14px">Aucun véhicule correspondant${q ? ` pour « ${esc(q)} »` : ""}.</td></tr>`;
  }
  return out + "</table>";
}

function resPane(it){
  const p = it ? locOf(it) : null;
  const hasKw = !!(it && it.fiche && it.fiche.kw);
  const {n, c} = (it && hasKw) ? covered(it) : { n: {}, c: {} };
  const pp = (it && p && hasKw) ? propose(it) : [];
  const pids = new Set(pp.map(x => x.u.id));

  let h = "";
  if (!it) {
    h += `<div class="res-search-hint">ℹ️ Aucune intervention sélectionnée — vous pouvez rechercher et consulter toute la flotte disponible ci-dessous (ouvrez une fiche pour engager).</div>`;
  } else {
    if (hasKw) {
      h += '<div class="need">'+Object.entries(n||{}).map(([t,q])=>`<span class="${(c[t]||0)>=q?"done":""}" data-veh-tip="${t}" style="cursor:help">${c[t]||0}/${q} ${t}</span>`).join("")+"</div>";
    }
    if (!p) {
      h += `<div class="res-search-hint" style="border-color:rgba(245,158,11,.45);background:rgba(245,158,11,.10);color:#fde68a">📍 <b>Lieu non renseigné :</b> renseignez d'abord la commune ou l'adresse dans la fiche pour calculer les distances et activer l'engagement (la recherche de véhicules reste disponible ci-dessous).</div>`;
    } else if (!hasKw) {
      h += `<div class="res-search-hint">ℹ️ <b>Aucun mot-clé sélectionné :</b> choisissez un motif dans la fiche pour obtenir la proposition automatique, ou recherchez et engagez librement vos véhicules ci-dessous.</div>`;
    }
    if(typeof renderSgaQuickStripHtml==="function") h += renderSgaQuickStripHtml(it);
    if(typeof renderCommandChainBannerHtml==="function") h += renderCommandChainBannerHtml(it);
    if(typeof renderHostileBannerHtml==="function") h += renderHostileBannerHtml(it);
    if(typeof renderRadioDeadZoneBannerHtml==="function") h += renderRadioDeadZoneBannerHtml(it);
    if(typeof firePanelHtml==="function") h += firePanelHtml(it);
    if(typeof expertActionPanelHtml==="function") h += expertActionPanelHtml(it);
    if(typeof pendingRadioPanelHtml==="function") h += pendingRadioPanelHtml(it, { inRes: true });
    if(p && hasKw){
      if(pp.length){
        h+=`
      <div class="prop-auto-card">
        <div class="pac-header">
          <div class="pac-title">
            <span class="pac-icon">⚡</span>
            <div>
              <b style="font-size:13px;color:#fff">Départ réflexe automatique par distance</b>
              <div style="font-size:11px;color:var(--mut)">Moyens les plus proches pour ${esc(it.fiche.commune||'l\'intervention')} (${pp.length} engin(s) sélectionné(s))</div>
            </div>
          </div>
          <button class="btn-pac-action" data-auto-int="${it.id}">
            🚨 DÉCLENCHER LE DÉPART RÉFLEXE (${pp.length})
          </button>
        </div>
        <div class="pac-units-grid">
          ${pp.map(x=>`
            <div class="pac-unit-pill">
              <div class="pac-unit-top">
                <span class="pac-veh" data-veh-tip="${x.u.t}">${typeof vehSVG==="function"?vehSVG(x.u.t,{w:46}):""}<span class="pac-pill-type" style="background:${(TYPES[x.u.t]&&TYPES[x.u.t].c)||'#e0493a'}">${x.u.t}</span></span>
                <div class="pac-pill-info">
                  <div class="pac-pill-title-row">
                    <b class="pac-unit-name" data-veh-tip="${x.u.t}" style="cursor:help">${esc(x.u.name)}</b>
                    <span class="pac-pill-dist"><b style="color:var(--ok)">${Math.round(x.d)} km</b> <span style="font-size:10px;color:var(--mut)">(~${fmtMinSec(etaSec(x.d,x.u,true))})</span></span>
                  </div>
                  <div class="pac-pill-sub" title="${esc(x.u.st||'')}">
                    <span>${esc(x.u.st||'')}</span>
                  </div>
                </div>
              </div>
              <div class="pac-unit-actions">
                <button type="button" class="btn btn-sm acc-green btn-pac-eng" data-eng="${x.u.id}" title="Engager uniquement ce véhicule maintenant">⚡ Engager</button>
                <button type="button" class="btn btn-sm btn-pac-swap" data-swap-prop="${x.u.id}" data-int-id="${it.id}" title="Remplacer par un autre moyen disponible d'une autre caserne">🔄 Remplacer</button>
                <button type="button" class="btn btn-sm red btn-pac-del" data-remove-prop="${x.u.id}" data-int-id="${it.id}" title="Supprimer ce véhicule de la proposition (il ne sera pas déclenché)">🗑 Retirer</button>
              </div>
            </div>
          `).join("")}
        </div>
        ${(it.removedPropUnitIds?.length || it.replacedPropUnitIds?.length) ? `
          <div class="pac-customized-bar">
            <span>
              ⚙ Proposition personnalisée : 
              ${it.removedPropUnitIds?.length ? `<b style="color:#f87171">${it.removedPropUnitIds.length} retiré(s)</b>` : ''}
              ${(it.removedPropUnitIds?.length && it.replacedPropUnitIds?.length) ? ' · ' : ''}
              ${it.replacedPropUnitIds?.length ? `<b style="color:#60a5fa">${it.replacedPropUnitIds.length} remplacé(s)</b>` : ''}
            </span>
            <button type="button" class="btn btn-sm" data-reset-prop="${it.id}" title="Rétablir tous les véhicules les plus proches par défaut">↺ Réinitialiser la proposition</button>
          </div>
        ` : ''}
      </div>
    `;
      } else if(it.removedPropUnitIds && it.removedPropUnitIds.length){
        h+=`
      <div class="prop-auto-card prop-auto-empty">
        <div class="pac-header" style="justify-content:space-between">
          <div class="pac-title">
            <span class="pac-icon" style="background:#1e293b;border-color:#475569">ℹ</span>
            <div>
              <b style="font-size:13px;color:#cbd5e1">Tous les moyens proposés ont été retirés</b>
              <div style="font-size:11px;color:var(--mut)">Vous avez exclu manuellement les engins de la proposition automatique (${it.removedPropUnitIds.length} retiré(s)).</div>
            </div>
          </div>
          <button type="button" class="btn btn-sm" data-reset-prop="${it.id}">↺ Rétablir la proposition d'origine</button>
        </div>
      </div>
    `;
      } else if(!it.units.length){
        h+=`
      <div class="prop-auto-card">
        <div class="pac-header">
          <div class="pac-title">
            <span class="pac-icon">⚡</span>
            <div>
              <b style="font-size:13px;color:#fff">Départ rapide automatique</b>
              <div style="font-size:11px;color:var(--mut)">Engager le premier moyen disponible le plus proche</div>
            </div>
          </div>
          <button class="btn-pac-action" data-auto-int="${it.id}">🚨 ENGAGER LE PLUS PROCHE (1 CLIC)</button>
        </div>
      </div>
    `;
      } else {
        h+='<div class="prop"><span style="color:var(--ok)">✔ Besoins du mot-clé couverts</span></div>';
      }
    }
  }

  const freeUnits = G.units.filter(u => unitFree(u));
  const availCount = freeUnits.length;
  const cntFireFree = freeUnits.filter(u => getResGroup(u) === "fire").length;
  const cntSmurFree = freeUnits.filter(u => getResGroup(u) === "smur").length;
  const cntAmbFree = freeUnits.filter(u => getResGroup(u) === "amb").length;
  const cntSecFree = freeUnits.filter(u => getResGroup(u) === "security").length;
  const cntSrvFree = freeUnits.filter(u => getResGroup(u) === "services").length;

  const openInts = (G.ints || []).filter(i => i && !i.closed);
  const activeCrises = (G.crises || []).filter(c => c && c.stage === "active");
  const totalEngagedAll = G.units.filter(u => u && (u.mission || u.enqId || (u.status !== 2 && u.status !== 1))).length;
  const intFilterOpts = [
    `<option value="all" ${resIntFilter === "all" ? "selected" : ""}>🎯 Sans filtre (par distance · Engagés en haut)</option>`,
    `<option value="engaged_all" ${resIntFilter === "engaged_all" ? "selected" : ""}>🚒 Engagés sur toutes interventions (${totalEngagedAll})</option>`
  ].concat(
    openInts.map(o => {
      const kLbl = (o.fiche && KW_BY_ID[o.fiche.kw]?.l) || o.truth?.l || "Intervention";
      const comm = (o.fiche && o.fiche.commune) || "";
      return `<option value="${o.id}" ${String(resIntFilter) === String(o.id) ? "selected" : ""}>🚨 #${o.id} · ${esc(kLbl)}${comm ? " · " + esc(comm) : ""} (${(o.units || []).length})</option>`;
    }),
    activeCrises.map(c => `<option value="crise:${esc(c.id)}" ${resIntFilter === ("crise:" + c.id) ? "selected" : ""}>🏛️ ${esc(c.id)} · ${esc(c.title)}</option>`)
  ).join("");

  h += `<div class="res-search-bar">
    <input id="resSearchInp" type="search" value="${esc(resSearchQuery)}" placeholder="🔍 Rechercher un véhicule (ex: VSAV, SMUR, FPT, Canadair, vsas…)" autocomplete="off">
    <select id="resIntFilter" class="res-int-select" title="Filtrer par intervention ou voir tous les engins engagés">${intFilterOpts}</select>
    <label class="res-avail-chk"><input id="resAvailOnly" type="checkbox" ${resAvailOnly ? "checked" : ""}> Disponibles uniquement</label>
    ${resSearchQuery ? `<button type="button" class="btn btn-sm" data-res-clear="1" title="Effacer la recherche">✖</button>` : ""}
  </div>`;

  h += `<div class="res-filters" style="display:flex;gap:6px;margin:0 0 12px;flex-wrap:wrap">
    <button class="btn ${resCategory==='all'?'acc':''}" data-rescat="all">Tous (${availCount})</button>
    <button class="btn ${resCategory==='fire'?'acc':''}" data-rescat="fire">🚒 Sapeurs-Pompiers (${cntFireFree})</button>
    <button class="btn ${resCategory==='smur'?'acc':''}" data-rescat="smur">🩺 SMUR / SAMU 15 (${cntSmurFree})</button>
    <button class="btn ${resCategory==='amb'?'acc':''}" data-rescat="amb">🚑 Ambulances privées (${cntAmbFree})</button>
    <button class="btn ${resCategory==='security'?'acc':''}" data-rescat="security">🚓 Police, Gend. & PM (${cntSecFree})</button>
    <button class="btn ${resCategory==='services'?'acc':''}" data-rescat="services">🛠️ Réseaux & Voirie (${cntSrvFree})</button>
  </div>`;

  return h + `<div id="resTableWrap">${buildResTableHtml(it, p, pids)}</div>`;
}

function hospList(it, pzcCode){
  const p=it&&locOf(it), code = pzcCode || (it && it.fiche && it.fiche.pzc), pz=code?PZ[code]:null, dep=pz?pz.dep:null;
  return G.hosp.map(h=>({h,d:p?Math.round(km(p,h.pos||COMMUNES[h.c])):0,ok:dep?h.sp.includes(dep):true,full:h.load>=h.cap}))
    .sort((a,b)=>(b.ok-a.ok)||(a.full-b.full)||(a.d-b.d));
}

function hospPane(it){
  const pz=it&&PZ[it.fiche.pzc],L=hospList(it);
  let h = "";
  if (it && it.victims && it.victims.length > 1) {
    h += `<div class="prop" style="margin-bottom:10px"><span><b>Intervention multi-victimes (${it.victims.length} blessés)</b> : Cliquez sur "Choisir" pour orienter la prochaine victime sans destination, ou sélectionnez directement l'établissement dans la fiche.</span></div>`;
  } else if (pz) {
    h += `<div class="prop"><span><b>PZC ${pz.c}</b> · ${esc(pz.l)} · service requis : ${esc(SPN[pz.dep]||pz.dep)}</span></div>`;
  } else {
    h += '<div class="stat" style="margin-bottom:8px">Choisissez un PZC dans la fiche pour filtrer les hôpitaux adaptés.</div>';
  }
  const pbThresh = (typeof CRISE_PLAN_BLANC_THRESHOLD === "number") ? CRISE_PLAN_BLANC_THRESHOLD : 40;
  const pbCrise = curCriseObj() || ((G.crises || []).find(x => x.stage === "active" && Array.isArray(x.victims) && x.victims.length >= pbThresh));
  if(pbCrise && Array.isArray(pbCrise.victims) && pbCrise.victims.length >= pbThresh){
    h += pbCrise.planBlancActive
      ? `<div class="crise-pb-banner active" style="margin-bottom:8px"><div><b>🏥 PLAN BLANC ACTIF (${esc(pbCrise.id)})</b><small>${(pbCrise.planBlancHospIds||[]).length} hôpitaux à proximité en capacité renforcée.</small></div><span class="crise-pb-tag ok">ACTIF</span></div>`
      : `<div class="crise-pb-banner req" style="margin-bottom:8px"><div><b>⚠️ PLAN BLANC REQUIS (${pbCrise.victims.length} victimes sur ${esc(pbCrise.id)})</b><small>Dès ${pbThresh} victimes : déclenchez le Plan Blanc pour libérer des lits.</small></div><button type="button" class="btn btn-sm acc-green" data-crise-plan-blanc="${esc(pbCrise.id)}">🏥 Activer Plan Blanc</button></div>`;
  }
  const pbActiveHosps = (Array.isArray(G.hosp) ? G.hosp : []).filter(x => x && x.planBlanc);
  h += `<div class="crise-pb-banner ${pbActiveHosps.length ? "active" : ""}" style="margin-bottom:10px">
    <div>
      <b>🏥 Plan Blanc Hospitalier (${pbActiveHosps.length} établissement(s) activé(s))</b>
      <small>${pbActiveHosps.length ? `Capacités d'urgence renforcées et déprogrammation en cours sur : ${pbActiveHosps.slice(0, 4).map(x => esc(x.n)).join(", ")}${pbActiveHosps.length > 4 ? "…" : ""}` : "Déclenchez manuellement un Plan Blanc sur un hôpital ou tout le département en cas de tension sur les lits."}</small>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button type="button" class="btn btn-sm ${pbActiveHosps.length ? "" : "red"}" data-dept-plan-blanc="on">🚨 Plan Blanc Département</button>
      ${pbActiveHosps.length ? `<button type="button" class="btn btn-sm acc-green" data-dept-plan-blanc="off">✅ Lever tous</button>` : ""}
    </div>
  </div>`;
  if (typeof getHospitalDischargeAlerts === "function") {
    const ha = getHospitalDischargeAlerts();
    if (ha.hasCriticalFull) {
      h += `<div class="hosp-full-top-alert" style="margin-bottom:10px">
        <div class="hfta-left">
          <span class="hfta-badge">🚨 HÔPITAL PLEIN · SORTIES NON FAITES</span>
          <span>${ha.fullAlerts.map(a => `<b>${esc(a.hospName)}</b> (${a.readyCount} sortie(s) · ${a.fullSvcs.length ? a.fullSvcs.join(", ") : `${a.load}/${a.cap}`})`).join(" · ")}</span>
        </div>
        <div class="hfta-actions">
          ${ha.fullAlerts.map(a => `<button type="button" class="btn btn-sm acc" data-open-hosp-alerts="${esc(a.hospId)}">🔍 Voir ${esc(a.hospName)}</button>`).join("")}
        </div>
      </div>`;
    }
  }
  if (typeof renderHospPatientsPanelHtml === "function") {
    window._hospPatShowFilter = true;
    h += renderHospPatientsPanelHtml(window._hospPatientFilterId || "");
    window._hospPatShowFilter = false;
  }
  h+="<table><tr><th>Adapté</th><th>Hôpital</th><th>Ville</th><th>Distance</th><th title=\"SU, UHCD, SAUV, REA, USIC, USC, BLOC, CHIR, MED, PED, MAT, PSY, BRULES, SMR, CSG, USP, TECH · survoler une pastille pour voir la DMS nationale\">Services hospitaliers RMED (capacités réelles &amp; DMS · +1 lit = 500 €)</th><th>Charge</th><th>Actions</th></tr>"+L.map(x=>`<tr class="${it&&(it.fiche.dest===x.h.id||(it.victims&&it.victims.some(v=>v.dest===x.h.id)))?"pr":""}"><td style="color:${x.ok?"var(--ok)":"var(--bad)"}">${x.ok?"✔":"✖"}</td><td><div>${esc(x.h.n)}${x.h.planBlanc?' <span class="pb-mini">🏥 PLAN BLANC</span>':''}</div>${x.h.realSource?`<small class="hosp-real-sub" title="${esc(x.h.realNotes||x.h.realSource)}">📋 ${esc(x.h.realSource)}</small>`:""}</td><td>${esc(x.h.c)}</td><td>${it?x.d+" km":"-"}</td><td>${typeof renderHospRmedCellsHtml==="function"?renderHospRmedCellsHtml(x.h):x.h.sp.map(s=>SPN[s]||s).join(", ")}</td><td style="color:${x.full?"var(--bad)":"var(--ok)"}">${x.h.load}/${x.h.cap} lits</td><td><div style="display:flex;gap:4px;flex-wrap:wrap">${it?`<button class="btn" data-dest="${x.h.id}">Choisir</button>`:""}<button type="button" class="btn btn-sm ${x.h.planBlanc?"acc-green":"warn"}" data-hosp-plan-blanc="${esc(x.h.id)}" title="${x.h.planBlanc?"Lever le Plan Blanc sur cet établissement":"Déclencher manuellement le Plan Blanc (ouvre des lits d'urgence & déprogramme le non-urgent)"}">${x.h.planBlanc?"✅ Lever PB":"🚨 Plan Blanc"}</button></div></td></tr>`).join("")+"</table>";
  return h;
}

let intsCategory = "all";

function intsPane(){
  const active = (G.ints || []).filter(i => !i.closed);
  if(!active.length){
    return `
      <div class="empty" style="padding:40px 20px">
        <div style="font-size:32px;margin-bottom:10px">🟢</div>
        <b style="font-size:15px;color:#fff">Aucune intervention en cours</b><br>
        <span style="color:var(--mut)">Toutes les fiches d'intervention sont clôturées ou archivées. Décrochez un appel entrant pour démarrer une nouvelle intervention.</span>
      </div>
    `;
  }

  const catOfInt = i => {
    const kw = KW_BY_ID[i.fiche?.kw];
    const cat = kw ? ((typeof KW_PROFILE !== "undefined" && KW_PROFILE[kw.id]?.cat) || "fire") : "fire";
    return cat;
  };

  const cntFire = active.filter(i => catOfInt(i) === "fire").length;
  const cntAmb = active.filter(i => catOfInt(i) === "amb").length;
  const cntP1 = active.filter(i => (typeof getIntPriority === "function" ? getIntPriority(i) : 1) === 3).length;
  const cntP2 = active.filter(i => (typeof getIntPriority === "function" ? getIntPriority(i) : 1) === 2).length;
  const cntP3 = active.filter(i => (typeof getIntPriority === "function" ? getIntPriority(i) : 1) === 1).length;

  let list = active.slice();
  const SALLE = window.R14Salle && R14Salle.multi() ? R14Salle : null;
  const nMine = SALLE ? active.filter(SALLE.isMine).length : active.length;
  if(SALLE && !SALLE.viewAll()) list = list.filter(SALLE.isMine);
  if(intsCategory === "p1") list = list.filter(i => (typeof getIntPriority === "function" ? getIntPriority(i) : 1) === 3);
  else if(intsCategory === "p2") list = list.filter(i => (typeof getIntPriority === "function" ? getIntPriority(i) : 1) === 2);
  else if(intsCategory === "p3") list = list.filter(i => (typeof getIntPriority === "function" ? getIntPriority(i) : 1) === 1);
  else if(intsCategory === "fire") list = list.filter(i => catOfInt(i) === "fire");
  else if(intsCategory === "amb") list = list.filter(i => catOfInt(i) === "amb");
  else if(intsCategory === "fdo") list = list.filter(i => catOfInt(i) === "fdo");

  // Tri prioritaire : P1 (Urgence Vitale) en haut absolu, puis P2 (Relative), puis P3 (Standard), puis durée
  list.sort((a,b) => {
    const prA = typeof getIntPriority === "function" ? getIntPriority(a) : 1;
    const prB = typeof getIntPriority === "function" ? getIntPriority(b) : 1;
    if (prB !== prA) return prB - prA;
    return (a.t0 || 0) - (b.t0 || 0);
  });

  let h = `
    <div class="ints-top-bar">
      <div>
        <h3 style="margin:0;color:#fff;font-size:15px;font-weight:700;display:flex;align-items:center;gap:8px">
          <span>🚨 Interventions actives</span>
          <span class="ints-total-badge">${active.length} en cours</span>
        </h3>
        <small style="color:var(--mut)">Les urgences vitales (P1) sont prioritaires et classées en tête. Cliquez sur une intervention pour la localiser.</small>
      </div>
      <div class="ints-filters">
        ${SALLE ? `<button class="btn btn-sm ${!SALLE.viewAll()?'acc':''}" data-salle-view="mine" title="Seulement les dossiers que vous avez pris en charge">👤 Mes dossiers (${nMine})</button>
        <button class="btn btn-sm ${SALLE.viewAll()?'acc':''}" data-salle-view="all" title="Toutes les interventions de la salle, tous opérateurs confondus">👥 Toute la salle (${active.length})</button>
        <span style="width:1px;background:#1c3d69;margin:0 4px"></span>` : ""}
        <button class="btn btn-sm ${intsCategory==='all'?'acc':''}" data-intscat="all">Toutes (${active.length})</button>
        <button class="btn btn-sm btn-filter-p1 ${intsCategory==='p1'?'acc':''}" data-intscat="p1">🔴 P1 Vitale (${cntP1})</button>
        <button class="btn btn-sm btn-filter-p2 ${intsCategory==='p2'?'acc':''}" data-intscat="p2">🟠 P2 Urgence (${cntP2})</button>
        <button class="btn btn-sm btn-filter-p3 ${intsCategory==='p3'?'acc':''}" data-intscat="p3">🟢 P3 Standard (${cntP3})</button>
        <button class="btn btn-sm ${intsCategory==='fire'?'acc':''}" data-intscat="fire">🚒 Pompiers (${cntFire})</button>
        <button class="btn btn-sm ${intsCategory==='amb'?'acc':''}" data-intscat="amb">🚑 SAMU (${cntAmb})</button>
        <button class="btn btn-sm ${intsCategory==='fdo'?'acc':''}" data-intscat="fdo">🚓 Police / Gend. / PM (${active.filter(i => catOfInt(i) === "fdo").length})</button>
      </div>
    </div>
    <div class="ints-grid">
  `;

  list.forEach(i => {
    const kw = KW_BY_ID[i.fiche?.kw];
    const motCle = kw ? kw.l : "Intervention en cours";
    const comm = i.fiche?.commune || "Commune non renseignée";
    const addr = i.fiche?.address || "";
    const elapsedSec = Math.round((Date.now() - (i.t0 || Date.now())) / 1000);
    const elM = Math.floor(elapsedSec / 60), elS = elapsedSec % 60;
    const durTxt = `${elM}m ${elS < 10 ? '0' : ''}${elS}s`;
    const isCur = cur === i.id;
    const l = locOf(i);
    const hasGps = !!(l && Array.isArray(l));

    const prio = typeof getIntPriority === "function" ? getIntPriority(i) : 1;
    const prioInfo = typeof getPriorityInfo === "function" ? getPriorityInfo(prio) : { code: "P" + prio, badge: "P" + prio, cls: "p" + prio };
    const isP1 = prio === 3;

    // Moyens & victimes
    const uCount = i.units ? i.units.length : 0;
    const vCount = i.victims ? i.victims.length : 0;

    let themeBorder = "border-fire";
    let badgeColor = "#ef5b4c";
    if(catOfInt(i) === "amb"){ themeBorder = "border-amb"; badgeColor = "#38bdf8"; }

    const unread = intActions(i);
    const unreadBadge = unread > 0 ? `<span class="badge-int-update" title="${intActionsTitle(unread)}">📻 ${unread}</span>` : "";

    h += `
      <div class="int-card ${themeBorder} ${isP1 ? 'int-card-p1' : ''} ${isCur ? 'active-cur' : ''}" data-locate-int="${i.id}" title="Cliquer pour afficher et localiser cette intervention sur la carte">
        <div class="int-card-header">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <span class="int-card-id">#${i.id}</span>
            ${SALLE && i.owner ? `<span class="owner-pill ${SALLE.isMine(i)?'mine':''}" title="Opérateur qui a pris l'appel">${ownerBadgeIcon(i)} ${SALLE.isMine(i) ? "Moi" : esc(i.owner)}</span>` : ""}
            <span class="badge-prio ${prioInfo.cls}">${prioInfo.badge}</span>
            <span class="int-card-badge" style="background:${badgeColor}">${esc(motCle)}</span>
            ${unreadBadge}
          </div>
          <span class="int-card-time">⏱ ${durTxt}</span>
        </div>

        <div class="int-card-loc">
          <div class="icl-commune">📍 <b>${esc(comm)}</b>${addr ? ` · <small>${esc(addr)}</small>` : ''}</div>
          ${i.fiche?.landmark ? `<div class="icl-landmark">📌 Repère : ${esc(i.fiche.landmark)}</div>` : ''}
        </div>

        <div class="int-card-details">
          ${vCount ? `<span>👥 <b>${vCount}</b> victime(s)</span>` : '<span>Aucune victime</span>'}
          <span>🚒 <b>${uCount}</b> moyen(s) engagé(s)</span>
          ${hasGps ? '<span style="color:var(--ok)">🗺️ GPS OK</span>' : '<span style="color:var(--bad)">⚠ Lieu imprécis</span>'}
        </div>

        ${uCount ? `
          <div class="int-card-units">
            ${i.units.map(u => {
              const col = (TYPES[u.t] && TYPES[u.t].c) || "#4aa3ff";
              const stLabel = typeof sd === "function" ? sd(u) : u.status;
              return `<span class="icu-pill" data-veh-tip="${u.t}" data-unit-id="${u.id}">${typeof vehSVG==="function"?vehSVG(u.t,{w:26,lit:vehLightsOn(u)}):""}<b class="tb" style="background:${col};padding:1px 4px;font-size:9px">${u.t}</b> ${esc(u.name)} <span class="st s${stLabel}" style="font-size:9px;padding:0 4px">${stLabel}</span></span>`;
            }).join("")}
          </div>
        ` : `
          <div class="int-card-no-unit" style="font-size:11px;color:#ffa726">⚠ Aucun moyen engagé</div>
        `}

        <div class="int-card-actions">
          <button class="btn btn-locate-int" data-locate-int="${i.id}" title="Centrer et zoomer immédiatement la carte sur les lieux">
            🗺️ VOIR SUR LA CARTE
          </button>
          <button class="btn btn-sm acc-blue" data-open-int-eng="${i.id}" title="Afficher directement les véhicules engagés sur cette intervention">
            🚒 Engins (${uCount})
          </button>
          <button class="btn btn-sm acc" data-open-fiche="${i.id}" title="Ouvrir la fiche opérationnelle">
            📂 Ouvrir la fiche
          </button>
        </div>
      </div>
    `;
  });

  h += `</div>`;
  return h;
}

// Onglet « Suivi intervention » : engins engagés + radio de la seule intervention ouverte
function intRadioPane(it){
  if(!it) return `<div class="empty" style="padding:40px 20px"><div style="font-size:30px;margin-bottom:8px">📡</div>
    <b style="color:#fff">Aucune intervention sélectionnée</b><br>
    <span style="color:var(--mut)">Cliquez sur une intervention (barre du haut ou onglet « Interventions en cours ») pour suivre ici uniquement ses engins et ses échanges radio.</span></div>`;
  const kw = KW_BY_ID[it.fiche?.kw];
  const SALLE = window.R14Salle && R14Salle.multi() ? R14Salle : null;
  return `<div class="intradio-head">
      <b>📡 Intervention #${it.id}</b>
      <span>${esc(fmtLieuSummary(it.fiche))}</span>
      <span class="int-card-badge" style="background:#334155">${esc(kw ? kw.l : "Motif à préciser")}</span>
      ${SALLE && it.owner ? `<span class="owner-pill ${SALLE.isMine(it)?'mine':''}">${ownerBadgeIcon(it)} ${SALLE.isMine(it) ? "Moi" : esc(it.owner)}</span>` : ""}
      ${it.closed ? '<span class="owner-pill">Clôturée</span>' : ''}
    </div>`
    + (typeof renderCommandChainBannerHtml === "function" ? renderCommandChainBannerHtml(it) : "")
    + (typeof renderHostileBannerHtml === "function" ? renderHostileBannerHtml(it) : "")
    + (typeof renderRadioDeadZoneBannerHtml === "function" ? renderRadioDeadZoneBannerHtml(it) : "")
    + (typeof expertActionPanelHtml === "function" ? expertActionPanelHtml(it) : "")
    + engagedPane(it)
    + `<div style="margin-top:14px">${typeof radioPane === "function" ? radioPane(it, { onlyInt: true }) : ""}</div>`;
}

function engagedPane(onlyIt){
  if(!G.units) return '<div class="empty">Flotte non disponible.</div>';
  const engaged = onlyIt
    ? G.units.filter(u => u.mission && (u.mission === onlyIt || u.mission.id === onlyIt.id))
    : G.units.filter(u => (u.mission || (u.status !== 1 && u.status !== 2) || u.phase) && (typeof radioMineUnit !== "function" || radioMineUnit(u)));
  const SALLE_E = !onlyIt && window.R14Salle && R14Salle.multi() ? R14Salle : null;
  const scopeBar = SALLE_E ? `<div class="radio-scope">
      <span>${SALLE_E.viewAll() ? "🚒 Engins engagés de <b>toute la salle</b>" : "🚒 Engins engagés sur <b>vos dossiers</b> (et engins en retour)"}</span>
      <span style="display:flex;gap:6px">
        <button class="btn btn-sm ${!SALLE_E.viewAll() ? "acc" : ""}" data-salle-view="mine">👤 Mes dossiers</button>
        <button class="btn btn-sm ${SALLE_E.viewAll() ? "acc" : ""}" data-salle-view="all">👥 Toute la salle</button>
      </span></div>` : "";
  
  if(onlyIt && !engaged.length){
    return '<div class="empty" style="padding:14px 0">🚒 Aucun engin engagé sur cette intervention. Engagez des moyens depuis la fiche ou l\'onglet « Ressources ».</div>';
  }
  if(!engaged.length){
    const dNom = (typeof DEPT !== "undefined" && DEPT && DEPT.nom) ? DEPT.nom : "département";
    return scopeBar + `
      <div class="empty" style="padding:40px 20px">
        <div style="font-size:32px;margin-bottom:10px">🟢</div>
        <b style="font-size:15px;color:#fff">Aucun engin engagé actuellement</b><br>
        <span style="color:var(--mut)">Tous les véhicules (${esc(dNom)}) sont actuellement disponibles en caserne ou en veille radio.</span>
      </div>
    `;
  }

  const cntFire = engaged.filter(u => getResGroup(u) === "fire").length;
  const cntSmur = engaged.filter(u => getResGroup(u) === "smur" && u.t !== "SOS").length;
  const cntAmb = engaged.filter(u => getResGroup(u) === "amb").length;
  const cntSec = engaged.filter(u => getResGroup(u) === "security").length;
  const cntSrv = engaged.filter(u => getResGroup(u) === "services").length;
  const cntSos = engaged.filter(u => u.t === "SOS").length;

  let list = engaged.slice();
  if(!onlyIt && engCategory !== "all"){
    if(engCategory === "sos") list = list.filter(u => u.t === "SOS");
    else if(engCategory === "smur") list = list.filter(u => getResGroup(u) === "smur" && u.t !== "SOS");
    else list = list.filter(u => getResGroup(u) === engCategory);
  }

  // Tri opérationnel : alerte -> en route -> transport -> sur place -> destination -> retour dispo
  const rank = { "A": 1, 3: 2, 7: 3, 4: 4, 8: 5, 1: 6, 2: 7 };
  list.sort((a,b) => (rank[a.status] || 9) - (rank[b.status] || 9));

  let h = onlyIt ? `<div class="intradio-sub">🚒 Suivi des engins engagés (${engaged.length})</div>` : ``;
  if(!onlyIt) h += scopeBar + `
    <div class="eng-top-bar">
      <div>
        <h3 style="margin:0;color:#fff;font-size:15px;font-weight:700;display:flex;align-items:center;gap:8px">
          <span>🚨 Flotte en opération</span>
          <span class="eng-total-badge">${engaged.length} engin(s) engagé(s)</span>
        </h3>
        <small style="color:var(--mut)">Cliquez sur une ligne ou sur « Ouvrir » pour basculer directement sur la fiche d'intervention correspondante.</small>
      </div>
      <div class="eng-filters">
        <button class="btn btn-sm ${engCategory==='all'?'acc':''}" data-engcat="all">Tous (${engaged.length})</button>
        <button class="btn btn-sm ${engCategory==='fire'?'acc':''}" data-engcat="fire">🚒 Pompiers (${cntFire})</button>
        <button class="btn btn-sm ${engCategory==='smur'?'acc':''}" data-engcat="smur">🩺 SMUR / SAMU (${cntSmur})</button>
        <button class="btn btn-sm ${engCategory==='amb'?'acc':''}" data-engcat="amb">🚑 Ambulances (${cntAmb})</button>
        <button class="btn btn-sm ${engCategory==='security'?'acc':''}" data-engcat="security">🚓 FDO (${cntSec})</button>
        <button class="btn btn-sm ${engCategory==='services'?'acc':''}" data-engcat="services">⚡ Réseaux (${cntSrv})</button>
        ${cntSos ? `<button class="btn btn-sm ${engCategory==='sos'?'acc':''}" data-engcat="sos">🩺 SOS (${cntSos})</button>` : ''}
      </div>
    </div>
  `;

  h += `<div class="eng-table-wrap"><table class="eng-table">
    <thead>
      <tr>
        <th style="width:115px">Statut</th>
        <th style="width:210px">Engin / Caserne</th>
        <th>Intervention rattachée (cliquer pour ouvrir)</th>
        <th style="width:230px">Étape / Délais</th>
        <th style="width:140px;text-align:right">Actions</th>
      </tr>
    </thead>
    <tbody>
  `;

  list.forEach(u => {
    const stLabel = typeof sd === "function" ? sd(u) : u.status;
    const stDesc = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, stLabel) : (STL[stLabel] || ""));
    const col = (TYPES[u.t] && TYPES[u.t].c) || "#4aa3ff";
    const rem = typeof remain === "function" ? remain(u) : 0;
    
    // Identification de la mission
    let it = null;
    let secReq = null;
    let enqReq = null;
    let criseReq = null;
    if(u.mission){
      if(u.mission.isEnquete){
        enqReq = (G.enquetes || []).find(e => e.id === u.mission.enqId) || { id: u.mission.enqId, kwLabel: (u.mission.fiche && u.mission.fiche.remarks) || "Enquête judiciaire", commune: (u.mission.fiche && u.mission.fiche.commune) || "", sceneAddr: (u.mission.fiche && u.mission.fiche.address) || "", courtName: u.mission.courtName || "Tribunal Judiciaire" };
      } else if(u.mission.isCrise){
        criseReq = (G.crises || []).find(c => c.id === u.mission.criseId) || { id: u.mission.criseId, title: u.mission.title || "Cellule de Crise", commune: (u.mission.fiche && u.mission.fiche.commune) || "" };
      } else if(u.mission.isSecondary){
        secReq = u.mission.req || (G.secondary && G.secondary.find(s => s.id === u.mission.id));
      } else {
        const mId = u.mission.id || u.mission;
        it = G.ints && G.ints.find(i => i.id === mId);
      }
    }

    // Libellé de phase et détails (temps en minute + seconde et distance dynamique décrémentée)
    let phaseTxt = "";
    if(u.phase === "alert"){
      const distStr = fmtDistRemain(u);
      phaseTxt = `<span style="color:#ffa726">⏳ Alerte en caserne · départ dans <b>${fmtMinSec(rem)}</b>${distStr ? ` (${distStr})` : ''}</span>`;
    } else if(u.phase === "go"){
      const distStr = fmtDistRemain(u) || (u.to ? Math.round(km(u.pos, u.to)) + " km" : "");
      phaseTxt = `<span style="color:#ffd54a">➔ En route · ~<b>${fmtMinSec(rem)}</b>${distStr ? ` (${distStr})` : ''}</span>`;
    } else if(u.phase === "scene"){
      if(u.waitingFor || u.waitingForReinforcement){
        phaseTxt = `<span style="color:#f59e0b;font-weight:700">📍 Sur les lieux (En attente ${esc(u.waitingFor || 'renfort')} ⏳)</span>`;
      } else if(u.medicalized){
        phaseTxt = `<span style="color:#38bdf8;font-weight:700">📍 Sur les lieux (Médicalisation en cours 🩺)</span>`;
      } else {
        phaseTxt = `<span style="color:#ff9d4a">📍 Sur les lieux (Bilan)</span>`;
      }
    } else if(u.phase === "toHosp"){
      const vicSrc = (it && it.victims) || (criseReq && criseReq.victims);
      const vic = vicSrc && vicSrc.find(v => v.id === u.transportVictimId);
      const hObj = (it && it.hospital) || (vic && HOSPITALS.find(h => h.id === (vic.dest || vic.hospitalId)));
      const distStr = fmtDistRemain(u);
      phaseTxt = `<span style="color:#c78bff">🚑 Évacuation ➔ ${hObj ? esc(hObj.n) : "Hôpital"} (~${fmtMinSec(rem)}${distStr ? ` · ${distStr}` : ''})</span>`;
    } else if(u.phase === "atHosp"){
      phaseTxt = `<span style="color:#7fd1ff">🏥 Aux urgences (Transmission)</span>`;
    } else if(u.phase === "toGarage"){
      const distStr = fmtDistRemain(u);
      phaseTxt = `<span style="color:#f59e0b">🚗 Remorquage ➔ ${esc(u.garageDestName || "garage")} (~${fmtMinSec(rem)}${distStr ? ` · ${distStr}` : ''})</span>`;
    } else if(u.phase === "atGarage"){
      phaseTxt = `<span style="color:#fbbf24">🔧 Dépose véhicule au garage</span>`;
    } else if(u.phase === "back"){
      const distStr = fmtDistRemain(u);
      phaseTxt = `<span style="color:#3fbf7f">⮌ Retour dispo radio (~${fmtMinSec(rem)}${distStr ? ` · ${distStr}` : ''})</span>`;
    } else {
      phaseTxt = `<span>${stDesc}</span>`;
    }

    if(typeof unitActivityHtml==="function") phaseTxt = unitActivityHtml(u) || phaseTxt;

    // Rendu colonne Intervention
    let intHtml = "";
    let clickAttr = "";
    if(it){
      const kw = KW_BY_ID[it.fiche?.kw];
      const motCle = kw ? kw.l : "Intervention en cours";
      const comm = [it.fiche?.postalCode, it.fiche?.commune].filter(Boolean).join(" ").trim() || ((typeof DEPT !== "undefined" && DEPT && DEPT.nom) ? DEPT.nom : "Secteur");
      const rawAddr = it.fiche?.address || (typeof composeFrenchAddress === "function" ? composeFrenchAddress(it.fiche?.streetNum, it.fiche?.streetName) : "");
      const fl = it.fiche?.floor ? ` (${it.fiche.floor})` : "";
      const addr = rawAddr ? ` · ${rawAddr}${fl}` : fl;
      const isCur = cur === it.id;
      clickAttr = `data-open-int="${it.id}"`;
      const nAct = intActions(it);
      const unreadBadge = nAct > 0 ? `<span class="badge-eng-unread" title="${intActionsTitle(nAct)}">${nAct}</span>` : '';
      intHtml = `
        <div class="eng-int-cell ${isCur ? 'active-cur' : ''}">
          <div class="eic-top">
            <span class="eic-badge">#${it.id}</span>
            <b class="eic-commune">${esc(comm)}</b>
            <span class="eic-addr">${esc(addr)}</span>
            ${unreadBadge}
          </div>
          <div class="eic-mot">${esc(motCle)}</div>
        </div>
      `;
    } else if(enqReq){
      clickAttr = `data-open-enq="${esc(enqReq.id)}"`;
      const mAct = u.mission && u.mission.enqAct ? u.mission.enqAct : "enquete";
      const actMap = {
        interpellation: "Interpellation",
        interrogatoire: "Interrogatoire GAV",
        perquisition: "Perquisition",
        pts: "Relevés PTS",
        tribunal_pickup: "Prise en charge GAV -> Tribunal",
        tribunal_escort: "Escorte Tribunal",
        prison_pickup: "Prise en charge Tribunal -> Prison",
        prison_escort: "Transfèrement Prison",
        prison_inter_pickup: "Prise en charge Transfert Prison",
        prison_inter_transfer: "Transfert Inter-Prison",
        prison_riot: "Intervention Émeute Pénitentiaire"
      };
      const baseActLbl = actMap[mAct] || "Enquête judiciaire";
      const isEnqBack = !!(u.phase === "back" || (u.mission && u.mission.enqDone));
      const actLbl = isEnqBack ? `✅ Terminée · ${baseActLbl}` : baseActLbl;
      const destTxt = mAct === "prison_escort"
        ? (enqReq.prisonName || (u.mission && u.mission.prisonName) || "Établissement pénitentiaire")
        : ((mAct === "tribunal_escort" || mAct === "prison_pickup") ? (enqReq.courtName || "Tribunal") : (enqReq.sceneAddr || enqReq.commune || ""));
      const subTxt = isEnqBack
        ? `Retour ${u.st || "caserne"}${destTxt ? ` (depuis ${destTxt})` : ""}`
        : `${enqReq.kwLabel || "Enquête judiciaire"} · ${destTxt}`;
      intHtml = `
        <div class="eng-int-cell sec">
          <div class="eic-top">
            <span class="sec-badge badge-enq">⚖️ ${esc(enqReq.id)}</span>
            <b class="eic-commune">${esc(actLbl)}</b>
          </div>
          <div class="eic-mot">${esc(subTxt)}</div>
        </div>
      `;
    } else if(criseReq){
      clickAttr = `data-open-crise="${esc(criseReq.id)}"`;
      intHtml = `
        <div class="eng-int-cell sec">
          <div class="eic-top">
            <span class="sec-badge" style="background:#581c87;color:#f3e8ff;border:1px solid #a855f7">🏛️ ${esc(criseReq.id)}</span>
            <b class="eic-commune">${esc(criseReq.title || "Cellule de Crise")}</b>
          </div>
          <div class="eic-mot">${esc(u.mission.slotLabel || criseReq.commune || "")}</div>
        </div>
      `;
    } else if(secReq){
      clickAttr = `data-open-sec="${secReq.id}"`;
      intHtml = `
        <div class="eng-int-cell sec">
          <div class="eic-top">
            <span class="sec-badge badge-amb">${esc(secReq.badge || "Transport")}</span>
            <b class="eic-commune">${esc(secReq.title)}</b>
          </div>
          <div class="eic-mot">${esc(secReq.patient)} (${esc(secReq.orig)} ➔ ${esc(secReq.dest)})</div>
        </div>
      `;
    } else {
      intHtml = `<span style="color:var(--mut)">Veille radio / Patrouille</span>`;
    }

    h += `
      <tr class="eng-row" ${clickAttr} title="Cliquer pour afficher cette intervention">
        <td>
          <span class="st s${stLabel}">${stLabel}</span>
          <span class="eng-st-desc">${stDesc}</span>
        </td>
        <td>
          <div class="eng-unit-info">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              ${typeof vehChip==="function"?vehChip(u):`<span class="tb" style="background:${col}">${u.t}</span>`}
              <b style="color:#fff" data-veh-tip="${u.t}">${esc(u.name)}</b>
              ${typeof renderUnitEnergyHtml === "function" ? renderUnitEnergyHtml(u) : ""}
              ${u.brokenDown ? `<span class="as-broken-pill">🔧 PANNE</span>` : ""}
            </div>
            <small style="color:var(--mut)">${esc(u.st || "")}</small>
          </div>
        </td>
        <td>${intHtml}</td>
        <td>${phaseTxt}</td>
        <td style="text-align:right">
          <div class="eng-actions-cell">
            ${u.brokenDown ? `<button class="btn btn-sm acc" data-as-repair-unit="${u.id}" title="Envoyer VAT / rATELIER / DEP réparer cet engin">🔧 Dépanner</button>` : ""}
            <button class="btn btn-sm btn-radio-call" data-radio-call="${u.id}" title="Contacter cet engin par radio">📻 Radio</button>
            ${it ? `<button class="btn btn-sm acc" data-open-int="${it.id}" title="Ouvrir la fiche de cette intervention">📂 Ouvrir</button>` : ''}
            ${criseReq ? `<button class="btn btn-sm acc-crise" data-open-crise="${esc(criseReq.id)}" title="Ouvrir la fiche catastrophe">🏛️ Fiche</button>` : ''}
            ${enqReq ? `<button class="btn btn-sm acc" data-open-enq="${esc(enqReq.id)}" title="Voir dans l'onglet Enquêtes">⚖️ Voir</button>` : ''}
            ${secReq ? `<button class="btn btn-sm" data-open-sec="${secReq.id}" title="Voir dans l'onglet Transports">📂 Voir</button>` : ''}
            <button class="btn btn-sm ${focus&&focus.t==='u'&&focus.id===u.id?'follow':''}" data-follow="${u.id}" title="Centrer et zoomer sur le véhicule sur la carte">
              ${focus&&focus.t==='u'&&focus.id===u.id?'🎯 Suivi actif':'🗺️ Suivre'}
            </button>
            ${(() => {
              const holdWhy = (typeof getSceneHoldReason === "function") ? getSceneHoldReason(u.mission, u, { forRecall: true }) : "";
              const isAdmin = typeof isCurrentUserAdmin === "function" ? isCurrentUserAdmin() : false;
              const adminBtn = isAdmin ? `<button class="btn btn-sm acc-green" data-admin-free-unit="${u.id}" title="Admin : Terminer la mission de ce véhicule sans aucune pénalité">✅ Fin mission</button>` : "";
              return adminBtn + `<button class="btn btn-sm btn-cancel-eng" data-cancel-eng="${u.id}" title="${holdWhy ? esc("Maintenu sur place : " + holdWhy) : "Annuler l'engagement (rappel caserne immédiat)"}"${holdWhy ? ' style="opacity:0.65"' : ""}>${holdWhy ? "🛡️ Maintenu" : "↩ Annuler"}</button>`;
            })()}
          </div>
        </td>
      </tr>
      ${!onlyIt && u.talk && u.talk.expertAction && typeof renderExpertActionCard === "function" ? `
        <tr class="eng-expert-row"><td colspan="5">${renderExpertActionCard(u, { compact: true, inRadio: true })}</td></tr>
      ` : ""}
    `;
  });

  h += `</tbody></table></div>`;
  return h;
}

function openAdminUnitsTab(){
  openPaneModal("admin_units");
}
window.openAdminUnitsTab = openAdminUnitsTab;

function adminUnitsPane(){
  if(!G || !Array.isArray(G.units)) return '<div class="empty">Flotte non disponible.</div>';
  const allOut = G.units.filter(u => u && (u.mission || u.status !== 2 || u.phase || u.talk || u.hold));
  const stuckOnly = allOut.filter(u => typeof isUnitStuckOrWaiting === "function" ? isUnitStuckOrWaiting(u) : !!(u.talk || u.hold || u.waitingForReinforcement));
  const list = adminUnitsFilter === "stuck" ? stuckOnly : allOut;

  let h = `
    <div style="background:linear-gradient(90deg,#0f2544,#16325b);border:1.5px solid #3b82f6;border-radius:8px;padding:12px 14px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div>
        <h3 style="margin:0 0 4px 0;color:#fff;font-size:15px;display:flex;align-items:center;gap:8px">
          <span>🔧 Gestion Admin des Véhicules Bloqués / En Mission</span>
          <span style="background:#16a34a;color:#fff;font-size:11px;padding:2px 8px;border-radius:10px;font-weight:700">✓ 0 PÉNALITÉ POUR LE JOUEUR</span>
        </h3>
        <div style="font-size:12px;color:#bfdbfe;line-height:1.4">
          Mettre fin à la mission d'un véhicule depuis cet onglet <b>ne retire aucun point ni aucun euro (€)</b>, ne rompt pas la série sans-faute et <b>conserve le véhicule comptabilisé sur l'intervention</b> afin que le joueur reçoive 100 % de son score et de sa prime à la clôture.
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-sm acc-green" data-admin-free-all="stuck" ${stuckOnly.length ? "" : "disabled"} title="Terminer la mission de tous les véhicules en attente ou bloqués (retour caserne Statut 1 sans pénalité)">
          ✅ Débloquer les véhicules en attente (${stuckOnly.length})
        </button>
        <button type="button" class="btn btn-sm acc" data-admin-instant-all="stuck" ${stuckOnly.length ? "" : "disabled"} title="Remettre immédiatement en caserne (Statut 2) tous les véhicules en attente ou bloqués">
          ⚡ Remise caserne Statut 2 (${stuckOnly.length})
        </button>
        <button type="button" class="btn btn-sm" data-admin-free-all="all" ${allOut.length ? "" : "disabled"} style="background:#1e3a8a;border-color:#60a5fa;color:#fff" title="Terminer la mission de tous les véhicules actuellement hors caserne (sans pénalité)">
          🏠 Fin de mission pour toute la flotte engagée (${allOut.length})
        </button>
      </div>
    </div>

    <div style="background:linear-gradient(90deg,#3b0d14,#451a03);border:1.5px solid #f97316;border-radius:8px;padding:10px 14px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div>
        <h4 style="margin:0 0 3px 0;color:#fed7aa;font-size:13.5px;display:flex;align-items:center;gap:6px">
          <span>🧪</span> Réinitialisation Admin (Score, XP, Argent &amp; Véhicules achetés)
        </h4>
        <div style="font-size:11.5px;color:#fdba74;line-height:1.35">
          Remet à zéro le score, l'XP/grade/médailles, les interventions traitées, le budget (25 000 €), les véhicules achetés, le Pass et le Mode Histoire pour repartir de 0 lors de vos tests.
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-sm" data-admin-reset-self="1" style="background:#7c2d12;border-color:#fb923c;color:#fff" title="Remet votre profil Admin à 0 (Score 0, XP 0, Budget 25 000 €, 0 véhicule acheté, Pass &amp; Histoire remis à zéro)">
          🧹 Réinitialiser mon profil test (0 · 25 000 € · 0 achat)
        </button>
        <button type="button" class="btn btn-sm red" data-admin-reset-all="1" title="Remet à 0 l'expérience, le score, le budget (25 000 €) et tous les achats de TOUS les joueurs">
          🧨 Réinitialiser TOUS les joueurs
        </button>
      </div>
    </div>

    <div class="eng-top-bar" style="margin-bottom:10px">
      <div class="eng-filters">
        <button type="button" class="btn btn-sm ${adminUnitsFilter==='all'?'acc':''}" data-admin-filter="all">🚒 Tous les véhicules hors caserne (${allOut.length})</button>
        <button type="button" class="btn btn-sm ${adminUnitsFilter==='stuck'?'acc':''}" data-admin-filter="stuck">⚠️ En attente d'ordre / Bloqués (${stuckOnly.length})</button>
      </div>
    </div>
  `;

  if(!list.length){
    return h + `
      <div class="empty" style="padding:36px 20px">
        <div style="font-size:32px;margin-bottom:8px">🟢</div>
        <b style="font-size:15px;color:#fff">${adminUnitsFilter === "stuck" ? "Aucun véhicule bloqué ou en attente d'ordre" : "Tous les véhicules sont disponibles en caserne (Statut 2)"}</b><br>
        <span style="color:var(--mut)">Si un véhicule reste coincé sur une intervention, il apparaîtra ici pour vous permettre de terminer sa mission en 1 clic sans pénalité.</span>
      </div>
    `;
  }

  h += `<div class="eng-table-wrap"><table class="eng-table">
    <thead>
      <tr>
        <th style="width:105px">Statut</th>
        <th style="width:210px">Véhicule / Caserne</th>
        <th>Intervention rattachée</th>
        <th style="width:260px">Diagnostic / État</th>
        <th style="width:265px;text-align:right">Actions Admin (Sans pénalité)</th>
      </tr>
    </thead>
    <tbody>
  `;

  list.forEach(u => {
    const stLabel = typeof sd === "function" ? sd(u) : u.status;
    const stDesc = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, stLabel) : (STL[stLabel] || ""));
    const col = (TYPES[u.t] && TYPES[u.t].c) || "#4aa3ff";
    const diag = (typeof getUnitBlockDiagnosis === "function") ? getUnitBlockDiagnosis(u) : ("Statut " + stLabel);
    const isStuck = (typeof isUnitStuckOrWaiting === "function") ? isUnitStuckOrWaiting(u) : !!(u.talk || u.hold);

    let it = null;
    let mHtml = `<span style="color:var(--mut)">Hors intervention / Retour caserne</span>`;
    if (u.mission) {
      if (u.mission.isEnquete) {
        mHtml = `<span class="sec-badge badge-enq">⚖️ Enquête ${esc(u.mission.enqId || "")}</span>`;
      } else if (u.mission.isCrise) {
        mHtml = `<span class="sec-badge" style="background:#581c87;color:#f3e8ff;border:1px solid #a855f7">🏛️ Crise ${esc(u.mission.criseId || "")}</span>`;
      } else if (u.mission.isSecondary) {
        mHtml = `<span class="sec-badge badge-amb">🚑 Transport secondaire</span>`;
      } else {
        const mId = u.mission.id || u.mission;
        it = (G.ints || []).find(i => i.id === mId) || u.mission;
        if (it && it.id) {
          const kw = KW_BY_ID[it.fiche?.kw] || it.truth;
          const mot = kw ? kw.l : "Intervention";
          const comm = it.fiche?.commune || "";
          mHtml = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
              <div>
                <b style="color:#60a5fa">#${it.id}</b> · <b>${esc(comm)}</b><br>
                <small style="color:var(--mut)">${esc(mot)}</small>
              </div>
              <div style="display:flex;gap:4px">
                <button type="button" class="btn btn-sm acc" data-open-int="${it.id}" title="Ouvrir la fiche #${it.id}">📂 Fiche</button>
                ${!it.closed ? `<button type="button" class="btn btn-sm" data-admin-close-int="${it.id}" style="background:#065f46;border-color:#10b981;color:#fff" title="Terminer tous les véhicules de cette intervention et la clôturer avec 100 % des points et €">🏁 Clôturer #${String(it.id).slice(-4)}</button>` : ""}
              </div>
            </div>
          `;
        }
      }
    }

    h += `
      <tr class="eng-row" style="${isStuck ? "background:rgba(245,158,11,0.08)" : ""}">
        <td>
          <span class="st s${stLabel}">${stLabel}</span>
          <span class="eng-st-desc">${esc(stDesc)}</span>
        </td>
        <td>
          <div class="eng-unit-info">
            <div style="display:flex;align-items:center;gap:6px">
              ${typeof vehChip==="function"?vehChip(u):`<span class="tb" style="background:${col}">${esc(u.t)}</span>`}
              <b style="color:#fff">${esc(u.name)}</b>
            </div>
            <small style="color:var(--mut)">${esc(u.st || "")}</small>
          </div>
        </td>
        <td>${mHtml}</td>
        <td>
          <span style="color:${isStuck ? "#fbbf24" : "#93c5fd"};font-weight:${isStuck ? "700" : "500"};font-size:12px">${esc(diag)}</span>
        </td>
        <td style="text-align:right">
          <div class="eng-actions-cell" style="justify-content:flex-end">
            <button type="button" class="btn btn-sm acc-green" data-admin-free-unit="${u.id}" title="Mettre fin à la mission et faire rentrer le véhicule en caserne (Statut 1 · 0 pénalité)">
              ✅ Fin mission · Retour
            </button>
            <button type="button" class="btn btn-sm acc" data-admin-instant-unit="${u.id}" title="Terminer la mission et remettre immédiatement le véhicule disponible en caserne (Statut 2 · 0 pénalité)">
              ⚡ Dispo immédiat (St. 2)
            </button>
          </div>
        </td>
      </tr>
    `;
  });

  h += `</tbody></table></div>`;
  return h;
}
window.adminUnitsPane = adminUnitsPane;

function secPane(){
  if (!G.secondary) G.secondary = [];
  const list = G.secondary;
  const pending = list.filter(s => s.status === "pending" || s.status === "partial");
  const purePending = list.filter(s => s.status === "pending");
  const inProgress = list.filter(s => s.status === "assigned");
  const done = list.filter(s => s.status === "done");
  const secExpertUnits = (G.units || []).filter(u => u.mission && u.mission.isSecondary && u.talk && u.talk.expertAction);
  const secExpertBanner = secExpertUnits.length && typeof renderExpertActionCard === "function"
    ? `<div class="expert-actions-box" style="margin-bottom:12px"><div class="eab-head"><span>🎓 <b>Transports / SOS en attente d'ordre (${secExpertUnits.length})</b></span><small>${(typeof isSemiMode === "function" && isSemiMode()) ? "Mode Semi-Auto" : "Mode Expert"}</small></div>${secExpertUnits.map(u => renderExpertActionCard(u, {})).join("")}</div>`
    : "";

  let h = secExpertBanner + `
    <div class="sec-top-bar">
      <div>
        <h3 style="margin:0;color:#fff;font-size:16px;font-weight:700">Missions programmées & SOS Médecins (Hors régulation 18/15)</h3>
        <small style="color:var(--mut)">Transferts inter-hospitaliers, sorties d'établissements et consultations SOS Médecins</small>
      </div>
      <div class="sec-top-actions">
        <div style="display:flex;align-items:center;gap:6px;background:#0d1c2e;padding:3px 8px;border-radius:6px;border:1px solid var(--line);font-size:11px">
          <label style="color:var(--mut);margin:0;font-weight:600">Fréquence :</label>
          <select id="quickSecFreq" style="background:#13263d;color:#fff;border:1px solid var(--line);border-radius:4px;padding:2px 6px;font-size:11px">
            <option value="0" ${(!SET.coordTransport || SET.secMaxPending === 0) ? 'selected' : ''}>Désactivé (0)</option>
            <option value="rare" ${(SET.coordTransport && SET.secIntervalMin >= 40 && SET.secMaxPending === 1) ? 'selected' : ''}>Très rare (~45 min)</option>
            <option value="normal" ${(SET.coordTransport && SET.secIntervalMin >= 20 && SET.secIntervalMin < 40 && SET.secMaxPending <= 1) ? 'selected' : ''}>Normal (~25 min)</option>
            <option value="freq" ${(SET.coordTransport && SET.secIntervalMin < 20) ? 'selected' : ''}>Fréquent (~10 min)</option>
          </select>
        </div>
        <button class="btn btn-secondary" id="btnSettingsSec" title="Ajuster la fréquence et les types de transports dans les paramètres">⚙ Paramètres</button>
        ${purePending.length ? `
          <button class="btn btn-secondary red" data-dismiss-all-sec="1" title="Refuser et purger toutes les demandes en attente">
            🗑️ Tout refuser (${purePending.length})
          </button>` : ''}
        ${pending.length ? `
          <button class="btn-dispatch-all-auto" data-dispatch-all-sec="1" title="Déclencher immédiatement pour toutes les demandes en attente les moyens adaptés les plus proches">
            ⚡ TOUT ENGAGER PAR DISTANCE (${pending.length})
          </button>
        ` : ''}
        <div class="sec-spawn-btns">
          <button class="btn btn-secondary" data-spawn-sec="transfert">➕ Transfert CH</button>
          <button class="btn btn-secondary" data-spawn-sec="ehpad">➕ Sortie EHPAD</button>
          <button class="btn btn-secondary" data-spawn-sec="sos" style="border-color:#10b981;color:#10b981">🩺 Visite SOS</button>
        </div>
      </div>
    </div>
  `;

  if (!list.length) {
    h += `<div class="empty">Aucune mission hors régulation en attente.<br>Cliquez sur l'un des boutons ci-dessus pour simuler une demande de transfert ou consultation SOS Médecins.</div>`;
    return h;
  }

  // Demandes en attente de déclenchement ou à compléter
  if (pending.length) {
    h += `<div class="sec-section-title">Demandes en attente d'engagement / complément (${pending.length})</div>`;
    h += `<div class="sec-grid">` + pending.map(s => {
      const isSos = s.unitReq === "SOS" || s.type === "sos";
      const needsMed = typeof secReqNeedsMedical === "function" ? secReqNeedsMedical(s) : (s.unitReq === "SMUR" || s.type === "transfert_rea" || !!s.isRmedTransfer);
      const isHomeReturn = !!(s.isHospDischargeReturn || s.type === "retour_domicile");
      const rd = typeof getSecReadiness === "function" ? getSecReadiness(s) : null;
      const plan = typeof getBestSecondaryPlan === "function" ? getBestSecondaryPlan(s) : null;

      const candUnits = G.units
        .filter(u => {
          if (!unitFree(u)) return false;
          if (isSos) return u.t === "SOS" || (u.t === "VL" && u.st && u.st.includes("SOS"));
          if (isHomeReturn || s.type === "sortie") {
            return ["VSL", "AMB", "ASSU", "VPSP", "VSAV", "VSAVHR"].includes(u.t);
          }
          if (needsMed) {
            const isAuto = typeof isSecAutonomousMed === "function" && isSecAutonomousMed(u);
            const isTrans = typeof isSecTransportVector === "function" && isSecTransportVector(u) && !isAuto;
            const isMed = typeof isSecMedicalEscort === "function" && isSecMedicalEscort(u);
            if (rd && rd.units.length > 0) {
              if (rd.missingMedical) return isMed || isAuto;
              if (rd.missingTransport) return isTrans || isAuto;
              return false;
            }
            return isAuto || isTrans || isMed;
          }
          return (typeof isSecTransportVector === "function" && isSecTransportVector(u)) && !(typeof isSecMedicalEscort === "function" && isSecMedicalEscort(u));
        })
        .map(u => ({ u, d: Math.round(km(u.pos, s.origPos)) }))
        .sort((a,b) => a.d - b.d);

      let cardTheme = "card-amb";
      let badgeTheme = "badge-amb";
      if (isSos) { cardTheme = "card-sos"; badgeTheme = "badge-sos"; }
      else if (s.badge && (s.badge.includes("PÉDIATRIE") || s.badge.includes("Pédiatrie"))) { cardTheme = "card-pedia"; badgeTheme = "badge-pedia"; }
      else if (s.type === "ehpad" || s.status === "partial") { cardTheme = "card-ehpad"; badgeTheme = "badge-ehpad"; }

      const roleTag = u => {
        if (typeof isSecAutonomousMed === "function" && isSecAutonomousMed(u)) return " [Autonome]";
        if (typeof isSecMedicalEscort === "function" && isSecMedicalEscort(u)) return " [Accompagnement SMUR]";
        if (u.t === "VSL") return " [Assis VSL]";
        return " [Transport]";
      };

      return `
        <div class="sec-card ${cardTheme} ${s.status === "partial" ? "partial" : ""}">
          <div class="sec-card-top">
            <span class="sec-badge ${badgeTheme}">${esc(s.badge)}${s.status === "partial" ? " · Moyen manquant" : ""}</span>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="sec-id">#${s.id}</span>
              ${s.status === "pending" ? `<button class="btn-sec-dismiss" data-dismiss-sec="${s.id}" title="Refuser cette demande et la retirer de la file">✖ Refuser</button>` : ""}
            </div>
          </div>
          <h4 class="sec-title">${esc(s.title)}</h4>
          <div class="sec-patient"><span class="sec-label">Patient :</span> <b>${esc(s.patient)}</b></div>
          ${s.condition ? `<div class="sec-cond"><span class="sec-label">Motif :</span> <i>${esc(s.condition)}</i></div>` : ""}
          <div class="sec-route-box">
            <div class="srb-point">
              <span class="srb-dot orig"></span>
              <div class="srb-text"><small>DÉPART</small><b>${esc(s.orig)}</b></div>
            </div>
            <div class="srb-arrow">➔</div>
            <div class="srb-point">
              <span class="srb-dot dest"></span>
              <div class="srb-text"><small>ARRIVÉE</small><b>${esc(s.dest)}</b></div>
            </div>
          </div>

          ${s.status === "partial" && typeof renderSecTransferProgressHtml === "function"
            ? renderSecTransferProgressHtml(s, { hideActions: true })
            : ""}

          <div class="sec-dispatch-box">
            ${plan && plan.units && plan.units.length ? `
              <div class="sec-best-bar">
                <div class="sbb-info">
                  <span class="sbb-icon">${isSos ? '🩺' : (isHomeReturn ? '🚐' : '🚑')}</span>
                  <div class="sbb-text">
                    <div class="sbb-name" data-veh-tip="${plan.units[0].t}" style="cursor:help">${typeof vehSVG==="function"?vehSVG(plan.units[0].t,{w:34})+" ":""}${esc(plan.label || plan.units.map(x => x.name).join(" + "))}</div>
                    <small class="sbb-st">${plan.units.length > 1 ? "Binôme complet AMB/VSAV + SMUR" : esc(plan.units[0].st)} · <b class="sbb-dist">${Math.round(plan.d || 0)} km</b> (${plan.mode === "autonomous" ? "Autonome SMUR" : (plan.mode === "partial_transport" ? "Transport dispo (SMUR à compléter)" : (plan.mode === "partial_smur" ? "SMUR dispo (AMB/VSAV à compléter)" : (s.status === "partial" ? "Complément requis" : "Le + proche")))})</small>
                  </div>
                </div>
                <button class="btn-auto-dispatch" data-dispatch-sec-auto="${s.id}" title="${plan.units.length > 1 ? "Engager simultanément le binôme transport + SMUR" : (plan.partial ? "Pré-engager ce moyen puis compléter dès qu'un second véhicule est libre" : "Engager immédiatement le moyen le plus proche")}">
                  ⚡ ${plan.partial ? "PRÉ-ENGAGER (partiel)" : (s.status === "partial" ? "COMPLÉTER" : "ENGAGER")}
                </button>
              </div>
              ${candUnits.length > 0 ? `
                <details class="sec-alt-toggle">
                  <summary>Choisir manuellement (${candUnits.length} moyen(s) compatible(s)) ▾</summary>
                  <div class="sec-alt-list">
                    ${candUnits.slice(0, 10).map(x => `
                      <div class="sec-alt-item">
                        <span data-veh-tip="${x.u.t}">${typeof vehSVG==="function"?vehSVG(x.u.t,{w:28})+" ":""}${esc(x.u.name)}<small>${roleTag(x.u)} · ${esc(x.u.st)}</small> · <b>${x.d} km</b></span>
                        <button class="btn btn-sm" data-dispatch-sec="${s.id}" data-uid="${x.u.id}">Engager</button>
                      </div>
                    `).join("")}
                  </div>
                </details>
              ` : ''}
            ` : `
              <div class="sec-no-unit">⚠ ${needsMed ? "Aucun équipage complet disponible (UMH/AR autonome, ou AMB/VSAV + SMUR requis)" : (isSos ? "Aucun engin SOS Médecin disponible" : "Aucun moyen de transport disponible")}</div>
            `}
          </div>
        </div>
      `;
    }).join("") + `</div>`;
  }

  // Missions en cours
  if (inProgress.length) {
    h += `<div class="sec-section-title" style="margin-top:20px">Missions en cours de réalisation (${inProgress.length})</div>`;
    h += `<div class="sec-grid">` + inProgress.map(s => `
      <div class="sec-card in-progress">
        <div class="sec-card-top">
          <span class="sec-badge progress">${esc(s.badge || "En cours")}</span>
          <span class="sec-id">#${s.id}</span>
        </div>
        <h4 class="sec-title">${esc(s.title)}</h4>
        <div class="sec-patient"><span class="sec-label">Patient :</span> <b>${esc(s.patient)}</b></div>
        <div class="sec-route-box">
          <div class="srb-point"><small>DÉPART</small><b>${esc(s.orig)}</b></div>
          <div class="srb-arrow">➔</div>
          <div class="srb-point"><small>ARRIVÉE</small><b>${esc(s.dest)}</b></div>
        </div>
        ${typeof renderSecTransferProgressHtml === "function"
          ? renderSecTransferProgressHtml(s, { hideActions: true })
          : `<div class="sec-assigned">🚑 <b>${esc(s.assignedUnit)}</b> en mission</div>`}
      </div>
    `).join("") + `</div>`;
  }

  // Dernières missions terminées
  if (done.length) {
    h += `<div class="sec-section-title" style="margin-top:20px">Dernières missions finalisées (${done.length})</div>`;
    h += `<div class="sec-grid done">` + done.slice(0, 6).map(s => `
      <div class="sec-card done">
        <div class="sec-card-top"><span class="sec-badge done">✔ Terminée</span><span class="sec-id">#${s.id}</span></div>
        <div style="font-weight:700;font-size:12px;color:#fff">${esc(s.title)}</div>
        <div style="font-size:11px;color:var(--mut)">${esc(s.patient)} · Effectué par ${esc(s.completedBy || s.assignedUnit || "Secours")}</div>
      </div>
    `).join("") + `</div>`;
  }

  return h;
}

let focus=null;
function drawTop(){
  if($("#sScore")) $("#sScore").textContent=G.score;
  if($("#sDone")) $("#sDone").textContent=G.handled;
  if($("#sMiss")) $("#sMiss").textContent=G.missed;
  if($("#sClock")) {
    const isP = (typeof simPaused !== "undefined" && simPaused);
    const isCallsP = (typeof callsPaused !== "undefined" && callsPaused);
    const clk = new Date().toTimeString().slice(0,5);
    $("#sClock").innerHTML = isP
      ? `${clk} <span class="clock-paused">⏸ PAUSE</span>`
      : (isCallsP ? `${clk} <span class="calls-paused-badge">📵 APPELS PAUSE</span>` : clk);
  }
  const p=$("#pAI");
  if(p){
    if(typeof isAIFallbackActive === "function" && isAIFallbackActive()){
      const rem = (typeof getAIFallbackRemainingSec === "function") ? getAIFallbackRemainingSec() : 60;
      p.textContent = `scripté (retry IA dans ${rem}s)`;
      p.className = "pill loc";
    } else {
      p.textContent=typeof aiOn==="function"&&aiOn()?"appelant IA":"appelant scripté";
      p.className="pill "+(typeof aiOn==="function"&&aiOn()?"ai":"loc");
    }
  }
  const pU=$("#pUserTop");
  if(pU)pU.textContent="👤 "+getCurrentUser();
  if(typeof window!=="undefined" && window.R14Rewards && typeof window.R14Rewards.drawRewardHUD==="function") window.R14Rewards.drawRewardHUD();
  if(typeof updatePauseUI === "function") updatePauseUI();
  if(typeof updateAiPill === "function") updateAiPill();
  if(typeof updateMoneyHud === "function") updateMoneyHud();
}

function updatePauseUI(){
  const isP = (typeof simPaused !== "undefined" && simPaused);
  const bPause = $("#bPause");
  if(bPause){
    if(isP){
      bPause.innerHTML = "▶ Reprendre";
      bPause.className = "btn btn-pause paused";
      bPause.title = "La simulation est en pause. Cliquez pour reprendre (ou touche Espace).";
    } else {
      bPause.innerHTML = "⏸ Pause";
      bPause.className = "btn btn-pause";
      bPause.title = "Mettre la simulation en pause (ou touche Espace)";
    }
  }
  const spd = $("#pSpd");
  if(spd){
    if(isP) spd.classList.add("paused");
    else spd.classList.remove("paused");
  }
  const isCallsP = (typeof callsPaused !== "undefined" && callsPaused);
  const bPauseCalls = $("#bPauseCalls");
  if(bPauseCalls){
    if(isCallsP){
      bPauseCalls.innerHTML = "📞 Reprendre appels";
      bPauseCalls.className = "btn btn-pause-calls paused";
      bPauseCalls.title = "Les nouveaux appels sont suspendus (le reste du jeu continue). Cliquez pour reprendre les appels.";
    } else {
      bPauseCalls.innerHTML = "📵 Pause appels";
      bPauseCalls.className = "btn btn-pause-calls";
      bPauseCalls.title = "Suspendre uniquement les nouveaux appels sans mettre le jeu en pause (Tests Admin)";
    }
  }
  const bAdminUnitsTop = $("#bAdminUnitsTop");
  if(bAdminUnitsTop && typeof G !== "undefined" && Array.isArray(G.units)){
    const nStuck = G.units.filter(u => typeof isUnitStuckOrWaiting === "function" ? isUnitStuckOrWaiting(u) : !!(u && (u.talk || u.hold))).length;
    const nOut = G.units.filter(u => u && (u.mission || u.status !== 2 || u.phase)).length;
    bAdminUnitsTop.innerHTML = nStuck > 0
      ? `🔧 Véhicules bloqués <span style="background:#f59e0b;color:#000;border-radius:8px;padding:0 5px;font-size:10px;margin-left:4px">${nStuck}</span>`
      : `🔧 Véhicules bloqués${nOut > 0 ? ` (${nOut})` : ""}`;
    bAdminUnitsTop.style.borderColor = nStuck > 0 ? "#f59e0b" : "#3b82f6";
  }
}
window.updatePauseUI = updatePauseUI;

function draw(opts){
  safeCall(drawTop,"drawTop");
  safeCall(drawCalls,"drawCalls");
  safeCall(syncWorkModalState,"syncWorkModalState");
  safeCall(drawTabs,"drawTabs");
  safeCall(()=>drawPane(opts),"drawPane");
  safeCall(drawCallPanel,"drawCallPanel");
  safeCall(drawAsk,"drawAsk");
  if(!opts || !opts.skipMap) safeCall(drawMap,"drawMap");
  if(typeof refreshMapInspector === "function") safeCall(refreshMapInspector,"refreshMapInspector");
  if(typeof refreshSessionTutorialUi === "function") safeCall(refreshSessionTutorialUi,"refreshSessionTutorialUi");
}
function sync(){
  safeCall(drawFiche,"drawFiche");
  draw();
}

// Gestion des clics sur la console et les panneaux
document.addEventListener("click",e=>{
  if(e.target && typeof e.target.closest === "function" && e.target.closest(".icu-pill")) return;
  const t=e.target.closest("[data-call],[data-reject],[data-int],[data-tab],[data-tabs-more],[data-q],[data-eng],[data-hang],[data-hang-secours],[data-recall-call],[data-follow],[data-focus],[data-full],[data-prop],[data-talk],[data-ins],[data-send-radio],[data-dest],[data-victim-dest],[data-register-discovered-victim],[data-rescat],[data-res-clear],[data-res-clear-int],[data-add-victim],[data-del-vid],[data-dispatch-sec],[data-dispatch-sec-auto],[data-dispatch-all-sec],[data-dismiss-sec],[data-dismiss-all-sec],[data-auto-int],[data-remove-prop],[data-swap-prop],[data-reset-prop],[data-spawn-sec],[data-engcat],[data-intscat],[data-open-int],[data-open-int-eng],[data-open-sec],[data-open-enq],[data-enq-launch],[data-enq-act],[data-enq-req],[data-enq-parquet],[data-enq-tribunal],[data-enq-prison],[data-enq-subtab],[data-enq-dismiss],[data-enq-spawn],[data-enq-focus-pos],[data-open-crise],[data-open-crise-tab],[data-open-crise-res],[data-crise-launch],[data-crise-toggle-auto],[data-crise-open-settings],[data-crise-preset],[data-crise-eng],[data-crise-auto],[data-crise-auto-prop],[data-crise-eng-slot],[data-crise-eng-unit],[data-crise-swap-prop],[data-crise-remove-prop],[data-crise-reset-prop],[data-crise-res-filter],[data-crise-dispatch-pma],[data-crise-dispatch-trans],[data-crise-inv],[data-crise-next],[data-crise-dismiss],[data-crise-focus],[data-crise-video],[data-crise-plan-blanc],[data-crise-orient-all],[data-crise-evac-batch],[data-crise-evac-v],[data-crise-dcd-evac],[data-crise-dcd-batch],[data-crise-vdest],[data-crise-vfilter],[data-crise-quick-msg],[data-send-crise-radio],[data-close-crise-view],[data-locate-int],[data-open-fiche],[data-cancel-eng],[data-admin-free-unit],[data-admin-instant-unit],[data-admin-free-all],[data-admin-instant-all],[data-admin-close-int],[data-admin-filter],[data-admin-reset-self],[data-admin-reset-all],[data-admin-reset-user],[data-radio-call],[data-assign-hosp],[data-expert-act],[data-expert-batch],[data-expert-hosps],[data-expert-reprompt],[data-apply-suggested-pzc],[data-set-prio],[data-commune-mode],[data-shop-sub],[data-shop-cat],[data-shop-clear-st],[data-shop-buy],[data-shop-reassign],[data-shop-sell],[data-shop-open-st],[data-prison-expand],[data-prison-reclass],[data-prison-transfer],[data-prison-riot-go],[data-prison-open-mgr],[data-buy-hosp-bed],[data-hosp-plan-blanc],[data-dept-plan-blanc],[data-sga-dispatch],[data-as-dispatch-cmd],[data-as-clear-hostile],[data-as-repair-unit],[data-open-as-hub],[data-mutate-hosp-patient],[data-transfer-hosp-patient],[data-discharge-hosp-patient],[data-hosp-ask-family],[data-hosp-discharge-method],[data-hosp-prepare-discharge],[data-open-hosp-alerts],#btnSettingsSec,#pMoneyTop,#pWeatherTop,#bAdminUnitsTop,#bTutoSessionTop");
  if(!t)return;
  if(t.dataset.tabsMore){
    moreMenuOpen = !moreMenuOpen;
    syncWorkModalState();
    drawTabs();
    return;
  }
  if(t.id === "bTutoSessionTop"){
    if(typeof openSessionTutorial === "function"){
      openSessionTutorial({ manual: true });
    }
    return;
  }
  if(t.dataset.openHospAlerts !== undefined){
    window._hospPatientFilterId = t.dataset.openHospAlerts || "";
    openPaneModal("hosp");
    return;
  }
  if(t.id === "bAdminUnitsTop"){
    openAdminUnitsTab();
    return;
  }
  if(t.dataset.adminFilter){
    adminUnitsFilter = t.dataset.adminFilter;
    draw();
    return;
  }
  if(t.dataset.adminFreeUnit){
    if(typeof adminForceEndUnitMission === "function"){
      adminForceEndUnitMission(+t.dataset.adminFreeUnit, { instant: false });
      sync();
    }
    return;
  }
  if(t.dataset.adminInstantUnit){
    if(typeof adminForceEndUnitMission === "function"){
      adminForceEndUnitMission(+t.dataset.adminInstantUnit, { instant: true });
      sync();
    }
    return;
  }
  if(t.dataset.adminFreeAll){
    if(typeof adminForceEndAllStuckUnits === "function"){
      adminForceEndAllStuckUnits(t.dataset.adminFreeAll, { instant: false });
      sync();
    }
    return;
  }
  if(t.dataset.adminInstantAll){
    if(typeof adminForceEndAllStuckUnits === "function"){
      adminForceEndAllStuckUnits(t.dataset.adminInstantAll, { instant: true });
      sync();
    }
    return;
  }
  if(t.dataset.adminCloseInt){
    if(typeof adminForceCloseIntervention === "function"){
      adminForceCloseIntervention(+t.dataset.adminCloseInt, { instant: false });
      sync();
    }
    return;
  }
  if(t.dataset.adminResetSelf || t.dataset.adminResetAll || t.dataset.adminResetUser){
    if(typeof isCurrentUserAdmin === "function" && !isCurrentUserAdmin()){
      if(typeof alert === "function") alert("Action réservée aux administrateurs.");
      return;
    }
    const scope = t.dataset.adminResetAll ? "all" : (t.dataset.adminResetUser ? "user" : "self");
    const targetU = t.dataset.adminResetUser || "";
    const msgConfirm = scope === "all"
      ? "⚠️ Remettre à ZÉRO l'expérience (XP/grades/médailles), le score, les interventions traitées, le budget (25 000 €) et TOUS les véhicules achetés de TOUS les joueurs ?\n\nLes comptes et mots de passe sont conservés."
      : (scope === "user"
        ? `Réinitialiser le score, l'XP/grade, le budget (25 000 €) et les véhicules achetés de ${targetU} ?`
        : "Réinitialiser VOTRE profil Admin (Score 0, XP/Grade 0, Budget 25 000 €, suppression de vos véhicules achetés, Pass & Mode Histoire) ?");
    if(typeof confirm === "function" && !confirm(msgConfirm)) return;
    const res = typeof window.adminResetProgression === "function"
      ? window.adminResetProgression(scope, targetU || undefined)
      : (typeof window.resetPlayerProgressionLocal === "function"
        ? window.resetPlayerProgressionLocal({ scope, username: targetU || undefined })
        : { ok: false, error: "Fonction de réinitialisation indisponible." });
    if(!res || !res.ok){
      if(typeof alert === "function") alert((res && res.error) || "Erreur lors de la réinitialisation.");
      return;
    }
    const okMsg = scope === "all"
      ? `🧹 Progression, argent (25 000 €) et achats remis à zéro pour ${res.count || "tous les"} compte(s).`
      : (scope === "user"
        ? `🧹 Progression, argent (25 000 €) et achats de ${targetU} remis à zéro.`
        : "🧹 Votre profil test a été remis à zéro (Score 0 · XP 0 · 25 000 € · 0 véhicule acheté).");
    const fb = $("#accountsFeedback");
    if(fb){
      fb.style.display = "block";
      fb.style.background = "#064e3b";
      fb.style.color = "#a7f3d0";
      fb.textContent = okMsg;
    }
    if(typeof logEv === "function") logEv(okMsg, "ok");
    if($("#accountsTableBody") && typeof renderAccountsManagement === "function") renderAccountsManagement();
    if(typeof updateUserUI === "function") updateUserUI();
    sync();
    return;
  }
  if(t.id === "pMoneyTop"){
    openFlotteTab();
    return;
  }
  if(t.id === "pWeatherTop"){
    if(window.FR112Weather){
      window.FR112Weather.showDetails();
      window.FR112Weather.refresh(true);
    }
    return;
  }
  if(t.dataset.shopOpenSt){
    if(typeof openShopForStation === "function") openShopForStation(t.dataset.shopOpenSt);
    else openFlotteTab();
    return;
  }
  if(t.dataset.shopSub){
    window._shopSub = t.dataset.shopSub;
    drawPane();
    return;
  }
  if(t.dataset.shopCat){
    window._shopCat = t.dataset.shopCat;
    window._shopQuery = "";
    drawPane();
    return;
  }
  if(t.dataset.shopClearSt){
    window._shopPreselectStation = "";
    drawPane();
    return;
  }
  if(t.dataset.shopBuy){
    const typ = t.dataset.shopBuy;
    const sel = document.getElementById("shopSt_" + typ);
    const stKey = sel ? sel.value : (window._shopPreselectStation || "");
    if(typeof buyShopVehicle === "function"){
      buyShopVehicle(typ, stKey);
      draw();
    }
    return;
  }
  if(t.dataset.shopReassign){
    const rawId = String(t.dataset.shopReassign);
    const uId = /^\d+$/.test(rawId) ? +rawId : rawId;
    const sel = document.getElementById("reassignSt_" + rawId);
    if(sel && typeof reassignCustomVehicle === "function"){
      reassignCustomVehicle(uId, sel.value);
      draw();
    }
    return;
  }
  if(t.dataset.shopSell){
    const rawId = String(t.dataset.shopSell);
    const uId = /^\d+$/.test(rawId) ? +rawId : rawId;
    if(typeof sellCustomVehicle === "function"){
      sellCustomVehicle(uId);
      draw();
    }
    return;
  }
  if(t.dataset.prisonOpenMgr){
    window._enqSubTab = "lieux";
    openEnqTab();
    return;
  }
  if(t.dataset.prisonExpand){
    if(typeof expandPrisonCells === "function"){
      expandPrisonCells(t.dataset.prisonExpand);
      draw();
    }
    return;
  }
  if(t.dataset.prisonReclass){
    const parts = t.dataset.prisonReclass.split(":");
    if(parts.length >= 2 && typeof reclassifyInmateHighSec === "function"){
      reclassifyInmateHighSec(parts[0], parts.slice(1).join(":"));
      draw();
    }
    return;
  }
  if(t.dataset.prisonTransfer){
    const parts = t.dataset.prisonTransfer.split(":");
    if(parts.length >= 2 && typeof transferPrisonInmate === "function"){
      const pId = parts[0], inmId = parts.slice(1).join(":");
      const sel = document.getElementById("sel_tr_" + inmId);
      const toPid = sel ? sel.value : null;
      if(toPid){
        transferPrisonInmate(pId, inmId, toPid);
        draw();
      }
    }
    return;
  }
  if(t.dataset.prisonRiotGo){
    const pId = t.dataset.prisonRiotGo;
    const sel = document.getElementById("sel_riot_" + pId);
    const uId = sel ? +sel.value : null;
    if(typeof dispatchPrisonRiotControl === "function"){
      dispatchPrisonRiotControl(pId, uId);
      draw();
    }
    return;
  }
  if(t.dataset.communeMode){
    const curIt = curInt();
    if(curIt){
      curIt._communeFreeInput = t.dataset.communeMode === "free";
      refreshLieuCommuneUi(curIt);
      const cEl = document.querySelector("#f_commune");
      if(cEl && typeof cEl.focus === "function") cEl.focus();
    }
    return;
  }
  if(t.dataset.expertBatch){
    const rawId = t.dataset.expertBatch;
    const iid = isNaN(+rawId) ? rawId : +rawId;
    if(typeof applyBatchExpertStandard === "function") applyBatchExpertStandard(iid);
    sync();
    return;
  }
  if(t.dataset.applySuggestedPzc){
    const [vidStr, code] = t.dataset.applySuggestedPzc.split(":");
    const targetIt = curInt();
    if(targetIt && Array.isArray(targetIt.victims) && code){
      const v = targetIt.victims.find(x => String(x.id) === String(vidStr));
      if(v){
        v.pzc = code;
        if(targetIt.victims.length === 1 || !targetIt.fiche.pzc) targetIt.fiche.pzc = code;
        if(typeof refreshAutoPriority === "function") refreshAutoPriority(targetIt, false);
        sync();
      }
    }
    return;
  }
  if(t.dataset.setPrio){
    const [idStr, val] = t.dataset.setPrio.split(":");
    const targetIt = (G.ints || []).find(x => x.id === +idStr) || curInt();
    if(targetIt && typeof setIntPriority === "function"){
      setIntPriority(targetIt, val);
      sync();
    }
    return;
  }
  if(t.dataset.expertAct){
    const raw = t.dataset.expertAct;
    const sep = raw.indexOf(":");
    if(sep > 0){
      const uId = +raw.slice(0, sep);
      const act = raw.slice(sep + 1);
      if(typeof applyExpertUnitAction === "function") applyExpertUnitAction(uId, act);
      sync();
    }
    return;
  }
  if(t.dataset.expertHosps){
    const uId = +t.dataset.expertHosps;
    window._expertHospOpen = window._expertHospOpen || {};
    window._expertHospOpen[uId] = !window._expertHospOpen[uId];
    sync();
    return;
  }
  if(t.dataset.expertReprompt){
    const uId = +t.dataset.expertReprompt;
    const u = (G.units || []).find(x => x.id === uId);
    if(u && typeof expertPromptUnit === "function"){
      expertPromptUnit(u, u.phase === "atHosp" ? "hosp_done" : "scene_done", Date.now());
      sync();
    }
    return;
  }
  if(t.id === "btnSettingsSec"){
    if(typeof openSessionSettings === "function") openSessionSettings();
    else {
      const modal = document.getElementById("settingsModal");
      if(modal && typeof modal.showModal === "function") modal.showModal();
    }
    return;
  }
  if(t.dataset.cancelEng){
    const uId = +t.dataset.cancelEng;
    if(typeof cancelUnitEngagement === "function"){
      cancelUnitEngagement(uId);
      draw();
    }
    return;
  }
  if(t.dataset.radioCall){
    const uId = +t.dataset.radioCall;
    radioUnit = uId;
    openPaneModal("radio");
    return;
  }
  if(t.dataset.buyHospBed){
    const parts = t.dataset.buyHospBed.split(":");
    if(parts.length >= 2 && typeof buyHospitalBed === "function"){
      buyHospitalBed(parts[0], parts[1]);
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.mutateHospPatient){
    const idx = t.dataset.mutateHospPatient.lastIndexOf(":");
    const pid = idx > 0 ? t.dataset.mutateHospPatient.slice(0, idx) : t.dataset.mutateHospPatient;
    const svc = idx > 0 ? t.dataset.mutateHospPatient.slice(idx + 1) : "SU";
    if(typeof mutateHospitalPatient === "function"){
      mutateHospitalPatient(pid, svc);
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.transferHospPatient){
    if(typeof transferHospitalPatientInterHosp === "function"){
      transferHospitalPatientInterHosp(t.dataset.transferHospPatient, t.dataset.transferTarget || null);
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.hospPlanBlanc){
    if(typeof toggleHospitalPlanBlanc === "function"){
      toggleHospitalPlanBlanc(t.dataset.hospPlanBlanc);
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.deptPlanBlanc){
    if(typeof toggleDepartmentPlanBlanc === "function"){
      toggleDepartmentPlanBlanc(t.dataset.deptPlanBlanc === "on");
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.dischargeHospPatient){
    if(typeof preparePatientDischarge === "function"){
      preparePatientDischarge(t.dataset.dischargeHospPatient);
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.hospPrepareDischarge){
    if(typeof preparePatientDischarge === "function"){
      preparePatientDischarge(t.dataset.hospPrepareDischarge);
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.hospAskFamily){
    if(typeof askPatientFamilyPickup === "function"){
      askPatientFamilyPickup(t.dataset.hospAskFamily);
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.hospDischargeMethod){
    const rawM = String(t.dataset.hospDischargeMethod);
    const sepM = rawM.lastIndexOf(":");
    const pidM = sepM > 0 ? rawM.slice(0, sepM) : rawM;
    const methodM = sepM > 0 ? rawM.slice(sepM + 1) : "autonomous";
    if(typeof choosePatientDischargeMethod === "function"){
      choosePatientDischargeMethod(pidM, methodM);
      draw();
      if(typeof refreshMapInspector === "function") refreshMapInspector();
    }
    return;
  }
  if(t.dataset.sgaDispatch){
    const [gid, iid] = t.dataset.sgaDispatch.split(":");
    const target = (G.ints || []).find(i => String(i.id) === String(iid)) || curInt();
    if(typeof sgaDispatchGroup === "function"){
      sgaDispatchGroup(gid, target);
      draw();
    }
    return;
  }
  if(t.dataset.asDispatchCmd){
    if(typeof asDispatchMissingCommand === "function"){
      asDispatchMissingCommand(t.dataset.asDispatchCmd);
      draw();
    }
    return;
  }
  if(t.dataset.asClearHostile){
    if(typeof asClearHostileZone === "function"){
      asClearHostileZone(t.dataset.asClearHostile, "Régulation CTA");
      draw();
    }
    return;
  }
  if(t.dataset.asRepairUnit){
    if(typeof dispatchBreakdownRepair === "function"){
      dispatchBreakdownRepair(t.dataset.asRepairUnit);
      draw();
    }
    return;
  }
  if(t.dataset.openAsHub){
    if(t.dataset.openAsHub !== "1") window._asHubSub = t.dataset.openAsHub;
    openPaneModal("as_hub");
    return;
  }
  if(t.dataset.dismissSec){
    const sId = t.dataset.dismissSec;
    if(G.secondary){
      const s = G.secondary.find(x => x.id === sId);
      if(s && s.status === "pending"){
        s.status = "canceled";
        logEv("Demande hors régulation #" + s.id + " (" + s.title + ") refusée / retirée de la file", "mut");
        draw();
      }
    }
    return;
  }
  if(t.dataset.dismissAllSec){
    if(G.secondary){
      let count = 0;
      G.secondary.filter(s => s && s.status === "pending" && !s.isRmedTransfer && !s.isHospDischargeReturn).forEach(s => {
        s.status = "canceled";
        count++;
      });
      logEv(count + " demande(s) de transport hors régulation refusée(s) et purgée(s)", "mut");
      draw();
    }
    return;
  }
  if(t.dataset.hangSecours){
    const it=curInt();
    if(it && !it.hung && !it.closed){
      it.chat.push({ who: "op", t: "Ne quittez pas, les secours sont prévenus et font route vers vous. Restez calme, nous arrivons au plus vite !" });
      const callerReply = (typeof getSecoursReply === "function") ? getSecoursReply(it) : "Merci ! Merci beaucoup, faites vite s'il vous plaît !";
      it.busy = true;
      draw();
      setTimeout(() => {
        it.busy = false;
        it.chat.push({ who: "ap", t: callerReply });
        it.hung = true;
        logEv("🚨 Secours confirmés · Appelant : « " + callerReply + " »", "ok");
        drawFiche();
        draw();
      }, 380);
    }
    return;
  }
  if(t.dataset.recallCall){
    const itId = +t.dataset.recallCall;
    const it = G.ints.find(i => i.id === itId) || curInt();
    if(it && !it.closed){
      cur = it.id;
      it.hung = false;
      it.unreadUpdates = 0;
      const phone = it.fiche.callerPhone || (it.call && it.call.phone) || "numéro masqué";
      it.chat.push({
        who: "op",
        t: "📞 [Rappel téléphonique au " + phone + "] Bonjour, c'est à nouveau la régulation des secours 18/112. Je vous rappelle pour faire le point sur la situation."
      });
      const recallAns = (typeof getRecallReply === "function") ? getRecallReply(it) : "Allô oui ! Merci de me rappeler ! Les secours arrivent bientôt ?";
      it.chat.push({ who: "ap", t: recallAns });
      logEv("📞 Rappel de l'appelant établi · Ligne " + (it.call ? it.call.id : it.id) + " (" + phone + ")", "ok");
      drawFiche();
      draw();
    }
    return;
  }
  if(t.dataset.intscat){intsCategory=t.dataset.intscat;drawPane();return;}
  if(t.dataset.openIntEng){
    const itId = +t.dataset.openIntEng;
    const it = (G.ints || []).find(i => i.id === itId);
    if(it){
      it.unreadUpdates = 0;
      cur = it.id;
      curCrise = null;
      resIntFilter = String(it.id);
      openPaneModal("res", { noDraw: true });
      focus = { t: "i", id: it.id };
      if(typeof focusIntervention === "function") focusIntervention(it.id, 15, { keepTab: true });
      sync();
    }
    return;
  }
  if(t.dataset.locateInt){
    const itId = t.dataset.locateInt;
    openPaneModal("intradio", { noDraw: true }); // l'onglet de suivi s'ouvre sur l'intervention cliquée
    let located = false;
    if(typeof focusIntervention === "function"){
      located = !!focusIntervention(itId, 15, { keepTab: true });
    } else {
      const it = G.ints.find(i => String(i.id) === String(itId));
      if(it){
        cur = it.id;
        focus = { t: "i", id: it.id };
        const l = locOf(it);
        const m = window.map || (typeof map !== "undefined" ? map : null);
        if(l && Array.isArray(l) && m) { m.setView(l, 15); located = true; }
        sync();
      }
    }
    if (located && t.matches && t.matches("button")) {
      const origHtml = t.innerHTML;
      t.innerHTML = "📍 LOCALISÉ SUR LA CARTE";
      t.classList.add("btn-located-active");
      logEv("🗺️ Intervention #" + itId + " ciblée sur la carte", "ok");
      setTimeout(() => {
        t.innerHTML = origHtml;
        t.classList.remove("btn-located-active");
      }, 2200);
    }
    return;
  }
  if(t.dataset.openFiche){
    if(typeof closeMapInspector === "function") closeMapInspector();
    const rawFicheId = String(t.dataset.openFiche || "");
    if(/^COD-/i.test(rawFicheId)){
      openCriseFiche(rawFicheId, { openCriseTab: true });
      return;
    }
    if(/^SEC-/i.test(rawFicheId)){
      openPaneModal("sec");
      return;
    }
    if(/^ENQ-|^TRPR_/i.test(rawFicheId)){
      if(typeof openEnqTab === "function") openEnqTab();
      return;
    }
    const itId = /^\d+$/.test(rawFicheId) ? +rawFicheId : rawFicheId;
    const it=G.ints.find(i=>String(i.id)===String(itId));
    if(it){
      it.unreadUpdates = 0;
      cur=it.id;
      curCrise=null;
      if(sideHidden){
        sideHidden=false;
        $(".main").classList.remove("hide-side");
        const b=$("#bToggleSide");
        if(b){b.textContent="⮌ Agrandir la carte";b.className="btn";}
        if(typeof resizeMap === "function") resizeMap();
      }
      tab="res";
      openPaneModal("res", { noDraw: true });
      focus={t:"i",id:it.id};
      const l=locOf(it);
      if(l && Array.isArray(l) && map){
        map.setView(l, 14);
      }
      sync();
    }
    return;
  }
  if(t.dataset.engcat){engCategory=t.dataset.engcat;drawPane();return;}
  if(t.dataset.openInt){
    if(typeof closeMapInspector === "function") closeMapInspector();
    const rawOpenId = String(t.dataset.openInt || "");
    if(/^COD-/i.test(rawOpenId)){ openCriseFiche(rawOpenId, { openCriseTab: true }); return; }
    if(/^SEC-/i.test(rawOpenId)){ openPaneModal("sec"); return; }
    if(/^ENQ-|^TRPR_/i.test(rawOpenId)){ if(typeof openEnqTab === "function") openEnqTab(); return; }
    const itId = /^\d+$/.test(rawOpenId) ? +rawOpenId : rawOpenId;
    openPaneModal("intradio", { noDraw: true });
    const it=G.ints.find(i=>String(i.id)===String(itId));
    if(it){
      it.unreadUpdates = 0;
      cur=it.id;
      curCrise=null;
      if(sideHidden){
        sideHidden=false;
        $(".main").classList.remove("hide-side");
        const b=$("#bToggleSide");
        if(b){b.textContent="⮌ Agrandir la carte";b.className="btn";}
        if(typeof resizeMap === "function") resizeMap();
      }
      focus={t:"i",id:it.id};
      const l=locOf(it);
      if(l && Array.isArray(l) && map){
        map.setView(l, 14);
      }
      sync();
    }
    return;
  }
  if(t.dataset.openSec){
    openPaneModal("sec");
    return;
  }
  if(t.dataset.openEnq){
    if(window._enqSubTab==="lieux"||window._enqSubTab==="arch"||window._enqSubTab==="prison"){
      window._enqSubTab="all";
    }
    openPaneModal("enq");
    return;
  }
  if(t.dataset.criseInv){
    const raw=String(t.dataset.criseInv||"");
    const sep=raw.indexOf(":");
    const ctxTag=sep>=0?raw.slice(0,sep):"card";
    const cid=sep>=0?raw.slice(sep+1):raw;
    const sel=document.getElementById("sel_crise_inv_"+ctxTag+"_"+cid);
    const uid=sel?sel.value:null;
    if(typeof launchCriseOriginInvestigation==="function"){
      launchCriseOriginInvestigation(cid,uid);
      sync();
    }
    return;
  }
  if(t.dataset.enqSubtab){
    window._enqSubTab = t.dataset.enqSubtab;
    drawPane();
    return;
  }
  if(t.dataset.enqLaunch){
    if(typeof launchEnquete === "function") launchEnquete(t.dataset.enqLaunch);
    draw();
    return;
  }
  if(t.dataset.enqAct){
    const raw = t.dataset.enqAct;
    const sep = raw.indexOf(":");
    if(sep > 0){
      const enqId = raw.slice(0, sep);
      const actType = raw.slice(sep + 1);
      const sel = document.getElementById("sel_enq_" + enqId + "_" + actType);
      const unitId = sel ? +sel.value : null;
      if(typeof dispatchEnqueteAct === "function") dispatchEnqueteAct(enqId, actType, unitId);
      draw();
    }
    return;
  }
  if(t.dataset.enqTribunal){
    const enqId = t.dataset.enqTribunal;
    const sel = document.getElementById("sel_enq_" + enqId + "_tribunal");
    const unitId = sel ? +sel.value : null;
    if(typeof dispatchEnqueteAct === "function") dispatchEnqueteAct(enqId, "tribunal", unitId);
    draw();
    return;
  }
  if(t.dataset.enqPrison){
    const enqId = t.dataset.enqPrison;
    const sel = document.getElementById("sel_enq_" + enqId + "_prison");
    const unitId = sel ? +sel.value : null;
    if(typeof dispatchEnqueteAct === "function") dispatchEnqueteAct(enqId, "prison", unitId);
    draw();
    return;
  }
  if(t.dataset.enqReq){
    if(typeof runEnqueteRequisition === "function") runEnqueteRequisition(t.dataset.enqReq);
    draw();
    return;
  }
  if(t.dataset.enqParquet){
    if(typeof requestParquetDeferrement === "function") requestParquetDeferrement(t.dataset.enqParquet);
    draw();
    return;
  }
  if(t.dataset.enqDismiss){
    if(typeof dismissEnquete === "function") dismissEnquete(t.dataset.enqDismiss);
    draw();
    return;
  }
  if(t.dataset.enqSpawn){
    if(typeof spawnTestEnquete === "function") spawnTestEnquete();
    draw();
    return;
  }
  if(t.dataset.enqFocusPos){
    const parts = t.dataset.enqFocusPos.split(",").map(Number);
    if(parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1]) && typeof map !== "undefined" && map){
      map.setView(parts, 14);
    }
    return;
  }
  if(t.dataset.openCrise){
    const isTabExplicit = !!t.dataset.openCriseTab;
    openCriseFiche(t.dataset.openCrise, { openCriseTab: isTabExplicit || tab !== "hosp" });
    return;
  }
  if(t.dataset.openCriseRes){
    openCriseFiche(t.dataset.openCriseRes, { paneTab: "res" });
    return;
  }
  if(t.dataset.criseAutoProp){
    if(typeof dispatchCriseProposed === "function") dispatchCriseProposed(t.dataset.criseAutoProp);
    sync();
    return;
  }
  if(t.dataset.criseEngSlot){
    const parts = t.dataset.criseEngSlot.split(":");
    if(parts.length >= 3 && typeof dispatchCriseSlot === "function"){
      dispatchCriseSlot(parts[0], parts[1], +parts[2]);
      sync();
    }
    return;
  }
  if(t.dataset.criseEngUnit){
    const parts = t.dataset.criseEngUnit.split(":");
    if(parts.length >= 2 && typeof dispatchUnitToCrise === "function"){
      dispatchUnitToCrise(parts[0], +parts[1]);
      sync();
    }
    return;
  }
  if(t.dataset.criseSwapProp){
    const parts = t.dataset.criseSwapProp.split(":");
    if(parts.length >= 2 && typeof swapCriseProp === "function"){
      swapCriseProp(parts[0], parts[1]);
      sync();
    }
    return;
  }
  if(t.dataset.criseRemoveProp){
    const parts = t.dataset.criseRemoveProp.split(":");
    if(parts.length >= 2 && typeof removeCriseProp === "function"){
      removeCriseProp(parts[0], parts[1]);
      sync();
    }
    return;
  }
  if(t.dataset.criseResetProp){
    if(typeof resetCriseProp === "function"){
      resetCriseProp(t.dataset.criseResetProp);
      sync();
    }
    return;
  }
  if(t.dataset.criseResFilter){
    window._criseResBody = t.dataset.criseResFilter;
    drawPane();
    return;
  }
  if(t.dataset.criseDispatchPma){
    if(typeof dispatchCriseQuickType === "function"){
      dispatchCriseQuickType(t.dataset.criseDispatchPma, "pma");
      sync();
    }
    return;
  }
  if(t.dataset.criseDispatchTrans){
    if(typeof dispatchCriseQuickType === "function"){
      dispatchCriseQuickType(t.dataset.criseDispatchTrans, "trans");
      sync();
    }
    return;
  }
  if(t.dataset.criseToggleAuto){
    const next = !(SET && SET.criseAutoEnabled !== false);
    saveSettings(Object.assign({}, SET, { criseAutoEnabled: next }));
    if(G.session) G.session.settings = Object.assign({}, SET);
    if(typeof logEv === "function") logEv(next ? `🔔 Catastrophes automatiques du Préfet activées (1 max / ${SET.criseIntervalMin || 90} min réelles)` : "🔕 Catastrophes automatiques désactivées (mode manuel uniquement)", "ok");
    draw();
    return;
  }
  if(t.dataset.criseOpenSettings){
    if(typeof openSessionSettings === "function") openSessionSettings();
    return;
  }
  if(t.dataset.crisePreset !== undefined){
    const val = parseInt(t.dataset.crisePreset, 10);
    const cb = $("#set_criseAutoEnabled");
    const inp = $("#set_criseIntervalMin");
    if(val === 0){
      if(cb) cb.checked = false;
    } else {
      if(cb) cb.checked = true;
      if(inp) inp.value = String(val);
    }
    updateCallEstimate();
    return;
  }
  if(t.dataset.criseLaunch){
    const sel = document.getElementById("sel_crise_scen");
    const scenId = sel ? sel.value : "";
    if(typeof spawnCrise === "function") spawnCrise(scenId || null, { manual: true });
    draw();
    return;
  }
  if(t.dataset.criseEng){
    const raw = t.dataset.criseEng;
    const sep = raw.indexOf(":");
    if(sep > 0){
      const criseId = raw.slice(0, sep);
      const slotId = raw.slice(sep + 1);
      const sel = document.getElementById("sel_crise_" + criseId + "_" + slotId);
      const unitId = sel ? +sel.value : null;
      if(typeof dispatchCriseSlot === "function") dispatchCriseSlot(criseId, slotId, unitId);
      draw();
    }
    return;
  }
  if(t.dataset.criseAuto){
    if(typeof dispatchCrisePhaseAuto === "function") dispatchCrisePhaseAuto(t.dataset.criseAuto);
    draw();
    return;
  }
  if(t.dataset.criseNext){
    if(typeof advanceCrisePhase === "function") advanceCrisePhase(t.dataset.criseNext, true);
    draw();
    return;
  }
  if(t.dataset.criseDismiss){
    if(typeof dismissCrise === "function") dismissCrise(t.dataset.criseDismiss);
    draw();
    return;
  }
  if(t.dataset.criseFocus){
    const c = (G.crises || []).find(x => x.id === t.dataset.criseFocus);
    const p = c && (Array.isArray(c.convoyPos) ? c.convoyPos : c.pos);
    if(p && typeof map !== "undefined" && map){
      if(typeof stopUnitFollow === "function") stopUnitFollow({ closePopup: false });
      map.setView(p, c.isEscort ? 12 : 13);
    }
    return;
  }
  if(t.dataset.criseVideo){
    const c = (G.crises || []).find(x => x.id === t.dataset.criseVideo);
    if(c && typeof openCriseAlertModal === "function") openCriseAlertModal(c);
    return;
  }
  if(t.dataset.crisePlanBlanc){
    if(typeof activatePlanBlancForCrise === "function"){
      activatePlanBlancForCrise(t.dataset.crisePlanBlanc);
      sync();
    }
    return;
  }
  if(t.dataset.criseOrientAll){
    if(typeof autoOrientCriseVictims === "function"){
      autoOrientCriseVictims(t.dataset.criseOrientAll);
      sync();
    }
    return;
  }
  if(t.dataset.criseEvacBatch){
    if(typeof evacuateOrientedCriseVictims === "function"){
      evacuateOrientedCriseVictims(t.dataset.criseEvacBatch);
      sync();
    }
    return;
  }
  if(t.dataset.criseEvacV){
    const parts = t.dataset.criseEvacV.split(":");
    if(parts.length >= 2 && typeof evacuateCriseVictim === "function"){
      evacuateCriseVictim(parts[0], +parts[1]);
      sync();
    }
    return;
  }
  if(t.dataset.criseDcdEvac){
    const parts = t.dataset.criseDcdEvac.split(":");
    if(parts.length >= 2 && typeof evacuateCriseDcdVictim === "function"){
      evacuateCriseDcdVictim(parts[0], +parts[1]);
      sync();
    }
    return;
  }
  if(t.dataset.criseDcdBatch){
    if(typeof evacuateAllCriseDcd === "function"){
      evacuateAllCriseDcd(t.dataset.criseDcdBatch);
      sync();
    }
    return;
  }
  if(t.dataset.criseVdest){
    const parts = t.dataset.criseVdest.split(":");
    if(parts.length >= 3 && typeof setCriseVictimDest === "function"){
      setCriseVictimDest(parts[0], +parts[1], parts.slice(2).join(":"));
      window._criseForceFicheDraw = true;
      try { draw(); } finally { window._criseForceFicheDraw = false; }
    }
    return;
  }
  if(t.dataset.criseVfilter){
    const parts = t.dataset.criseVfilter.split(":");
    if(parts.length >= 2){
      window._criseVFilter = window._criseVFilter || {};
      window._criseVFilter[parts[0]] = parts[1];
      window._criseForceFicheDraw = true;
      try { drawFiche(); } finally { window._criseForceFicheDraw = false; }
    }
    return;
  }
  if(t.dataset.criseQuickMsg){
    const raw = t.dataset.criseQuickMsg;
    const sep = raw.indexOf(":");
    if(sep > 0 && typeof sendCriseRadioMessage === "function"){
      sendCriseRadioMessage(raw.slice(0, sep), raw.slice(sep + 1));
      draw();
    }
    return;
  }
  if(t.dataset.sendCriseRadio){
    const criseId = t.dataset.sendCriseRadio;
    const inp = document.getElementById("inpCriseRadioMsg");
    const msg = inp ? inp.value.trim() : "";
    if(msg && typeof sendCriseRadioMessage === "function"){
      sendCriseRadioMessage(criseId, msg);
      if(window._criseRadioDrafts) delete window._criseRadioDrafts[criseId];
      if(inp) inp.value = "";
      draw();
    }
    return;
  }
  if(t.dataset.closeCriseView){
    curCrise = null;
    const hEl = $("#callhead"), bEl = $("#callbody");
    if(hEl) delete hEl.dataset.headKey;
    if(bEl) delete bEl.dataset.chatKey;
    drawFiche();
    drawCallPanel();
    return;
  }
  if(t.dataset.rescat){resCategory=t.dataset.rescat;resSearchQuery="";drawPane();return;}
  if(t.dataset.resClear){resSearchQuery="";drawPane();return;}
  if(t.dataset.resClearInt){resIntFilter="all";drawPane();return;}
  if(t.dataset.call){
    const it=answerCall(+t.dataset.call);
    if(it){
      cur=it.id;
      curCrise=null;
      if(sideHidden){
        sideHidden=false;$(".main").classList.remove("hide-side");
        const b=$("#bToggleSide");if(b){b.textContent="⮌ Agrandir la carte";b.className="btn";}
        if(typeof resizeMap === "function") resizeMap();
        setTimeout(()=>{ if(typeof resizeMap === "function") resizeMap(); }, 150);
      }
      sync();
    }
  }
  else if(t.dataset.reject){rejectCall(+t.dataset.reject);sync();}
  else if(t.dataset.hang){const it=curInt();if(it){it.hung=true;logEv("Appelant raccroché · "+it.id);draw();}}
  else if(t.dataset.follow){
    const uId = +t.dataset.follow;
    const u = G.units.find(x => x.id === uId);
    if(typeof focusUnit === "function"){
      focusUnit(uId, 16);
    } else {
      if(focus && focus.t === "u" && focus.id === uId){
        focus = null;
      } else {
        focus = { t: "u", id: uId };
        const m = window.map || (typeof map !== "undefined" ? map : null);
        if(u && u.pos && m){
          m.flyTo(u.pos, 16, { duration: 0.8 });
        }
      }
      draw();
    }
    const activeNow = !!(focus && focus.t === "u" && focus.id === uId);
    if(u){
      const fSt = typeof sd === "function" ? sd(u) : u.status;
      const fLbl = typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, fSt) : (STL[fSt] || "");
      if(activeNow) logEv("🎯 Caméra centrée et suivi activé sur " + u.name + " (" + fLbl + ")", "ok");
      else logEv("⏹ Suivi arrêté sur " + u.name);
    }
  }
  else if(t.dataset.focus){focus={t:"i",id:+t.dataset.focus};cur=+t.dataset.focus;sync();}
  else if(t.dataset.full){
    if(typeof stopUnitFollow === "function") stopUnitFollow({ closePopup: true });
    else focus = null;
    const m = window.map || (typeof map !== "undefined" ? map : null);
    if(m && typeof BOUNDS !== "undefined") m.fitBounds(BOUNDS);
    draw();
  }
  else if(t.dataset.talk){const [id,how]=t.dataset.talk.split(":");if(typeof answerTalk==="function")answerTalk(G.units.find(u=>u.id==id),how);if(typeof sync==="function")sync();else draw();}
  else if(t.dataset.assignHosp){
    const [uId, hospId] = t.dataset.assignHosp.split(":");
    const u = G.units.find(x => String(x.id) === String(uId));
    if (u && u.mission) {
      const it = u.mission;
      const h = HOSPITALS.find(x => x.id === hospId);
      if (h) {
        let v = (u.talk && u.talk.victimId) ? (it.victims && it.victims.find(x => x.id === u.talk.victimId)) : null;
        if (!v && it.victims && it.victims.length > 0) {
          v = it.victims.find(x => !x.dest && (typeof isIntVictimSecured !== "function" || isIntVictimSecured(x))) || it.victims.find(x => typeof isIntVictimSecured !== "function" || isIntVictimSecured(x));
        }
        if (it.victims && it.victims.length > 0 && v && typeof isIntVictimSecured === "function" && !isIntVictimSecured(v)) {
          logEv("🔒 Mise en sécurité pompiers requise avant orientation hospitalière de " + (v.name || ("Victime #" + v.id)), "warn");
          return;
        }
        if (it.victims && it.victims.length > 0 && !v) {
          logEv("🔒 Aucune victime encore mise en sécurité sur cette intervention : attendez l'extraction pompiers.", "warn");
          return;
        }
        if(it.fiche && (!it.victims || it.victims.length <= 1)) {
          it.fiche.dest = h.id;
          if(it.fiche.auto) delete it.fiche.auto.dest;
        }
        if (v) {
          v.dest = h.id;
          v.hospitalId = h.id;
        }
        if (u.talk) u.talk = null;
        const smurWaitWhy = (typeof getSmurWaitReason === "function") ? getSmurWaitReason(it, u) : "";
        if (smurWaitWhy) {
          say(u, "Reçu régulation, hôpital " + h.n + " enregistré. Évacuation différée : " + smurWaitWhy + ".", "in");
          logEv("🩺 Destination " + h.n + " pré-enregistrée pour " + u.name + " (départ après fin d'examen médical SMUR)", "warn", "p2");
          if (typeof addIntLog === "function") {
            addIntLog(it, "Orientation hôpital pré-enregistrée pour " + u.name + " ➔ " + h.n + " (en attente fin examen médical SMUR)", "🩺");
          }
        } else {
          say(u, "Reçu régulation, nous évacuons vers " + h.n + " (Statut 7).", "in");
          logEv("📻 Destination " + h.n + " assignée à " + u.name + (v ? " pour " + (v.name || "Victime #" + v.id) : ""), "ok", "p2");
          if (typeof addIntLog === "function") {
            addIntLog(it, "Orientation hôpital transmise à " + u.name + " ➔ " + h.n + (v ? " (" + (v.name || "Victime #" + v.id) + ")" : ""), "🏥");
          }
        }
        if (typeof tick === "function") tick();
        drawFiche();
        draw();
      }
    }
  }
  else if(t.dataset.victimDest){
    const [vid, hospId] = t.dataset.victimDest.split(":");
    const it = curInt();
    if (it && it.victims) {
      const v = it.victims.find(x => x.id == vid);
      if (v) {
        if (typeof isIntVictimSecured === "function" && !isIntVictimSecured(v)) {
          logEv("🔒 Mise en sécurité pompiers requise avant orientation hospitalière de " + (v.name || ("Victime #" + v.id)), "warn");
          return;
        }
        v.dest = hospId;
        v.hospitalId = hospId;
        if (it.victims.length === 1 && it.fiche) it.fiche.dest = hospId;
        const h = HOSPITALS.find(x => x.id === hospId);
        const vLbl = v.name ? (v.name + " (Victime #" + v.id + ")") : ("Victime #" + v.id);
        const hName = h ? h.n : hospId;
        logEv("🏥 " + vLbl + " orienté(e) vers " + hName, "ok", "p2");
        if (typeof addIntLog === "function") {
          addIntLog(it, "Orientation " + vLbl + " ➔ " + hName, "🏥");
        }
        const waitingUnit = (it.units||[]).find(u => u.talk && u.talk.isHospWait && (u.talk.victimId == vid || !u.talk.victimId));
        if (waitingUnit) {
          waitingUnit.talk = null;
          if (waitingUnit.status === 5) waitingUnit.status = 4;
        }
        if (typeof tick === "function") tick();
        drawFiche();
        draw();
      }
    }
  }
  else if(t.dataset.registerDiscoveredVictim){
    const [uId, act] = t.dataset.registerDiscoveredVictim.split(":");
    const u = G.units.find(x => String(x.id) === String(uId));
    if (u && typeof registerDiscoveredVictim === "function") {
      registerDiscoveredVictim(u, act === "grant");
      drawFiche();
      draw();
    }
  }
  else if(t.dataset.ins){if(typeof instruct==="function")instruct(G.units.find(u=>u.id===radioUnit),t.dataset.ins);draw();}
  else if(t.dataset.sendRadio){
    const uId = +t.dataset.sendRadio;
    const inp = document.getElementById("inpRadioMsg");
    const msg = inp ? inp.value.trim() : "";
    if (msg) {
      const u = G.units.find(x => x.id === uId);
      if (u && typeof sendRadioMessageToUnit === "function") {
        sendRadioMessageToUnit(u, msg);
        if (window._radioMsgDrafts) delete window._radioMsgDrafts[String(uId)];
        if (inp) inp.value = "";
        draw();
      }
    }
  }
  else if(t.dataset.dest){
    const it=curInt();
    if(it){
      if(it.victims && it.victims.length > 0){
        const isSec = x => (typeof isIntVictimSecured !== "function" || isIntVictimSecured(x));
        let v = it.victims.find(x => !x.dest && isSec(x));
        if(!v) v = it.victims.find(x => isSec(x));
        if (!v) {
          logEv("🔒 Aucune victime encore mise en sécurité sur cette intervention : attendez l'extraction pompiers.", "warn");
          return;
        }
        v.dest = t.dataset.dest;
        v.hospitalId = t.dataset.dest;
      }
      it.fiche.dest=t.dataset.dest;
      delete it.fiche.auto.dest;
      const waitingUnit = (it.units||[]).find(u => u.talk && u.talk.isHospWait);
      if (waitingUnit) {
        waitingUnit.talk = null;
        if (waitingUnit.status === 5) waitingUnit.status = 4;
      }
      if (typeof tick === "function") tick();
      drawFiche();
      draw();
    }
  }
  else if(t.dataset.prop){const it=curInt();if(it){propose(it).forEach(x=>engage(it,x.u));draw();}}
  else if(t.dataset.int){
    cur=+t.dataset.int;
    curCrise=null;
    openPaneModal("intradio", { noDraw: true });
    const it=G.ints.find(i=>i.id===cur);
    if(it){
      it.unreadUpdates = 0;
      focus={t:"i",id:it.id};
      const l=locOf(it);
      if(l && Array.isArray(l) && map){
        map.setView(l, 14);
      }
    }
    sync();
  }
  else if(t.dataset.tab){
    const targetTab = t.dataset.tab;
    if(paneMode !== "pinned" && paneModalOpen && tab === targetTab && !t.closest("#tabsMoreMenu") && !t.closest("#paneModalQuick")){
      closePaneModal();
    } else {
      openPaneModal(targetTab);
    }
  }
  else if(t.dataset.q){send(t.dataset.q);}
  else if(t.dataset.eng){const it=curInt(),u=G.units.find(x=>x.id==t.dataset.eng);if(it&&u&&!engage(it,u))logEv("Lieu inconnu : renseignez la commune","bad");draw();}
  else if(t.dataset.autoInt){
    const it = G.ints.find(i=>i.id==t.dataset.autoInt) || curInt();
    if(it && typeof autoDispatchInt==="function"){
      autoDispatchInt(it);
      drawFiche();
      draw();
    }
  }
  else if(t.dataset.removeProp){
    const uId = +t.dataset.removeProp;
    const itId = +t.dataset.intId;
    const it = (G.ints && G.ints.find(i => i.id === itId)) || curInt();
    if(it){
      it.removedPropUnitIds = it.removedPropUnitIds || [];
      if(!it.removedPropUnitIds.includes(uId)){
        it.removedPropUnitIds.push(uId);
        const u = G.units.find(x => x.id === uId);
        logEv(`🗑 Véhicule ${u ? u.name : ''} retiré de la proposition automatique`, "info");
      }
      sync();
    }
  }
  else if(t.dataset.swapProp){
    const uId = +t.dataset.swapProp;
    const itId = +t.dataset.intId;
    const it = (G.ints && G.ints.find(i => i.id === itId)) || curInt();
    if(it){
      it.replacedPropUnitIds = it.replacedPropUnitIds || [];
      if(!it.replacedPropUnitIds.includes(uId)){
        it.replacedPropUnitIds.push(uId);
        const u = G.units.find(x => x.id === uId);
        logEv(`🔄 Recherche d'un autre véhicule disponible pour remplacer ${u ? u.name : ''}...`, "info");
      }
      sync();
    }
  }
  else if(t.dataset.resetProp){
    const itId = +t.dataset.resetProp;
    const it = (G.ints && G.ints.find(i => i.id === itId)) || curInt();
    if(it){
      it.removedPropUnitIds = [];
      it.replacedPropUnitIds = [];
      logEv("↺ Proposition de départ réflexe réinitialisée", "ok");
      sync();
    }
  }
  else if(t.dataset.addVictim){
    const it=curInt();
    if(it){
      addVictimToInt(it);
      drawFiche();
      draw();
    }
  }
  else if(t.dataset.delVid){
    const it=curInt();
    if(it){
      removeVictimFromInt(it, +t.dataset.delVid);
      drawFiche();
      draw();
    }
  }
  else if(t.dataset.spawnSec){
    if(typeof spawnSecondaryRequest==="function"){
      spawnSecondaryRequest(t.dataset.spawnSec);
      draw();
    }
  }
  else if(t.dataset.dispatchSecAuto){
    const sId = t.dataset.dispatchSecAuto;
    if(typeof dispatchSecondaryAuto==="function"){
      dispatchSecondaryAuto(sId);
      if(typeof sync==="function") sync();
      else draw();
    }
  }
  else if(t.dataset.dispatchAllSec){
    if(typeof dispatchAllSecondaryAuto==="function"){
      dispatchAllSecondaryAuto();
      draw();
    }
  }
  else if(t.dataset.dispatchSec){
    const sId = t.dataset.dispatchSec;
    const uId = t.dataset.uid ? parseInt(t.dataset.uid, 10) : (document.getElementById("sel_unit_" + sId) ? parseInt(document.getElementById("sel_unit_" + sId).value, 10) : null);
    if(uId && typeof dispatchSecondary==="function"){
      dispatchSecondary(sId, uId);
      draw();
    }
  }
});

document.addEventListener("input",e=>{
  if(e.target&&e.target.id==="f_kw_filter"){
    const itCur=curInt(), selEl=$("#f_kw"), q=e.target.value||"";
    if(itCur){window._kwFilterDraft=window._kwFilterDraft||{};window._kwFilterDraft[itCur.id]=q;}
    if(selEl){
      const prevVal=(itCur&&itCur.fiche&&itCur.fiche.kw)||selEl.value||"";
      selEl.innerHTML=buildKwSelectOptionsHtml(prevVal,q);
    }
    return;
  }
  if(e.target&&e.target.id==="shopSearchInp"){
    window._shopQuery=e.target.value||"";
    drawPane();
    return;
  }
  if(e.target&&e.target.id==="resSearchInp"){
    resSearchQuery=e.target.value||"";
    const wrap=document.getElementById("resTableWrap");
    const itCur=curInt();
    const pCur=itCur&&locOf(itCur);
    if(wrap){
      const pids=new Set((itCur&&pCur&&itCur.fiche&&itCur.fiche.kw?propose(itCur):[]).map(x=>x.u.id));
      wrap.innerHTML=buildResTableHtml(itCur, pCur, pids);
    } else {
      drawPane();
    }
    return;
  }
  if(e.target&&e.target.id==="resAvailOnly"){
    resAvailOnly=!!e.target.checked;
    drawPane();
    return;
  }
  if(e.target&&e.target.id==="resIntFilter"){
    resIntFilter=e.target.value||"all";
    drawPane();
    return;
  }
  if(e.target&&e.target.id==="inpRadioMsg"){
    window._radioMsgDrafts=window._radioMsgDrafts||{};
    const uKey=e.target.dataset?.unitTarget||String(typeof radioUnit!=="undefined"?radioUnit:"");
    window._radioMsgDrafts[uKey]=e.target.value;
    return;
  }
  const it=curInt(), vid=e.target.dataset?.vid, vk=e.target.dataset?.vk;
  if(it && vid && vk && it.victims){
    const v = it.victims.find(x => x.id == vid);
    if(v){
      v[vk] = e.target.value;
      if(vk === "dest") {
        v.hospitalId = e.target.value;
        const waitingUnit = (it.units||[]).find(u => u && u.talk && u.talk.isHospWait && (u.talk.victimId == null || u.talk.victimId === v.id))
          || (it.units||[]).find(u => u && u.talk && u.talk.isHospWait);
        if (waitingUnit) {
          waitingUnit.talk = null;
          if (waitingUnit.status === 5) waitingUnit.status = 4;
        }
        if (typeof tick === "function") tick();
      }
      if(v.id === 1){
        if(vk === "name") {
          it.fiche.patientName = e.target.value;
          if (!v.sex && typeof PRE_F !== "undefined" && typeof PRE_H !== "undefined") {
            const first = e.target.value.trim().split(/\s+/)[0];
            if (PRE_F.includes(first)) { v.sex = "femme"; it.fiche.patientSex = "femme"; }
            else if (PRE_H.includes(first)) { v.sex = "homme"; it.fiche.patientSex = "homme"; }
          }
        }
        if(vk === "age") it.fiche.patientAge = e.target.value;
        if(vk === "sex") it.fiche.patientSex = e.target.value;
        if(vk === "conscious") it.fiche.conscious = e.target.value;
        if(vk === "breathing") it.fiche.breathing = e.target.value;
        if(vk === "complaint") it.fiche.complaint = e.target.value;
        if(vk === "dest") it.fiche.dest = e.target.value;
        if(vk === "pzc") it.fiche.pzc = e.target.value;
      }
    }
    return;
  }
  const k=e.target.dataset?.k;
  if(!it||!k)return;
  if(k==="postalCode"){
    const cleanCp = String(e.target.value || "").replace(/\D/g, "").slice(0, 5);
    if(e.target.value !== cleanCp) e.target.value = cleanCp;
    it.fiche.postalCode = cleanCp;
    delete it.fiche.auto.postalCode;
    handlePostalCodeChange(it, cleanCp);
    return;
  }
  it.fiche[k]=e.target.value;
  delete it.fiche.auto[k];
  if(k==="kw"){
    it.removedPropUnitIds = [];
    it.replacedPropUnitIds = [];
  }
  if(k==="commune"){
    onLieuCommuneEdited(it, e.target.value, false);
  }
  if(k==="streetNum" || k==="streetName"){
    syncStreetPairIntoAddress(it, k);
    requestAddrSuggest(it);
    return;
  }
  if(k==="address" || k==="landmark"){
    const hasExplicitAxis = /\b(a\s*13|a\s*84|a\s*88|n\s*814|r?n\s*13|d\s*515)\b/i.test(e.target.value);
    if(hasExplicitAxis || /voie rapide|autoroute|périph/i.test(e.target.value)){
      if((!it.motorwaySpot || hasExplicitAxis) && typeof findMotorwaySpot === "function"){
        const qTxt = ((it.fiche.address || "") + " " + (it.fiche.landmark || "") + " " + (it.fiche.commune || "")).trim();
        const ms = findMotorwaySpot(qTxt || e.target.value);
        if(ms){
          it.motorwaySpot = ms;
          if(ms.pos) it.pos = ms.pos.slice();
        }
      }
    }
    if(!it.motorwaySpot && !it.waterSpot && !it.maritimeSpot && typeof syncInterventionLocation === "function"){
      syncInterventionLocation(it, { fromTyping: true, editedField: k });
    }
  }
  if(k==="kw" && e.target.value === "avp_voie_rapide"){
    if(!it.motorwaySpot && typeof findMotorwaySpot === "function"){
      const qTxt = ((it.fiche.address || "") + " " + (it.fiche.landmark || "") + " " + (it.fiche.commune || "")).trim();
      it.motorwaySpot = findMotorwaySpot(qTxt);
      if(it.motorwaySpot && it.motorwaySpot.pos){
        it.pos = it.motorwaySpot.pos.slice();
        if(!it.fiche.address) it.fiche.address = it.motorwaySpot.addr;
        if(!it.fiche.landmark) it.fiche.landmark = it.motorwaySpot.landmark;
      }
    }
  }
  if(k==="kw" && ["sauvetage_mer","navire_detresse","assistance_navire_haute_mer","sauvetage_bande_300m","controle_maritime","pollution_maritime"].includes(e.target.value)){
    if(!it.maritimeSpot && typeof findMaritimeSpot === "function" && (typeof IS_COASTAL_DEPT === "undefined" || IS_COASTAL_DEPT)){
      it.maritimeSpot = findMaritimeSpot(it.fiche.commune || "");
      if(it.maritimeSpot && it.maritimeSpot.pos){
        it.pos = it.maritimeSpot.pos.slice();
        if(!it.fiche.address) it.fiche.address = it.maritimeSpot.addr;
        if(!it.fiche.landmark) it.fiche.landmark = it.maritimeSpot.landmark;
      }
    }
    if(typeof resolveIntShorePoint === "function") resolveIntShorePoint(it);
    if(typeof initDistressedVessels === "function"){
      delete it.distressedVesselsTotal;
      initDistressedVessels(it);
    }
    if(Array.isArray(it.victims) && ["sauvetage_mer","navire_detresse","assistance_navire_haute_mer","sauvetage_bande_300m"].includes(e.target.value)){
      it.victims.forEach(v => {
        if(v && (!v.status || v.status === "sur_place") && v.rescueStatus !== "en_securite"){
          v.atSea = true;
          v.rescueStatus = "en_zone";
        }
      });
    }
  }
});

document.addEventListener("change",e=>{
  if(e.target && e.target.id === "resAvailOnly"){
    resAvailOnly = !!e.target.checked;
    drawPane();
    return;
  }
  if(e.target && e.target.dataset && e.target.dataset.shopAllSt){
    window._shopAllStations = !!e.target.checked;
    drawPane();
    return;
  }
  if(e.target && e.target.dataset && e.target.dataset.enqPrisonSelect){
    if(typeof setEnqTargetPrison === "function"){
      setEnqTargetPrison(e.target.dataset.enqPrisonSelect, e.target.value);
      drawPane();
    }
    return;
  }
  if(e.target && e.target.id === "quickSecFreq"){
    const v = e.target.value;
    if(v === "0"){
      SET.coordTransport = false;
      SET.secMaxPending = 0;
      if(G.secondary) G.secondary.filter(s => s && s.status === "pending" && !s.isRmedTransfer && !s.isHospDischargeReturn).forEach(s => { s.status = "canceled"; });
      logEv("Coordination des transports hors régulation désactivée (0 demande)", "mut");
    } else if(v === "rare"){
      SET.coordTransport = true;
      SET.secMaxPending = 1;
      SET.secIntervalMin = 45;
      logEv("Fréquence des transports : Très rare (~45 min, max 1)", "ok");
    } else if(v === "normal"){
      SET.coordTransport = true;
      SET.secMaxPending = 1;
      SET.secIntervalMin = 25;
      logEv("Fréquence des transports : Normal (~25 min, max 1)", "ok");
    } else if(v === "freq"){
      SET.coordTransport = true;
      SET.secMaxPending = 2;
      SET.secIntervalMin = 10;
      logEv("Fréquence des transports : Fréquent (~10 min, max 2)", "ok");
    }
    saveSettings(SET);
    draw();
    return;
  }
  if(e.target.dataset?.ru){
    radioUnit=+e.target.value;
    e.target.blur();
    draw();
    return;
  }
  const it=curInt(), vid=e.target.dataset?.vid, vk=e.target.dataset?.vk;
  if(it && vid && vk && it.victims){
    const v = it.victims.find(x => x.id == vid);
    if(v){
      v[vk] = e.target.value;
      if(vk === "dest") {
        v.hospitalId = e.target.value;
        const waitingUnit = (it.units||[]).find(u => u && u.talk && u.talk.isHospWait && (u.talk.victimId == null || u.talk.victimId === v.id))
          || (it.units||[]).find(u => u && u.talk && u.talk.isHospWait);
        if (waitingUnit) {
          waitingUnit.talk = null;
          if (waitingUnit.status === 5) waitingUnit.status = 4;
        }
        if (typeof tick === "function") tick();
      }
      if(v.id === 1){
        if(vk === "pzc") it.fiche.pzc = e.target.value;
        if(vk === "dest") it.fiche.dest = e.target.value;
        if(vk === "sex") it.fiche.patientSex = e.target.value;
        if(vk === "conscious") it.fiche.conscious = e.target.value;
        if(vk === "breathing") it.fiche.breathing = e.target.value;
        if(vk === "complaint") it.fiche.complaint = e.target.value;
      }
      if(["pzc","conscious","breathing","complaint","status","triage"].includes(vk) && typeof ensureVictimClinicalState === "function") {
        ensureVictimClinicalState(v, it);
      }
      if(typeof refreshAutoPriority === "function") refreshAutoPriority(it, false);
      drawFiche();
      draw();
    }
    return;
  }
  if(e.target.dataset?.hospPatientFilter){
    window._hospPatientFilterId = e.target.value || "";
    draw();
    return;
  }
  if(it&&e.target.dataset?.k==="kw"){it.fiche.kw=e.target.value;delete it.fiche.auto.kw;if(window._kwFilterDraft&&it.id)delete window._kwFilterDraft[it.id];it.fiche.nat=(it.fiche.kw&&KW_BY_ID[it.fiche.kw])?KW_BY_ID[it.fiche.kw].l:"";autoPzc(it); if(typeof refreshAutoPriority === "function") refreshAutoPriority(it, false); drawFiche();}
  else if(it&&e.target.dataset?.k==="buildingType"){
    const nextBt = e.target.value;
    if(!isLieuMultiFloor(nextBt)) {
      it.fiche.floor = "";
      delete it.fiche.auto.floor;
    }
    syncLieuFloorFieldUi(it);
  }
  else if(it&&e.target.dataset?.k==="commune"){
    onLieuCommuneEdited(it, e.target.value, true);
  }
  else if(it&&["postalCode","streetNum","streetName","address","landmark"].includes(e.target.dataset?.k)){
    if(e.target.dataset.k==="streetNum"||e.target.dataset.k==="streetName") syncStreetPairIntoAddress(it, e.target.dataset.k, true);
    if(typeof syncInterventionLocation === "function") syncInterventionLocation(it, { fromTyping: false, editedField: e.target.dataset.k === "landmark" ? "landmark" : "address" });
  }
  else if(it&&["pzc","conscious","breathing","complaint"].includes(e.target.dataset?.k)){if(typeof refreshAutoPriority === "function") refreshAutoPriority(it, false); drawFiche();}
  if(e.target.dataset?.k)draw();
});

// Anti-enregistrement d'adresse / autofill tous navigateurs (Chrome, Edge, Firefox, Safari macOS/iOS, Brave, Opera, Vivaldi, PWA)
(function bindCrossBrowserNoAutofill(){
  if (typeof document === "undefined" || typeof document.addEventListener !== "function") return;
  const _unlockField = t => {
    if (!t || typeof t.hasAttribute !== "function" || !t.hasAttribute("data-fr-unlock")) return;
    if (t.readOnly) {
      t.readOnly = false;
      if (t.dataset) t.dataset.frUnlockedAt = String(Date.now());
    }
  };
  document.addEventListener("submit", e => {
    const f = e && e.target;
    if (f && f.classList && f.classList.contains("fr-nofill-form")) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  ["pointerdown", "mousedown", "touchstart", "focus"].forEach(evtName => {
    document.addEventListener(evtName, e => _unlockField(e && e.target), true);
  });
  document.addEventListener("blur", e => {
    const t = e && e.target;
    if (!t || typeof t.hasAttribute !== "function" || !t.hasAttribute("data-fr-unlock")) return;
    if (!_IS_TOUCH_IOS) t.readOnly = true;
  }, true);
  document.addEventListener("click", e => {
    const t = e && e.target;
    const lbl = t && typeof t.closest === "function" ? t.closest(".f-lbl[data-focus-for]") : null;
    if (!lbl) return;
    const targetId = lbl.getAttribute("data-focus-for");
    const fldEl = targetId ? document.getElementById(targetId) : null;
    if (fldEl && typeof fldEl.focus === "function") {
      _unlockField(fldEl);
      try { fldEl.focus({ preventScroll: false }); } catch (_) {}
    }
  });
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("pagehide", () => {
      try { clearFicheInputsBeforeWipe(document.getElementById("fiche")); } catch (_) {}
    });
  }
})();

// =========================================================================
// v1.29 : LOGIQUE LIEU ENRICHI (CODE POSTAL -> COMMUNE, N°/RUE, AUTOCOMPLÉTION)
// =========================================================================
window._activeAddrSuggestions = [];
window._addrSuggestIdx = -1;

function syncLieuFloorFieldUi(it){
  const batRow = document.querySelector("#batRow");
  const flWrap = document.querySelector("#floorFieldWrap");
  if(!batRow || !flWrap || !it) return;
  const f = it.fiche || {};
  const showFloor = !!(isLieuMultiFloor(f.buildingType) || (f.floor && String(f.floor).trim()));
  flWrap.hidden = !showFloor;
  batRow.classList.toggle("has-floor", showFloor);
  const flSel = flWrap.querySelector("#f_floor");
  if(flSel && !showFloor) flSel.value = "";
}
window.syncLieuFloorFieldUi = syncLieuFloorFieldUi;

function handlePostalCodeChange(it, cleanCp){
  if(!it) return;
  const f = it.fiche;
  it._communeFreeInput = false;
  if(cleanCp.length !== 5){
    it._cpReqSeq = (it._cpReqSeq || 0) + 1;
    it._cpForCommunes = "";
    it._cpCommunes = null;
    it._cpPosByName = null;
    refreshLieuCommuneUi(it);
    return;
  }
  if(typeof lookupCommunesByPostalCode !== "function") return;
  const seq = (it._cpReqSeq = (it._cpReqSeq || 0) + 1);
  lookupCommunesByPostalCode(cleanCp).then(list => {
    if(curInt() !== it || it._cpReqSeq !== seq || it.fiche.postalCode !== cleanCp) return;
    it._cpCommunes = Array.isArray(list) ? list : [];
    it._cpForCommunes = cleanCp;
    it._cpPosByName = {};
    it._cpCommunes.forEach(c => { if(c && c.name && Array.isArray(c.pos)) it._cpPosByName[c.name] = c.pos.slice(); });

    const curMatches = it._cpCommunes.some(c => c.name === f.commune);
    if(!curMatches){
      if(it._cpCommunes.length === 1){
        f.commune = it._cpCommunes[0].name;
        delete f.auto.commune;
        onLieuCommuneEdited(it, f.commune, false);
      } else if(it._cpCommunes.length > 1 && f.commune){
        // L'ancienne commune ne correspond plus au nouveau code postal : on invite à choisir dans le menu déroulant
        f.commune = "";
      }
    }
    refreshLieuCommuneUi(it);
    draw();
  }).catch(() => {});
}
window.handlePostalCodeChange = handlePostalCodeChange;

function onLieuCommuneEdited(it, val, allowReverseCp){
  if(!it) return;
  const f = it.fiche;
  const cpPos = (it._cpPosByName && it._cpPosByName[val]) || null;
  const knownPos = (typeof COMMUNES !== "undefined" && COMMUNES[val]) || cpPos;
  if(cpPos){
    it._cpCommuneName = val;
    it._cpCommunePos = cpPos.slice();
  } else if(!COMMUNES[val]){
    it._cpCommuneName = "";
    it._cpCommunePos = null;
  }
  if(knownPos){
    if(typeof prefetchCommuneFeatures === "function") prefetchCommuneFeatures(val, knownPos);
    if(!it.motorwaySpot && !it.waterSpot && !it.maritimeSpot){
      it._resolvedLocKey = null;
      it._resolvedGeoPos = null;
      it._geoAttemptedKey = null;
      if(typeof syncInterventionLocation === "function"){
        syncInterventionLocation(it, { fromTyping: false, editedField: "commune" });
      } else {
        it.pos = knownPos.slice();
      }
    }
    if((allowReverseCp || !f.postalCode || f.auto.postalCode) && typeof lookupPostalCodeForCommune === "function"){
      const expectedCp = (!f.postalCode || f.auto.postalCode);
      if(expectedCp){
        lookupPostalCodeForCommune(val, knownPos).then(hit => {
          if(curInt() !== it || it.fiche.commune !== val || !hit || !hit.postalCode) return;
          if(!it.fiche.postalCode || it.fiche.auto.postalCode){
            it.fiche.postalCode = hit.postalCode;
            it.fiche.auto.postalCode = Date.now();
            const cpInp = document.querySelector("#f_postalCode");
            if(cpInp && document.activeElement !== cpInp) cpInp.value = hit.postalCode;
          }
        }).catch(() => {});
      }
    }
  }
  const cWrap = document.querySelector("#communeFieldWrap");
  if(cWrap) cWrap.classList.toggle("req", !f.commune);
}

function syncStreetPairIntoAddress(it, editedKey, isCommit){
  if(!it || !it.fiche) return;
  const f = it.fiche;
  if(typeof composeFrenchAddress === "function"){
    f.address = composeFrenchAddress(f.streetNum, f.streetName);
  } else {
    f.address = [f.streetNum, f.streetName].filter(Boolean).join(" ").trim();
  }
  delete f.auto.address;
  const sWrap = document.querySelector("#streetFieldWrap");
  if(sWrap) sWrap.classList.toggle("req", !(f.address || f.streetName));

  const txt = f.address || "";
  const hasExplicitAxis = /\b(a\s*13|a\s*84|a\s*88|n\s*814|r?n\s*13|d\s*515)\b/i.test(txt);
  if(hasExplicitAxis || /voie rapide|autoroute|périph/i.test(txt)){
    if((!it.motorwaySpot || hasExplicitAxis) && typeof findMotorwaySpot === "function"){
      const qTxt = ((f.address || "") + " " + (f.landmark || "") + " " + (f.commune || "")).trim();
      const ms = findMotorwaySpot(qTxt || txt);
      if(ms){
        it.motorwaySpot = ms;
        if(ms.pos) it.pos = ms.pos.slice();
      }
    }
  }
  if(!it.motorwaySpot && !it.waterSpot && !it.maritimeSpot && typeof syncInterventionLocation === "function"){
    syncInterventionLocation(it, { fromTyping: !isCommit, editedField: editedKey || "address" });
  }
}

function hideAddrSuggestList(){
  const box = document.querySelector("#addrSuggestList");
  if(box) box.hidden = true;
  window._activeAddrSuggestions = [];
  window._addrSuggestIdx = -1;
}
window.hideAddrSuggestList = hideAddrSuggestList;

function renderAddrSuggestList(list, typedCtx){
  const box = document.querySelector("#addrSuggestList");
  if(!box) return;
  let arr = Array.isArray(list) ? list.slice() : [];
  if(!arr.length && typedCtx && String(typedCtx.streetName || "").trim().length >= 2){
    const st = String(typedCtx.streetName || "").trim();
    const num = String(typedCtx.streetNum || "").trim();
    const cp = String(typedCtx.postalCode || "").trim();
    const comm = String(typedCtx.commune || "").trim();
    arr = [{
      isCustomFallback: true,
      streetNum: num,
      streetName: st,
      postalCode: cp,
      commune: comm,
      label: [num, st, cp, comm].filter(Boolean).join(" ")
    }];
  }
  window._activeAddrSuggestions = arr;
  window._addrSuggestIdx = -1;
  if(!arr.length){
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.innerHTML = arr.map((item, idx) => {
    const ico = item.isCustomFallback ? "✓" : (item.isPoi ? "🏬" : (item.streetNum ? "📍" : "🛣"));
    const mainTxt = item.isCustomFallback
      ? ("Valider l'adresse saisie : " + ([item.streetNum, item.streetName].filter(Boolean).join(" ") || item.label || ""))
      : ([item.streetNum, item.streetName].filter(Boolean).join(" ") || item.label || "");
    const subTxt = item.isCustomFallback
      ? ("Aucune voie trouvée dans la BAN" + ([item.postalCode, item.commune].filter(Boolean).length ? " · " + [item.postalCode, item.commune].filter(Boolean).join(" ") : " · saisie libre"))
      : ([item.postalCode, item.commune].filter(Boolean).join(" ") || (item.source === "ban" ? "Base Adresse Nationale" : "Commune"));
    return `<button type="button" class="lieu-suggest-item" data-addr-idx="${idx}" role="option">
      <span class="lieu-suggest-ico">${ico}</span>
      <span class="lieu-suggest-body">
        <span class="lieu-suggest-main">${esc(mainTxt)}</span>
        <span class="lieu-suggest-sub">${esc(subTxt)}</span>
      </span>
    </button>`;
  }).join("");
  box.hidden = false;
}
window.renderAddrSuggestList = renderAddrSuggestList;

function pickAddrSuggestion(it, item){
  if(!it || !it.fiche || !item) return;
  const f = it.fiche;
  const typedNum = String(f.streetNum || "").trim();
  const nextNum = item.isCustomFallback ? typedNum : (item.streetNum ? String(item.streetNum).trim() : typedNum);
  const nextStreet = item.isCustomFallback ? String(f.streetName || item.streetName || "").trim() : String(item.streetName || "").trim();
  f.streetNum = nextNum;
  f.streetName = nextStreet;
  f.address = (typeof composeFrenchAddress === "function")
    ? composeFrenchAddress(nextNum, nextStreet)
    : [nextNum, nextStreet].filter(Boolean).join(" ").trim();
  delete f.auto.streetNum;
  delete f.auto.streetName;
  delete f.auto.address;

  if(item.isCustomFallback){
    it._resolvedLocKey = null;
    it._resolvedGeoPos = null;
    it._geoAttemptedKey = null;
  } else {
    if(item.postalCode && (!f.postalCode || f.auto.postalCode || (item.commune && (!f.commune || f.commune !== item.commune)))){
      f.postalCode = item.postalCode;
      delete f.auto.postalCode;
    }
    if(item.commune){
      if(Array.isArray(item.pos) && (typeof COMMUNES === "undefined" || !COMMUNES[item.commune])){
        it._cpCommuneName = item.commune;
        it._cpCommunePos = item.pos.slice();
      }
      if(!f.commune || item.type === "housenumber" || f.auto.commune){
        f.commune = item.commune;
        delete f.auto.commune;
      }
    }
    if(!it.motorwaySpot && !it.waterSpot && !it.maritimeSpot && Array.isArray(item.pos) && item.pos.length === 2){
      it.pos = item.pos.slice();
      if(item.type === "housenumber" || !nextNum){
        it._resolvedLocKey = (typeof locFieldsKey === "function") ? locFieldsKey(f) : null;
        it._resolvedGeoPos = item.pos.slice();
      } else {
        it._resolvedLocKey = null;
        it._resolvedGeoPos = null;
        it._geoAttemptedKey = null;
      }
      if(typeof retargetEnRouteUnits === "function") retargetEnRouteUnits(it);
    }
  }
  if(typeof syncInterventionLocation === "function"){
    syncInterventionLocation(it, { fromTyping: false, editedField: "address" });
  }
  hideAddrSuggestList();
  drawFiche();
  draw();
}
window.pickAddrSuggestion = pickAddrSuggestion;

let _addrSuggestTimer = null;
let _addrSuggestSeq = 0;
function requestAddrSuggest(it){
  if(_addrSuggestTimer) { clearTimeout(_addrSuggestTimer); _addrSuggestTimer = null; }
  if(!it || !it.fiche || typeof suggestAddresses !== "function") return;
  const f = it.fiche;
  const street = String(f.streetName || "").trim();
  if(street.length < 2){
    hideAddrSuggestList();
    return;
  }
  const run = async () => {
    const seq = ++_addrSuggestSeq;
    const biasPos = (typeof COMMUNES !== "undefined" && COMMUNES[f.commune]) || it._cpCommunePos || it.pos || null;
    try {
      const list = await suggestAddresses({
        streetNum: f.streetNum,
        streetName: street,
        commune: f.commune,
        postalCode: f.postalCode,
        biasPos,
        limit: 8
      });
      if(seq !== _addrSuggestSeq || curInt() !== it) return;
      renderAddrSuggestList(list, {
        streetNum: f.streetNum,
        streetName: street,
        postalCode: f.postalCode,
        commune: f.commune
      });
    } catch (e) {}
  };
  _addrSuggestTimer = setTimeout(run, 140);
}
window.requestAddrSuggest = requestAddrSuggest;

document.addEventListener("mousedown", e => {
  const opt = e.target.closest && e.target.closest("#addrSuggestList [data-addr-idx]");
  if(!opt) return;
  e.preventDefault();
  const idx = +opt.dataset.addrIdx;
  const item = window._activeAddrSuggestions && window._activeAddrSuggestions[idx];
  const it = curInt();
  if(it && item) pickAddrSuggestion(it, item);
});

document.addEventListener("keydown", e => {
  if(!e.target || e.target.id !== "f_streetName") return;
  const box = document.querySelector("#addrSuggestList");
  const list = window._activeAddrSuggestions || [];
  if(!box || box.hidden || !list.length) return;
  const optsEls = box.querySelectorAll("[data-addr-idx]");
  if(e.key === "ArrowDown" || e.key === "ArrowUp"){
    e.preventDefault();
    const delta = e.key === "ArrowDown" ? 1 : -1;
    let next = (window._addrSuggestIdx + delta);
    if(next < 0) next = list.length - 1;
    if(next >= list.length) next = 0;
    window._addrSuggestIdx = next;
    optsEls.forEach((n, i) => n.classList.toggle("active", i === next));
  } else if(e.key === "Enter"){
    const idx = window._addrSuggestIdx;
    const it = curInt();
    if(idx >= 0 && list[idx]){
      if(it){
        e.preventDefault();
        pickAddrSuggestion(it, list[idx]);
      }
    } else if(list.length === 1 && list[0] && (list[0].isCustomFallback || (typeof geoNorm === "function" && geoNorm(list[0].streetName) === geoNorm(it && it.fiche && it.fiche.streetName)))){
      if(it){
        e.preventDefault();
        pickAddrSuggestion(it, list[0]);
      }
    } else {
      hideAddrSuggestList();
    }
  } else if(e.key === "Escape"){
    hideAddrSuggestList();
  }
});

document.addEventListener("focusout", e => {
  if(!e.target || e.target.id !== "f_streetName") return;
  setTimeout(() => {
    const act = document.activeElement;
    if(act && act.closest && act.closest("#addrSuggestList")) return;
    hideAddrSuggestList();
  }, 150);
});

async function send(q){
  const it=curInt();q=(q||"").trim();if(!it||!q||it.busy||it.closed)return;
  if($("#q"))$("#q").value="";it.busy=true;
  try {
    const p=ask(it,q);
    draw();
    await p;
  } catch(err) {
    console.error("Erreur send:", err);
  } finally {
    it.busy=false;
    drawFiche();
    draw();
  }
}
$("#bSend")?.addEventListener("click",()=>send($("#q")?.value));
$("#q")?.addEventListener("keydown",e=>{if(e.key==="Enter")send($("#q").value);});
$("#bClose")?.addEventListener("click",()=>{
  const it=curInt();if(!it)return;it.hung=true;
  if(!it.units.length){
    logEv("Aucun moyen engagé : fiche abandonnée","bad");addScore(-25,"Appel clôturé sans secours");it.closed=true;it.state="closed";it.closedAt=Date.now();G.handled++;
    if(typeof window!=="undefined" && window.R14Rewards && typeof window.R14Rewards.recordPenaltyStreakReset==="function") window.R14Rewards.recordPenaltyStreakReset("Appel clôturé sans secours");
  }
  else logEv("Fiche enregistrée, les moyens continuent leur mission");
  const nx=G.ints.find(i=>!i.closed&&i!==it);cur=nx?nx.id:null;sync();
});

const spdBtn=$("#pSpd");
if(spdBtn){
  spdBtn.onclick=()=>{
    if(window.NET_ROLE==="guest"){ alert("En session partagée, seul l'hôte de la session règle la vitesse du jeu."); return; }
    const list=[1,2,5,10,20],idx=list.indexOf(SPEED),next=list[(idx+1)%list.length];
    if(typeof rescaleSimSpeed==="function") rescaleSimSpeed(SPEED,next);
    SPEED=next;
    spdBtn.textContent="Vitesse : x"+SPEED+(SPEED===5?" (recommandé)":(SPEED===1?" (temps réel)":""));
    if(typeof scheduleNextCall==="function")scheduleNextCall();
    emit();
  };
}

const bPause = $("#bPause");
if(bPause){
  bPause.onclick=()=>{
    if(typeof togglePause === "function") togglePause();
  };
}

const bPauseCalls = $("#bPauseCalls");
if(bPauseCalls){
  bPauseCalls.onclick=()=>{
    if(typeof toggleCallsPause === "function") toggleCallsPause();
  };
}

// Raccourci clavier ergonomique : Espace pour Pause / Reprendre (uniquement en console active, hors champs/boutons/modales)
window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    if (typeof sessionActive === "undefined" || !sessionActive) return;
    if (document.querySelector("dialog[open]")) return;
    const active = document.activeElement;
    if (active && (["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(active.tagName) || active.isContentEditable)) {
      return;
    }
    e.preventDefault();
    if (typeof togglePause === "function") togglePause();
  }
});

const bTake=$("#bTakeNext");
if(bTake){
  bTake.onclick=()=>{
    const r=G.calls.filter(c=>c.state==="ringing");
    if(r.length){
      const it=answerCall(r[0].id);
      if(it){
        cur=it.id;
        if(sideHidden){
          sideHidden=false;$(".main").classList.remove("hide-side");
          const b=$("#bToggleSide");if(b){b.textContent="⮌ Agrandir la carte";b.className="btn";}
          if(typeof resizeMap === "function") resizeMap();
          setTimeout(()=>{ if(typeof resizeMap === "function") resizeMap(); }, 150);
        }
        sync();
      }
    }
  };
}

const bToggle=$("#bToggleSide");
if(bToggle){
  bToggle.onclick=()=>{
    sideHidden=!sideHidden;
    $(".main").classList.toggle("hide-side",sideHidden);
    bToggle.textContent=sideHidden?"⮎ Afficher le dossier":"⮌ Agrandir la carte";
    bToggle.className=sideHidden?"btn acc":"btn";
    window.scrollTo(0, 0);
    if(typeof resizeMap === "function") resizeMap();
    if(window.requestAnimationFrame) window.requestAnimationFrame(resizeMap);
    setTimeout(()=>{ if(typeof resizeMap === "function") resizeMap(); }, 50);
    setTimeout(()=>{ if(typeof resizeMap === "function") resizeMap(); }, 180);
    setTimeout(()=>{ if(typeof resizeMap === "function") { resizeMap(); if(typeof drawMap === "function") drawMap(); } }, 400);
  };
}

// =========================================================================
// NAVIGATION PORTAIL, SESSIONS ET POSTES DE TRAVAIL
// =========================================================================
const portalScreen=$("#portalScreen"),pScreen=$("#postesScreen"),pBtn=$("#pPoste"),bOpenSess=$("#bOpenSession");
const authModal=$("#authModal"),sessionsModal=$("#sessionsModal");

function updatePosteUI(){
  const roleName=G.session&&G.session.role?G.session.role:"Poste "+curPoste+" (CTA)";
  if(pBtn)pBtn.textContent=roleName;
  document.querySelectorAll(".poste-card").forEach(c=>{
    if(+c.dataset.poste===curPoste)c.classList.add("active");
    else c.classList.remove("active");
  });
}

function showPortal(){
  if(sessionActive && !sessionDeleted){
    const now=Date.now();
    simPaused=true;
    window.simPaused=true;
    if(!pauseStartedAt){
      pauseStartedAt=now;
      window.pauseStartedAt=now;
    }
    window._pausedByEmpty=true;
    saveSession();
  }
  sessionActive=false;
  if(typeof updatePauseUI === "function") updatePauseUI();
  localStorage.setItem("r14_view_mode","portal");
  if(portalScreen){
    portalScreen.classList.remove("hide");
    portalScreen.hidden=false;
  }
  if(pScreen){
    pScreen.classList.add("hide");
    pScreen.hidden=true;
  }

  const loggedIn=isUserLoggedIn();
  const u=getCurrentUser();

  const pill=$("#portalHeroPill");
  const title=$("#portalHeroTitle");
  const subtitle=$("#portalHeroSubtitle");
  const guestBanner=$("#portalGuestBanner");
  const guestActions=$("#portalGuestActions");
  const userActions=$("#portalUserActions");
  const resCard=$("#portalResumeCard");

  if(!loggedIn){
    if(pill)pill.textContent="SIMULATEUR DE SALLE DE COORDINATION · VERSION BÊTA";
    if(title)title.innerHTML="Chez First Responder 112 France, c'est vous qui décrochez le téléphone.";
    if(subtitle)subtitle.textContent="La simulation de déclenchement la plus complète pour les pompiers, le SAMU et les services de transport de patients.";
    if(guestBanner)guestBanner.style.display="flex";
    if(guestActions)guestActions.style.display="flex";
    if(userActions)userActions.style.display="none";
    if(resCard)resCard.style.display="none";
  }else{
    if(pill)pill.textContent="SALLE DE COORDINATION · OPÉRATEUR CONNECTÉ · BÊTA";
    if(title)title.innerHTML=`Bienvenue, <span class="user-highlight">${esc(u)}</span> !`;
    if(subtitle)subtitle.textContent="Prêt pour votre prise de garde au CTA-CODIS / SAMU 14 ? Démarrez votre session ou sélectionnez votre poste de travail.";
    if(guestBanner)guestBanner.style.display="none";
    if(guestActions)guestActions.style.display="none";
    if(userActions)userActions.style.display="flex";

    const summary=(!sessionDeleted && localStorage.getItem("r14_session_deleted")!=="true") ? getSavedSessionSummary() : null;
    if(resCard){
      if(summary){
        resCard.style.display="flex";
        if($("#resumeTitle"))$("#resumeTitle").textContent=summary.name;
        const openPart = summary.activeInts > 0
          ? `⏸ En pause · ${summary.activeInts} inter. en cours · `
          : (summary.paused ? `⏸ En pause · ` : "");
        if($("#resumeDetails"))$("#resumeDetails").textContent=`${openPart}${summary.role} · ${summary.handled} traitée(s) · Score : ${summary.score} pts`;
      }else{
        resCard.style.display="none";
      }
    }
  }

  updateUserUI();
}

function formatPlayTimeFr(sec){
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (!s) return "0 min";
  if (s < 60) return "< 1 min";
  const totalMin = Math.floor(s / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${totalMin} min`;
}
window.formatPlayTimeFr = formatPlayTimeFr;

function renderPortalOnlinePlayers(snapshot){
  const badge = $("#portalOnlineCountBadge");
  const sessBadge = $("#portalSessionsSummaryBadge");
  const listEl = $("#portalOnlineList");
  if (!badge && !listEl && !sessBadge) return;
  if (!snapshot || !snapshot.ok) {
    if (badge) badge.textContent = "—";
    if (sessBadge) sessBadge.style.display = "none";
    if (listEl) listEl.innerHTML = `<span class="portal-online-empty">Serveur hors ligne · présence temps réel indisponible en mode local.</span>`;
    return;
  }
  const players = Array.isArray(snapshot.players) ? snapshot.players : [];
  const sessions = Array.isArray(snapshot.sessions) ? snapshot.sessions : [];
  if (badge) badge.textContent = String(players.length);
  if (sessBadge) {
    sessBadge.style.display = "";
    sessBadge.textContent = sessions.length
      ? `🌐 ${sessions.length}/${snapshot.maxSessions || 10} session(s) ouverte(s)`
      : `🌐 Aucune session partagée ouverte`;
    sessBadge.onclick = () => { if (typeof showSessionsModal === "function") showSessionsModal(); };
  }
  if (!listEl) return;
  if (!players.length) {
    listEl.innerHTML = `<span class="portal-online-empty">Aucun opérateur connecté en ce moment. Soyez le premier à prendre votre garde !</span>`;
    return;
  }
  const deptName = code => (typeof DEPARTEMENTS !== "undefined" && DEPARTEMENTS[code]) ? `${DEPARTEMENTS[code].nom} (${code})` : (code ? `Dépt ${code}` : "");
  listEl.innerHTML = players.map(p => {
    const isMulti = p.status === "multi";
    const icon = p.badgeIcon || (p.isAdmin ? "👑" : "🛡️");
    let where = "Sur l'accueil";
    if (isMulti) {
      where = `En session « ${p.sessionName || "Garde"} »${p.poste ? ` [P${p.poste}]` : ""}${p.openedBy ? ` · ouverte par ${p.openedBy}` : ""}`;
    } else if (p.status === "solo") {
      where = `En garde solo${p.dept ? " · " + deptName(p.dept) : ""}`;
    } else if (p.status === "postes") {
      where = "Sélection du poste";
    }
    return `<div class="online-player-chip ${isMulti ? "in-multi" : ""}" title="${esc(p.rank || p.role || "Opérateur")} · ${esc(where)}">
      <span>${esc(icon)}</span>
      <b>${esc(p.username)}</b>
      ${p.isAdmin ? `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:#422006;color:#fef08a;border:1px solid #f59e0b;font-weight:700">Admin</span>` : ""}
      <span class="online-player-meta">· ${esc(where)}</span>
    </div>`;
  }).join("");
}
window.renderPortalOnlinePlayers = renderPortalOnlinePlayers;

function openPostesScreen(){
  if(typeof isMaintenanceActive === "function" && isMaintenanceActive()){
    const isAdmin = typeof isCurrentUserAdmin === "function" ? isCurrentUserAdmin() : false;
    if(!isAdmin){
      updateMaintenanceUI();
      return;
    }
  }
  localStorage.setItem("r14_view_mode","postes");
  if(portalScreen){
    portalScreen.classList.add("hide");
    portalScreen.hidden=true;
  }
  if(pScreen){
    pScreen.classList.remove("hide");
    pScreen.hidden=false;
  }
  if($("#inpSessionName")&&G.session)$("#inpSessionName").value=G.session.name||"SDIS 14 - Garde opérationnelle";
  if($("#inpOperator"))$("#inpOperator").value=getCurrentUser()||"";
  const statusEl=$("#lblSessionStatus");
  if(statusEl){
    statusEl.textContent=`Session active : ${G.handled} traitée(s) · Score ${G.score} pts`;
  }
  updatePosteUI();
}

function enterGameConsole(){
  if(typeof isMaintenanceActive === "function" && isMaintenanceActive()){
    const isAdmin = typeof isCurrentUserAdmin === "function" ? isCurrentUserAdmin() : false;
    if(!isAdmin){
      updateMaintenanceUI();
      return;
    }
  }
  if(!isUserLoggedIn()){
    showAuthModal(getAccounts().length===0?"register":"login");
    return;
  }
  sessionDeleted=false;
  try{localStorage.removeItem("r14_session_deleted");}catch(e){}
  // Si la session avait été mise en pause (retour accueil / dernier joueur parti), décaler tous les chronos avant de relancer la simulation
  if(pauseStartedAt > 0){
    const pauseGap = Math.max(0, Date.now() - pauseStartedAt);
    if(pauseGap > 2000 && typeof shiftAllSimTimers === "function"){
      shiftAllSimTimers(pauseGap);
      const openCount = (G.ints || []).filter(i => i && !i.closed).length;
      if((openCount > 0 || pauseGap > 5000) && typeof logEv === "function"){
        const min = Math.floor(pauseGap / 60000);
        const durTxt = min >= 60 ? `${Math.floor(min/60)} h ${String(min%60).padStart(2,"0")} min` : (min > 0 ? `${min} min` : `${Math.round(pauseGap/1000)} s`);
        logEv(`▶ Session reprise après ${durTxt} de pause : ${openCount} intervention(s) en cours conservée(s).`, "ok");
      }
    }
  }
  sessionActive=true;
  simPaused=false;
  window.simPaused=false;
  pauseStartedAt=0;
  window.pauseStartedAt=0;
  window._pausedByEmpty=false;
  if(typeof updatePauseUI === "function") updatePauseUI();
  if(typeof window!=="undefined" && window.R14Rewards){
    if(typeof window.R14Rewards.ensureShiftChallenges==="function") window.R14Rewards.ensureShiftChallenges(false);
    if(typeof window.R14Rewards.drawRewardHUD==="function") window.R14Rewards.drawRewardHUD();
  }
  localStorage.setItem("r14_view_mode","console");
  if(!G.session)G.session={name:"SDIS 14 - Garde opérationnelle",operator:getCurrentUser(),poste:1};
  if($("#inpSessionName")&&$("#inpSessionName").value)G.session.name=$("#inpSessionName").value;
  G.session.operator=getCurrentUser();
  G.session.poste=curPoste;
  const activeCard=document.querySelector(`.poste-card[data-poste="${curPoste}"]`);
  if(activeCard)G.session.role=activeCard.dataset.role;
  updatePosteUI();
  if(portalScreen){
    portalScreen.classList.add("hide");
    portalScreen.hidden=true;
  }
  if(pScreen){
    pScreen.classList.add("hide");
    pScreen.hidden=true;
  }
  saveSession();
  if(typeof resizeMap === "function") resizeMap();
  setTimeout(()=>{ if(typeof resizeMap === "function") resizeMap(); }, 200);
  // Premier appel quelques secondes après la prise de poste, puis rythme réaliste
  setTimeout(()=>{ try{ if(sessionActive && !(typeof simPaused!=="undefined"&&simPaused) && !(typeof callsPaused!=="undefined"&&callsPaused) && !G.calls.some(c=>c.state==="ringing") && !G.ints.some(i=>!i.closed)) spawnCall(); }catch(e){} }, 5000);
  if(typeof scheduleNextCall==="function")scheduleNextCall();
  sync();
  if(typeof maybeAutoOpenSessionTutorial === "function"){
    setTimeout(()=>{ try{ maybeAutoOpenSessionTutorial(); }catch(e){} }, 550);
  }
}

// Bouton Accueil / Quitter la session directement depuis la console
$("#bHome")?.addEventListener("click",()=>{
  if(confirm("Mettre la session en pause et retourner à l'accueil First Responder 112 France ?\n(Toutes vos interventions en cours restent en pause et seront reprises exactement là où vous en étiez)")){
    showPortal();
  }
});

// Bouton Réinitialiser depuis la console
$("#bResetTop")?.addEventListener("click",()=>{
  if(confirm("Voulez-vous vraiment réinitialiser la garde ? Tous les scores et fiches en cours seront remis à zéro.")){
    clearSession();
    location.reload();
  }
});

// Boutons du portail
$("#btnResumeSession")?.addEventListener("click",()=>{
  if(!isUserLoggedIn()){
    showAuthModal(getAccounts().length===0?"register":"login");
    return;
  }
  enterGameConsole();
});

$("#btnDeleteResumeSession")?.addEventListener("click",()=>{
  if(confirm("Voulez-vous vraiment supprimer définitivement cette session en cours ?\nToutes les interventions et les scores de cette garde seront effacés.")){
    clearSession();
    const resCard=$("#portalResumeCard");
    if(resCard) resCard.style.display="none";
    showPortal();
  }
});

$("#btnCreateSession")?.addEventListener("click",()=>{
  if(!isUserLoggedIn()){
    showAuthModal(getAccounts().length===0?"register":"login");
    return;
  }
  openPostesScreen();
});

$("#btnHeroRegister")?.addEventListener("click",()=>{
  showAuthModal("register");
});
$("#btnHeroLogin")?.addEventListener("click",()=>{
  showAuthModal("login");
});
$("#btnHeroLogout")?.addEventListener("click",()=>{
  logoutAccount();
  updateUserUI();
  showPortal();
  showAuthModal("login");
  const fb=$("#loginFeedback");
  if(fb){
    fb.className="info";
    fb.style.display="block";
    fb.textContent="Vous avez été déconnecté avec succès. Vous pouvez maintenant vous reconnecter ou créer un compte.";
  }
  if($("#loginUser"))$("#loginUser").value="";
  if($("#loginPass"))$("#loginPass").value="";
});

$("#btnNavHome")?.addEventListener("click",showPortal);
$("#portalBrandLogo")?.addEventListener("click",showPortal);
$("#bHomeFromPostes")?.addEventListener("click",showPortal);

// Tutoriel du jeu & guide opérationnel (navigation & onglets interactifs)
const scrollToTuto = () => {
  const sec = $("#portalTutorialSection");
  if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
};
$("#btnNavTutorial")?.addEventListener("click", () => {
  showPortal();
  setTimeout(scrollToTuto, 60);
});
$("#btnHeroTutorial")?.addEventListener("click", scrollToTuto);
$("#btnHeroTutorialUser")?.addEventListener("click", scrollToTuto);
$("#btnTutoScrollTop")?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

const TOTAL_TUTO_TABS = 12;
function getActiveTutorialTab() {
  const active = document.querySelector(".tuto-tab-btn.active");
  return active ? (Number(active.getAttribute("data-tuto-tab")) || 1) : 1;
}
function setTutorialTab(tabNum, scrollIntoView = false) {
  const btns = document.querySelectorAll(".tuto-tab-btn");
  const total = btns.length || TOTAL_TUTO_TABS;
  const n = Math.max(1, Math.min(total, Number(tabNum) || 1));
  btns.forEach(b => b.classList.toggle("active", Number(b.getAttribute("data-tuto-tab")) === n));
  document.querySelectorAll(".tuto-card").forEach(c => {
    c.classList.toggle("active", c.id === `tutoCard${n}`);
  });
  const ind = $("#tutoStepIndicator");
  if (ind) ind.textContent = `Étape ${n} / ${total}`;
  const prevBtn = $("#btnTutoPrev");
  const nextBtn = $("#btnTutoNext");
  if (prevBtn) prevBtn.disabled = n <= 1;
  if (nextBtn) nextBtn.disabled = n >= total;
  if (scrollIntoView) {
    const sec = $("#portalTutorialSection");
    if (sec && typeof sec.scrollIntoView === "function") {
      sec.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

document.addEventListener("click", (e) => {
  const tabBtn = e.target.closest(".tuto-tab-btn");
  if (tabBtn) {
    setTutorialTab(tabBtn.getAttribute("data-tuto-tab"), false);
    return;
  }
  if (e.target.closest("#btnTutoPrev")) {
    setTutorialTab(getActiveTutorialTab() - 1, true);
    return;
  }
  if (e.target.closest("#btnTutoNext")) {
    setTutorialTab(getActiveTutorialTab() + 1, true);
  }
});
setTutorialTab(1, false);

// Boutons des postes
if(pBtn)pBtn.onclick=()=>openPostesScreen();
if(bOpenSess)bOpenSess.onclick=()=>openPostesScreen();
const qBtn=$("#bQuitSession");
if(qBtn)qBtn.onclick=()=>{
  if(pScreen){pScreen.classList.add("hide");pScreen.hidden=true;}
  if(localStorage.getItem("r14_view_mode")==="postes")showPortal();
};
const bJoin=$("#bJoinSession");
if(bJoin)bJoin.onclick=enterGameConsole;

const bReset=$("#bResetSession");
if(bReset)bReset.onclick=()=>{
  if(confirm("Voulez-vous vraiment réinitialiser la session ? Tous les scores et historiques en cours seront remis à zéro.")){
    clearSession();
    location.reload();
  }
};

document.querySelectorAll(".poste-card").forEach(card=>{
  card.onclick=()=>{
    curPoste=+card.dataset.poste;
    if(!G.session)G.session={name:"SDIS 14 - Garde opérationnelle",operator:getCurrentUser(),poste:1};
    G.session.poste=curPoste;
    G.session.role=card.dataset.role;
    updatePosteUI();
    enterGameConsole();
  };
});

// =========================================================================
// MODALE AUTH / PROFILS UTILISATEURS (Connexion, Inscription, Déconnexion)
// =========================================================================
function renderQuickAccounts(){
  const el=$("#existingAccountsQuick");if(!el)return;
  const accs=getAccounts();
  if(!accs.length){el.innerHTML="";return;}
  el.innerHTML='<span style="display:block;margin-bottom:4px;font-size:11px;color:var(--mut)">Comptes enregistrés sur ce simulateur :</span><div class="acc-quick-list">'
    +accs.map(a=>`<span class="acc-chip" data-user="${esc(a.username)}">👤 ${esc(a.username)}</span>`).join("")
    +'</div>';
  el.querySelectorAll(".acc-chip").forEach(chip=>{
    chip.onclick=()=>{
      const u=chip.dataset.user;
      if($("#loginUser"))$("#loginUser").value=u;
      if($("#loginPass"))$("#loginPass").focus();
      if($("#loginFeedback"))$("#loginFeedback").style.display="none";
    };
  });
}

function updateUserUI(){
  const loggedIn=isUserLoggedIn();
  const isAdmin=typeof isCurrentUserAdmin==="function"?isCurrentUserAdmin():false;
  const u=getCurrentUser();
  const pName=$("#portalUserName");
  const pUserBtn=$("#btnUserProfile");
  if(pName)pName.textContent=loggedIn?u:"Connexion / Inscription";
  if(pUserBtn){
    if(loggedIn){
      pUserBtn.classList.remove("guest");
      pUserBtn.title=`Mon compte opérateur (${u})${isAdmin?' · Administrateur':''}`;
    }else{
      pUserBtn.classList.add("guest");
      pUserBtn.title="Se connecter ou créer un compte";
    }
  }
  if($("#pUserTop"))$("#pUserTop").textContent=loggedIn?(`👤 ${u}${isAdmin?' (Admin)':''}`):"👤 Invité";
  if(typeof window!=="undefined" && window.R14Rewards && typeof window.R14Rewards.drawRewardHUD==="function") window.R14Rewards.drawRewardHUD();
  if($("#inpOperator"))$("#inpOperator").value=loggedIn?u:"";
  const tProf=$("#tabProfile");
  if(tProf)tProf.style.display=loggedIn?"inline-block":"none";

  // Contrôle de visibilité des réglages IA & Administration : STRICTEMENT RÉSERVÉ À L'ADMINISTRATEUR CONNECTÉ
  const btnNavAI=$("#btnNavAISettings");
  if(btnNavAI)btnNavAI.style.display=(loggedIn&&isAdmin)?"inline-block":"none";

  const btnNavAcc=$("#btnNavAccounts");
  if(btnNavAcc)btnNavAcc.style.display=(loggedIn&&isAdmin)?"inline-block":"none";

  const profAdmin=$("#profAdminActions");
  if(profAdmin)profAdmin.style.display=(loggedIn&&isAdmin)?"block":"none";

  const bSet=$("#bSet");
  if(bSet)bSet.style.display=(loggedIn&&isAdmin)?"inline-block":"none";

  const bOpenAISettingsFromPostes=$("#bOpenAISettingsFromPostes");
  if(bOpenAISettingsFromPostes)bOpenAISettingsFromPostes.style.display=(loggedIn&&isAdmin)?"inline-block":"none";

  const pAI=$("#pAI");
  if(pAI)pAI.style.display=(loggedIn&&isAdmin)?"inline-block":"none";

  const bPauseCalls=$("#bPauseCalls");
  if(bPauseCalls)bPauseCalls.style.display=(loggedIn&&isAdmin)?"inline-flex":"none";

  const bAdminUnitsTop=$("#bAdminUnitsTop");
  if(bAdminUnitsTop)bAdminUnitsTop.style.display=(loggedIn&&isAdmin)?"inline-flex":"none";

  // Sécurité : si un compte non-admin prend la main hors mode invité, s'assurer que les appels ne restent pas figés
  if((typeof window==="undefined" || window.NET_ROLE!=="guest") && !(loggedIn&&isAdmin) && typeof callsPaused!=="undefined" && callsPaused){
    callsPaused=false;
    if(typeof window!=="undefined") window.callsPaused=false;
    if(typeof scheduleNextCall==="function") scheduleNextCall();
    if(typeof updatePauseUI==="function") updatePauseUI();
  }

  // Contrôle du mode maintenance et de la densité d'affichage
  updateMaintenanceUI();
}

function updateMaintenanceUI(){
  const maintActive = typeof isMaintenanceActive === "function" ? isMaintenanceActive() : false;
  const isAdmin = typeof isCurrentUserAdmin === "function" ? isCurrentUserAdmin() : false;

  // 1. Bandeau admin au sommet
  const adminBanner = $("#adminMaintBanner");
  if (adminBanner) {
    if (maintActive && isAdmin) {
      adminBanner.style.display = "flex";
      document.body.classList.add("has-admin-maint-banner");
    } else {
      adminBanner.style.display = "none";
      document.body.classList.remove("has-admin-maint-banner");
    }
  }

  // 2. Écran bloquant de maintenance pour les non-admins
  const maintScreen = $("#maintenanceScreen");
  if (maintScreen) {
    if (maintActive && !isAdmin) {
      maintScreen.style.display = "flex";
      if (typeof pScreen !== "undefined" && pScreen) {
        pScreen.classList.add("hide");
        pScreen.hidden = true;
      }
    } else {
      maintScreen.style.display = "none";
    }
  }

  // 3. Bouton maintenance dans la barre de navigation du portail
  const btnNavMaint = $("#btnNavMaintenance");
  if (btnNavMaint) {
    btnNavMaint.style.display = isAdmin ? "inline-block" : "none";
    btnNavMaint.textContent = maintActive ? "🚧 Maintenance : ACTIVE" : "🚧 Maintenance : OFF";
    btnNavMaint.classList.toggle("btn-maint-active", maintActive);
    btnNavMaint.style.color = maintActive ? "#fef08a" : "";
  }

  // 4. Carte maintenance dans la modale d'administration des comptes
  const lblMaint = $("#lblMaintToggle");
  const btnToggleMaint = $("#btnToggleMaintenanceState");
  if (lblMaint) {
    lblMaint.textContent = maintActive ? "Maintenance ACTIVÉE (Site restreint aux admins)" : "Maintenance DÉSACTIVÉE (Accès public ouvert)";
    lblMaint.style.color = maintActive ? "#ef4444" : "#10b981";
  }
  if (btnToggleMaint) {
    btnToggleMaint.textContent = maintActive ? "🔓 Ouvrir le site (Désactiver la maintenance)" : "🚧 Activer le mode maintenance";
    btnToggleMaint.style.background = maintActive ? "#065f46" : "#78350f";
    btnToggleMaint.style.borderColor = maintActive ? "#10b981" : "#f59e0b";
  }
}
window.updateMaintenanceUI = updateMaintenanceUI;

const DENSITY_KEY = "r14_density";
const DENSITY_LEVELS = ["compact", "standard", "large"];
const DENSITY_LABELS = {
  compact: "🔍 Zoom : Compact",
  standard: "🔍 Zoom : Standard",
  large: "🔍 Zoom : Agrandie"
};

function getSavedDensity(){
  try {
    const s = localStorage.getItem(DENSITY_KEY);
    if (s && DENSITY_LEVELS.includes(s)) return s;
  } catch(e){}
  return "compact";
}

function applyDensity(density){
  if (!DENSITY_LEVELS.includes(density)) density = "compact";
  try { localStorage.setItem(DENSITY_KEY, density); } catch(e){}
  document.body.classList.remove("density-compact", "density-standard", "density-large");
  document.body.classList.add("density-" + density);
  const btn = $("#btnToggleDensity");
  if (btn) btn.textContent = DENSITY_LABELS[density] || ("🔍 Zoom : " + density);
  if (typeof resizeMap === "function") setTimeout(resizeMap, 150);
}

function cycleDensity(){
  const cur = getSavedDensity();
  const idx = DENSITY_LEVELS.indexOf(cur);
  const next = DENSITY_LEVELS[(idx + 1) % DENSITY_LEVELS.length];
  applyDensity(next);
}
window.applyDensity = applyDensity;
window.cycleDensity = cycleDensity;
window.getSavedDensity = getSavedDensity;

const AUTO_FS_KEY = "r14_auto_fullscreen";
function isWindowsDesktopApp(){
  try {
    const ua = (typeof navigator !== "undefined" && navigator.userAgent) ? navigator.userAgent : "";
    if (!/Windows/i.test(ua)) return false;
    const standalone = !!(window.matchMedia && (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches
    ));
    const locSearch = (typeof location !== "undefined" && location.search) ? location.search : "";
    return standalone || /[?&]source=(winapp|pwa)(?:&|$)/.test(locSearch);
  } catch (_) { return false; }
}
function isDomFullscreen(){
  return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
}
function isNativeWindowFullscreen(){
  try {
    if (window.matchMedia && window.matchMedia("(display-mode: fullscreen)").matches) return true;
    if (typeof screen !== "undefined" && screen && screen.width >= 800 && screen.height >= 500) {
      const iw = typeof window.innerWidth === "number" ? window.innerWidth : 0;
      const ih = typeof window.innerHeight === "number" ? window.innerHeight : 0;
      if (Math.abs(iw - screen.width) <= 6 && Math.abs(ih - screen.height) <= 6) return true;
    }
  } catch (_) {}
  return false;
}
function isBrowserFullscreen(){
  return isDomFullscreen() || isNativeWindowFullscreen();
}
function getAutoFullscreenPref(){
  try {
    const v = localStorage.getItem(AUTO_FS_KEY);
    if (v === "1") return true;
    if (v === "0") return false;
  } catch (_) {}
  return isWindowsDesktopApp();
}
function setAutoFullscreenPref(val){
  const flag = !!val;
  try { localStorage.setItem(AUTO_FS_KEY, flag ? "1" : "0"); } catch (_) {}
  const chk = $("#set_autoFullscreen");
  if (chk) chk.checked = flag;
  return flag;
}
function updateFullscreenBtn(){
  const btn = $("#bFullscreen");
  if (!btn) return;
  const domFs = isDomFullscreen();
  const natFs = !domFs && isNativeWindowFullscreen();
  const fs = domFs || natFs;
  btn.textContent = domFs ? "🗗 Quitter plein écran" : (natFs ? "🗗 Plein écran (F11)" : "⛶ Plein écran");
  btn.classList.toggle("on", fs);
  btn.title = domFs
    ? "Quitter le plein écran navigateur (ou touche Échap)"
    : (natFs ? "Plein écran Windows actif (touche F11 pour revenir en fenêtre · Alt+F4 pour quitter)" : "Passer le jeu en plein écran complet (masque la barre des tâches · F11 ou Échap pour quitter)");
  if (typeof resizeMap === "function") setTimeout(resizeMap, 150);
}
function requestAppFullscreen(opts = {}){
  const silent = !!opts.silent;
  const savePref = opts.savePref !== false;
  if (savePref) setAutoFullscreenPref(true);
  if (isBrowserFullscreen()) {
    updateFullscreenBtn();
    return true;
  }
  const docEl = document.documentElement;
  try {
    const req = docEl && (docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.mozRequestFullScreen || docEl.msRequestFullscreen);
    if (req) {
      let res;
      if (req === docEl.requestFullscreen) {
        try { res = req.call(docEl, { navigationUI: "hide" }); }
        catch (_) { res = req.call(docEl); }
      } else {
        res = req.call(docEl);
      }
      if (res && typeof res.then === "function") {
        res.then(updateFullscreenBtn).catch(() => { if (!silent && typeof logEv === "function") logEv("Plein écran refusé par le navigateur", "warn"); });
      } else {
        updateFullscreenBtn();
      }
      return true;
    } else if (!silent && typeof logEv === "function") {
      logEv("Plein écran non supporté par ce navigateur (essayez F11)", "warn");
    }
  } catch (e) {
    if (!silent && typeof logEv === "function") logEv("Impossible de basculer le plein écran", "warn");
  }
  return false;
}
function exitAppFullscreen(){
  setAutoFullscreenPref(false);
  try {
    if (isDomFullscreen()) {
      const ex = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
      if (ex) {
        const res = ex.call(document);
        if (res && typeof res.then === "function") res.then(updateFullscreenBtn).catch(() => {});
        else updateFullscreenBtn();
      }
    } else if (isNativeWindowFullscreen()) {
      if (typeof logEv === "function") logEv("Plein écran Windows actif : appuyez sur F11 pour revenir en mode fenêtre (Alt+F4 pour quitter).", "info");
      updateFullscreenBtn();
    }
  } catch (e) {
    if (typeof logEv === "function") logEv("Impossible de quitter le plein écran", "warn");
  }
}
function toggleFullscreen(){
  if (!isBrowserFullscreen()) requestAppFullscreen({ silent: false, savePref: true });
  else exitAppFullscreen();
}
let _autoFsGestureBound = false;
function armAutoFullscreenOnFirstGesture(){
  if (_autoFsGestureBound || typeof document === "undefined" || typeof document.addEventListener !== "function") return;
  if (!getAutoFullscreenPref() || isBrowserFullscreen()) return;
  _autoFsGestureBound = true;
  const cleanup = () => {
    try {
      if (typeof document.removeEventListener === "function") {
        document.removeEventListener("pointerdown", onFirstGesture, true);
        document.removeEventListener("keydown", onFirstKey, true);
      }
    } catch (_) {}
    _autoFsGestureBound = false;
  };
  const onFirstGesture = ev => {
    const t = ev && ev.target;
    if (t && typeof t.closest === "function" && t.closest("#bFullscreen")) return;
    cleanup();
    if (getAutoFullscreenPref() && !isBrowserFullscreen()) {
      requestAppFullscreen({ silent: true, savePref: false });
    }
  };
  const onFirstKey = ev => {
    const k = ev && ev.key;
    if (k === "Escape" || k === "F11" || k === "Alt" || k === "Control" || k === "Meta" || k === "Shift") return;
    cleanup();
    if (getAutoFullscreenPref() && !isBrowserFullscreen()) {
      requestAppFullscreen({ silent: true, savePref: false });
    }
  };
  document.addEventListener("pointerdown", onFirstGesture, true);
  document.addEventListener("keydown", onFirstKey, true);
}
window.isDomFullscreen = isDomFullscreen;
window.isNativeWindowFullscreen = isNativeWindowFullscreen;
window.isBrowserFullscreen = isBrowserFullscreen;
window.getAutoFullscreenPref = getAutoFullscreenPref;
window.setAutoFullscreenPref = setAutoFullscreenPref;
window.requestAppFullscreen = requestAppFullscreen;
window.exitAppFullscreen = exitAppFullscreen;
window.armAutoFullscreenOnFirstGesture = armAutoFullscreenOnFirstGesture;
window.toggleFullscreen = toggleFullscreen;
window.updateFullscreenBtn = updateFullscreenBtn;

function showAuthModal(tabName="profile"){
  if(!authModal)return;
  const tLog=$("#tabLogin"),tReg=$("#tabRegister"),tProf=$("#tabProfile");
  const fLog=$("#formLogin"),fReg=$("#formRegister"),vProf=$("#userProfileView"),fForg=$("#formForgot");
  const loggedIn=isUserLoggedIn();

  if(!loggedIn && tabName==="profile") tabName="login";

  function setTab(name){
    tLog?.classList.toggle("on",name==="login");
    tReg?.classList.toggle("on",name==="register");
    tProf?.classList.toggle("on",name==="profile");
    if(fLog)fLog.style.display=name==="login"?"block":"none";
    if(fReg)fReg.style.display=name==="register"?"block":"none";
    if(vProf)vProf.style.display=name==="profile"?"block":"none";
    if(fForg)fForg.style.display=name==="forgot"?"block":"none";
    const fTok=$("#formResetWithToken");
    if(fTok)fTok.style.display=name==="tokenReset"?"block":"none";
    
    if(name==="login"){
      renderQuickAccounts();
    }else if(name==="profile"){
      const delPass=$("#profDeleteAccPass"), delFb=$("#profDeleteAccFeedback"), delDet=$("#profDeleteAccDetails");
      if(delPass)delPass.value="";
      if(delFb)delFb.style.display="none";
      if(delDet)delDet.open=false;
      const prof=getUserProfile(getCurrentUser());
      if(prof){
        if($("#profUsername"))$("#profUsername").textContent=prof.username;
        if($("#profEmail"))$("#profEmail").textContent=prof.email||"Non renseigné";
        const eb = $("#profEmailBadge");
        if(eb){
          if(prof.emailVerified){
            eb.className = "email-verified-pill";
            eb.textContent = "✅ Email vérifié";
            eb.title = "Adresse email confirmée et certifiée";
            eb.onclick = null;
          } else {
            eb.className = "email-unverified-pill";
            eb.textContent = "⚠️ Email non vérifié (Renvoyer le lien)";
            eb.title = "Cliquez pour renvoyer le mail de confirmation";
            eb.onclick = (e) => {
              e.preventDefault();
              sendAccountConfirmationEmail(prof);
            };
          }
        }
        const isAdm = prof.isAdmin || prof.role === "Administrateur" || prof.role === "admin";
        if($("#profRole")){
          $("#profRole").textContent = isAdm ? "👑 Administrateur du site" : (prof.role || "Opérateur CTA");
          $("#profRole").className = isAdm ? "pill loc badge-role-admin" : "pill loc";
        }
        if($("#profHandled"))$("#profHandled").textContent=prof.handled||0;
        if($("#profScore"))$("#profScore").textContent=(prof.score||0)+" pts";
        if($("#profPlayTime"))$("#profPlayTime").textContent=formatPlayTimeFr(prof.playTimeSec||0);
        if($("#profRank"))$("#profRank").textContent=prof.rank||(isAdm ? "Commandant" : "Caporal");
        const pNotify = $("#profNotifyUpdates");
        const pNotifySt = $("#profNotifyUpdatesState");
        if (pNotify) {
          pNotify.checked = prof.notifyUpdates !== false;
          if (pNotifySt) pNotifySt.textContent = pNotify.checked ? "Activé" : "Désactivé";
        }
        if(typeof window!=="undefined" && window.R14Rewards && typeof window.R14Rewards.renderProfileRewards==="function") window.R14Rewards.renderProfileRewards();
        const pAdm = $("#profAdminActions");
        if(pAdm) pAdm.style.display = isAdm ? "block" : "none";
      }
    }
  }

  const pNotifyChk = $("#profNotifyUpdates");
  if (pNotifyChk && !pNotifyChk._frBound) {
    pNotifyChk._frBound = true;
    pNotifyChk.addEventListener("change", () => {
      const want = !!pNotifyChk.checked;
      const res = typeof window.updateMyEmailPrefs === "function" ? window.updateMyEmailPrefs(want) : { ok: false, error: "Fonction indisponible" };
      const st = $("#profNotifyUpdatesState");
      if (!res || !res.ok) {
        pNotifyChk.checked = !want;
        alert((res && res.error) || "Impossible de mettre à jour votre préférence email.");
        return;
      }
      if (st) st.textContent = want ? "Activé ✔" : "Désactivé";
      if (typeof logEv === "function") logEv(want ? "📣 Alertes nouveautés activées sur votre email." : "🔕 Alertes nouveautés désactivées pour votre compte.", "ok");
    });
  }

  if(tLog)tLog.onclick=()=>{
    if($("#loginFeedback"))$("#loginFeedback").style.display="none";
    setTab("login");
  };
  if(tReg)tReg.onclick=()=>{
    if($("#regFeedback"))$("#regFeedback").style.display="none";
    setTab("register");
  };
  if(tProf)tProf.onclick=()=>setTab("profile");

  const lToReg = $("#linkToRegister"); if(lToReg) lToReg.onclick = e => { e.preventDefault(); setTab("register"); };
  const lToLog = $("#linkToLogin"); if(lToLog) lToLog.onclick = e => { e.preventDefault(); setTab("login"); };
  const lForgot = $("#linkForgotPass"); if(lForgot) lForgot.onclick = e => {
    e.preventDefault();
    if($("#loginFeedback"))$("#loginFeedback").style.display="none";
    if($("#forgotFeedback"))$("#forgotFeedback").style.display="none";
    const curVal = $("#loginUser")?.value || "";
    if($("#forgotUser") && curVal) $("#forgotUser").value = curVal;
    setTab("forgot");
  };
  const lFToLog = $("#linkForgotToLogin"); if(lFToLog) lFToLog.onclick = e => { e.preventDefault(); setTab("login"); };
  const lFToReg = $("#linkForgotToRegister"); if(lFToReg) lFToReg.onclick = e => { e.preventDefault(); setTab("register"); };
  const lTToLog = $("#linkTokenResetToLogin"); if(lTToLog) lTToLog.onclick = e => { e.preventDefault(); setTab("login"); };

  updateUserUI();
  setTab(tabName);
  try{authModal.showModal();}catch(e){}
}

let activeResetSecurityToken = "";

$("#btnUserProfile")?.addEventListener("click",()=>{
  showAuthModal(isUserLoggedIn()?"profile":"login");
});
$("#pUserTop")?.addEventListener("click",()=>{
  showAuthModal(isUserLoggedIn()?"profile":"login");
});
$("#btnCloseAuth")?.addEventListener("click",()=>authModal?.close());

$("#btnDoLogin")?.addEventListener("click",()=>{
  const user=$("#loginUser")?.value,pass=$("#loginPass")?.value;
  const fb=$("#loginFeedback");
  const res=loginAccount(user,pass);
  if(!res.ok){
    if(fb){
      fb.className="err";
      fb.style.display="block";
      if(res.notRegistered){
        fb.innerHTML=`${esc(res.error)} <div style="margin-top:6px"><a href="#" id="loginErrToReg" style="color:#60a5fa;font-weight:700;text-decoration:underline">👉 Créer votre compte opérateur maintenant</a></div>`;
        $("#loginErrToReg")?.addEventListener("click",(e)=>{
          e.preventDefault();
          showAuthModal("register");
          if($("#regUser"))$("#regUser").value=user && user.includes("@")?user.split("@")[0]:user;
          if($("#regEmail") && user && user.includes("@"))$("#regEmail").value=user;
        });
      } else {
        fb.textContent="Erreur : "+res.error;
      }
    }else alert(res.error);
    return;
  }
  if(fb){
    fb.className="ok";
    fb.style.display="block";
    fb.textContent="Connexion réussie ! Bon retour, "+res.account.username+".";
  }
  updateUserUI();
  showPortal();
  drawTop();
  setTimeout(()=>{
    authModal?.close();
    if(fb)fb.style.display="none";
  },700);
});

// Demande d'envoi du lien de réinitialisation sécurisé par email
$("#btnDoRequestReset")?.addEventListener("click",()=>{
  const user=$("#forgotUser")?.value||"";
  const fb=$("#forgotFeedback");

  if(!user){
    if(fb){ fb.className="err"; fb.style.display="block"; fb.textContent="Veuillez renseigner votre nom d'utilisateur ou votre adresse email."; }
    return;
  }

  const res = typeof requestPasswordReset === "function" ? requestPasswordReset(user) : resetPassword(user);
  if(!res.ok){
    if(fb){
      fb.className="err";
      fb.style.display="block";
      if(res.notRegistered){
        fb.innerHTML=`${esc(res.error)} <div style="margin-top:6px"><a href="#" id="forgotErrToReg" style="color:#60a5fa;font-weight:700;text-decoration:underline">👉 Créer votre compte opérateur maintenant</a></div>`;
        $("#forgotErrToReg")?.addEventListener("click",(e)=>{
          e.preventDefault();
          showAuthModal("register");
          if($("#regUser"))$("#regUser").value=user && user.includes("@")?user.split("@")[0]:user;
          if($("#regEmail") && user && user.includes("@"))$("#regEmail").value=user;
        });
      } else {
        fb.textContent="Erreur : "+res.error;
      }
    }else alert(res.error);
    return;
  }

  const safeHref = (u) => {
    const s = String(u || "").trim();
    return (/^https?:\/\//i.test(s) || (s.startsWith("/") && !s.startsWith("//"))) ? s : "#";
  };
  if(fb){
    if (res.serverHandled && !res.mailSent) {
      fb.className="err";
      fb.style.display="block";
      fb.innerHTML=`⚠️ Compte trouvé (<b>${esc(res.maskedEmail)}</b>), mais le serveur SMTP n'a pas encore pu délivrer l'email : <code>${esc(res.mailError || "Postfix non démarré ou port 25 bloqué")}</code>.<br><span style="font-size:11px;color:#cbd5e1">Exécutez le script <code>bash /opt/fr112-sessions/setup-smtp.sh</code> sur votre CT 101 ou demandez à un administrateur de réinitialiser votre mot de passe (🔑).</span>${res.link ? `<div style="margin-top:6px"><a href="${esc(safeHref(res.link))}" style="color:#38bdf8;font-weight:700">🔗 Lien administrateur direct de secours</a></div>` : ""}`;
    } else {
      fb.className="ok";
      fb.style.display="block";
      const fromAddr = res.fromEmail || "webmaster.frresponder112@gulehome.fr";
      fb.innerHTML=`✉️ Un email de réinitialisation avec lien sécurisé à usage unique a été envoyé par <b>${esc(fromAddr)}</b> vers <b>${esc(res.maskedEmail)}</b>.<br><span style="font-size:11px;color:#94a3b8">Consultez votre messagerie (et le dossier Indésirables/Spam) pour définir votre nouveau mot de passe (valable 1 heure). Cette adresse d'envoi ne reçoit aucun email.</span>`;
    }
  }
});

// Validation et application du nouveau mot de passe avec le jeton sécurisé
$("#btnDoApplyTokenReset")?.addEventListener("click",()=>{
  const pass=$("#tokenResetPass")?.value||"", passConfirm=$("#tokenResetPassConfirm")?.value||"";
  const fb=$("#tokenResetFeedback");

  if(!pass || pass.length < 3){
    if(fb){ fb.className="err"; fb.style.display="block"; fb.textContent="Le mot de passe doit contenir au moins 3 caractères."; }
    return;
  }
  if(pass !== passConfirm){
    if(fb){ fb.className="err"; fb.style.display="block"; fb.textContent="Les deux mots de passe saisis ne correspondent pas."; }
    return;
  }

  const res = typeof applyTokenPasswordReset === "function" ? applyTokenPasswordReset(activeResetSecurityToken, pass) : { ok: false, error: "Fonction non disponible" };
  if(!res.ok){
    if(fb){ fb.className="err"; fb.style.display="block"; fb.textContent="Erreur : "+res.error; }
    else alert(res.error);
    return;
  }

  if(fb){
    fb.className="ok";
    fb.style.display="block";
    fb.textContent="Mot de passe mis à jour avec succès ! Connexion automatique en cours...";
  }

  // Nettoyage de l'URL
  try {
    const u = new URL(window.location.href);
    u.searchParams.delete("action");
    u.searchParams.delete("token");
    window.history.replaceState({}, document.title, u.pathname + (u.search ? u.search : ""));
  } catch(e) {}

  updateUserUI();
  showPortal();
  drawTop();
  setTimeout(()=>{
    authModal?.close();
    if(fb)fb.style.display="none";
  },800);
});

// Modale d'aperçu officiel d'email
function showEmailNotificationModal(mailData){
  const dlg = $("#emailPreviewModal");
  if(!dlg) return;

  const safeHref = (u) => {
    const s = String(u || "").trim();
    return (/^https?:\/\//i.test(s) || (s.startsWith("/") && !s.startsWith("//"))) ? s : "#";
  };
  const safeBodyHtml = (html, fallbackText) => {
    const raw = String(html || "");
    if (!raw || typeof DOMParser !== "function") {
      return `<p style="white-space:pre-wrap">${esc(fallbackText || "")}</p>`;
    }
    try {
      const doc = new DOMParser().parseFromString(raw, "text/html");
      const allowed = new Set(["B", "STRONG", "I", "EM", "BR", "P", "UL", "OL", "LI", "SPAN", "CODE", "PRE", "H3", "H4", "DIV", "A"]);
      const sanitizeNode = (node) => {
        if (node.nodeType === 3) return node.cloneNode(false);
        if (node.nodeType !== 1) return null;
        if (!allowed.has(node.tagName)) {
          const frag = document.createDocumentFragment();
          Array.from(node.childNodes).forEach(ch => { const sc = sanitizeNode(ch); if (sc) frag.appendChild(sc); });
          return frag;
        }
        const el = document.createElement(node.tagName.toLowerCase());
        if (node.tagName === "A") {
          const hr = safeHref(node.getAttribute("href"));
          if (hr !== "#") { el.setAttribute("href", hr); el.setAttribute("rel", "noopener noreferrer"); }
        }
        Array.from(node.childNodes).forEach(ch => { const sc = sanitizeNode(ch); if (sc) el.appendChild(sc); });
        return el;
      };
      const wrap = document.createElement("div");
      Array.from(doc.body.childNodes).forEach(ch => { const sc = sanitizeNode(ch); if (sc) wrap.appendChild(sc); });
      return wrap.innerHTML || `<p style="white-space:pre-wrap">${esc(fallbackText || "")}</p>`;
    } catch (_) {
      return `<p style="white-space:pre-wrap">${esc(fallbackText || "")}</p>`;
    }
  };
  if($("#epTitle")) $("#epTitle").textContent = (mailData.action === "confirm_email") ? "✉️ Confirmation de compte opérateur" : "🔐 Réinitialisation de mot de passe";
  if($("#epRecipient")) $("#epRecipient").textContent = `Destinataire : ${mailData.to} ${mailData.username ? "("+mailData.username+")" : ""}`;
  if($("#epSubject")) $("#epSubject").textContent = `Objet : ${mailData.subject}`;
  if($("#epBodyContent")) $("#epBodyContent").innerHTML = safeBodyHtml(mailData.htmlBody, mailData.textBody);
  
  const safeLink = safeHref(mailData.link);
  const token = getParamFromUrl(safeLink, "token");

  const actBtn = $("#epActionBtn");
  if(actBtn){
    actBtn.href = safeLink;
    actBtn.textContent = (mailData.action === "confirm_email") ? "✅ Valider mon adresse email maintenant" : "🔒 Définir mon nouveau mot de passe";
    actBtn.onclick = (e) => {
      e.preventDefault();
      dlg.close();
      handleSecurityAction(mailData.action, token);
    };
  }

  if($("#epRawLink")) $("#epRawLink").textContent = mailData.link || "";

  const directBtn = $("#btnEpOpenDirect");
  if(directBtn){
    directBtn.onclick = () => {
      dlg.close();
      handleSecurityAction(mailData.action, token);
    };
  }

  const copyBtn = $("#btnEpCopyLink");
  if(copyBtn){
    copyBtn.onclick = () => {
      if(navigator.clipboard && mailData.link){
        navigator.clipboard.writeText(mailData.link).then(() => {
          const oldT = copyBtn.textContent;
          copyBtn.textContent = "✔ Lien copié !";
          setTimeout(() => { copyBtn.textContent = oldT; }, 2000);
        });
      } else if(mailData.link) {
        prompt("Copiez ce lien sécurisé :", mailData.link);
      }
    };
  }

  const mailtoBtn = $("#btnEpMailto");
  if(mailtoBtn && mailData.mailtoUrl && /^mailto:/i.test(String(mailData.mailtoUrl).trim())){
    mailtoBtn.href = mailData.mailtoUrl;
  }

  const badge = $("#epStatusBadge");
  if(badge){
    if (mailData.webhookPromise) {
      badge.innerHTML = `<span style="background:rgba(59,130,246,0.2);color:#93c5fd;border:1px solid #2563eb;padding:3px 8px;border-radius:4px;font-size:11px">📡 Envoi au serveur Webhook en cours...</span>`;
      mailData.webhookPromise.then(res => {
        if (res.success) {
          const modeLabel = res.status === "opaque-cors" ? "Transmis (no-cors)" : `HTTP ${res.status}`;
          badge.innerHTML = `<span style="background:rgba(16,185,129,0.2);color:#34d399;border:1px solid #059669;padding:3px 8px;border-radius:4px;font-size:11px">✅ Reçu par le Webhook (${modeLabel})</span>`;
        } else {
          badge.innerHTML = `<span style="background:rgba(239,68,68,0.2);color:#f87171;border:1px solid #b91c1c;padding:3px 8px;border-radius:4px;font-size:11px" title="${esc(res.message)}">⚠️ Non reçu par le Webhook : ${esc(res.message.slice(0, 40))}...</span>`;
        }
      });
    } else {
      badge.innerHTML = "<span>✉️ Message officiel sécurisé (mode local)</span>";
    }
  }

  try {
    if(!dlg.open) dlg.showModal();
  } catch(e) {}
}
window.showEmailNotificationModal = showEmailNotificationModal;

$("#btnCloseEmailPreview")?.addEventListener("click", () => {
  $("#emailPreviewModal")?.close();
});

function getParamFromUrl(urlStr, key){
  try {
    const u = new URL(urlStr, window.location.href);
    return u.searchParams.get(key) || "";
  } catch(e) {
    try {
      const qs = urlStr.split("?")[1] || "";
      const p = new URLSearchParams(qs);
      return p.get(key) || "";
    } catch(e2) {
      return "";
    }
  }
}

function handleSecurityAction(action, token){
  if(!token) return;
  if(action === "reset_password"){
    const verif = typeof verifySecurityToken === "function" ? verifySecurityToken(token) : { ok: false, error: "Fonction non disponible" };
    if(!verif.ok){
      alert(verif.error || "Ce lien de réinitialisation est invalide ou a expiré.");
      showAuthModal("forgot");
      return;
    }
    activeResetSecurityToken = token;
    if($("#tokenResetUsername")) $("#tokenResetUsername").textContent = verif.payload.u;
    if($("#tokenResetEmail")) $("#tokenResetEmail").textContent = verif.payload.e || "";
    if($("#tokenResetPass")) $("#tokenResetPass").value = "";
    if($("#tokenResetPassConfirm")) $("#tokenResetPassConfirm").value = "";
    if($("#tokenResetFeedback")) $("#tokenResetFeedback").style.display = "none";
    showAuthModal("tokenReset");
  } else if(action === "confirm_email"){
    const res = typeof confirmAccountEmail === "function" ? confirmAccountEmail(token) : { ok: false, error: "Fonction non disponible" };
    if(!res.ok){
      alert(res.error || "Ce lien de confirmation est invalide ou a expiré.");
      return;
    }
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete("action");
      u.searchParams.delete("token");
      window.history.replaceState({}, document.title, u.pathname + (u.search ? u.search : ""));
    } catch(e) {}
    updateUserUI();
    showPortal();
    drawTop();
    logEv(`✅ Adresse email (${res.account.email}) confirmée avec succès ! Compte opérateur certifié.`, "ok");
    alert(`✅ Adresse email (${res.account.email}) confirmée avec succès !\nVotre compte opérateur ${res.account.username} est désormais certifié.`);
  } else if(action === "unsubscribe_updates"){
    const res = typeof unsubscribeUpdateEmails === "function" ? unsubscribeUpdateEmails(token) : { ok: false, error: "Fonction non disponible" };
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete("action");
      u.searchParams.delete("token");
      window.history.replaceState({}, document.title, u.pathname + (u.search ? u.search : ""));
    } catch(e) {}
    if(!res.ok){
      alert(res.error || "Ce lien de désinscription est invalide.");
      return;
    }
    updateUserUI();
    logEv(`🔕 Désinscription aux bulletins de mise à jour confirmée (${res.username || ""}).`, "ok");
    alert(`🔕 Désinscription confirmée pour ${res.username || "votre compte"} (${res.maskedEmail || ""}).\nVous pouvez réactiver ces alertes à tout moment depuis « Mon profil ».`);
  }
}
window.handleSecurityAction = handleSecurityAction;

function checkUrlSecurityActions(){
  if(typeof window === "undefined" || !window.location) return;
  let act = "";
  let tok = "";
  try {
    const p = new URLSearchParams(window.location.search);
    act = p.get("action") || "";
    tok = p.get("token") || "";
    if(!act && window.location.hash){
      const hp = new URLSearchParams(window.location.hash.replace(/^#/, "?"));
      act = hp.get("action") || "";
      tok = hp.get("token") || "";
    }
  } catch(e) {}

  if(act && tok){
    setTimeout(() => {
      handleSecurityAction(act, tok);
    }, 250);
  }
}
window.checkUrlSecurityActions = checkUrlSecurityActions;

$("#btnDoRegister")?.addEventListener("click",()=>{
  const user=$("#regUser")?.value;
  const email=$("#regEmail")?.value;
  const role=$("#regRole")?.value;
  const pass=$("#regPass")?.value;
  const passConfirm=$("#regPassConfirm")?.value;
  const notifyUpdates=$("#regNotifyUpdates") ? !!$("#regNotifyUpdates").checked : true;
  const fb=$("#regFeedback");

  const res=createAccount(user,email,pass,passConfirm,role,null,notifyUpdates);
  if(!res.ok){
    if(fb){
      fb.className="err";
      fb.style.display="block";
      fb.textContent="Erreur : "+res.error;
    }else alert(res.error);
    return;
  }
  if(fb){
    fb.className="ok";
    fb.style.display="block";
    fb.innerHTML=`Compte créé avec succès ! Bienvenue, <b>${esc(res.account.username)}</b>.<br><span style="font-size:11px;color:#93c5fd">✉️ Un email de confirmation a été généré pour <b>${esc(res.account.email)}</b>.</span>`;
  }
  updateUserUI();
  showPortal();
  drawTop();
  setTimeout(()=>{
    authModal?.close();
    if(fb)fb.style.display="none";
  },1200);
});

$("#btnSwitchAccount")?.addEventListener("click",()=>{
  showAuthModal("login");
});

$("#btnLogout")?.addEventListener("click",()=>{
  logoutAccount();
  updateUserUI();
  drawTop();
  showAuthModal("login");
  const fb=$("#loginFeedback");
  if(fb){
    fb.className="info";
    fb.style.display="block";
    fb.textContent="Vous avez été déconnecté avec succès. Vous pouvez maintenant vous reconnecter ou créer un compte.";
  }
  if($("#loginUser"))$("#loginUser").value="";
  if($("#loginPass"))$("#loginPass").value="";
});

$("#btnDeleteMyAccount")?.addEventListener("click",async ()=>{
  const inp=$("#profDeleteAccPass"), fb=$("#profDeleteAccFeedback"), btn=$("#btnDeleteMyAccount");
  const pass=inp?inp.value:"";
  const showErr=msg=>{
    if(!fb)return;
    fb.style.display="block";
    fb.style.background="rgba(127,29,29,0.55)";
    fb.style.border="1px solid rgba(248,113,113,0.6)";
    fb.style.color="#fecaca";
    fb.textContent=msg;
  };
  if(!pass){showErr("Veuillez saisir votre mot de passe pour confirmer.");return;}
  if(typeof window.deleteMyAccount!=="function"){showErr("Fonction de suppression indisponible.");return;}
  if(typeof confirm==="function"&&!confirm("Supprimer définitivement votre compte et toutes vos données ? Cette action est irréversible."))return;
  if(btn)btn.disabled=true;
  const res=await window.deleteMyAccount(pass);
  if(btn)btn.disabled=false;
  if(!res||!res.ok){
    showErr((res&&res.error)||"Erreur lors de la suppression du compte.");
    return;
  }
  if(inp)inp.value="";
  if(fb)fb.style.display="none";
  updateUserUI();
  drawTop();
  showAuthModal("login");
  const lfb=$("#loginFeedback");
  if(lfb){
    lfb.className="info";
    lfb.style.display="block";
    lfb.textContent="Votre compte et vos données ont été supprimés définitivement.";
  }
  if($("#loginUser"))$("#loginUser").value="";
  if($("#loginPass"))$("#loginPass").value="";
});

// =========================================================================
// MODALE SESSIONS ACTIVES
// =========================================================================
function renderSessionsList(){
  const el=$("#sessionsList");if(!el)return;
  const summary=getSavedSessionSummary();
  if(!summary){
    el.innerHTML='<div class="empty">Aucune session active enregistrée.<br>Cliquez ci-dessous pour créer une nouvelle session de coordination.</div>';
    return;
  }
  el.innerHTML=`<div class="session-card-item">
    <div>
      <div class="session-card-title">${esc(summary.name)}</div>
      <div class="session-card-meta">Hôte : <b>${esc(summary.operator)}</b> · ${esc(summary.role)} · Score : <b style="color:var(--ok)">${summary.score} pts</b> (${summary.handled} traitées)</div>
      <div class="session-card-meta" style="font-size:11px;color:var(--mut)">Dernière activité : ${new Date(summary.updatedAt).toLocaleTimeString()}</div>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn acc" id="btnJoinFromList">▶ Rejoindre</button>
      <button class="btn red" id="btnDelFromList" title="Supprimer la session">🗑</button>
    </div>
  </div>`;

  $("#btnJoinFromList")?.addEventListener("click",()=>{
    sessionsModal?.close();
    enterGameConsole();
  });
  $("#btnDelFromList")?.addEventListener("click",()=>{
    if(confirm("Supprimer cette session ?")){
      clearSession();
      renderSessionsList();
      showPortal();
    }
  });
}

function showSessionsModal(){
  if(!sessionsModal)return;
  renderSessionsList();
  try{sessionsModal.showModal();}catch(e){}
}

$("#btnViewSessions")?.addEventListener("click",showSessionsModal);
$("#btnNavSessions")?.addEventListener("click",showSessionsModal);
$("#btnCloseSessions")?.addEventListener("click",()=>sessionsModal?.close());
$("#btnCloseSessionsBtn")?.addEventListener("click",()=>sessionsModal?.close());
$("#btnCreateFromSessions")?.addEventListener("click",()=>{
  sessionsModal?.close();
  openPostesScreen();
});

// Initialisation au chargement
updateUserUI();
if(localStorage.getItem("r14_session_deleted") === "true"){
  sessionDeleted = true;
}
const hasSaved = (!sessionDeleted && isUserLoggedIn()) ? loadSession() : false;
const savedMode = localStorage.getItem("r14_view_mode") || (hasSaved ? "console" : "portal");

if(!isUserLoggedIn()){
  sessionActive=false;
  showPortal();
  showAuthModal(getAccounts().length===0?"register":"login");
  if(getAccounts().length===0){
    const fb=$("#regFeedback");
    if(fb){
      fb.className="info";
      fb.style.display="block";
      fb.textContent="Bienvenue sur First Responder 112 France ! Veuillez créer votre profil opérateur pour démarrer la simulation.";
    }
  }
}else if(savedMode==="console"&&hasSaved&&!sessionDeleted){
  sessionActive=true;
  curPoste=(G.session&&G.session.poste)||1;
  const activeInt=G.ints.find(i=>!i.closed);
  if(activeInt)cur=activeInt.id;
  updatePosteUI();
  if(portalScreen){portalScreen.classList.add("hide");portalScreen.hidden=true;}
  if(pScreen){pScreen.classList.add("hide");pScreen.hidden=true;}
}else if(savedMode==="postes"){
  sessionActive=false;
  if(hasSaved){ simPaused=true; window.simPaused=true; pauseStartedAt=Date.now(); window.pauseStartedAt=pauseStartedAt; }
  openPostesScreen();
}else{
  sessionActive=false;
  if(hasSaved){ simPaused=true; window.simPaused=true; pauseStartedAt=Date.now(); window.pauseStartedAt=pauseStartedAt; }
  showPortal();
}

G.listeners.push(()=>{
  safeCall(drawMap,"listener-drawMap");
  if(isPointerDown) return;
  const a=document.activeElement;
  if(a&&a.matches("input,select,textarea")&&a.id!=="q")return;
  safeCall(drawFiche,"listener-drawFiche");
  draw({fromTick:true, skipMap:true});
});

// Générateur d'appels réaliste : loi de Poisson calibrée sur le nombre d'interventions par an,
// modulée par l'heure de la journée, la fin de semaine et la vitesse de simulation.
var callTimer=null;
function scheduleNextCall(){
  clearTimeout(callTimer);
  callTimer=null;
  if((typeof simPaused !== "undefined" && simPaused) || (typeof callsPaused !== "undefined" && callsPaused)) return;
  const delay=(typeof nextCallDelayMs==="function")?nextCallDelayMs():(60000+Math.random()*60000);
  callTimer=setTimeout(()=>{
    try{ if(sessionActive && !sessionDeleted && !simPaused && !(typeof callsPaused !== "undefined" && callsPaused) && !(typeof callBacklogFull==="function" && callBacklogFull())) spawnCall(); }catch(e){ console.error(e); }
    if((typeof simPaused === "undefined" || !simPaused) && (typeof callsPaused === "undefined" || !callsPaused)) scheduleNextCall();
  }, delay);
}
window.rescheduleCalls=scheduleNextCall;
scheduleNextCall();

// Rafraîchissement visuel récurrent (barres de décompte des appels et horloge)
setInterval(()=>{
  if(sessionActive && !isPointerDown){
    if(G.calls.some(c=>c.state==="ringing")) drawCalls();
    drawTop();
  }
}, 1000);

if(typeof initAI==="function"){
  initAI().then(()=>drawTop()).catch(()=>{});
}

(function(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
  const b=$("#bMic");if(b)b.hidden=false;let rec=null,on=false;
  if(b)b.onclick=()=>{
    if(on){rec.stop();return;}
    rec=new SR();rec.lang="fr-FR";rec.interimResults=false;
    rec.onresult=e=>{if($("#q")){$("#q").value=($("#q").value+" "+e.results[0][0].transcript).trim();send($("#q").value);}};
    rec.onstart=()=>{on=true;b.textContent="Stop";};
    rec.onend=()=>{on=false;b.textContent="Dicter";};
    rec.start();
  };
})();

function ownerBadgeIcon(it){
  return (it && (it.ownerBot || (typeof isAiOwner === "function" && isAiOwner(it.owner)))) ? "🤖" : "👤";
}

function updateAiSettingsUi(){
  const on = !!document.getElementById("set_aiPlayerEnabled")?.checked;
  const col = document.getElementById("aiPlayerCol");
  if (col) col.style.opacity = on ? "1" : "0.55";
  const hint = document.getElementById("setAiEstimate");
  if (hint) {
    const cnt = Math.max(1, Math.min(3, parseInt(document.getElementById("set_aiPlayerCount")?.value, 10) || 1));
    const nm = String(document.getElementById("set_aiPlayerName")?.value || "Opérateur IA").trim() || "Opérateur IA";
    hint.innerHTML = on
      ? `<b>${cnt} co-opérateur(s) IA actif(s)</b> (${esc(nm)}${cnt > 1 ? " 1.." + cnt : ""}) : le chat <code>💬 Salle</code> et le filtre <i>Mes dossiers / Toute la salle</i> fonctionnent même en solo !`
      : "Activez un ou plusieurs opérateurs IA pour tester le multijoueur (verrouillage, reprise de dossier, chat) ou partager les engins sous pression.";
  }
}

// =========================================================================
// PARAMÈTRES DE SESSION (modale type SIM Dispatcher)
// =========================================================================
function fillSettingsForm(s){
  Object.keys(DEFAULT_SETTINGS).forEach(k=>{
    const el=document.getElementById("set_"+k);if(!el)return;
    if(el.type==="checkbox")el.checked=!!s[k];else el.value=s[k];
  });
  const elAutoFs=document.getElementById("set_autoFullscreen");
  if(elAutoFs)elAutoFs.checked=typeof getAutoFullscreenPref==="function"?getAutoFullscreenPref():false;
  updateAiSettingsUi();
  updateCallEstimate();
}
function readSettingsForm(){
  const s=Object.assign({},SET);
  Object.keys(DEFAULT_SETTINGS).forEach(k=>{
    const el=document.getElementById("set_"+k);if(!el)return;
    if(el.type==="checkbox")s[k]=el.checked;
    else if(typeof DEFAULT_SETTINGS[k]==="string")s[k]=el.value||DEFAULT_SETTINGS[k];
    else{const v=parseFloat(el.value);s[k]=isNaN(v)?DEFAULT_SETTINGS[k]:v;}
  });
  if(s.depProMax<s.depProMin)s.depProMax=s.depProMin;
  if(s.depVolMax<s.depVolMin)s.depVolMax=s.depVolMin;
  if(s.hospMax<s.hospMin)s.hospMax=s.hospMin;
  s.aiPlayerCount=Math.max(1,Math.min(3,Math.round(s.aiPlayerCount||1)));
  s.aiPlayerPoste=Math.max(2,Math.min(6,Math.round(s.aiPlayerPoste||2)));
  return s;
}
function updateCallEstimate(){
  const el=$("#setCallEstimate");
  if(el){
    const n=parseFloat($("#set_intPerYear")?.value)||0;
    const cph=parseFloat($("#set_callsPerOpHour")?.value)||12;
    const gm=$("#set_gameMode")?.value||(typeof SET!=="undefined"?SET.gameMode:"assiste");
    const day=n/365,hour=day/24,spd=Math.max(1,SPEED);
    const realMin=hour>0?(60/hour)/spd:0;
    const D=(typeof meanCallIntervalRealSec==="function")?meanCallIntervalRealSec({ preview: true, intPerYear: n, callsPerOpHour: cph, gameMode: gm }):null;
    const fmtI=s=>s<60?Math.round(s)+" s":(s/60).toFixed(1)+" min";
    const expNote = gm === "expert"
      ? `<br><b style='color:#fbbf24'>🎓 Mode Expert actif :</b> cadence d'appels ÷2 (espacement réel double) · délai de décroché étendu à 8 min.`
      : (gm === "semi" ? `<br><b style='color:#38bdf8'>🟡 Mode Semi-Automatique actif :</b> fiche 112 auto-remplie, gestion manuelle des véhicules (délai décroché 6 min · +15 % pts).` : "");
    el.innerHTML=`≈ <b>${Math.round(day)}</b> appels / jour · <b>${hour.toFixed(1)}</b> / heure en moyenne<br>
      À la vitesse x${spd} : un appel toutes les <b>~${realMin<1?Math.round(realMin*60)+" s":realMin.toFixed(1)+" min"}</b> (réel), moins la nuit, plus en fin d'après-midi.<br>
      ${D&&isFinite(D.sec)?`Avec ${D.players} opérateur(s) connecté(s) : un appel toutes les <b>~${fmtI(D.sec)}</b> en ce moment${D.capped?" <b style='color:#fbbf24'>(plafonné pour rester jouable)</b>":""}.${expNote}<br>`:expNote}`+
      `<small>Repère : le SDIS 14 réalise environ 40 000 à 45 000 interventions / an, le SAMU 14 régule plus de 150 000 dossiers.</small>`;
  }
  const elSec=$("#setSecEstimate");
  if(elSec){
    const m=parseFloat($("#set_secIntervalMin")?.value)||20;
    const parsedMaxP=parseInt($("#set_secMaxPending")?.value, 10);
    const maxP=Number.isFinite(parsedMaxP)?parsedMaxP:1;
    const spd=Math.max(1,SPEED);
    const realM=(m/spd);
    elSec.innerHTML=`À la vitesse x${spd} : une demande toutes les <b>~${realM<1?Math.round(realM*60)+" s":realM.toFixed(1)+" min"}</b> réelles.<br>
      Plafond strict : max <b>${maxP}</b> demande(s) en attente simultanée(s).`;
  }
  const elCrise=$("#setCriseEstimate");
  if(elCrise){
    const autoOn=$("#set_criseAutoEnabled")?$("#set_criseAutoEnabled").checked:true;
    const cm=Math.max(15,Math.min(480,parseInt($("#set_criseIntervalMin")?.value,10)||90));
    if(!autoOn){
      elCrise.innerHTML=`🔕 <b>Mode manuel uniquement</b> : le Préfet ne déclenchera aucune catastrophe tout seul (vous restez libre d'en lancer depuis l'onglet 🏛️ Cellule de Crise).`;
    }else{
      const hStr=cm>=60?(Math.floor(cm/60)+" h"+(cm%60?(" "+String(cm%60).padStart(2,"0")+" min"):"")):(cm+" min");
      elCrise.innerHTML=`⏱ Au maximum <b>1 catastrophe toutes les ${hStr} réelles</b> (après 3 interventions et uniquement après la clôture complète de la précédente, quelle que soit la vitesse x1/x5/x10).`;
    }
  }
}
function syncModalAISettings(){
  if(typeof loadAISettings !== "function") return;
  const s = loadAISettings();
  const sp = $("#modal_set_ai_provider");
  const sk = $("#modal_set_gemini_key");
  const smSelect = $("#modal_set_gemini_model_select");
  const sAuto = $("#modal_set_auto_fallback");
  const sChain = $("#modal_set_fallback_chain");
  const sUnits = $("#modal_set_enable_units_ai");
  const su = $("#modal_set_ollama_url");
  const so = $("#modal_set_ollama_model");

  if(sp) sp.value = s.provider || "none";
  if(sk) sk.value = s.key || "";
  if(smSelect){
    const currentM = s.model || "gemini-2.5-flash";
    const exists = Array.from(smSelect.options).some(o => o.value === currentM);
    if(!exists){
      const opt = document.createElement("option");
      opt.value = currentM;
      opt.textContent = currentM;
      smSelect.appendChild(opt);
    }
    smSelect.value = currentM;
  }
  if(sAuto) sAuto.checked = (s.autoFallback !== false);
  if(sChain) sChain.value = s.fallbackChain || (typeof DEFAULT_FALLBACK_MODELS !== "undefined" ? DEFAULT_FALLBACK_MODELS.join(", ") : "");
  if(sUnits) sUnits.checked = (s.enableUnitsAI !== false);
  if(su) su.value = s.url || "http://localhost:11434";
  if(so) so.value = s.ollamaModel || "llama3.1";

  updateModalAISectionsVisibility();
}

function updateModalAISectionsVisibility(){
  const sp = $("#modal_set_ai_provider");
  const prov = sp ? sp.value : "none";
  const secG = $("#modal_sec_gemini");
  const secO = $("#modal_sec_ollama");
  if(secG) secG.style.display = (prov === "gemini") ? "block" : "none";
  if(secO) secO.style.display = (prov === "ollama") ? "block" : "none";
}

function readModalAiInputs(){
  return {
    provider: $("#modal_set_ai_provider")?.value || "none",
    key: ($("#modal_set_gemini_key")?.value || "").trim(),
    model: $("#modal_set_gemini_model_select")?.value || "gemini-2.0-flash",
    autoFallback: $("#modal_set_auto_fallback") ? $("#modal_set_auto_fallback").checked : true,
    fallbackChain: ($("#modal_set_fallback_chain")?.value || "").trim(),
    enableUnitsAI: $("#modal_set_enable_units_ai") ? $("#modal_set_enable_units_ai").checked : true,
    url: ($("#modal_set_ollama_url")?.value || "").trim(),
    ollamaModel: ($("#modal_set_ollama_model")?.value || "").trim()
  };
}
let _modalAiInitialSnapshot = "";
window.syncModalAISettings = syncModalAISettings;

function openSessionSettings(){
  fillSettingsForm(SET);
  updateCallEstimate();
  const isAdmin = typeof isCurrentUserAdmin === "function" ? isCurrentUserAdmin() : false;
  const aiSec = $("#modal_ai_section");
  if (aiSec) aiSec.style.display = isAdmin ? "block" : "none";
  if (isAdmin) {
    syncModalAISettings();
    _modalAiInitialSnapshot = JSON.stringify(readModalAiInputs());
    if (typeof hydrateAISettingsFromServer === "function") {
      hydrateAISettingsFromServer().then(res => {
        if (res && res.changed && $("#settingsModal")?.open && JSON.stringify(readModalAiInputs()) === _modalAiInitialSnapshot) {
          syncModalAISettings();
          _modalAiInitialSnapshot = JSON.stringify(readModalAiInputs());
        }
      }).catch(() => {});
    }
  }
  const d=$("#settingsModal");if(d&&!d.open)d.showModal();
}
window.openSessionSettings = openSessionSettings;
window.openSettings = openSessionSettings;

function formatDayAndDateFr(ts, includeTime){
  const n = Number(ts);
  if (!n || !Number.isFinite(n)) return "Non renseignée";
  const d = new Date(n);
  if (isNaN(d.getTime())) return "Non renseignée";
  const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const dayName = days[d.getDay()];
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  if (!includeTime) return `${dayName} ${dd}/${mm}/${yyyy}`;
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dayName} ${dd}/${mm}/${yyyy} à ${hh}h${mi}`;
}
window.formatDayAndDateFr = formatDayAndDateFr;

function renderAccountsManagement(){
  const body = $("#accountsTableBody");
  const summary = $("#accountsSummary");
  if (!body) return;
  const accs = typeof getAccounts === "function" ? getAccounts() : [];
  const cur = typeof getCurrentUser === "function" ? getCurrentUser() : "";
  const total = accs.length;
  const admins = accs.filter(a => a.isAdmin || a.role === "Administrateur" || a.role === "admin").length;
  const ops = total - admins;
  const totalPlaySec = accs.reduce((sum, a) => sum + (Number(a && a.playTimeSec) || 0), 0);

  if (summary) {
    summary.innerHTML = `
      <div style="background:#0f233d;border:1px solid #1e4570;padding:10px 14px;border-radius:6px;flex:1;min-width:140px">
        <small style="color:#94a3b8;font-size:11px;display:block">Total comptes</small>
        <b style="font-size:18px;color:#fff">${total}</b>
      </div>
      <div style="background:#2b1c05;border:1px solid #f59e0b;padding:10px 14px;border-radius:6px;flex:1;min-width:140px">
        <small style="color:#fde68a;font-size:11px;display:block">👑 Administrateurs</small>
        <b style="font-size:18px;color:#fef08a">${admins}</b>
      </div>
      <div style="background:#082f49;border:1px solid #0284c7;padding:10px 14px;border-radius:6px;flex:1;min-width:140px">
        <small style="color:#bae6fd;font-size:11px;display:block">🛡 Opérateurs CTA</small>
        <b style="font-size:18px;color:#38bdf8">${ops}</b>
      </div>
      <div style="background:#0f2942;border:1px solid #0ea5e9;padding:10px 14px;border-radius:6px;flex:1;min-width:140px">
        <small style="color:#bae6fd;font-size:11px;display:block">⏱ Temps de jeu cumulé</small>
        <b style="font-size:18px;color:#7dd3fc">${formatPlayTimeFr(totalPlaySec)}</b>
      </div>
      <div id="adminResetToolbar" style="flex:1 1 100%;background:#2b1116;border:1px solid #f97316;padding:10px 14px;border-radius:6px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <div style="font-size:12px;color:#fed7aa">
          <b>🧪 Réinitialisation Tests &amp; Départs à zéro :</b> Score 0 · XP/Grade 0 · Budget 25 000 € · 0 véhicule acheté
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm" data-admin-reset-self="1" style="background:#7c2d12;border-color:#fb923c;color:#fff" title="Remet votre profil Admin à 0 (Score 0, XP 0, 25 000 €, 0 véhicule acheté)">
            🧹 Réinitialiser mon profil test
          </button>
          <button type="button" class="btn btn-sm red" data-admin-reset-all="1" title="Remet à 0 l'XP, le score, le budget (25 000 €) et les achats de TOUS les joueurs">
            🧨 Réinitialiser TOUS les joueurs
          </button>
        </div>
      </div>
    `;
  }

  if (accs.length === 0) {
    body.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:20px;color:#94a3b8">Aucun compte enregistré pour le moment.</td></tr>`;
    return;
  }

  body.innerHTML = accs.map(a => {
    const isSelf = cur && a.username.toLowerCase() === cur.toLowerCase();
    const isAdm = a.isAdmin || a.role === "Administrateur" || a.role === "admin";
    const dateStr = a.created ? formatDayAndDateFr(a.created, false) : "-";
    const lastTs = isSelf ? Math.max(Number(a.lastLogin) || 0, Date.now()) : (Number(a.lastLogin) || Number(a.created) || 0);
    const lastConnStr = lastTs ? formatDayAndDateFr(lastTs, true) : "Jamais connecté";
    const isOnline = !!(isSelf || a.online);

    return `
      <tr style="border-bottom:1px solid #1e3a5f">
        <td style="padding:10px 12px;font-weight:600;color:#fff">
          ${esc(a.username)}
          ${isSelf ? `<span class="badge-self" style="margin-left:6px;font-size:10px;padding:2px 6px;border-radius:4px;background:#14532d;color:#86efac;border:1px solid #22c55e">Vous</span>` : ''}
        </td>
        <td style="padding:10px 12px;color:#94a3b8">
          ${esc(a.email || "Non renseigné")}
          ${a.emailVerified ? '<span style="color:#34d399;font-size:11px;margin-left:4px" title="Email vérifié">✔</span>' : '<span style="color:#f59e0b;font-size:10px;margin-left:4px" title="Non vérifié">⏳</span>'}
        </td>
        <td style="padding:10px 12px">
          ${isAdm
            ? `<span class="badge-role-admin" style="font-size:11px;padding:3px 8px;border-radius:4px;background:#422006;color:#fef08a;border:1px solid #f59e0b;font-weight:700">👑 Administrateur</span>`
            : `<span class="badge-role-op" style="font-size:11px;padding:3px 8px;border-radius:4px;background:#082f49;color:#7dd3fc;border:1px solid #0284c7;font-weight:600">🛡 Opérateur</span>`
          }
        </td>
        <td style="padding:10px 12px;color:#cbd5e1;font-size:11px">
          <b>${a.handled || 0}</b> int. · <b>${a.score || 0}</b> pts${(window.R14Rewards && typeof window.R14Rewards.getRankProgress === "function") ? (() => { const rp = window.R14Rewards.getRankProgress(a); return ` · <span style="color:#93c5fd">${rp.badgeIcon} ${esc(rp.officialRank)} (${rp.xp} XP)</span>`; })() : ""}<br>
          <span style="color:#7dd3fc">⏱ Temps de jeu : <b>${formatPlayTimeFr(a.playTimeSec || 0)}</b></span><br>
          <span style="color:#a5b4fc;display:inline-block;margin-top:2px">📅 Dernière connexion : <b style="color:#f1f5f9">${esc(lastConnStr)}</b>${isOnline ? ' <span style="color:#4ade80;font-weight:700" title="Actuellement en ligne">● En ligne</span>' : ''}</span><br>
          <small style="color:#64748b">Inscrit le ${esc(dateStr)}</small>
        </td>
        <td style="padding:10px 12px;text-align:right">
          <div style="display:flex;gap:6px;justify-content:flex-end;align-items:center">
            <button type="button" class="btn btn-sm" data-admin-reset-user="${esc(a.username)}" title="Réinitialiser score, XP, argent (25 000 €) et véhicules achetés de ${esc(a.username)}">
              🧹
            </button>
            ${isAdm ? `
              ${admins <= 1 ? `
                <span style="font-size:11px;color:#64748b;padding:4px 6px">Admin unique</span>
              ` : `
                <button type="button" class="btn btn-sm" data-demote-admin="${esc(a.username)}" title="Rétrograder cet utilisateur au rôle d'Opérateur">
                  ⬇ Opérateur
                </button>
              `}
            ` : `
              <button type="button" class="btn btn-sm acc-green" data-promote-admin="${esc(a.username)}" title="Accorder les droits administrateur (IA & comptes)">
                ⭐ Nommer Admin
              </button>
            `}
            ${isSelf ? `
              <span style="font-size:11px;color:#64748b;padding:4px 6px">Connecté</span>
            ` : `
              <button type="button" class="btn btn-sm red" data-delete-account="${esc(a.username)}" title="Supprimer ce compte">
                🗑
              </button>
            `}
          </div>
        </td>
      </tr>
    `;
  }).join("");

  const cfgInp = $("#cfgEmailWebhook");
  if (cfgInp && typeof getEmailWebhookUrl === "function") {
    cfgInp.value = getEmailWebhookUrl();
  }
  if (typeof window.getServerSmtpConfig === "function") {
    const scfg = window.getServerSmtpConfig();
    if (scfg) {
      if ($("#cfgSmtpFromEmail")) $("#cfgSmtpFromEmail").value = scfg.fromEmail || "webmaster.frresponder112@gulehome.fr";
      if ($("#cfgSmtpMode")) $("#cfgSmtpMode").value = scfg.mode || "auto";
      if ($("#cfgSmtpRelayHost")) $("#cfgSmtpRelayHost").value = scfg.relayHost || "";
      if ($("#cfgSmtpRelayPort")) $("#cfgSmtpRelayPort").value = scfg.relayPort || 587;
      if ($("#cfgSmtpRelayUser")) $("#cfgSmtpRelayUser").value = scfg.relayUser || "";
      if (scfg.webhookUrl && cfgInp && !cfgInp.value) cfgInp.value = scfg.webhookUrl;
      const badge = $("#smtpDiagBadge");
      if (badge) {
        const pfTxt = scfg.localPostfix ? "✅ Postfix CT 101 actif (127.0.0.1:25)" : (scfg.sendmailBin ? "✅ Sendmail local actif" : "⚡ Direct-MX Node.js actif");
        const dnsInfo = scfg.dns ? ` · SPF:${scfg.dns.spfOk ? "✔" : "⚠️"} DKIM:${scfg.dns.dkimOk ? "✔" : "⚠️"} DMARC:${scfg.dns.dmarcOk ? "✔" : "⚠️"}` : "";
        badge.textContent = pfTxt + dnsInfo;
        badge.style.background = scfg.localPostfix ? "#064e3b" : "#0f2942";
        badge.style.color = scfg.localPostfix ? "#6ee7b7" : "#93c5fd";
      }
    }
  }
  const curProf = getUserProfile(getCurrentUser());
  if ($("#cfgSmtpTestTo") && !$("#cfgSmtpTestTo").value && curProf && curProf.email) {
    $("#cfgSmtpTestTo").value = curProf.email;
  }
  refreshNewsletterAdminUI(null, true);
  updateMaintenanceUI();
}

let nlPollTimer = null;
function formatNewsletterHighlightsText(arr){
  return (Array.isArray(arr) ? arr : []).map(h => {
    if (typeof h === "string") return h;
    if (!h) return "";
    return h.desc ? `${h.title} : ${h.desc}` : (h.title || "");
  }).filter(Boolean).join("\n");
}
function collectNewsletterPayload(){
  return {
    version: ($("#nlVersion")?.value || (typeof APP_VERSION !== "undefined" ? APP_VERSION : "2.13")).trim(),
    title: ($("#nlTitle")?.value || "").trim(),
    summary: ($("#nlSummary")?.value || "").trim(),
    highlights: ($("#nlHighlights")?.value || "").trim(),
    audience: $("#cfgNlAudience")?.value || "all_valid",
    force: !!$("#nlForceResend")?.checked
  };
}
function refreshNewsletterAdminUI(preloaded, fillDefaults){
  const box = $("#newsletterAdminBox");
  if (!box || typeof window.getServerNewsletterInfo !== "function") return;
  const info = preloaded || window.getServerNewsletterInfo();
  const badge = $("#nlStatusBadge");
  const statsEl = $("#nlAudienceStats");
  const histEl = $("#nlHistorySummary");
  if (!info || !info.ok) {
    if (badge) badge.textContent = "⚠️ Serveur des comptes requis";
    return;
  }
  if ($("#cfgNlAutoSend") && info.config) $("#cfgNlAutoSend").checked = !!info.config.autoSendOnUpdate;
  if ($("#cfgNlAudience") && info.config) $("#cfgNlAudience").value = info.config.audience || "all_valid";

  const curRel = (info.changelog && info.changelog.currentRelease) || {};
  if (fillDefaults) {
    if ($("#nlVersion") && !$("#nlVersion").dataset.edited) $("#nlVersion").value = curRel.version || (typeof APP_VERSION !== "undefined" ? APP_VERSION : "2.13");
    if ($("#nlTitle") && !$("#nlTitle").dataset.edited) $("#nlTitle").value = curRel.title || "";
    if ($("#nlSummary") && !$("#nlSummary").dataset.edited) $("#nlSummary").value = curRel.summary || "";
    if ($("#nlHighlights") && !$("#nlHighlights").dataset.edited) $("#nlHighlights").value = formatNewsletterHighlightsText(curRel.highlights);
  }

  const st = info.stats || {};
  const aud = $("#cfgNlAudience")?.value || (info.config && info.config.audience) || "all_valid";
  const targetCount = aud === "verified" ? (st.subscribedVerified || 0) : (st.subscribedValid || 0);
  if (statsEl) {
    statsEl.innerHTML = `📊 <b>${st.subscribedValid || 0}</b> joueur(s) inscrit(s) joignable(s) (<b>${st.subscribedVerified || 0}</b> email(s) vérifié(s) ✔) sur <b>${st.totalAccounts || 0}</b> comptes · Cible actuelle : <b style="color:#38bdf8">${targetCount} destinataire(s)</b>.`;
  }

  const curVer = ($("#nlVersion")?.value || curRel.version || "").trim();
  const sentInfo = info.sentVersions && info.sentVersions[curVer];
  const job = info.job || {};
  if (badge) {
    if (job.running) {
      badge.textContent = `⏳ Envoi en cours (${job.processed || 0}/${job.total || 0})`;
      badge.style.background = "#1e3a8a";
      badge.style.color = "#93c5fd";
    } else if (sentInfo && sentInfo.recipientsCount > 0) {
      const dt = sentInfo.at ? new Date(sentInfo.at).toLocaleString("fr-FR") : "";
      badge.textContent = `✅ v${curVer} envoyée (${sentInfo.recipientsCount} op.)`;
      badge.title = dt ? `Dernier envoi le ${dt}` : "";
      badge.style.background = "#064e3b";
      badge.style.color = "#6ee7b7";
    } else {
      badge.textContent = `🆕 v${curVer || "?"} prête à diffuser`;
      badge.style.background = "#0f2942";
      badge.style.color = "#93c5fd";
    }
  }

  const fb = $("#nlFeedback");
  if (fb && (job.running || (job.finishedAt && Date.now() - job.finishedAt < 30000))) {
    fb.style.display = "block";
    if (job.running) {
      fb.style.background = "#0c2444";
      fb.style.color = "#93c5fd";
      fb.style.border = "1px solid #1d4ed8";
      fb.innerHTML = `⏳ <b>Diffusion BÊTA v${esc(job.version)} en cours...</b> ${job.processed}/${job.total} traité(s) (✅ ${job.sent} envoyé(s), ❌ ${job.failed} échec(s)).`;
    } else {
      fb.style.background = job.failed > 0 && job.sent === 0 ? "#450a0a" : "#064e3b";
      fb.style.color = job.failed > 0 && job.sent === 0 ? "#fca5a5" : "#6ee7b7";
      fb.style.border = job.failed > 0 && job.sent === 0 ? "1px solid #b91c1c" : "1px solid #059669";
      const errDetail = (job.errors && job.errors.length) ? `<br><small>${job.errors.slice(0, 3).map(esc).join(" · ")}</small>` : "";
      fb.innerHTML = `✅ <b>Diffusion BÊTA v${esc(job.version)} terminée :</b> ${job.sent}/${job.total} email(s) envoyé(s)${job.failed ? `, ${job.failed} échec(s)` : ""}${job.skipped ? `, ${job.skipped} ignoré(s)` : ""}.${errDetail}`;
    }
  }

  if (histEl) {
    const h = Array.isArray(info.history) ? info.history : [];
    if (h.length) {
      const last = h[0];
      const dt = last.finishedAt ? new Date(last.finishedAt).toLocaleString("fr-FR") : "-";
      histEl.innerHTML = `🕒 Dernière diffusion : <b>BÊTA v${esc(last.version)}</b> (${esc(last.trigger === "auto_deploy" ? "automatique déploiement" : "manuelle")}) — <b>${last.sent}/${last.total}</b> envoyé(s) le ${esc(dt)}.`;
    } else {
      histEl.textContent = "Aucune diffusion encore effectuée sur ce serveur.";
    }
  }

  if (job.running && !nlPollTimer && typeof window.getServerNewsletterInfoAsync === "function") {
    const stopNlPoll = () => {
      if (nlPollTimer) { clearInterval(nlPollTimer); nlPollTimer = null; }
    };
    $("#accountsModal")?.addEventListener("close", stopNlPoll, { once: true });
    nlPollTimer = setInterval(async () => {
      try {
        if (!$("#accountsModal")?.open) { stopNlPoll(); return; }
        const fresh = await window.getServerNewsletterInfoAsync();
        if (!fresh) return;
        refreshNewsletterAdminUI(fresh, false);
        if (!fresh.job || !fresh.job.running) stopNlPoll();
      } catch (_) {
        stopNlPoll();
      }
    }, 900);
  }
}

function openAccountsModal(){
  if (!isUserLoggedIn()) {
    showAuthModal("login");
    alert("Veuillez vous connecter avec un compte administrateur pour accéder à la gestion des comptes.");
    return;
  }
  if (!isCurrentUserAdmin()) {
    alert("Accès refusé : Seul l'administrateur du site est autorisé à gérer les comptes et les accès.");
    return;
  }
  renderAccountsManagement();
  const d = $("#accountsModal");
  if (d && !d.open) d.showModal();
}
window.openAccountsModal = openAccountsModal;
window.renderAccountsManagement = renderAccountsManagement;

$("#modal_set_ai_provider")?.addEventListener("change", updateModalAISectionsVisibility);
$("#modal_btn_toggle_key")?.addEventListener("click", () => {
  const k = $("#modal_set_gemini_key");
  const btn = $("#modal_btn_toggle_key");
  if (k) {
    k.type = (k.type === "password") ? "text" : "password";
    if (btn) btn.textContent = (k.type === "password") ? "👁 Afficher / Masquer" : "🔒 Masquer";
  }
});

$("#modal_btn_detect_models")?.addEventListener("click", async () => {
  const key = ($("#modal_set_gemini_key")?.value || "").trim();
  const st = $("#modal_gemini_detect_status");
  const sel = $("#modal_set_gemini_model_select");
  if (!key) {
    if (st) st.innerHTML = '<span style="color:#f87171">⚠️ Collez d\'abord votre clé API Google ci-dessus.</span>';
    return;
  }
  if (st) st.innerHTML = '<span style="color:#93c5fd">⏳ Détection des modèles autorisés...</span>';
  try {
    const list = (typeof fetchGeminiModels === "function") ? await fetchGeminiModels(key) : [];
    if (list.length && sel) {
      const cur = sel.value;
      sel.innerHTML = "";
      list.forEach(m => {
        const opt = document.createElement("option");
        opt.value = m;
        opt.textContent = m + (m === "gemini-2.0-flash" ? " (Recommandé · Rapide & Intelligent)" : (m === "gemini-1.5-flash" ? " (Stable & Quota large)" : (m === "gemini-2.0-flash-lite" ? " (Ultra rapide)" : "")));
        sel.appendChild(opt);
      });
      if (list.includes(cur)) sel.value = cur;
      else sel.value = list[0];
      if (st) st.innerHTML = `<span style="color:#34d399">✅ ${list.length} modèles détectés avec succès sur votre clé Google !</span>`;
    }
  } catch(e) {
    if (st) st.innerHTML = `<span style="color:#f87171">❌ Erreur détection : ${esc(e.message)}</span>`;
  }
});

$("#modal_btn_test_gemini")?.addEventListener("click", async () => {
  const key = ($("#modal_set_gemini_key")?.value || "").trim();
  const model = ($("#modal_set_gemini_model_select")?.value || "gemini-2.5-flash").trim();
  const fb = $("#modal_test_gemini_feedback");
  if (!key) {
    if (fb) fb.innerHTML = '<span style="color:#f87171">⚠️ Collez votre clé API Google d\'abord.</span>';
    return;
  }
  const candidates = Array.from(new Set([model, "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-1.5-flash", "gemini-2.0-flash-lite"]));
  if (fb) fb.innerHTML = `<span style="color:#93c5fd">⏳ Test d'envoi Google Gemini (${esc(model)})...</span>`;
  
  let lastErr = null;
  for (const candidate of candidates) {
    const t0 = performance.now();
    try {
      const p = (typeof makeProvider === "function") ? await makeProvider({ provider: "gemini", key, model: candidate, autoFallback: false }) : null;
      if (!p) throw new Error("Client Gemini indisponible");
      const testJson = await p.json("Tu es un test. Réponds en JSON strict : {\"statut\": \"ok\", \"message\": \"Connexion réussie\"}");
      const ms = Math.round(performance.now() - t0);
      const sel = $("#modal_set_gemini_model_select");
      if (candidate !== model) {
        if (sel) {
          const optExists = Array.from(sel.options).some(o => o.value === candidate);
          if (!optExists) {
            const o = document.createElement("option");
            o.value = candidate;
            o.textContent = candidate;
            sel.appendChild(o);
          }
          sel.value = candidate;
        }
        if (fb) fb.innerHTML = `<span style="color:#34d399">✅ Connexion réussie en ${ms} ms ! Le modèle "${esc(model)}" était indisponible, basculé automatiquement sur <b>"${esc(candidate)}"</b> (Recommandé). (${esc(testJson.message || 'OK')})</span>`;
      } else {
        if (fb) fb.innerHTML = `<span style="color:#34d399">✅ Connexion réussie en ${ms} ms ! Modèle <b>"${esc(candidate)}"</b> opérationnel. (${esc(testJson.message || 'OK')})</span>`;
      }
      return;
    } catch(e) {
      lastErr = e;
      if (e.message && (e.message.includes("404") || e.message.includes("no longer available") || e.message.includes("429") || e.message.includes("RESOURCE_EXHAUSTED"))) {
        continue;
      }
      break;
    }
  }
  if (fb) fb.innerHTML = `<span style="color:#f87171">❌ Échec test : ${esc(lastErr ? lastErr.message : "Erreur")}</span>`;
});

$("#modal_btn_test_ollama")?.addEventListener("click", async () => {
  const url = ($("#modal_set_ollama_url")?.value || "http://localhost:11434").trim();
  const fb = $("#modal_test_ollama_feedback");
  if (fb) fb.innerHTML = `<span style="color:#93c5fd">⏳ Test Ollama (${esc(url)})...</span>`;
  const t0 = performance.now();
  try {
    const list = (typeof fetchOllamaModels === "function") ? await fetchOllamaModels(url) : [];
    const ms = Math.round(performance.now() - t0);
    if (fb) fb.innerHTML = `<span style="color:#34d399">✅ Serveur Ollama joint en ${ms} ms ! Modèles : ${list.length ? list.map(esc).join(', ') : 'aucun'}</span>`;
  } catch(e) {
    if (fb) fb.innerHTML = `<span style="color:#f87171">❌ Échec Ollama : ${esc(e.message)}</span>`;
  }
});

document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target && e.target.id === "inpRadioMsg") {
    const btn = document.getElementById("btnSendRadio");
    if (btn) btn.click();
  }
  if (e.key === "Enter" && e.target && e.target.id === "inpCriseRadioMsg") {
    const btn = document.querySelector("[data-send-crise-radio]");
    if (btn) btn.click();
  }
});
document.addEventListener("input", e => {
  if (e.target && e.target.id === "inpCriseRadioMsg") {
    const cId = e.target.dataset?.criseTarget;
    if (cId) {
      window._criseRadioDrafts = window._criseRadioDrafts || {};
      window._criseRadioDrafts[cId] = e.target.value;
    }
  }
  if (e.target && e.target.id === "inpCriseResQ") {
    const s = e.target.selectionStart, en = e.target.selectionEnd;
    window._criseResQ = e.target.value;
    drawPane();
    const nInp = document.getElementById("inpCriseResQ");
    if (nInp) { nInp.focus(); try { nInp.setSelectionRange(s, en); } catch(_){} }
  }
});
document.addEventListener("change", e => {
  const ds = e.target && e.target.dataset;
  if (ds && ds.criseId && ds.criseVid && ds.criseVk === "dest") {
    if (typeof setCriseVictimDest === "function") {
      setCriseVictimDest(ds.criseId, +ds.criseVid, e.target.value);
      window._criseForceFicheDraw = true;
      try { draw(); } finally { window._criseForceFicheDraw = false; }
    }
  }
});

$("#set_intPerYear")?.addEventListener("input",updateCallEstimate);
$("#set_callsPerOpHour")?.addEventListener("input",updateCallEstimate);
$("#set_gameMode")?.addEventListener("change",updateCallEstimate);
$("#set_secIntervalMin")?.addEventListener("input",updateCallEstimate);
$("#set_secMaxPending")?.addEventListener("input",updateCallEstimate);
$("#set_criseIntervalMin")?.addEventListener("input",updateCallEstimate);
$("#set_criseAutoEnabled")?.addEventListener("change",updateCallEstimate);
$("#bOpenSettings")?.addEventListener("click",openSessionSettings);
$("#bSettingsTop")?.addEventListener("click",openSessionSettings);
$("#btnPortalSettings")?.addEventListener("click",openSessionSettings);
$("#btnPortalGuestSettings")?.addEventListener("click",openSessionSettings);
// Les boutons IA (#bSet, #pAI, #btnNavAISettings, #bOpenAISettingsFromPostes) sont déjà câblés dans provider.js
$("#set_aiPlayerEnabled")?.addEventListener("change", updateAiSettingsUi);
$("#set_aiPlayerCount")?.addEventListener("input", updateAiSettingsUi);
$("#set_aiPlayerName")?.addEventListener("input", updateAiSettingsUi);
$("#btnCloseSettings")?.addEventListener("click",()=>$("#settingsModal")?.close());
$("#btnCancelSettings")?.addEventListener("click",()=>$("#settingsModal")?.close());
$("#btnResetSettings")?.addEventListener("click",()=>fillSettingsForm(DEFAULT_SETTINGS));
$("#btnSaveSettings")?.addEventListener("click",async ()=>{
  const elAutoFs=document.getElementById("set_autoFullscreen");
  if(elAutoFs&&typeof setAutoFullscreenPref==="function"){
    setAutoFullscreenPref(elAutoFs.checked);
    if(elAutoFs.checked&&typeof armAutoFullscreenOnFirstGesture==="function")armAutoFullscreenOnFirstGesture();
  }
  saveSettings(readSettingsForm());
  if(G.session)G.session.settings=Object.assign({},SET);

  // Sauvegarde simultanée des réglages IA UNIQUEMENT si l'admin a modifié un champ IA dans cette fenêtre
  // (évite d'écraser une config réseau/serveur quand on change simplement le mode de jeu ou le volume d'appels)
  const isAdminNow = typeof isCurrentUserAdmin === "function" ? isCurrentUserAdmin() : false;
  const aiSecEl = $("#modal_ai_section");
  const aiSecVisible = !!(aiSecEl && aiSecEl.style.display !== "none");
  if (isAdminNow && aiSecVisible && (typeof saveAISettings === "function" || typeof saveAISettingsAndSync === "function")) {
    const sp = $("#modal_set_ai_provider");
    if (sp) {
      const curInputs = readModalAiInputs();
      if (JSON.stringify(curInputs) !== _modalAiInitialSnapshot) {
        const s = {
          provider: curInputs.provider,
          key: curInputs.key,
          model: curInputs.model || "gemini-2.0-flash",
          autoFallback: curInputs.autoFallback,
          fallbackChain: curInputs.fallbackChain,
          enableUnitsAI: curInputs.enableUnitsAI,
          url: curInputs.url || "http://localhost:11434",
          ollamaModel: curInputs.ollamaModel || "llama3.1"
        };
        if (typeof saveAISettingsAndSync === "function") {
          await saveAISettingsAndSync(s, { forceLocalhost: true });
        } else {
          saveAISettings(s);
        }
        if (typeof initAI === "function") {
          await initAI();
        }
      }
    }
  }

  if(typeof scheduleNextCall==="function")scheduleNextCall();
  if(typeof updateAiPill==="function")updateAiPill();
  if(typeof R14Chat!=="undefined"&&typeof R14Chat.poll==="function")R14Chat.poll();
  if(typeof stepAiPlayers==="function")stepAiPlayers();
  logEv("Paramètres de session et IA mis à jour ("+SET.intPerYear+" interventions/an)","ok");
  $("#settingsModal")?.close();
  draw();
  drawTop();
});

// Écouteurs pour la gestion des comptes & renforts
$("#btnNavAccounts")?.addEventListener("click", openAccountsModal);
$("#btnOpenAccountsFromProfile")?.addEventListener("click", openAccountsModal);
$("#btnCloseAccounts")?.addEventListener("click", () => $("#accountsModal")?.close());

$("#accountsTableBody")?.addEventListener("click", (e) => {
  const btnPromote = e.target.closest("[data-promote-admin]");
  const btnDemote = e.target.closest("[data-demote-admin]");
  const btnDelete = e.target.closest("[data-delete-account]");
  const fb = $("#accountsFeedback");

  if (btnPromote) {
    const user = btnPromote.getAttribute("data-promote-admin");
    const res = setAccountAdmin(user, true);
    if (res.ok) {
      if (fb) {
        fb.style.display = "block";
        fb.style.background = "#064e3b";
        fb.style.color = "#a7f3d0";
        fb.textContent = `Droits d'administrateur accordés à ${user}.`;
      }
      renderAccountsManagement();
      updateUserUI();
    } else {
      alert(res.error || "Erreur lors de la modification.");
    }
  } else if (btnDemote) {
    const user = btnDemote.getAttribute("data-demote-admin");
    if (!confirm(`Rétrograder ${user} au rôle d'Opérateur ? Il n'aura plus accès aux réglages IA ni à la gestion des comptes.`)) return;
    const res = setAccountAdmin(user, false);
    if (res.ok) {
      if (fb) {
        fb.style.display = "block";
        fb.style.background = "#1e293b";
        fb.style.color = "#93c5fd";
        fb.textContent = `${user} a été rétrogradé au rôle d'Opérateur.`;
      }
      renderAccountsManagement();
      updateUserUI();
    } else {
      alert(res.error || "Erreur lors de la modification.");
    }
  } else if (btnDelete) {
    const user = btnDelete.getAttribute("data-delete-account");
    if (!confirm(`Êtes-vous sûr de vouloir supprimer définitivement le compte de ${user} ?`)) return;
    const res = deleteAccount(user);
    if (res.ok) {
      if (fb) {
        fb.style.display = "block";
        fb.style.background = "#7f1d1d";
        fb.style.color = "#fecaca";
        fb.textContent = `Compte de ${user} supprimé avec succès.`;
      }
      renderAccountsManagement();
      updateUserUI();
    } else {
      alert(res.error || "Erreur lors de la suppression.");
    }
  }
});

$("#btnAdminCreateAccount")?.addEventListener("click", () => {
  const user = ($("#newAccUser")?.value || "").trim();
  const email = ($("#newAccEmail")?.value || "").trim();
  const pass = ($("#newAccPass")?.value || "").trim();
  const isAdminVal = $("#newAccAdmin")?.value === "true";
  const fb = $("#accountsFeedback");

  if (!user || !email || !pass) {
    alert("Veuillez renseigner tous les champs obligatoires (nom, email, mot de passe).");
    return;
  }

  const res = createAccount(user, email, pass, pass, isAdminVal ? "Administrateur" : "Opérateur CTA 18/112", isAdminVal);
  if (res.ok) {
    if ($("#newAccUser")) $("#newAccUser").value = "";
    if ($("#newAccEmail")) $("#newAccEmail").value = "";
    if ($("#newAccPass")) $("#newAccPass").value = "";
    if (fb) {
      fb.style.display = "block";
      fb.style.background = "#064e3b";
      fb.style.color = "#a7f3d0";
      fb.textContent = `Compte ${user} (${isAdminVal ? "Administrateur" : "Opérateur"}) créé avec succès.`;
    }
    renderAccountsManagement();
    updateUserUI();
  } else {
    alert(res.error || "Erreur lors de la création du compte.");
  }
});

$("#btnSaveEmailWebhook")?.addEventListener("click", () => {
  const val = ($("#cfgEmailWebhook")?.value || "").trim();
  saveEmailWebhookUrl(val);
  let srvRes = null;
  if (typeof window.saveServerSmtpConfig === "function") {
    srvRes = window.saveServerSmtpConfig({
      fromEmail: ($("#cfgSmtpFromEmail")?.value || "webmaster.frresponder112@gulehome.fr").trim(),
      mode: $("#cfgSmtpMode")?.value || "auto",
      relayHost: ($("#cfgSmtpRelayHost")?.value || "").trim(),
      relayPort: +($("#cfgSmtpRelayPort")?.value || 587),
      relayUser: ($("#cfgSmtpRelayUser")?.value || "").trim(),
      relayPass: $("#cfgSmtpRelayPass")?.value || undefined,
      webhookUrl: val
    });
  }
  const fb = $("#accountsFeedback");
  if (fb) {
    fb.style.display = "block";
    fb.style.background = (!srvRes || srvRes.ok) ? "#064e3b" : "#7c2d12";
    fb.style.color = (!srvRes || srvRes.ok) ? "#a7f3d0" : "#fed7aa";
    fb.textContent = (!srvRes || srvRes.ok)
      ? `✅ Configuration SMTP enregistrée sur le serveur (Expéditeur : ${($("#cfgSmtpFromEmail")?.value || "webmaster.frresponder112@gulehome.fr").trim()}).`
      : `Erreur : ${srvRes.error}`;
    setTimeout(() => { fb.style.display = "none"; }, 4000);
  }
});

$("#btnTestEmailWebhook")?.addEventListener("click", async () => {
  const cur = getCurrentUser();
  const prof = getUserProfile(cur);
  const targetEmail = ($("#cfgSmtpTestTo")?.value || (prof && prof.email) || "").trim();
  const urlInp = ($("#cfgEmailWebhook")?.value || "").trim();
  if (urlInp) saveEmailWebhookUrl(urlInp);
  if (typeof window.saveServerSmtpConfig === "function") {
    window.saveServerSmtpConfig({
      fromEmail: ($("#cfgSmtpFromEmail")?.value || "webmaster.frresponder112@gulehome.fr").trim(),
      mode: $("#cfgSmtpMode")?.value || "auto",
      relayHost: ($("#cfgSmtpRelayHost")?.value || "").trim(),
      relayPort: +($("#cfgSmtpRelayPort")?.value || 587),
      relayUser: ($("#cfgSmtpRelayUser")?.value || "").trim(),
      relayPass: $("#cfgSmtpRelayPass")?.value || undefined,
      webhookUrl: urlInp
    });
  }
  const fb = $("#webhookTestFeedback");
  if (!targetEmail || !targetEmail.includes("@")) {
    if (fb) {
      fb.style.display = "block";
      fb.style.background = "#451a03";
      fb.style.color = "#fde68a";
      fb.style.border = "1px solid #d97706";
      fb.innerHTML = `⚠️ <b>Veuillez saisir une adresse email destinataire valide</b> dans le champ « Email destinataire pour le test » ci-dessus.`;
    }
    return;
  }

  if (fb) {
    fb.style.display = "block";
    fb.style.background = "#0c2444";
    fb.style.color = "#93c5fd";
    fb.style.border = "1px solid #1d4ed8";
    fb.innerHTML = `⏳ <b>Test d'expédition SMTP en cours...</b> Envoi depuis <code>${esc($("#cfgSmtpFromEmail")?.value || "webmaster.frresponder112@gulehome.fr")}</code> vers <code>${esc(targetEmail)}</code>...`;
  }

  if (typeof window.testServerSmtp === "function") {
    const srvTest = window.testServerSmtp(targetEmail);
    if (fb && srvTest) {
      if (srvTest.ok) {
        fb.style.background = "#064e3b";
        fb.style.color = "#6ee7b7";
        fb.style.border = "1px solid #059669";
        fb.innerHTML = `✅ <b>EMAIL ENVOYÉ AVEC SUCCÈS (${esc(srvTest.method || "SMTP")}) !</b><br><span style="font-size:11px;color:#a7f3d0">Expéditeur : <code>${esc((srvTest.config && srvTest.config.fromEmail) || "webmaster.frresponder112@gulehome.fr")}</code> → Destinataire : <code>${esc(targetEmail)}</code>.<br>Vérifiez votre boîte de réception (ainsi que le dossier Spams lors du premier envoi).</span>`;
        return;
      } else {
        fb.style.background = "#450a0a";
        fb.style.color = "#fca5a5";
        fb.style.border = "1px solid #b91c1c";
        fb.innerHTML = `❌ <b>ÉCHEC D'EXPÉDITION SMTP :</b> <code>${esc(srvTest.error || "Erreur inconnue")}</code><br><div style="font-size:11px;margin-top:6px;color:#fecaca">• Lancez <code>bash /opt/fr112-sessions/setup-smtp.sh</code> sur votre VM/CT 101 pour activer Postfix + DKIM.<br>• Si votre box Internet / FAI bloque le port 25 sortant (ex: Freebox non débloquée ou Orange), ouvrez « Options avancées : Relais SMTP externe » ci-dessus ou débloquez l'envoi SMTP dans l'espace abonné de votre FAI.</div>`;
        return;
      }
    }
  }
});

["#nlVersion", "#nlTitle", "#nlSummary", "#nlHighlights"].forEach(sel => {
  $(sel)?.addEventListener("input", () => { if ($(sel)) $(sel).dataset.edited = "1"; });
});
$("#cfgNlAudience")?.addEventListener("change", () => refreshNewsletterAdminUI(null, false));

$("#btnSaveNlConfig")?.addEventListener("click", () => {
  if (typeof window.saveServerNewsletterConfig !== "function") return;
  const res = window.saveServerNewsletterConfig({
    autoSendOnUpdate: !!$("#cfgNlAutoSend")?.checked,
    audience: $("#cfgNlAudience")?.value || "all_valid"
  });
  const fb = $("#nlFeedback");
  if (fb) {
    fb.style.display = "block";
    fb.style.background = res && res.ok ? "#064e3b" : "#7c2d12";
    fb.style.color = res && res.ok ? "#a7f3d0" : "#fed7aa";
    fb.style.border = res && res.ok ? "1px solid #059669" : "1px solid #c2410c";
    fb.textContent = res && res.ok
      ? `✅ Préférences enregistrées (${$("#cfgNlAutoSend")?.checked ? "envoi auto activé après install.sh" : "envoi manuel uniquement"}).`
      : `❌ Erreur : ${(res && res.error) || "Impossible d'enregistrer"}`;
  }
  if (res && res.ok) refreshNewsletterAdminUI(null, false);
});

$("#btnTestNlMail")?.addEventListener("click", async () => {
  if (typeof window.testServerNewsletter !== "function") return;
  const curProf = getUserProfile(getCurrentUser());
  const to = ($("#cfgSmtpTestTo")?.value || (curProf && curProf.email) || "").trim();
  const fb = $("#nlFeedback");
  if (!to || !to.includes("@")) {
    if (fb) {
      fb.style.display = "block";
      fb.style.background = "#451a03";
      fb.style.color = "#fde68a";
      fb.style.border = "1px solid #d97706";
      fb.textContent = "⚠️ Indiquez votre adresse email dans « Email destinataire pour le test » (bloc SMTP juste au-dessus).";
    }
    return;
  }
  if (fb) {
    fb.style.display = "block";
    fb.style.background = "#0c2444";
    fb.style.color = "#93c5fd";
    fb.style.border = "1px solid #1d4ed8";
    fb.innerHTML = `⏳ Envoi de l'aperçu test vers <code>${esc(to)}</code>...`;
  }
  const payload = Object.assign(collectNewsletterPayload(), { to });
  const res = await window.testServerNewsletter(payload);
  if (fb) {
    if (res && res.ok) {
      fb.style.background = "#064e3b";
      fb.style.color = "#6ee7b7";
      fb.style.border = "1px solid #059669";
      fb.innerHTML = `✅ <b>Aperçu BÊTA v${esc(res.version)} envoyé</b> à <code>${esc(to)}</code> (${esc(res.method || "SMTP")}).`;
    } else {
      fb.style.background = "#450a0a";
      fb.style.color = "#fca5a5";
      fb.style.border = "1px solid #b91c1c";
      fb.innerHTML = `❌ <b>Échec d'envoi du test :</b> <code>${esc((res && res.error) || "Erreur SMTP")}</code>`;
    }
  }
});

$("#btnSendNlBlast")?.addEventListener("click", async () => {
  if (typeof window.sendServerNewsletter !== "function") return;
  const payload = collectNewsletterPayload();
  const fb = $("#nlFeedback");
  const audLabel = payload.audience === "verified" ? "joueurs avec email vérifié" : "tous les joueurs inscrits avec email valide";
  if (!confirm(`Diffuser le bulletin des nouveautés BÊTA v${payload.version} à ${audLabel}${payload.force ? " (avec renvoi forcé)" : ""} ?`)) {
    return;
  }
  const res = await window.sendServerNewsletter(payload);
  if (!res) return;
  if (res.started) {
    if (typeof window.getServerNewsletterInfoAsync === "function") {
      const fresh = await window.getServerNewsletterInfoAsync();
      refreshNewsletterAdminUI(fresh, false);
    }
    return;
  }
  if (fb) {
    fb.style.display = "block";
    if (res.ok && !res.started) {
      fb.style.background = "#451a03";
      fb.style.color = "#fde68a";
      fb.style.border = "1px solid #d97706";
      fb.textContent = res.reason === "deja_envoyee"
        ? `ℹ️ Tous les joueurs ciblés ont déjà reçu l'email pour la version v${payload.version} (cochez « Forcer le renvoi » si besoin).`
        : "ℹ️ Aucun joueur inscrit éligible à notifier (vérifiez les filtres ou les adresses email).";
    } else {
      fb.style.background = "#450a0a";
      fb.style.color = "#fca5a5";
      fb.style.border = "1px solid #b91c1c";
      fb.textContent = `❌ Erreur : ${res.error || "Impossible de lancer la diffusion."}`;
    }
  }
});

document.addEventListener("click", (e) => {
  const btnEngReinforce = e.target.closest("[data-eng-reinforcements]");
  if (btnEngReinforce) {
    const rawItId = btnEngReinforce.getAttribute("data-eng-reinforcements");
    const itId = parseInt(rawItId, 10);
    const it = G.ints && G.ints.find(i => i && (String(i.id) === String(rawItId) || i.id === itId));
    if (it && it.requestedReinforcements) {
      const missing = (typeof computeMissingReinforcements === "function") ? computeMissingReinforcements(it) : (() => {
        const m = {};
        const { c } = covered(it);
        for (const [t, needed] of Object.entries(it.requestedReinforcements)) {
          const baseAtReq = (it.reinfBase && it.reinfBase[t] != null) ? it.reinfBase[t] : 0;
          const totalNeeded = baseAtReq + needed;
          if ((c[t] || 0) < totalNeeded) m[t] = totalNeeded - (c[t] || 0);
        }
        return m;
      })();
      const cands = typeof nearestFor === "function" ? nearestFor(it, missing) : [];
      if (cands.length) {
        cands.forEach(x => engage(it, x.u));
        const remAfter = (typeof computeMissingReinforcements === "function") ? computeMissingReinforcements(it) : {};
        (it.units || []).forEach(u => {
          if (u.talk && u.talk.ask && !u.talk.discoveredVictim) {
            const askKeys = Object.keys(u.talk.ask);
            const allCovered = askKeys.every(k => !(remAfter[k] > 0));
            if (askKeys.some(k => missing[k])) {
              u.waitingForReinforcement = true;
              u.waitingFor = askKeys[0];
              if (askKeys.some(k => ["SMUR", "UMH", "HELISMUR", "AR", "VSM"].includes(k))) {
                u.smurRequested = true;
                u.smurDenied = false;
                it._smurRequested = true;
              }
              if (allCovered) u.talk = null;
              if (typeof say === "function") say(u, "Reçu, renfort engagé : " + cands.map(x => x.u.name).join(", ") + ". En attente de jonction sur les lieux.", "out");
            }
          }
        });
        logEv(`⚡ Renfort(s) engagé(s) : ${cands.map(x => x.u.name).join(", ")}`, "ok");
        addIntLog(it, `Renfort(s) engagé(s) par la régulation : ${cands.map(x => x.u.name).join(", ")}`, "✅");
        if (typeof sync === "function") sync();
        else draw();
      } else {
        logEv("Aucun moyen disponible immédiatement en caserne pour ce renfort", "bad");
      }
    }
  }
});

// =========================================================================
// ÉCOUTEURS MODE MAINTENANCE & DENSITÉ D'AFFICHAGE
// =========================================================================
$("#btnNavMaintenance")?.addEventListener("click", () => {
  if (!isCurrentUserAdmin()) return;
  const cur = isMaintenanceActive();
  setMaintenanceMode(!cur);
  updateMaintenanceUI();
  if (portalScreen && !portalScreen.hidden) renderAccountsManagement();
});

$("#btnToggleMaintenanceState")?.addEventListener("click", () => {
  if (!isCurrentUserAdmin()) return;
  const cur = isMaintenanceActive();
  setMaintenanceMode(!cur);
  updateMaintenanceUI();
});

$("#btnAdminDisableMaint")?.addEventListener("click", () => {
  if (!isCurrentUserAdmin()) return;
  setMaintenanceMode(false);
  updateMaintenanceUI();
  if (portalScreen && !portalScreen.hidden) renderAccountsManagement();
});

$("#btnMaintAdminLogin")?.addEventListener("click", () => {
  showAuthModal("login");
});

$("#btnMaintRefresh")?.addEventListener("click", () => {
  window.location.reload();
});

$("#btnToggleDensity")?.addEventListener("click", () => {
  cycleDensity();
});

$("#bFullscreen")?.addEventListener("click", () => {
  toggleFullscreen();
});
document.addEventListener("fullscreenchange", updateFullscreenBtn);
document.addEventListener("webkitfullscreenchange", updateFullscreenBtn);
let _fsResizeTimer = 0;
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("resize", () => {
    clearTimeout(_fsResizeTimer);
    _fsResizeTimer = setTimeout(updateFullscreenBtn, 120);
  });
}

// Initialisation de la densité, du plein écran Windows/PWA et du statut de maintenance
applyDensity(getSavedDensity());
updateFullscreenBtn();
armAutoFullscreenOnFirstGesture();
updateMaintenanceUI();

sync();
checkUrlSecurityActions();
