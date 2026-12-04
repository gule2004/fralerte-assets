// =========================================================================
// Comptes opérateurs centralisés (v0.70)
// Les comptes sont enregistrés sur le serveur du jeu : un administrateur voit
// donc tous les comptes créés, quel que soit le navigateur utilisé.
// Le navigateur garde une copie locale (secours si le serveur est injoignable).
// Les comptes créés avant la v0.70 sont migrés automatiquement à la connexion.
// =========================================================================
(function(){
  const TOKEN_KEY = "r14_acc_token";
  const getTok = () => { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch(e) { return ""; } };
  const setTok = t => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch(e) {} };
  const masterTok = () => { try { return localStorage.getItem("r14_bug_admin_token") || ""; } catch(e) { return ""; } };

  // Appel synchrone (les fonctions de compte d'origine sont synchrones)
  function call(method, path, body, opts){
    opts = opts || {};
    try {
      const x = new XMLHttpRequest();
      x.open(method, "/api/accounts" + path, !!opts.async);
      x.setRequestHeader("Content-Type", "application/json");
      const t = getTok(); if (t) x.setRequestHeader("X-Account-Token", t);
      if (opts.master && masterTok()) x.setRequestHeader("X-Admin-Token", masterTok());
      if (opts.async) { x.send(body ? JSON.stringify(body) : null); return null; }
      x.send(body ? JSON.stringify(body) : null);
      if (!x.status) return null;
      let data = {}; try { data = JSON.parse(x.responseText || "{}"); } catch(e) { return null; }
      if (x.status === 502 || x.status === 503 || x.status === 504) return null;
      return { status: x.status, data };
    } catch(e) { return null; }
  }

  const ERR = {
    nom_trop_court: "Le nom d'utilisateur doit contenir au moins 3 caractères.",
    email_invalide: "Veuillez saisir une adresse email valide.",
    mdp_trop_court: "Le mot de passe doit contenir au moins 3 caractères.",
    nom_pris: "Ce nom d'utilisateur existe déjà. Veuillez en choisir un autre.",
    email_pris: "Cette adresse email est déjà utilisée par un autre compte.",
    trop_de_tentatives: "Trop de tentatives depuis cette connexion. Réessayez dans quelques minutes.",
    mdp_incorrect: "Mot de passe incorrect. En cas d'oubli, un administrateur peut le réinitialiser depuis la gestion des comptes.",
    compte_inconnu: "Compte introuvable. Vérifiez vos identifiants ou cliquez sur 'Créer un compte'.",
    dernier_admin: "Impossible : il doit rester au moins un administrateur sur le site.",
    soi_meme: "Vous ne pouvez pas supprimer votre propre compte actuellement connecté.",
    admin_requis: "Action réservée aux administrateurs (reconnectez-vous si besoin).",
    non_connecte: "Session expirée : reconnectez-vous."
  };
  const errOf = r => (r && r.data && ERR[r.data.error]) || (r && r.data && r.data.error) || "Serveur des comptes injoignable.";

  // Copie locale d'un compte serveur (JAMAIS de mot de passe en clair stocké dans localStorage)
  function upsertLocal(acc){
    if (!acc || !acc.username) return;
    const list = (function(){ try { return JSON.parse(localStorage.getItem("r14_accounts") || "[]") || []; } catch(e) { return []; } })();
    let a = list.find(x => x.username && x.username.toLowerCase() === acc.username.toLowerCase());
    if (!a) { a = {}; list.push(a); }
    const prevReset = Number(a.progressionResetAt) || 0;
    const srvReset = Number(acc.progressionResetAt) || 0;
    const srvDidReset = srvReset > prevReset;
    const locTs = Number(a.fleetUpdatedAt) || 0;
    const srvTs = Number(acc.fleetUpdatedAt) || 0;
    const keepLocFleet = !srvDidReset && locTs > srvTs && (typeof a.money === "number" || Array.isArray(a.customUnits));
    const savedLoc = keepLocFleet ? { money: a.money, customUnits: a.customUnits, moneyHistory: a.moneyHistory, fleetUpdatedAt: a.fleetUpdatedAt } : null;
    Object.assign(a, acc);
    if (savedLoc) Object.assign(a, savedLoc);
    delete a.pass;
    a.srv = true;
    try { localStorage.setItem("r14_accounts", JSON.stringify(list)); } catch(e) {}
    try {
      if (srvDidReset && typeof window !== "undefined") {
        if (typeof window.wipeUserLocalProgressionCaches === "function") {
          window.wipeUserLocalProgressionCaches(a.username);
        }
        const curResetU = typeof getCurrentUser === "function" ? getCurrentUser() : "";
        if (curResetU && curResetU.toLowerCase() === a.username.toLowerCase() && typeof window.resetPlayerProgressionLocal === "function") {
          window.resetPlayerProgressionLocal({ scope: "self", resetAt: srvReset, skipSync: true });
        }
      }
      const cur = typeof getCurrentUser === "function" ? getCurrentUser() : "";
      if (cur && cur.toLowerCase() === a.username.toLowerCase() && typeof window !== "undefined" && typeof window.loadPlayerFleetFromAccount === "function") {
        window.loadPlayerFleetFromAccount({ fromAccount: a, skipSync: true });
      }
    } catch(e) {}
  }
  function removeLocal(username){
    try {
      const list = JSON.parse(localStorage.getItem("r14_accounts") || "[]") || [];
      localStorage.setItem("r14_accounts", JSON.stringify(list.filter(x => !x.username || x.username.toLowerCase() !== String(username).toLowerCase())));
    } catch(e) {}
  }
  function localFind(id){
    id = String(id || "").trim().toLowerCase();
    try {
      const list = JSON.parse(localStorage.getItem("r14_accounts") || "[]") || [];
      return list.find(a => (a.username && a.username.toLowerCase() === id) || (a.email && a.email.toLowerCase() === id)) || null;
    } catch(e) { return null; }
  }

  const origCreate = window.createAccount;
  const origLogin = window.loginAccount;
  const origSetAdmin = window.setAccountAdmin;
  const origDelete = window.deleteAccount;
  const origStats = window.updateUserStats;
  const origLogout = window.logoutAccount;
  const origRender = window.renderAccountsManagement;
  const origGetAccounts0 = window.getAccounts;
  const origRequestReset = window.requestPasswordReset;
  const origVerifyToken = window.verifySecurityToken;
  const origApplyReset = window.applyTokenPasswordReset;
  const origConfirmEmail = window.confirmAccountEmail;
  const origSendConfirm = window.sendAccountConfirmationEmail;
  // Dès qu'un compte vient du serveur, les droits admin ne sont plus « auto-attribués » en local
  const localGetAccounts = function(){
    try {
      const list = JSON.parse(localStorage.getItem("r14_accounts") || "[]");
      if (Array.isArray(list) && list.some(a => a && a.srv)) return list.filter(a => a && a.username);
    } catch(e) {}
    return origGetAccounts0.apply(this, arguments);
  };
  window.getAccounts = localGetAccounts;
  const origGetAccounts = localGetAccounts;

  // ---------- Inscription (joueur ou création par un admin) ----------
  window.createAccount = function(username, email, pass, passConfirm, role, isAdmin, notifyUpdates){
    username = String(username || "").trim(); email = String(email || "").trim(); pass = String(pass || "").trim();
    if (passConfirm && pass !== String(passConfirm).trim()) return { ok: false, error: "Les mots de passe saisis ne correspondent pas." };
    const byAdmin = isAdmin !== null && isAdmin !== undefined && isUserLoggedIn() && isCurrentUserAdmin();
    const wantUpdates = notifyUpdates === undefined ? true : !!notifyUpdates;
    const r = call("POST", "/register", { username, email, pass, role, isAdmin: !!isAdmin, byAdmin, notifyUpdates: wantUpdates });
    if (!r) return origCreate.apply(this, arguments); // serveur absent : mode local
    if (r.status !== 201) return { ok: false, error: errOf(r) };
    const acc = r.data.account;
    if (r.data.token) {
      setTok(r.data.token);
      upsertLocal(acc);
      setCurrentUser(acc.username);
      setTimeout(() => { try { sendPresenceNow(); refreshPortalOnlinePlayers(); } catch(e) {} }, 50);
    }
    let confirmInfo = null;
    if (!r.data.mailDispatched) {
      try { if (typeof origSendConfirm === "function") confirmInfo = origSendConfirm(Object.assign({}, acc)); } catch(e) {}
    } else {
      confirmInfo = { serverDispatched: true, fromEmail: "webmaster.frresponder112@gulehome.fr", to: acc.email };
    }
    return { ok: true, account: acc, confirmInfo, mailDispatched: !!r.data.mailDispatched };
  };

  // ---------- Confirmation email & Réinitialisation de mot de passe via SMTP serveur ----------
  window.sendAccountConfirmationEmail = function(account){
    const id = account && (account.username || account.email);
    const r = call("POST", "/resend-confirmation", { identifier: id });
    if (!r) return typeof origSendConfirm === "function" ? origSendConfirm.apply(this, arguments) : null;
    if (r.status !== 200) return { ok: false, error: errOf(r) };
    if (typeof window.logEv === "function") {
      window.logEv(`✉️ Email de confirmation envoyé par ${r.data.fromEmail || "webmaster.frresponder112@gulehome.fr"} vers ${r.data.maskedEmail}`, r.data.mailSent ? "ok" : "warn");
    }
    if (typeof alert === "function" && r.data.mailSent) {
      try { alert(`✉️ Email de confirmation envoyé depuis ${r.data.fromEmail || "webmaster.frresponder112@gulehome.fr"} vers ${r.data.maskedEmail}.`); } catch (e) {}
    }
    return r.data;
  };

  window.requestPasswordReset = function(identifier){
    identifier = String(identifier || "").trim();
    if (!identifier) return { ok: false, error: "Veuillez renseigner votre nom d'utilisateur ou votre adresse email." };
    const r = call("POST", "/forgot-password", { identifier }, { master: true });
    if (!r) return typeof origRequestReset === "function" ? origRequestReset.apply(this, arguments) : { ok: false, error: "Serveur injoignable." };
    if (r.status === 404) return { ok: false, notRegistered: true, error: ERR.compte_inconnu };
    if (r.status !== 200) return { ok: false, error: errOf(r) };
    return {
      ok: true,
      serverHandled: true,
      username: r.data.username,
      maskedEmail: r.data.maskedEmail,
      fromEmail: r.data.fromEmail || "webmaster.frresponder112@gulehome.fr",
      mailSent: !!r.data.mailSent,
      mailMethod: r.data.mailMethod || "smtp",
      mailError: r.data.mailError || null,
      link: r.data.adminResetLink || null
    };
  };

  const isHttpOnline = () => typeof window !== "undefined" && window.location && /^https?:$/i.test(window.location.protocol);

  window.verifySecurityToken = function(tokenString){
    const tok = String(tokenString || "").trim();
    if (tok.startsWith("srv112_")) {
      const r = call("POST", "/verify-token", { token: tok });
      if (!r) return { ok: false, error: "Serveur des comptes injoignable." };
      if (r.status !== 200 || !r.data.ok) return { ok: false, error: (r.data && r.data.error) || "Lien de sécurité invalide ou expiré." };
      return {
        ok: true,
        payload: { act: r.data.action, u: r.data.username, e: r.data.maskedEmail },
        tokenString: tok
      };
    }
    if (isHttpOnline()) return { ok: false, error: "Lien de sécurité serveur requis (jeton non reconnu)." };
    return typeof origVerifyToken === "function" ? origVerifyToken.apply(this, arguments) : { ok: false, error: "Jeton non reconnu." };
  };

  window.applyTokenPasswordReset = function(tokenString, newPass){
    const tok = String(tokenString || "").trim();
    newPass = String(newPass || "").trim();
    if (tok.startsWith("srv112_")) {
      const r = call("POST", "/reset-password", { token: tok, pass: newPass });
      if (!r) return { ok: false, error: "Serveur des comptes injoignable." };
      if (r.status !== 200 || !r.data.ok) return { ok: false, error: (r.data && r.data.error) || errOf(r) };
      if (r.data.token) setTok(r.data.token);
      if (r.data.account) {
        upsertLocal(r.data.account);
        setCurrentUser(r.data.account.username);
      }
      return { ok: true, account: r.data.account };
    }
    if (isHttpOnline()) return { ok: false, error: "Lien de sécurité serveur requis." };
    return typeof origApplyReset === "function" ? origApplyReset.apply(this, arguments) : { ok: false, error: "Fonction indisponible." };
  };

  window.confirmAccountEmail = function(tokenString){
    const tok = String(tokenString || "").trim();
    if (tok.startsWith("srv112_")) {
      const r = call("POST", "/confirm-email", { token: tok });
      if (!r) return { ok: false, error: "Serveur des comptes injoignable." };
      if (r.status !== 200 || !r.data.ok) return { ok: false, error: (r.data && r.data.error) || errOf(r) };
      if (r.data.account) upsertLocal(r.data.account);
      return { ok: true, account: r.data.account };
    }
    if (isHttpOnline()) return { ok: false, error: "Lien de confirmation serveur requis." };
    return typeof origConfirmEmail === "function" ? origConfirmEmail.apply(this, arguments) : { ok: false, error: "Fonction indisponible." };
  };

  window.getServerSmtpConfig = function(){
    const r = call("GET", "/smtp-config", null, { master: true });
    return (r && r.status === 200 && r.data) ? r.data.config : null;
  };
  window.saveServerSmtpConfig = function(cfg){
    const r = call("PUT", "/smtp-config", cfg, { master: true });
    return (r && r.status === 200 && r.data) ? { ok: true, config: r.data.config } : { ok: false, error: errOf(r) };
  };
  window.testServerSmtp = function(to){
    const r = call("POST", "/smtp-test", { to }, { master: true });
    if (!r) return { ok: false, error: "Serveur injoignable." };
    return r.data || { ok: false, error: errOf(r) };
  };

  async function asyncCall(method, path, body, opts){
    opts = opts || {};
    try {
      const headers = { "Content-Type": "application/json" };
      const t = getTok(); if (t) headers["X-Account-Token"] = t;
      if (opts.master && masterTok()) headers["X-Admin-Token"] = masterTok();
      const res = await fetch("/api/accounts" + path, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
      });
      let data = {}; try { data = await res.json(); } catch (e) {}
      if (res.status === 502 || res.status === 503 || res.status === 504) return null;
      return { status: res.status, data };
    } catch (e) {
      return null;
    }
  }
  const origUpdatePrefs = window.updateMyEmailPrefs;
  window.updateMyEmailPrefs = function(notifyUpdates){
    const want = !!notifyUpdates;
    if (!getTok()) {
      return typeof origUpdatePrefs === "function" ? origUpdatePrefs(want) : { ok: false, error: "Non connecté au serveur." };
    }
    const r = call("POST", "/me/email-prefs", { notifyUpdates: want });
    if (!r) return typeof origUpdatePrefs === "function" ? origUpdatePrefs(want) : { ok: false, error: "Serveur injoignable." };
    if (r.status !== 200) return { ok: false, error: errOf(r) };
    if (r.data && r.data.account) upsertLocal(r.data.account);
    return { ok: true, account: r.data.account };
  };
  window.unsubscribeUpdateEmails = function(tokenString){
    const tok = String(tokenString || "").trim();
    if (!tok) return { ok: false, error: "Lien de désinscription invalide." };
    const r = call("POST", "/unsubscribe-updates", { token: tok });
    if (!r) return { ok: false, error: "Serveur des comptes injoignable." };
    if (r.status !== 200 || !r.data.ok) return { ok: false, error: (r.data && r.data.error) || errOf(r) };
    if (r.data.username) {
      const loc = localFind(r.data.username);
      if (loc) upsertLocal(Object.assign({}, loc, { notifyUpdates: false }));
    }
    return r.data;
  };
  window.getServerNewsletterInfo = function(){
    const r = call("GET", "/newsletter", null, { master: true });
    return (r && r.status === 200 && r.data) ? r.data : null;
  };
  window.getServerNewsletterInfoAsync = async function(){
    const r = await asyncCall("GET", "/newsletter", null, { master: true });
    return (r && r.status === 200 && r.data) ? r.data : null;
  };
  window.saveServerNewsletterConfig = function(cfg){
    const r = call("PUT", "/newsletter", cfg, { master: true });
    return (r && r.status === 200 && r.data) ? r.data : { ok: false, error: errOf(r) };
  };
  window.testServerNewsletter = async function(payload){
    const r = await asyncCall("POST", "/newsletter/test", payload, { master: true });
    if (!r) return { ok: false, error: "Serveur injoignable." };
    return r.data || { ok: false, error: errOf(r) };
  };
  window.sendServerNewsletter = async function(payload){
    const r = await asyncCall("POST", "/newsletter/send", payload, { master: true });
    if (!r) return { ok: false, error: "Serveur injoignable." };
    return Object.assign({ status: r.status }, r.data || { ok: false, error: errOf(r) });
  };

  // ---------- Connexion (+ migration des anciens comptes locaux) ----------
  window.loginAccount = function(identifier, pass){
    identifier = String(identifier || "").trim(); pass = String(pass || "").trim();
    if (!identifier) return { ok: false, error: "Veuillez renseigner votre nom d'utilisateur ou votre adresse email." };
    let r = call("POST", "/login", { identifier, pass });
    if (!r) return origLogin.apply(this, arguments);
    if (r.status === 404) {
      // Compte créé avant la v0.70 sur ce navigateur : on le transfère sur le serveur
      const loc = localFind(identifier);
      if (loc && !loc.srv && (!loc.pass || loc.pass === pass)) {
        const m = call("POST", "/register", {
          username: loc.username, email: loc.email || (loc.username + "@local.invalid"), pass, role: loc.role,
          isAdmin: !!loc.isAdmin, migrate: true, handled: loc.handled, score: loc.score, rewards: loc.rewards, created: loc.created, emailVerified: loc.emailVerified
        }, { master: true });
        if (m && m.status === 201) r = call("POST", "/login", { identifier: loc.username, pass });
        else if (m) return { ok: false, error: errOf(m) };
      }
    }
    if (!r || r.status !== 200) {
      const res = { ok: false, error: errOf(r) };
      if (r && r.status === 404) res.notRegistered = true;
      return res;
    }
    setTok(r.data.token);
    upsertLocal(r.data.account);
    setCurrentUser(r.data.account.username);
    try {
      setTimeout(() => { try { sendPresenceNow(); refreshPortalOnlinePlayers(); } catch(e) {} }, 50);
      if (typeof window.hydrateAISettingsFromServer === "function") {
        Promise.resolve(window.hydrateAISettingsFromServer()).then(res => {
          if (res && res.changed && typeof window.initAI === "function") {
            return window.initAI().then(() => { if (typeof window.drawTop === "function") window.drawTop(); });
          }
        }).catch(() => {});
      }
    } catch(e) {}
    return { ok: true, account: r.data.account };
  };

  window.logoutAccount = function(){
    const tok = getTok();
    const flushP = tok ? Promise.resolve(pushStatsNow({ keepalive: true, token: tok })).catch(() => {}) : Promise.resolve();
    if (tok && typeof fetch === "function") {
      flushP.finally(() => {
        try {
          fetch("/api/accounts/me/logout", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Account-Token": tok },
            body: "{}",
            keepalive: true
          }).catch(() => {});
        } catch(e) {}
      });
    } else if (tok) {
      call("POST", "/me/logout", {}, { async: true });
    }
    setTok("");
    const out = origLogout.apply(this, arguments);
    setTimeout(() => { try { refreshPortalOnlinePlayers(); } catch(e) {} }, 250);
    return out;
  };

  window.deleteMyAccount = async function(pass){
    const tok = getTok();
    if (!tok) return { ok: false, error: ERR.non_connecte };
    const pw = String(pass || "");
    if (!pw) return { ok: false, error: "Veuillez saisir votre mot de passe pour confirmer la suppression." };
    try {
      const res = await fetch("/api/accounts/me/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Account-Token": tok },
        body: JSON.stringify({ pass: pw })
      });
      let data = {};
      try { data = await res.json(); } catch(_) {}
      if (!res.ok) return { ok: false, error: errOf({ status: res.status, data }) };
      const cur = typeof getCurrentUser === "function" ? getCurrentUser() : "";
      setTok("");
      if (cur) removeLocal(cur);
      try { origLogout.call(window); } catch(_) {}
      setTimeout(() => { try { refreshPortalOnlinePlayers(); } catch(e) {} }, 250);
      return { ok: true, deleted: true };
    } catch (e) {
      return { ok: false, error: "Serveur des comptes injoignable." };
    }
  };

  // ---------- Administration ----------
  window.setAccountAdmin = function(username, makeAdmin){
    const r = call("POST", "/" + encodeURIComponent(username) + "/admin", { admin: !!makeAdmin }, { master: true });
    if (!r) return origSetAdmin.apply(this, arguments);
    if (r.status !== 200) return { ok: false, error: errOf(r) };
    if (localFind(username)) upsertLocal(r.data.account);
    return { ok: true, account: r.data.account };
  };
  window.deleteAccount = function(username){
    const cur = getCurrentUser();
    if (cur && cur.toLowerCase() === String(username).toLowerCase()) return { ok: false, error: ERR.soi_meme };
    const r = call("DELETE", "/" + encodeURIComponent(username), null, { master: true });
    if (!r) return origDelete.apply(this, arguments);
    if (r.status !== 200) return { ok: false, error: errOf(r) };
    removeLocal(username);
    return { ok: true };
  };
  window.adminResetAccountPassword = function(username, pass){
    const r = call("POST", "/" + encodeURIComponent(username) + "/password", { pass }, { master: true });
    if (!r) return { ok: false, error: "Serveur des comptes injoignable." };
    if (r.status !== 200) return { ok: false, error: errOf(r) };
    return { ok: true };
  };
  window.adminResetProgression = function(scope, targetUsername){
    const sc = String(scope || "self").trim().toLowerCase();
    const r = call("POST", "/admin/reset-progression", {
      scope: sc,
      username: targetUsername || undefined
    }, { master: true });
    if (!r) {
      if (typeof window.resetPlayerProgressionLocal === "function") {
        window.resetPlayerProgressionLocal({ scope: sc, username: targetUsername, skipSync: true });
        return { ok: true, offline: true, scope: sc, count: 1 };
      }
      return { ok: false, error: "Serveur des comptes injoignable." };
    }
    if (r.status !== 200) return { ok: false, error: errOf(r) };
    const resetAt = Number(r.data && r.data.resetAt) || Date.now();
    if (typeof window.resetPlayerProgressionLocal === "function") {
      window.resetPlayerProgressionLocal({ scope: sc, username: targetUsername, resetAt, skipSync: true });
    }
    if (r.data && r.data.account) {
      upsertLocal(r.data.account);
    }
    return {
      ok: true,
      scope: (r.data && r.data.scope) || sc,
      count: (r.data && r.data.count) || 1,
      resetAt,
      account: r.data && r.data.account
    };
  };

  function renderServerAccountsList(list){
    window.getAccounts = () => list;
    try { origRender(); } finally { window.getAccounts = origGetAccounts; }
    // bouton de réinitialisation du mot de passe sur chaque ligne
    document.querySelectorAll("#accountsTableBody tr").forEach((tr, i) => {
      const a = list[i]; if (!a) return;
      const box = tr.querySelector("td:last-child > div"); if (!box || box.querySelector("[data-reset-pass]")) return;
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn-sm"; b.textContent = "🔑"; b.title = "Définir un nouveau mot de passe pour " + a.username;
      b.setAttribute("data-reset-pass", a.username);
      box.insertBefore(b, box.firstChild);
    });
    if (!document.getElementById("accSrvNote") && document.getElementById("accountsSummary")) {
      document.getElementById("accountsSummary").insertAdjacentHTML("afterend",
        `<div id="accSrvNote" style="font-size:11px;color:#94a3b8;margin:6px 0">🌐 Comptes enregistrés sur le serveur du jeu (tous navigateurs confondus).</div>`);
    }
  }

  // Liste affichée dans « Gestion des comptes » : celle du serveur (chargement asynchrone non bloquant)
  window.renderAccountsManagement = function(){
    if (typeof fetch !== "function") {
      const r = call("GET", "", null, { master: true });
      const fb = document.getElementById("accountsFeedback");
      if (!r || r.status !== 200) {
        if (fb) {
          fb.style.display = "block"; fb.style.background = "#7c2d12"; fb.style.color = "#fed7aa";
          fb.textContent = r ? errOf(r) : "Serveur des comptes injoignable : seuls les comptes de ce navigateur sont affichés.";
        }
        return origRender.apply(this, arguments);
      }
      return renderServerAccountsList(r.data.accounts || []);
    }
    const headers = {};
    const t = getTok(); if (t) headers["X-Account-Token"] = t;
    if (masterTok()) headers["X-Admin-Token"] = masterTok();
    origRender.apply(this, arguments);
    fetch("/api/accounts", { headers, cache: "no-store" })
      .then(async res => {
        const data = await res.json().catch(() => ({}));
        if (res.status === 200 && Array.isArray(data.accounts)) {
          renderServerAccountsList(data.accounts);
        } else {
          const fb = document.getElementById("accountsFeedback");
          if (fb) {
            fb.style.display = "block"; fb.style.background = "#7c2d12"; fb.style.color = "#fed7aa";
            fb.textContent = errOf({ status: res.status, data });
          }
        }
      })
      .catch(() => {
        const fb = document.getElementById("accountsFeedback");
        if (fb) {
          fb.style.display = "block"; fb.style.background = "#7c2d12"; fb.style.color = "#fed7aa";
          fb.textContent = "Serveur des comptes injoignable : seuls les comptes de ce navigateur sont affichés.";
        }
      });
  };
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-reset-pass]");
    if (!b) return;
    const u = b.getAttribute("data-reset-pass");
    const p = prompt(`Nouveau mot de passe pour ${u} (3 caractères minimum) :`);
    if (!p) return;
    const res = window.adminResetAccountPassword(u, p.trim());
    alert(res.ok ? `Mot de passe de ${u} modifié. Communiquez-le à l'opérateur.` : res.error);
  });

  // ---------- Statistiques, Temps de jeu & Présence en ligne ----------
  let statTimer = null;
  let pendingPlayDelta = 0;
  let lastPlaySyncAt = 0;

  async function pushStatsNow(opts){
    opts = opts || {};
    const tok = opts.token || getTok();
    if (!tok) return;
    const cur = typeof getCurrentUser === "function" ? getCurrentUser() : "";
    const a = cur && localFind(cur);
    if (!a) return;
    clearTimeout(statTimer);
    const deltaToSend = Math.max(0, Math.round(pendingPlayDelta));
    pendingPlayDelta = 0;
    lastPlaySyncAt = Date.now();
    try {
      const res = await fetch("/api/accounts/me/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Account-Token": tok },
        body: JSON.stringify({
          handled: a.handled || 0,
          score: a.score || 0,
          playTimeSec: a.playTimeSec || 0,
          playTimeDelta: deltaToSend,
          rewards: a.rewards || undefined,
          money: typeof a.money === "number" ? a.money : (typeof G !== "undefined" && G && typeof G.money === "number" ? G.money : undefined),
          customUnits: Array.isArray(a.customUnits) ? a.customUnits : (typeof G !== "undefined" && G && Array.isArray(G.customUnits) ? G.customUnits : undefined),
          moneyHistory: Array.isArray(a.moneyHistory) ? a.moneyHistory : (typeof G !== "undefined" && G && Array.isArray(G.moneyHistory) ? G.moneyHistory : undefined),
          fleetUpdatedAt: a.fleetUpdatedAt || Date.now(),
          progressionResetAt: Math.max(Number(a.progressionResetAt) || 0, Number(typeof G !== "undefined" && G ? G._progressionResetAt : 0) || 0)
        }),
        keepalive: !!opts.keepalive
      });
      if (res && res.ok) {
        const d = await res.json().catch(() => null);
        if (d && d.account) upsertLocal(d.account);
      } else {
        pendingPlayDelta += deltaToSend;
      }
    } catch (e) {
      pendingPlayDelta += deltaToSend;
    }
  }
  window.scheduleAccountStatsSync = function(){
    if (!getTok()) return;
    clearTimeout(statTimer);
    statTimer = setTimeout(() => { pushStatsNow(); }, 1500);
  };
  window.syncAccountRewardsNow = pushStatsNow;
  window.updateUserStats = function(){
    const out = origStats.apply(this, arguments);
    if (getTok()) window.scheduleAccountStatsSync();
    return out;
  };

  function currentPresencePayload(){
    const active = typeof sessionActive !== "undefined" && !!sessionActive;
    const gSess = (typeof G !== "undefined" && G && G.session) ? G.session : null;
    const postesEl = typeof document !== "undefined" && document.getElementById("postesScreen");
    const onPostes = postesEl && !postesEl.hidden && !postesEl.classList.contains("hide");
    let status = "portal";
    if (active) status = (gSess && gSess.regId) ? "multi" : "solo";
    else if (onPostes) status = "postes";
    return {
      status,
      sessionId: (gSess && gSess.regId) || null,
      sessionName: (gSess && gSess.name) || null,
      dept: (typeof DEPT !== "undefined" && DEPT && DEPT.code) || (gSess && gSess.dept) || "14",
      poste: (typeof curPoste !== "undefined" && curPoste) || (gSess && gSess.poste) || 1
    };
  }

  async function sendPresenceNow(opts){
    opts = opts || {};
    const tok = getTok();
    const cur = typeof getCurrentUser === "function" ? getCurrentUser() : "";
    if (!tok || !cur) return null;
    try {
      const res = await fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Account-Token": tok },
        body: JSON.stringify(currentPresencePayload()),
        keepalive: !!opts.keepalive
      });
      return res && res.ok ? await res.json().catch(() => null) : null;
    } catch (e) { return null; }
  }
  window.sendPresenceNow = sendPresenceNow;

  async function refreshPortalOnlinePlayers(){
    if (typeof fetch !== "function") return null;
    try {
      const r = await fetch("/api/presence", { cache: "no-store" });
      if (!r || !r.ok) {
        if (typeof window.renderPortalOnlinePlayers === "function") window.renderPortalOnlinePlayers(null);
        return null;
      }
      const data = await r.json();
      if (typeof window.renderPortalOnlinePlayers === "function") window.renderPortalOnlinePlayers(data);
      return data;
    } catch (e) {
      if (typeof window.renderPortalOnlinePlayers === "function") window.renderPortalOnlinePlayers(null);
      return null;
    }
  }
  window.refreshPortalOnlinePlayers = refreshPortalOnlinePlayers;

  // Chronomètre actif du temps de jeu (toutes les 5 s quand la console tourne au premier plan)
  let lastPlayTickAt = Date.now();
  setInterval(() => {
    const now = Date.now();
    const elapsed = Math.round((now - lastPlayTickAt) / 1000);
    lastPlayTickAt = now;
    const isPlaying = typeof sessionActive !== "undefined" && !!sessionActive
      && !(typeof simPaused !== "undefined" && simPaused)
      && !(typeof document !== "undefined" && document.hidden)
      && typeof isUserLoggedIn === "function" && isUserLoggedIn();
    if (!isPlaying) return;
    const addSec = Math.max(1, Math.min(15, elapsed));
    if (typeof updateAccountPlayTime === "function") updateAccountPlayTime(addSec);
    pendingPlayDelta += addSec;
    if (getTok() && now - lastPlaySyncAt >= 30000) pushStatsNow();
  }, 5000);

  // Maintien présence en ligne & rafraîchissement sur la page d'accueil
  setInterval(() => {
    if (getTok() && typeof isUserLoggedIn === "function" && isUserLoggedIn()) sendPresenceNow();
    const pEl = typeof document !== "undefined" && document.getElementById("portalScreen");
    if (pEl && !pEl.hidden && !pEl.classList.contains("hide")) refreshPortalOnlinePlayers();
  }, 15000);

  if (typeof window.showPortal === "function") {
    const origShowP = window.showPortal;
    window.showPortal = function(){
      const wasActive = typeof sessionActive !== "undefined" && !!sessionActive;
      const r = origShowP.apply(this, arguments);
      if (wasActive && getTok()) pushStatsNow({ keepalive: true });
      setTimeout(() => { try { sendPresenceNow(); refreshPortalOnlinePlayers(); } catch(e) {} }, 60);
      return r;
    };
  }
  if (typeof window.openPostesScreen === "function") {
    const origOpenP = window.openPostesScreen;
    window.openPostesScreen = async function(){
      const r = await origOpenP.apply(this, arguments);
      setTimeout(() => { try { sendPresenceNow(); } catch(e) {} }, 60);
      return r;
    };
  }
  if (typeof window.enterGameConsole === "function") {
    const origEnterG = window.enterGameConsole;
    window.enterGameConsole = async function(){
      lastPlayTickAt = Date.now();
      const r = await origEnterG.apply(this, arguments);
      setTimeout(() => { try { sendPresenceNow(); } catch(e) {} }, 120);
      return r;
    };
  }
  if (typeof window.addEventListener === "function") {
    window.addEventListener("pagehide", () => {
      const tok = getTok();
      if (!tok) return;
      if (pendingPlayDelta > 0) pushStatsNow({ keepalive: true });
      try {
        fetch("/api/presence/leave", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Account-Token": tok },
          body: "{}",
          keepalive: true
        });
      } catch (e) {}
    });
  }

  // ---------- Au démarrage : rafraîchir rôle/statistiques depuis le serveur ----------
  // Migration silencieuse des comptes créés avant la v0.70 sur ce navigateur
  function migrateLocal(){
    let list = [];
    try { list = JSON.parse(localStorage.getItem("r14_accounts") || "[]") || []; } catch(e) {}
    const todo = list.filter(a => a && a.username && !a.srv && a.pass);
    if (!todo.length) {
      // Nettoyer tout reliquat pass sur des comptes déjà synchronisés
      if (Array.isArray(list) && list.some(a => a && a.srv && a.pass)) {
        list.forEach(a => { if (a && a.srv) delete a.pass; });
        try { localStorage.setItem("r14_accounts", JSON.stringify(list)); } catch(e) {}
      }
      return;
    }
    const cur = getCurrentUser();
    const mine = cur && todo.find(a => a.username.toLowerCase() === cur.toLowerCase());
    if (mine && !getTok()) {
      const r = window.loginAccount(mine.username, mine.pass);
      if (!r.ok) return; // serveur absent ou conflit de nom : on réessaiera plus tard
    }
    todo.filter(a => a !== mine).forEach(a => {
      // Ne jamais s'auto-octroyer isAdmin/migrate/byAdmin ou exploiter un jeton admin depuis localStorage
      const safeRole = (a.role && !/admin/i.test(String(a.role))) ? a.role : "Opérateur CTA 18/112";
      const m = call("POST", "/register", {
        username: a.username, email: a.email || (a.username + "@local.invalid"), pass: a.pass, role: safeRole
      });
      if (m && (m.status === 201 || m.status === 409)) {
        a.srv = true; // désormais géré par le serveur
        if (m.status === 201 && m.data && m.data.account) {
          Object.assign(a, { isAdmin: !!m.data.account.isAdmin, role: m.data.account.role });
        }
      }
    });
    try {
      const fresh = JSON.parse(localStorage.getItem("r14_accounts") || "[]") || [];
      todo.forEach(a => {
        const f = fresh.find(x => x.username && x.username.toLowerCase() === a.username.toLowerCase());
        if (f && a.srv) {
          Object.assign(f, { srv: true, isAdmin: !!a.isAdmin, role: a.role });
          delete f.pass;
        }
      });
      localStorage.setItem("r14_accounts", JSON.stringify(fresh));
    } catch(e) {}
  }

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => { try { migrateLocal(); if (typeof updateUserUI === "function") updateUserUI(); refreshPortalOnlinePlayers(); } catch(e) {} }, 300);
    const btnRefOnline = document.getElementById("btnRefreshPortalOnline");
    if (btnRefOnline) btnRefOnline.addEventListener("click", () => refreshPortalOnlinePlayers());
    const tok = getTok();
    if (!tok || !getCurrentUser() || typeof fetch !== "function") return;
    fetch("/api/accounts/me", { headers: { "X-Account-Token": tok }, cache: "no-store" })
      .then(async res => {
        if (res.status === 200) {
          const j = await res.json().catch(() => null);
          const acc = j && j.account;
          if (!acc) return;
          const loc = localFind(acc.username);
          let needPushBack = false;
          // Fusion monotone des statistiques & récompenses locales/serveur (sauf si le serveur a réinitialisé la progression)
          const srvDidResetOnBoot = Number(acc.progressionResetAt || 0) > Number((loc && loc.progressionResetAt) || 0);
          if (loc && !srvDidResetOnBoot) {
            if ((loc.score || 0) > acc.score) { acc.score = loc.score; needPushBack = true; }
            if ((loc.handled || 0) > acc.handled) { acc.handled = loc.handled; needPushBack = true; }
            if ((loc.playTimeSec || 0) > (acc.playTimeSec || 0)) { acc.playTimeSec = loc.playTimeSec; needPushBack = true; }
            if (window.R14Rewards && typeof window.R14Rewards.mergeRewards === "function") {
              const merged = window.R14Rewards.mergeRewards(acc.rewards, loc.rewards, acc);
              if (JSON.stringify(merged) !== JSON.stringify(acc.rewards || {})) needPushBack = true;
              acc.rewards = merged;
              acc.rank = window.R14Rewards.getRankProgress(acc).officialRank;
            }
          }
          upsertLocal(acc);
          if (needPushBack) pushStatsNow();
          sendPresenceNow().then(() => refreshPortalOnlinePlayers());
          if (typeof updateUserUI === "function") updateUserUI();
          if (window.R14Rewards && typeof window.R14Rewards.drawRewardHUD === "function") window.R14Rewards.drawRewardHUD();
          if (typeof window.hydrateAISettingsFromServer === "function") {
            Promise.resolve(window.hydrateAISettingsFromServer()).then(r => {
              if (r && r.changed && typeof window.initAI === "function") {
                return window.initAI().then(() => { if (typeof window.drawTop === "function") window.drawTop(); });
              }
            }).catch(() => {});
          }
        } else if (res.status === 401) {
          setTok("");
        }
      }).catch(() => {});
  });
})();
