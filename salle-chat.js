// =========================================================================
// Chat des opérateurs (v1.28)
// Icône flottante 💬 transparente en bas à droite de l'écran avec badge
// numérique des messages non lus et popup pour lire / répondre en direct.
// Les messages restent sur le serveur tant que la session existe (200 derniers).
// =========================================================================
(function(){
  const POLL_MS = 2500;
  const ST = { seq: 0, msgs: [], open: false, unread: 0, sid: null, timer: null, busy: false };
  const me = () => (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "";
  const sid = () => (typeof G !== "undefined" && G.session && G.session.regId) || null;
  const escH = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const POSTE_COL = { 1: "#38bdf8", 2: "#22d3ee", 3: "#f472b6", 4: "#f59e0b", 5: "#a78bfa", 6: "#34d399" };

  function ensureUI(){
    if (document.getElementById("bSalleChat")) return;
    const b = document.createElement("button");
    b.className = "sc-fab"; b.id = "bSalleChat"; b.type = "button";
    b.setAttribute("aria-label", "Ouvrir le chat");
    b.title = "Chat des opérateurs";
    b.innerHTML = `<span class="sc-fab-ico" aria-hidden="true">💬</span><span class="sc-badge" id="scBadge" style="display:none">0</span>`;
    b.style.display = "none";
    document.body.appendChild(b);
    b.addEventListener("click", () => toggle());

    const p = document.createElement("div");
    p.id = "salleChat"; p.className = "sc-panel";
    p.innerHTML = `
      <div class="sc-head"><b>💬 Chat</b><span id="scWho" class="sc-who"></span><button type="button" class="sc-x" id="scClose" title="Fermer">✕</button></div>
      <div class="sc-list" id="scList"><div class="sc-empty">Aucun message pour l'instant. Échangez ici avec les autres postes.</div></div>
      <div class="sc-quick" id="scQuick">
        <button type="button" data-scq="Je prends l'appel suivant.">📞 Je prends l'appel</button>
        <button type="button" data-scq="Besoin d'aide sur mon dossier, quelqu'un est dispo ?">🆘 Besoin d'aide</button>
        <button type="button" data-scq="Plus de VSAV disponibles dans mon secteur, attention.">🚑 Plus de VSAV</button>
        <button type="button" data-scq="Bien reçu 👍">👍 Reçu</button>
      </div>
      <form class="sc-form" id="scForm" autocomplete="off">
        <input id="scInput" maxlength="400" placeholder="Écrire un message… (Entrée pour envoyer)">
        <button type="submit" class="btn acc">Envoyer</button>
      </form>`;
    document.body.appendChild(p);
    document.getElementById("scClose").addEventListener("click", () => toggle(false));
    document.getElementById("scForm").addEventListener("submit", e => { e.preventDefault(); sendMsg(document.getElementById("scInput").value); });
    document.getElementById("scQuick").addEventListener("click", e => {
      const q = e.target.closest("[data-scq]"); if (q) sendMsg(q.getAttribute("data-scq"));
    });
    // Les raccourcis clavier du jeu ne doivent pas se déclencher pendant la saisie
    document.getElementById("scInput").addEventListener("keydown", e => e.stopPropagation());
  }

  function toggle(force){
    ST.open = force === undefined ? !ST.open : !!force;
    const p = document.getElementById("salleChat");
    if (p) p.classList.toggle("open", ST.open);
    const btn = document.getElementById("bSalleChat");
    if (btn) btn.classList.toggle("sc-open", ST.open);
    if (ST.open) {
      ST.unread = 0; badge();
      render(true);
      setTimeout(() => document.getElementById("scInput")?.focus(), 50);
    }
  }

  function badge(){
    const b = document.getElementById("scBadge"); if (!b) return;
    b.textContent = ST.unread > 9 ? "9+" : String(ST.unread);
    b.style.display = ST.unread ? "inline-block" : "none";
    document.getElementById("bSalleChat")?.classList.toggle("sc-blink", ST.unread > 0);
  }

  function render(scroll){
    const list = document.getElementById("scList"); if (!list) return;
    if (!ST.msgs.length) return;
    const meL = me().toLowerCase();
    const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    let lastDay = "";
    list.innerHTML = ST.msgs.map(m => {
      const mine = m.user.toLowerCase() === meL;
      const d = new Date(m.at);
      const hh = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      const day = d.toLocaleDateString("fr-FR");
      const sep = day !== lastDay ? `<div class="sc-day">${day}</div>` : ""; lastDay = day;
      const txt = escH(m.text).replace(new RegExp("@" + meL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), x => `<mark>${x}</mark>`);
      const isBot = !!(m.isAi || (typeof isAiOwner === "function" && isAiOwner(m.user)));
      const pr = !isBot ? ((m.rank || m.badgeIcon) ? m : (window.R14Rewards && typeof window.R14Rewards.getOperatorPrestige === "function" ? window.R14Rewards.getOperatorPrestige(m.user) : null)) : null;
      const prefix = isBot ? "🤖 " : (pr && pr.badgeIcon ? `<span class="sc-prestige" title="${escH((pr.badgeLabel || "") + (pr.titleLabel ? " · " + pr.titleLabel : ""))}">${escH(pr.badgeIcon)}</span> ` : "");
      const rankChip = (!isBot && pr && pr.rank) ? `<span class="sc-rank-tag" title="${escH(pr.titleLabel || pr.rank)}">${escH(pr.rank)}</span> ` : "";
      return `${sep}<div class="sc-msg${mine ? " mine" : ""}">
        <div class="sc-meta">${prefix}<b style="color:${POSTE_COL[m.poste] || "#93c5fd"}">${escH(m.user)}</b> ${rankChip}<span>P${m.poste} · ${hh}</span></div>
        <div class="sc-text">${txt}</div></div>`;
    }).join("");
    if (scroll || atBottom) list.scrollTop = list.scrollHeight;
  }

  async function poll(){
    const id = sid();
    const aiOn = (typeof isAiPlayerActive === "function") && isAiPlayerActive();
    const btn = document.getElementById("bSalleChat");
    if (typeof sessionActive === "undefined" || !sessionActive || (!id && !aiOn)) {
      if (btn) btn.style.display = "none";
      if (ST.open) toggle(false);
      return;
    }
    ensureUI();
    const b2 = document.getElementById("bSalleChat"); if (b2) b2.style.display = "";
    if (!id) {
      if (ST.sid !== "solo-ai") {
        ST.sid = "solo-ai"; ST.loaded = true; ST.unread = 0; badge();
        if (!ST.msgs.length) {
          const l = document.getElementById("scList");
          if (l) l.innerHTML = `<div class="sc-empty">Chat avec joueur IA. Écrivez @IA ou « statut » pour tester la coordination !</div>`;
        }
      }
      const who = document.getElementById("scWho");
      if (who) who.textContent = (G.session && G.session.name ? G.session.name + " · " : "") + "Chat IA";
      render(false);
      return;
    }
    if (ST.sid !== id) { ST.sid = id; ST.seq = 0; ST.loaded = false; ST.msgs = []; ST.unread = 0; badge(); const l = document.getElementById("scList"); if (l) l.innerHTML = `<div class="sc-empty">Aucun message pour l'instant. Échangez ici avec les autres postes.</div>`; }
    const who = document.getElementById("scWho");
    if (who && G.session) who.textContent = `${G.session.name || ""}`;
    if (ST.busy) return; ST.busy = true;
    try {
      const r = await fetch(`api/sessions/${id}/chat?since=${ST.seq}`, { cache: "no-store" });
      if (r.ok && (r.headers.get("content-type") || "").includes("json")) {
        const j = await r.json();
        if (j.messages && j.messages.length) {
          const first = !ST.loaded;
          ST.msgs.push(...j.messages);
          if (ST.msgs.length > 200) ST.msgs.splice(0, ST.msgs.length - 200);
          const others = j.messages.filter(m => m.user.toLowerCase() !== me().toLowerCase());
          if (!ST.open && !first && others.length) {
            ST.unread += others.length; badge();
            notify(others[others.length - 1]);
          }
          if (!first && others.length && typeof window.onSalleChatMessage === "function") {
            others.forEach(m => { try { window.onSalleChatMessage(m); } catch (e) {} });
          }
          render(false);
        }
        ST.seq = j.seq || ST.seq;
        ST.loaded = true;
      }
    } catch (e) {}
    ST.busy = false;
  }

  // Petite bulle en bas à droite quand un message arrive panneau fermé
  function notify(m){
    let t = document.getElementById("scToast");
    if (!t) { t = document.createElement("div"); t.id = "scToast"; t.className = "sc-toast"; document.body.appendChild(t); t.addEventListener("click", () => { t.style.display = "none"; toggle(true); }); }
    t.innerHTML = `<b>💬 ${escH(m.user)} (P${m.poste})</b><div>${escH(m.text).slice(0, 140)}</div>`;
    t.style.display = "block";
    clearTimeout(t._h); t._h = setTimeout(() => { t.style.display = "none"; }, 6000);
  }

  function pushLocal(user, poste, text, opts){
    const isAi = !!(opts && opts.isAi);
    const pr = (!isAi && window.R14Rewards && typeof window.R14Rewards.getOperatorPrestige === "function") ? window.R14Rewards.getOperatorPrestige(user) : null;
    const msg = {
      n: ++ST.seq,
      at: Date.now(),
      user: String(user || "Opérateur"),
      poste: Math.max(1, Math.min(6, parseInt(poste, 10) || 1)),
      isAi,
      rank: pr ? pr.rank : null,
      badgeIcon: pr ? pr.badgeIcon : null,
      badgeLabel: pr ? pr.badgeLabel : null,
      titleLabel: pr ? pr.titleLabel : null,
      text: String(text || "").trim()
    };
    if (!msg.text) return null;
    ST.msgs.push(msg);
    if (ST.msgs.length > 200) ST.msgs.splice(0, ST.msgs.length - 200);
    if (!ST.open && msg.user.toLowerCase() !== me().toLowerCase()) {
      ST.unread++; badge(); notify(msg);
    }
    ensureUI();
    render(true);
    return msg;
  }

  async function postBot(botName, poste, text){
    text = String(text || "").trim();
    if (!text) return;
    const id = sid();
    if (!id) {
      pushLocal(botName, poste || 2, text, { isAi: true });
      return;
    }
    try {
      const tok = (() => { try { return localStorage.getItem("r14_acc_token") || ""; } catch (e) { return ""; } })();
      const headers = Object.assign({ "Content-Type": "application/json" }, tok ? { "X-Account-Token": tok } : {});
      const r = await fetch(`api/sessions/${id}/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({ user: me(), asBot: botName, botPoste: poste || 2, text })
      });
      if (r.status === 201) { await poll(); render(true); }
    } catch (e) {}
  }

  async function sendMsg(text){
    text = String(text || "").trim();
    const id = sid(); if (!text) return;
    const inp = document.getElementById("scInput");
    if (!id) {
      if (!(typeof isAiPlayerActive === "function" && isAiPlayerActive())) return;
      const poste = (typeof G !== "undefined" && G.session && G.session.poste) ? G.session.poste : 1;
      const msg = pushLocal(me(), poste, text, { isAi: false });
      if (inp) inp.value = "";
      if (msg && typeof window.onSalleChatMessage === "function") {
        try { window.onSalleChatMessage(msg); } catch (e) {}
      }
      return;
    }
    try {
      const tok = (() => { try { return localStorage.getItem("r14_acc_token") || ""; } catch (e) { return ""; } })();
      const headers = Object.assign({ "Content-Type": "application/json" }, tok ? { "X-Account-Token": tok } : {});
      const r = await fetch(`api/sessions/${id}/chat`, { method: "POST", headers, body: JSON.stringify({ user: me(), text }) });
      if (r.status === 201) { if (inp) inp.value = ""; await poll(); render(true); }
      else if (r.status === 429) { /* envoi trop rapide : on garde le texte */ }
      else if (r.status === 403) alert("Vous n'occupez plus de poste dans cette session : message non envoyé.");
    } catch (e) { alert("Message non envoyé : serveur injoignable."); }
  }

  window.R14Chat = { toggle, poll, pushLocal, postBot, state: ST };
  window.addEventListener("DOMContentLoaded", () => { ensureUI(); ST.timer = setInterval(poll, POLL_MS); setTimeout(poll, 800); });
})();
