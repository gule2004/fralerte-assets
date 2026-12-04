// Gestion PWA, installation Android / Windows & compatibilité écrans pliants (v1.21)
(function(){
  let deferredPrompt = null;

  function isStandalone(){
    try {
      return (window.matchMedia && (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: fullscreen)").matches
      )) ||
        window.navigator.standalone === true ||
        /[?&]source=(winapp|android-webview|twa)/.test(location.search || "");
    } catch (e) { return false; }
  }

  function updateButtons(){
    const installed = isStandalone();
    document.querySelectorAll(".btn-pwa-install").forEach(btn => {
      btn.setAttribute("data-pwa-installed", installed ? "1" : "0");
      if (installed) { btn.style.display = "none"; return; }
      btn.style.display = "inline-flex";
      btn.title = deferredPrompt
        ? "Installer l'application sur cet appareil"
        : "Comment installer l'application (Android, Z Fold, iPad, Windows)";
    });
  }

  async function triggerInstall(){
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
      } catch (e) {}
      deferredPrompt = null;
      updateButtons();
      return;
    }
    const ua = navigator.userAgent || "";
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const msg = isIOS
      ? "Pour installer First Responder 112 sur iPhone / iPad :\n1. Touchez le bouton Partager (carré avec flèche)\n2. Choisissez « Sur l'écran d'accueil »."
      : "Pour installer l'application sans barre d'adresse :\n• Android / Z Fold / Pixel Fold (Chrome) : menu ⋮ → « Ajouter à l'écran d'accueil / Installer l'application ».\n• Windows (Edge / Chrome) : cliquez sur l'icône d'installation à droite de la barre d'adresse, ou utilisez FirstResponder112.exe.";
    try { alert(msg); } catch (e) {}
  }

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferredPrompt = e;
    updateButtons();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    updateButtons();
  });

  function init(){
    updateButtons();
    document.querySelectorAll(".btn-pwa-install").forEach(btn => {
      if (btn.dataset.pwaBound) return;
      btn.dataset.pwaBound = "1";
      btn.addEventListener("click", triggerInstall);
    });
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", init);
  else init();
})();
