// =========================================================================
// SALLE PARTAGÉE (multijoueur) : à qui appartient chaque dossier
// - un appel ne peut être décroché que par un seul opérateur (verrou serveur)
// - chaque intervention garde le nom de l'opérateur qui a pris l'appel
// - par défaut on ne voit que ses dossiers ; un bouton affiche toute la salle
// - le dossier d'un autre opérateur s'ouvre en lecture seule (« Prendre la main » possible)
// =========================================================================
(function(){
  const VIEW_KEY = "r14_view_all";
  const me = () => (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "";
  const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  const takenElsewhere = new Map(); // id appel -> opérateur (refus du verrou)

  const S = window.R14Salle = {
    multi: () => window.NET_ROLE === "host" || window.NET_ROLE === "guest" || (typeof isAiPlayerActive === "function" && isAiPlayerActive()),
    isMine: it => !it || !it.owner || same(it.owner, me()),
    viewAll: () => { try{ return localStorage.getItem(VIEW_KEY) === "1"; }catch(e){ return false; } },
    setViewAll(v){ try{ localStorage.setItem(VIEW_KEY, v ? "1" : "0"); }catch(e){} if(typeof draw === "function") draw(); },
    toggleChip(allActive){
      const n = allActive.length, mine = allActive.filter(S.isMine).length;
      return S.viewAll()
        ? `<button class="chip chip-salle on" data-salle-view="mine" title="N'afficher que mes dossiers">👥 Toute la salle (${n})<small>cliquer : mes dossiers</small></button>`
        : `<button class="chip chip-salle" data-salle-view="all" title="Afficher les interventions de tous les opérateurs">👤 Mes dossiers (${mine})<small>voir toute la salle (${n})</small></button>`;
    }
  };

  // --- Verrou : un seul opérateur par appel (asynchrone optimiste, non bloquant) ---
  function claimAsync(callId, createdInt){
    const id = G.session && G.session.regId;
    if(!S.multi() || !id || typeof fetch !== "function") return;
    const tok = (() => { try { return localStorage.getItem("r14_acc_token") || ""; } catch (e) { return ""; } })();
    const headers = Object.assign({ "Content-Type": "application/json" }, tok ? { "X-Account-Token": tok } : {});
    const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch(_){} }, 5000) : null;
    const sig = (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") ? AbortSignal.timeout(5000) : (ctrl ? ctrl.signal : undefined);
    fetch("api/sessions/" + encodeURIComponent(id) + "/claim", {
      method: "POST",
      headers,
      signal: sig,
      body: JSON.stringify({ user: me(), callId })
    }).then(async r => {
      if(r.status === 409){
        let by = "un autre opérateur";
        try{ const j = await r.json(); if(j && j.by) by = j.by; }catch(e){}
        takenElsewhere.set(callId, by);
        const c = G.calls.find(x => x.id === callId);
        if(c) c.takenBy = by;
        if(createdInt && same(createdInt.owner, me())){
          createdInt.owner = by;
          if(typeof addIntLog === "function") addIntLog(createdInt, "Ligne déjà décrochée par " + by + " (verrou salle)", "🔒");
        }
        notice("📵 Appel déjà décroché par " + by + ". Basculé en consultation.");
        if(typeof drawCalls === "function") drawCalls();
        if(typeof drawFiche === "function") drawFiche();
      }
    }).catch(() => {}).finally(() => { if(timer) clearTimeout(timer); });
  }

  const _answer = answerCall;
  answerCall = function(id, opts){
    if(opts && opts.operator) return _answer(id, opts);
    const c = G.calls.find(x => x.id === id);
    if(S.multi()){
      const already = takenElsewhere.get(id) || (c && c.takenBy && !same(c.takenBy, me()) ? c.takenBy : null);
      if(already){ notice("📵 Appel déjà pris par " + already); return null; }
    }
    const created = _answer(id, opts);
    if(created && (window.NET_ROLE === "host" || window.NET_ROLE === "guest")){
      claimAsync(id, created);
    }
    return created;
  };
  window.answerCall = answerCall;

  function notice(text){
    if(typeof logEv === "function") logEv(text, "warn");
    let t = document.getElementById("salleToast");
    if(!t){ t = document.createElement("div"); t.id = "salleToast"; t.className = "salle-toast"; document.body.appendChild(t); }
    t.textContent = text; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 3500);
  }

  // Lignes déjà prises par un autre opérateur (en attendant la synchronisation)
  const _drawCalls = drawCalls;
  drawCalls = function(){
    _drawCalls.apply(this, arguments);
    if(!S.multi()) { takenElsewhere.clear(); return; }
    document.querySelectorAll("#calls [data-call]").forEach(b => {
      const id = +b.dataset.call;
      const c = G.calls.find(x => x.id === id);
      const by = takenElsewhere.get(id) || (c && c.takenBy && !same(c.takenBy, me()) ? c.takenBy : null);
      if(!by) return;
      const card = b.closest(".call-card");
      if(card){ card.classList.add("taken"); const act = card.querySelector(".call-card-actions"); if(act) act.innerHTML = `<span class="taken-by">🔒 ${esc(by)}</span>`; }
    });
    // ménage : appels qui ne sonnent plus
    takenElsewhere.forEach((v, id) => { const c = G.calls.find(x => x.id === id); if(!c || c.state !== "ringing") takenElsewhere.delete(id); });
  };
  window.drawCalls = drawCalls;

  // --- Dossier d'un autre opérateur : lecture seule ---------------------------
  function foreignCur(){
    if(!S.multi() || typeof curInt !== "function") return null;
    const it = curInt();
    return it && !S.isMine(it) ? it : null;
  }
  function decorate(){
    const it = foreignCur();
    ["#fiche", "#callhead", "#callbody", "#ask"].forEach(sel => { const el = document.querySelector(sel); if(el) el.classList.toggle("dossier-foreign", !!it); });
    const fiche = document.querySelector("#fiche");
    if(!fiche) return;
    const old = fiche.querySelector(".foreign-banner");
    if(!it){ if(old) old.remove(); return; }
    const isBot = !!(it.ownerBot || (typeof isAiOwner === "function" && isAiOwner(it.owner)));
    const html = `<span>${isBot ? "🤖" : "🔒"} Dossier pris en charge par <b>${esc(it.owner)}</b>${isBot ? " (IA)" : ""} : consultation seule.</span>
      <button type="button" class="btn btn-sm" data-salle-take="${it.id}" title="Devenir l'opérateur responsable de ce dossier">✋ Prendre la main</button>`;
    if(old){ old.innerHTML = html; return; }
    const b = document.createElement("div"); b.className = "foreign-banner"; b.innerHTML = html;
    fiche.prepend(b);
  }
  const _drawFiche = drawFiche;
  drawFiche = function(){ _drawFiche.apply(this, arguments); decorate(); };
  window.drawFiche = drawFiche;
  const _drawCallPanel = drawCallPanel;
  drawCallPanel = function(){ _drawCallPanel.apply(this, arguments); decorate(); };
  window.drawCallPanel = drawCallPanel;

  // Les champs du dossier d'un autre ne doivent pas être modifiés
  ["input", "change", "keydown"].forEach(ev => document.addEventListener(ev, e => {
    if(!foreignCur()) return;
    if(e.target.closest && e.target.closest(".dossier-foreign") && !e.target.closest(".foreign-banner")){
      e.preventDefault(); e.stopImmediatePropagation();
      if(ev !== "keydown") notice("Dossier de " + foreignCur().owner + " : cliquez sur « Prendre la main » pour le modifier.");
    }
  }, true));

  document.addEventListener("click", e => {
    const v = e.target.closest("[data-salle-view]");
    if(v){ e.preventDefault(); e.stopImmediatePropagation(); S.setViewAll(v.dataset.salleView === "all"); return; }
    const t = e.target.closest("[data-salle-take]");
    if(t){
      e.preventDefault(); e.stopImmediatePropagation();
      const it = G.ints.find(i => i.id === +t.dataset.salleTake);
      if(it && confirm("Prendre la main sur le dossier #" + it.id + " de " + it.owner + " ?\nIl n'apparaîtra plus dans ses dossiers.")){
        const prev = it.owner;
        it.owner = me();
        it.ownerBot = false;
        if(typeof addIntLog === "function") addIntLog(it, "Dossier repris par " + me() + " (auparavant " + prev + ")", "✋");
        if(typeof onAiDossierTakenOver === "function") onAiDossierTakenOver(it, me(), prev);
        emit(); if(typeof sync === "function") sync();
      }
      return;
    }
    // Clic sur un élément d'action dans un dossier étranger : bloqué (sauf onglets / localisation)
    if(foreignCur()){
      const zone = e.target.closest(".dossier-foreign");
      if(zone && !e.target.closest(".foreign-banner") && e.target.closest("button,input,select,textarea,[data-eng],[data-prop],[data-hang],[data-dest]")){
        e.preventDefault(); e.stopImmediatePropagation();
        notice("Dossier de " + foreignCur().owner + " : cliquez sur « Prendre la main » pour agir dessus.");
      }
    }
  }, true);
})();
