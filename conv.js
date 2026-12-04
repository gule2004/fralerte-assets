// =========================================================================
// Panneau de conversation repliable (v0.82)
// La conversation avec l'appelant n'occupe l'écran que pendant l'appel.
// Une fois l'appel terminé (raccroché), elle se replie pour laisser plus de
// place à la fiche, la carte et les onglets. Elle réapparaît quand on clique
// sur une intervention, ou avec le bouton « 💬 Conversation ».
// =========================================================================
(function(){
  let open = false, lastCur = undefined, lastLive = false, btn = null, lastKey = "";
  const mob = () => document.body.classList.contains("mob");

  function apply(force){
    const main = document.querySelector(".main"); if (!main) return;
    const it = typeof curInt === "function" ? curInt() : null;
    const live = !!(it && !it.hung && !it.closed);
    const hideSide = main.classList.contains("hide-side");
    const isMob = mob();
    const stateKey = `${open ? 1 : 0}|${live ? 1 : 0}|${it ? it.id : 0}|${hideSide ? 1 : 0}|${isMob ? 1 : 0}`;
    if (!force && stateKey === lastKey) return;
    lastKey = stateKey;
    const hide = !open && !isMob;
    if (main.classList.contains("hide-conv") !== hide) {
      main.classList.toggle("hide-conv", hide);
      [0, 60, 200].forEach(t => setTimeout(() => { try { if (typeof resizeMap === "function") resizeMap(); } catch (e) {} }, t));
    }
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button"; btn.id = "bConvToggle"; btn.className = "conv-tab";
      btn.addEventListener("click", () => { open = !open; apply(true); });
      main.appendChild(btn);
    }
    // pendant l'appel, pas de bouton : la conversation reste ouverte
    btn.style.display = it && !live && !isMob && !hideSide ? "" : "none";
    btn.innerHTML = open ? "◀ Masquer" : "💬 Conversation";
    let tb = document.getElementById("bConvTop");
    if (!tb) {
      const ref = document.getElementById("bToggleSide");
      if (ref) {
        tb = document.createElement("button"); tb.id = "bConvTop"; tb.type = "button"; tb.className = "btn";
        tb.title = "Afficher / masquer la conversation avec l'appelant";
        tb.addEventListener("click", () => { open = !open; apply(true); });
        ref.insertAdjacentElement("afterend", tb);
      }
    }
    if (tb) { tb.style.display = btn.style.display; btn.style.display = "none"; /* le bouton de la barre du haut suffit */ tb.textContent = open ? "◀ Masquer la conversation" : "💬 Conversation"; tb.className = open ? "btn" : "btn acc"; }
    btn.classList.toggle("on", open);
    if (open && btn.style.display !== "none") {
      const cp = main.querySelector(".callp"), ch = document.getElementById("callhead");
      btn.style.bottom = "auto";
      btn.style.top = ((ch ? ch.offsetHeight : 34) + 6) + "px";
      btn.style.left = Math.max(6, (cp ? cp.offsetWidth : 260) - btn.offsetWidth - 8) + "px";
    } else { btn.style.top = "auto"; btn.style.bottom = "6px"; btn.style.left = "6px"; }
  }

  function tick(){
    if (typeof sessionActive === "undefined" || !sessionActive) return;
    const it = typeof curInt === "function" ? curInt() : null;
    const id = it ? it.id : null;
    const live = !!(it && !it.hung && !it.closed);
    // Pendant l'appel : conversation affichée. Sinon : repliée, sauf si l'opérateur
    // la rouvre avec le bouton « 💬 Conversation » (on la referme en changeant d'intervention).
    if (live) open = true;
    else if (!it || id !== lastCur || lastLive) open = false;
    lastCur = id; lastLive = live;
    apply(false);
  }
  window.R14Conv = { show(){ open = true; apply(true); }, hide(){ open = false; apply(true); } };
  window.addEventListener("DOMContentLoaded", () => setInterval(tick, 300));
})();
