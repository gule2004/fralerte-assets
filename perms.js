// =========================================================================
// Droits sur les réglages (v0.81)
//  - Page d'accueil : seuls les administrateurs modifient les réglages.
//  - Dans une session partagée : seul l'hôte (ou un administrateur) modifie
//    les paramètres de session et peut réinitialiser la partie.
//  - Partie solo : le joueur est son propre hôte.
//  - Réglages de l'IA (clé Google, modèle) : administrateurs uniquement.
// =========================================================================
(function(){
  const me = () => (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "";
  const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  const admin = () => typeof isCurrentUserAdmin === "function" && isCurrentUserAdmin();
  const inConsole = () => typeof sessionActive !== "undefined" && sessionActive;
  const shared = () => typeof G !== "undefined" && G.session && G.session.regId;
  const isHost = () => shared() ? same(G.session.host, me()) : inConsole();

  function canSession(){ return admin() || isHost(); }
  function canIA(){ return admin(); }
  window.R14Perms = { canSession, canIA, isHost };

  const RULES = [
    { ids: ["bOpenSettings", "bSettingsTop", "btnPortalSettings", "btnPortalGuestSettings"], ok: canSession,
      why: () => shared() ? "Seul l'hôte de la session (" + G.session.host + ") peut modifier les paramètres de session." : "Seul un administrateur peut modifier les réglages depuis la page d'accueil." },
    { ids: ["bSet", "pAI", "btnNavAISettings"], ok: canIA,
      why: () => "Les réglages de l'IA (clé Google, modèle) sont réservés aux administrateurs." },
    { ids: ["bResetTop", "bResetSession"], ok: () => admin() || (shared() ? same(G.session.host, me()) : true),
      why: () => "Seul l'hôte de la session peut réinitialiser la partie." },
    { ids: ["bPauseCalls"], ok: admin,
      why: () => "La pause des appels (mode test) est réservée aux administrateurs." }
  ];

  // Blocage au clic (avant les gestionnaires du jeu)
  document.addEventListener("click", e => {
    const el = e.target.closest && e.target.closest("button, .pill, [id]");
    if (!el || !el.id) return;
    const rule = RULES.find(r => r.ids.includes(el.id));
    if (!rule || rule.ok()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    alert("🔒 " + rule.why());
  }, true);

  // Les boutons interdits sont masqués (le bouton IA devient une simple étiquette)
  function refresh(){
    RULES.forEach(r => {
      const ok = r.ok();
      r.ids.forEach(id => {
        const el = document.getElementById(id); if (!el) return;
        if (id === "pAI") { el.style.cursor = ok ? "pointer" : "default"; el.title = ok ? "Cliquer pour configurer l'Appelant IA" : "Appelant (réglage réservé aux administrateurs)"; return; }
        el.classList.toggle("perm-hide", !ok);
      });
    });
    // Dialogue des paramètres ouvert par un autre chemin : on le referme si non autorisé
    const d = document.getElementById("settingsModal");
    if (d && d.open && !canSession()) { try { d.close(); } catch (e) {} }
    const a = document.getElementById("dlg");
    if (a && a.open && !canIA()) { try { a.close(); } catch (e) {} }
  }
  window.addEventListener("DOMContentLoaded", () => { refresh(); setInterval(refresh, 1000); });
})();
