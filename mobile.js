// =========================================================================
// Mode téléphone (v0.75)
// Sur un écran étroit (≤ 760 px), la console passe en plein écran avec une
// barre d'onglets en bas : Appel · Fiche · Carte · Moyens · Chat.
// Rien ne change sur ordinateur ni sur tablette en paysage.
// =========================================================================
(function(){
  // Adaptatif téléphone, téléphone pliant (Z Fold / Pixel Fold) et tablette (<= 900 px)
  const MQ = window.matchMedia("(max-width: 900px)");
  let prevMob = null, prevShow = null;
  function refreshMapSize(){
    setTimeout(() => { try { if (typeof map !== "undefined" && map) map.invalidateSize(false); } catch (e) {} }, 90);
  }
  window.addEventListener("orientationchange", refreshMapSize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", () => { if (inConsole()) refreshMapSize(); });
  const TABS = [
    { id: "appel", ico: "📞", l: "Appel" },
    { id: "fiche", ico: "📝", l: "Fiche" },
    { id: "carte", ico: "🗺", l: "Carte" },
    { id: "moyens", ico: "🚒", l: "Moyens" },
    { id: "salle", ico: "💬", l: "Chat" }
  ];
  let cur = "appel", bar = null, lastCallCount = 0, lastCur = null;

  function inConsole(){
    const portal = document.getElementById("portalScreen");
    const postes = document.getElementById("postesScreen");
    return typeof sessionActive !== "undefined" && sessionActive &&
      (!portal || portal.hidden || portal.classList.contains("hide")) && (!postes || postes.hidden);
  }

  function build(){
    if (bar) return;
    bar = document.createElement("nav");
    bar.id = "mobTabs"; bar.className = "mob-tabs";
    bar.innerHTML = TABS.map(t => `<button type="button" data-mtab="${t.id}"><span class="mt-ico">${t.ico}</span><span class="mt-l">${t.l}</span><span class="mt-b" id="mtb_${t.id}"></span></button>`).join("");
    document.body.appendChild(bar);
    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-mtab]"); if (!b) return;
      const id = b.getAttribute("data-mtab");
      if (id === "salle") {
        if (window.R14Chat && document.getElementById("bSalleChat") && document.getElementById("bSalleChat").style.display !== "none") window.R14Chat.toggle();
        else alert("La messagerie est disponible dans une session partagée (menu Sessions).");
        return;
      }
      setTab(id);
    });
  }

  function setTab(id){
    cur = id;
    document.body.setAttribute("data-mtab", id);
    if (bar) bar.querySelectorAll("[data-mtab]").forEach(b => b.classList.toggle("on", b.getAttribute("data-mtab") === id));
    if (window.R14Chat && window.R14Chat.state && window.R14Chat.state.open) window.R14Chat.toggle(false);
    // La carte Leaflet doit recalculer sa taille quand elle redevient visible
    if (id === "carte") setTimeout(() => { try { if (typeof map !== "undefined" && map) map.invalidateSize(); } catch (e) {} }, 60);
    window.scrollTo(0, 0);
  }
  window.R14Mobile = { setTab };

  function badge(id, n, warn){
    const el = document.getElementById("mtb_" + id); if (!el) return;
    el.textContent = n > 9 ? "9+" : (n || "");
    el.style.display = n ? "block" : "none";
    el.classList.toggle("warn", !!warn);
  }

  function tick(){
    const mob = MQ.matches;
    const mobChanged = prevMob !== null && prevMob !== mob;
    prevMob = mob;
    document.body.classList.toggle("mob", mob);
    if (!mob) {
      document.body.classList.remove("mob-console");
      if (bar) bar.style.display = "none";
      if (mobChanged || prevShow) { prevShow = false; refreshMapSize(); }
      return;
    }
    build();
    const show = inConsole();
    bar.style.display = show ? "flex" : "none";
    document.body.classList.toggle("mob-console", show);
    if (mobChanged || prevShow !== show) refreshMapSize();
    prevShow = show;
    if (!show) return;
    if (!document.body.getAttribute("data-mtab")) setTab(cur);
    try {
      const ringing = (G.calls || []).filter(c => c.state === "ringing").length;
      badge("appel", ringing, true);
      // appel tout juste décroché : on bascule automatiquement sur l'onglet Appel
      const open = typeof curInt === "function" ? curInt() : null;
      const oid = open ? open.id : null;
      if (oid && oid !== lastCur && !open.hung && !open.closed && open.call && open.call.state === "answered" && cur !== "appel") setTab("appel");
      lastCur = oid;
      lastCallCount = ringing;
      const talk = (G.units || []).filter(u => u.talk).length;
      badge("moyens", talk, true);
      const unread = window.R14Chat && window.R14Chat.state ? window.R14Chat.state.unread : 0;
      badge("salle", unread, false);
      badge("fiche", open && open.fiche && !open.fiche.kw ? 1 : 0, false);
    } catch (e) {}
  }

  // Sur écran tactile, un appui sur une miniature d'engin affiche sa fiche (le survol n'existe pas)
  document.addEventListener("touchstart", e => {
    const el = e.target.closest && e.target.closest("[data-veh-tip]");
    if (!el) { const t = document.querySelector(".veh-tip"); if (t) t.style.display = "none"; }
  }, { passive: true });

  MQ.addEventListener ? MQ.addEventListener("change", tick) : MQ.addListener(tick);
  window.addEventListener("DOMContentLoaded", () => { tick(); setInterval(tick, 700); });
})();
