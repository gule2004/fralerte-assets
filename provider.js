// Fournisseur d'IA pour l'appelant : Google Gemini API (détection modèles & bascule quota), Ollama local, ou scripté

const DEFAULT_FALLBACK_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.1-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash"
];

const AI_DEF = {
  provider: "none",
  key: "",
  model: "gemini-3-flash-preview",
  autoFallback: true,
  fallbackChain: DEFAULT_FALLBACK_MODELS.join(", "),
  enableUnitsAI: true,
  url: "http://localhost:11434",
  ollamaModel: "llama3.1"
};

// Cooldown des modèles ayant atteint leur quota (429 Too Many Requests / Resource Exhausted)
const rateLimitedCooldowns = new Map();

function isModelCoolingDown(modelName) {
  const until = rateLimitedCooldowns.get(modelName);
  if (!until) return false;
  if (Date.now() > until) {
    rateLimitedCooldowns.delete(modelName);
    return false;
  }
  return true;
}

function markModelRateLimited(modelName, cooldownSec = 60) {
  rateLimitedCooldowns.set(modelName, Date.now() + cooldownSec * 1000);
}

let lastServerLlmCfg = null;
let _hydratePromise = null;

function isLocalhostUrl(u){
  if (!u || !String(u).trim()) return true;
  try { return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(new URL(String(u).trim()).hostname); } catch (e) { return false; }
}

function safeLsGet(k){
  try { return localStorage.getItem(k); } catch (e) { return null; }
}

function readRawLocalAISettings(){
  try {
    const s = safeLsGet("r14_ai_settings") || safeLsGet("r14.settings");
    if (!s) return null;
    const raw = JSON.parse(s);
    return (raw && typeof raw === "object") ? raw : null;
  } catch (e) {
    return null;
  }
}

function writeLocalAISettings(obj){
  try {
    localStorage.setItem("r14_ai_settings", JSON.stringify(obj));
    localStorage.removeItem("r14.settings");
  } catch (e) {}
}

function loadAISettings(){
  try {
    const raw = readRawLocalAISettings() || {};
    return Object.assign({}, AI_DEF, raw);
  } catch (e) {
    return Object.assign({}, AI_DEF);
  }
}

function hasAdminCredentialsForLlm(){
  if (typeof isCurrentUserAdmin === "function" && isCurrentUserAdmin()) return true;
  return !!safeLsGet("r14_bug_admin_token");
}

async function syncAISettingsToServer(merged, opts){
  if (typeof fetch !== "function" || typeof location !== "object" || !/^https?:$/.test(location.protocol || "")) {
    return { serverOk: false, skipped: true };
  }
  if (!hasAdminCredentialsForLlm()) {
    return { serverOk: false, skipped: true, serverError: "admin_requis" };
  }
  const useRelay = typeof llmUseRelay === "function" && llmUseRelay(merged.url || "");
  const payload = {
    provider: merged.provider || "none",
    enableUnitsAI: merged.enableUnitsAI !== false,
    model: (merged.ollamaModel || "").trim()
  };
  if (merged.provider === "ollama" && useRelay) {
    payload.url = (merged.url || "").trim();
  } else if (opts && opts.forceLocalhost === true && merged.provider === "ollama" && isLocalhostUrl(merged.url)) {
    payload.url = (merged.url || "").trim();
    payload.forceLocalhost = true;
  }
  try {
    const r = await fetch("/api/llm/config", { method: "PUT", headers: llmHeaders(), body: JSON.stringify(payload) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const errMsg = data.error || ("HTTP " + r.status);
      console.warn("Relais LLM : configuration refusée (" + r.status + ")", errMsg);
      return { serverOk: false, serverStatus: r.status, serverError: errMsg };
    }
    lastServerLlmCfg = Object.assign({}, lastServerLlmCfg || {}, {
      configured: !!data.configured,
      provider: data.provider || payload.provider,
      model: data.model != null ? data.model : payload.model,
      url: data.url != null ? data.url : (payload.url || (lastServerLlmCfg && lastServerLlmCfg.url) || ""),
      enableUnitsAI: data.enableUnitsAI !== false,
      updatedAt: data.updatedAt || Date.now()
    });
    const cur = loadAISettings();
    cur._srvTs = lastServerLlmCfg.updatedAt;
    cur._serverRelay = !!(lastServerLlmCfg.url && !isLocalhostUrl(lastServerLlmCfg.url));
    writeLocalAISettings(cur);
    if (typeof renderServerSyncStatus === "function") renderServerSyncStatus();
    return { serverOk: true, updatedAt: lastServerLlmCfg.updatedAt, cfg: lastServerLlmCfg };
  } catch (e) {
    return { serverOk: false, serverError: e.message || "réseau" };
  }
}

async function saveAISettingsAndSync(s, opts){
  const prev = readRawLocalAISettings() || {};
  const merged = Object.assign({}, AI_DEF, prev, s || {});
  if (typeof isLocalhostUrl === "function") {
    if (!isLocalhostUrl(merged.url)) merged._serverRelay = true;
    else if (opts && opts.forceLocalhost === true) merged._serverRelay = false;
  }
  writeLocalAISettings(merged);
  if (opts && opts.skipServer) return { merged, serverOk: false, skipped: true };
  const srv = await syncAISettingsToServer(merged, opts);
  return Object.assign({ merged }, srv);
}

function saveAISettings(s, opts){
  try {
    const prev = readRawLocalAISettings() || {};
    const merged = Object.assign({}, AI_DEF, prev, s || {});
    if (typeof isLocalhostUrl === "function" && !isLocalhostUrl(merged.url)) {
      merged._serverRelay = true;
    }
    writeLocalAISettings(merged);
    if (!(opts && opts.skipServer)) {
      syncAISettingsToServer(merged, opts).catch(() => {});
    }
    return merged;
  } catch (e) {
    return s;
  }
}

async function hydrateAISettingsFromServer(forceFromServer){
  if (typeof fetch !== "function" || typeof location !== "object" || !/^https?:$/.test(location.protocol || "")) {
    return { changed: false, cfg: null };
  }
  if (!forceFromServer && _hydratePromise) return _hydratePromise;
  const run = (async () => {
    try {
      const r = await fetch("/api/llm/config", { headers: llmHeaders(), cache: "no-store" });
      if (!r.ok) return { changed: false, cfg: null };
      const cfg = await r.json().catch(() => null);
      if (!cfg || typeof cfg !== "object") return { changed: false, cfg: null };
      lastServerLlmCfg = cfg;

      const raw = readRawLocalAISettings();
      const hasLocal = !!(raw && typeof raw === "object" && Object.keys(raw).length > 0);
      const localTs = Number((raw && raw._srvTs) || 0);
      const srvTs = Number(cfg.updatedAt || 0);
      const adminHasUrl = !!cfg.url;
      const localUrlDefaultOrEmpty = !hasLocal || !raw.url || isLocalhostUrl(raw.url);

      const shouldApplyAdmin = adminHasUrl && (
        forceFromServer === true ||
        (localUrlDefaultOrEmpty && !isLocalhostUrl(cfg.url)) ||
        !hasLocal ||
        srvTs > localTs
      );
      const shouldApplyNonAdmin = !adminHasUrl && !!cfg.configured && cfg.provider === "ollama" &&
        (!hasLocal || raw.provider !== "gemini") &&
        (forceFromServer === true || !hasLocal || !raw.provider || raw.provider === "none" || srvTs > localTs || localUrlDefaultOrEmpty);

      let changed = false;
      if (shouldApplyAdmin || shouldApplyNonAdmin) {
        const next = loadAISettings();
        if (shouldApplyAdmin) {
          next.url = cfg.url;
          if (cfg.model) next.ollamaModel = cfg.model;
          if (cfg.provider && (forceFromServer === true || !hasLocal || srvTs > localTs || (raw && raw.provider !== "gemini"))) {
            next.provider = cfg.provider;
          } else if (!next.provider || next.provider === "none") {
            next.provider = cfg.provider || "ollama";
          }
          if (typeof cfg.enableUnitsAI === "boolean") next.enableUnitsAI = cfg.enableUnitsAI;
          next._serverRelay = !isLocalhostUrl(cfg.url);
          if (srvTs) next._srvTs = srvTs;
        } else {
          next.provider = "ollama";
          if (cfg.model) next.ollamaModel = cfg.model;
          if (typeof cfg.enableUnitsAI === "boolean") next.enableUnitsAI = cfg.enableUnitsAI;
          next._serverRelay = true;
          if (srvTs) next._srvTs = srvTs;
        }
        writeLocalAISettings(next);
        changed = true;
      }

      if (typeof syncAISettingsUI === "function") syncAISettingsUI();
      if (typeof window !== "undefined" && typeof window.syncModalAISettings === "function") {
        window.syncModalAISettings();
      }
      if (typeof renderServerSyncStatus === "function") renderServerSyncStatus();
      return { changed, cfg, settings: loadAISettings() };
    } catch (e) {
      return { changed: false, cfg: null, error: e };
    } finally {
      _hydratePromise = null;
    }
  })();
  if (!forceFromServer) _hydratePromise = run;
  return run;
}

function parseJson(t){
  t = String(t || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try { return JSON.parse(t); } catch (e) {}
  const i = t.indexOf("{"), j = t.lastIndexOf("}");
  if (i === -1 || j === -1 || j <= i) throw new Error("Réponse JSON introuvable dans le flux LLM");
  return JSON.parse(t.slice(i, j + 1));
}

function toMsgs(input){
  return typeof input === "string" ? [{ role: "user", content: input }] : input;
}

// Récupération dynamique des modèles disponibles sur la clé Google (clé transmise par en-tête uniquement, jamais dans l'URL)
async function fetchGeminiModels(apiKey){
  if (!apiKey) throw new Error("Veuillez saisir votre clé API Google d'abord.");
  const url = "https://generativelanguage.googleapis.com/v1beta/models";
  const r = await fetch(url, {
    headers: { "x-goog-api-key": apiKey },
    signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined
  });
  if (!r.ok) {
    const err = await r.text().catch(() => "");
    throw new Error(`Google API (${r.status}) : ${err.slice(0, 140) || 'Clé non valide ou accès refusé'}`);
  }
  const j = await r.json();
  let list = (j.models || [])
    .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
    .map(m => m.name.replace(/^models\//, ""))
    .filter(name => {
      const lower = name.toLowerCase();
      // Garder uniquement les modèles textuels / conversationnels
      return lower.startsWith("gemini") &&
             !lower.includes("embedding") &&
             !lower.includes("preview-tts") &&
             !lower.includes("image") && // Exclut les modèles de génération d'image (ex: gemini-3-pro-image)
             !lower.includes("audio") &&
             !lower.includes("computer-use");
    });

  // Prioriser les modèles phares : 2.5-flash en tête, puis 2.5-flash-lite, 2.0-flash...
  const priority = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
    "gemini-2.5-pro",
    "gemini-3-flash-preview",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash-8b",
    "gemini-1.5-pro"
  ];
  list.sort((a, b) => {
    const ia = priority.indexOf(a);
    const ib = priority.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
  return list;
}

// ---- LLM local (v0.96) ----
// Format : API compatible OpenAI (URL terminée par /v1, ex. proxy, LM Studio, vLLM) ou Ollama natif.
// Le jeu étant servi en HTTPS, un serveur en http:// sur le réseau local (10.x, 192.168.x…)
// est joint par l'intermédiaire du serveur du jeu (relais /api/llm). Un Ollama sur
// le PC du joueur (localhost) reste appelé directement par le navigateur.
const llmIsOpenAI = u => { try { return /\/v\d+\/?$/.test(new URL(u).pathname); } catch (e) { return false; } };
function llmUseRelay(u){
  if (!/^https?:$/.test(location.protocol)) return false;
  try { const h = new URL(u).hostname; return !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(h); } catch (e) { return false; }
}
function llmHeaders(){
  const h = { "Content-Type": "application/json" };
  try { const t = localStorage.getItem("r14_acc_token"); if (t) h["X-Account-Token"] = t; } catch (e) {}
  try { const m = localStorage.getItem("r14_bug_admin_token"); if (m) h["X-Admin-Token"] = m; } catch (e) {}
  return h;
}
async function llmRelayError(r){
  const j = await r.json().catch(() => ({}));
  const why = { admin_requis: "réservé aux administrateurs (connectez-vous avec un compte admin)", connexion_requise: "connectez-vous à votre compte pour utiliser le LLM local",
    relais_non_configure: "le serveur du jeu ne connaît pas encore l'adresse du LLM : enregistrez les réglages IA avec un compte administrateur",
    injoignable: "le serveur du jeu ne joint pas le LLM", url_invalide: "adresse invalide", trop_de_requetes: "trop de requêtes, patientez" }[j.error] || j.error || ("HTTP " + r.status);
  return new Error(why + (j.detail ? " (" + j.detail + ")" : ""));
}

// Récupération des modèles du serveur LLM local (Ollama ou compatible OpenAI)
async function fetchOllamaModels(url){
  const cur = loadAISettings();
  const baseUrl = (url || "http://localhost:11434").replace(/\/$/, "");
  const serverRelayFallback = !!(cur._serverRelay && isLocalhostUrl(baseUrl) && typeof location === "object" && /^https?:$/.test(location.protocol || ""));
  const sig = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined;
  if (llmUseRelay(baseUrl) || serverRelayFallback) {
    const q = llmUseRelay(baseUrl) ? ("?url=" + encodeURIComponent(baseUrl)) : "";
    const r = await fetch("/api/llm/models" + q, { headers: llmHeaders(), signal: sig });
    if (!r.ok) throw await llmRelayError(r);
    return (await r.json()).models || [];
  }
  if (llmIsOpenAI(baseUrl)) {
    const r = await fetch(baseUrl + "/models", { headers: { Authorization: "Bearer sk-local" }, signal: sig });
    if (!r.ok) throw new Error(`LLM HTTP ${r.status}`);
    return ((await r.json()).data || []).map(m => m.id);
  }
  const r = await fetch(baseUrl + "/api/tags", { signal: sig });
  if (!r.ok) throw new Error(`Ollama HTTP ${r.status}`);
  const j = await r.json();
  return (j.models || []).map(m => m.name);
}

// Construction du client d'appel avec cascade / bascule automatique sur quota 429
async function makeProvider(over){
  const s = Object.assign(loadAISettings(), over || {});

  if (s.provider === "gemini" && s.key) {
    return {
      name: "gemini",
      model: s.model || "gemini-2.5-flash",
      json: async (input, options) => {
        const contents = toMsgs(input).map(m => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }]
        }));

        // Construire la liste des modèles à tester
        let modelsToTry = [s.model || "gemini-2.5-flash"];
        if (s.autoFallback !== false) {
          const rawChain = (s.fallbackChain || "").split(",").map(x => x.trim()).filter(Boolean);
          const combined = [s.model, ...rawChain, ...DEFAULT_FALLBACK_MODELS];
          modelsToTry = Array.from(new Set(combined.filter(Boolean)));
        }
        if (modelsToTry.length === 0) modelsToTry = [...DEFAULT_FALLBACK_MODELS];

        // Filtrer les modèles en cooldown sauf si tous sont en cooldown
        let candidates = modelsToTry.filter(m => !isModelCoolingDown(m));
        if (candidates.length === 0) {
          candidates = modelsToTry;
        }

        const reqTimeout = (options && options.timeoutMs) ? options.timeoutMs : 7500;
        const deadline = Date.now() + Math.max(reqTimeout, 12000);
        let lastError = null;
        for (let i = 0; i < candidates.length; i++) {
          const remainingMs = deadline - Date.now();
          if (remainingMs < 1200) break;
          const attemptTimeout = Math.min(reqTimeout, remainingMs);
          const currentModel = candidates[i];
          const controller = new AbortController();
          const timerId = setTimeout(() => controller.abort(new Error(`Délai d'attente dépassé (${Math.round(attemptTimeout / 1000)}s)`)), attemptTimeout);
          try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent`;
            const r = await fetch(url, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": s.key
              },
              body: JSON.stringify({
                contents,
                generationConfig: {
                  responseMimeType: "application/json",
                  temperature: 0.85
                }
              }),
              signal: controller.signal
            });

            if (!r.ok) {
              const errTxt = await r.text().catch(() => "");
              const is404 = r.status === 404 || errTxt.includes("no longer available") || errTxt.includes("not found");
              const isQuotaOrUnavailable = r.status === 429 || r.status === 503 || is404 ||
                              errTxt.includes("RESOURCE_EXHAUSTED") ||
                              errTxt.includes("Quota") ||
                              errTxt.includes("rate limit") ||
                              errTxt.includes("exceeded");

              if (isQuotaOrUnavailable && i < candidates.length - 1) {
                // Modèle 404 inexistant : cooldown long (1 h) ; quota 429 : cooldown 2 min
                markModelRateLimited(currentModel, is404 ? 3600 : 120);
                const nextModel = candidates[i + 1];
                const reason = is404 ? "Indisponible (404)" : "Quota atteint (429)";
                const msg = `⚠️ Modèle ${currentModel} : ${reason} ➔ Bascule automatique sur ${nextModel}`;
                console.warn(msg);
                if (typeof logEv === "function") {
                  logEv(msg, "warn", "p2");
                }
                const pAI = document.getElementById("pAI");
                if (pAI) {
                  pAI.textContent = `IA : ${nextModel} (secours)`;
                  pAI.className = "pill ai pulse";
                  setTimeout(() => { if (pAI) pAI.classList.remove("pulse"); }, 3000);
                }
                lastError = new Error(msg);
                continue; // Passer au modèle suivant !
              } else {
                throw new Error(`Gemini HTTP ${r.status} : ${errTxt.slice(0, 140)}`);
              }
            }

            const j = await r.json();
            const parts = j && j.candidates && j.candidates[0] && j.candidates[0].content && Array.isArray(j.candidates[0].content.parts) ? j.candidates[0].content.parts : null;
            if (!parts || !parts.length) {
              throw new Error("Réponse Gemini vide ou bloquée par les filtres");
            }
            return parseJson(parts.map(p => (p && p.text) || "").join(""));
          } catch(err) {
            lastError = err;
            const isTimeout = err.name === "AbortError" || (err.message && err.message.includes("Délai d'attente"));
            const isQuotaOrUnavailable = isTimeout || (err.message && (err.message.includes("Quota") || err.message.includes("429") || err.message.includes("RESOURCE_EXHAUSTED") || err.message.includes("404") || err.message.includes("no longer available")));
            if (isQuotaOrUnavailable) {
              markModelRateLimited(currentModel, 120);
              if (i < candidates.length - 1) {
                const nextModel = candidates[i + 1];
                const reason = isTimeout ? "Délai dépassé (Timeout)" : "Erreur/Quota";
                const msg = `⚠️ Modèle ${currentModel} : ${reason} ➔ Bascule sur ${nextModel}`;
                console.warn(msg);
                if (typeof logEv === "function") logEv(msg, "warn", "p2");
                continue;
              }
            }
            throw err;
          } finally {
            clearTimeout(timerId);
          }
        }

        throw (lastError || new Error("Tous les modèles Gemini configurés ont atteint leur quota ou sont indisponibles."));
      }
    };
  }

  if (s.provider === "ollama") {
    const baseUrl = (s.url || "http://localhost:11434").replace(/\/$/, "");
    const modelName = s.ollamaModel || "llama3.1";
    return {
      name: "ollama",
      model: modelName,
      json: async (input, options) => {
        const reqTimeout = (options && options.timeoutMs) ? options.timeoutMs : 7500;
        const controller = new AbortController();
        const timerId = setTimeout(() => controller.abort(new Error(`Délai d'attente dépassé Ollama (${reqTimeout / 1000}s)`)), reqTimeout);
        try {
          const useRelay = llmUseRelay(baseUrl) || (!!s._serverRelay && isLocalhostUrl(baseUrl) && typeof location === "object" && /^https?:$/.test(location.protocol || ""));
          if (useRelay) {
            const r = await fetch("/api/llm/chat", { method: "POST", headers: llmHeaders(), signal: controller.signal,
              body: JSON.stringify({ model: modelName, messages: toMsgs(input), timeoutMs: reqTimeout }) });
            if (!r.ok) throw await llmRelayError(r);
            return parseJson((await r.json()).content);
          }
          if (llmIsOpenAI(baseUrl)) {
            const r = await fetch(baseUrl + "/chat/completions", { method: "POST", signal: controller.signal,
              headers: { "Content-Type": "application/json", Authorization: "Bearer sk-local" },
              body: JSON.stringify({ model: modelName, messages: toMsgs(input), temperature: 0.8, response_format: { type: "json_object" } }) });
            if (!r.ok) throw new Error("LLM HTTP " + r.status + " : " + (await r.text().catch(() => "")).slice(0, 120));
            const data = await r.json();
            const c = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
            if (!c) throw new Error("Réponse LLM vide");
            return parseJson(c);
          }
          const r = await fetch(baseUrl + "/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              model: modelName,
              messages: toMsgs(input),
              stream: false,
              format: "json"
            }),
            signal: controller.signal
          });
          if (!r.ok) {
            const errTxt = await r.text().catch(() => "");
            throw new Error("Ollama HTTP " + r.status + " : " + errTxt.slice(0, 120));
          }
          const data = await r.json();
          if (!data.message || !data.message.content) {
            throw new Error("Réponse Ollama vide");
          }
          return parseJson(data.message.content);
        } finally {
          clearTimeout(timerId);
        }
      }
    };
  }

  return null;
}

// Synchronisation de l'affichage de la modale IA
function syncAISettingsUI(){
  const s = loadAISettings();
  const d = document.getElementById("dlg");
  if (!d) return;

  const sp = d.querySelector("#s_p");
  const sk = d.querySelector("#s_k");
  const sm = d.querySelector("#s_m");
  const smSelect = d.querySelector("#s_m_select");
  const sAutoFallback = d.querySelector("#s_auto_fallback");
  const sFallbackChain = d.querySelector("#s_fallback_chain");
  const sEnableUnits = d.querySelector("#s_enable_units_ai");
  const su = d.querySelector("#s_u");
  const so = d.querySelector("#s_o");

  if (sp) sp.value = s.provider || "none";
  if (sk) sk.value = s.key || "";
  if (sm) sm.value = s.model || "gemini-2.5-flash";
  if (smSelect) {
    // Si l'option n'existe pas encore dans le select, l'ajouter
    const currentM = s.model || "gemini-2.5-flash";
    const exists = Array.from(smSelect.options).some(o => o.value === currentM);
    if (!exists) {
      const opt = document.createElement("option");
      opt.value = currentM;
      opt.textContent = currentM + " (Personnalisé)";
      smSelect.appendChild(opt);
    }
    smSelect.value = currentM;
  }
  if (sAutoFallback) sAutoFallback.checked = (s.autoFallback !== false);
  if (sFallbackChain) sFallbackChain.value = s.fallbackChain || DEFAULT_FALLBACK_MODELS.join(", ");
  if (sEnableUnits) sEnableUnits.checked = (s.enableUnitsAI !== false);
  if (su) su.value = s.url || "http://localhost:11434";
  if (so) so.value = s.ollamaModel || "llama3.1";

  updateAISectionsVisibility();
}

function updateAISectionsVisibility(){
  const d = document.getElementById("dlg");
  if (!d) return;
  const sp = d.querySelector("#s_p");
  const prov = sp ? sp.value : "none";

  const secGemini = document.getElementById("secGemini");
  const secOllama = document.getElementById("secOllama");
  const secScripted = document.getElementById("secScripted");
  const secCompare = document.getElementById("secCompare");
  const badge = document.getElementById("aiStatusBadge");

  if (secGemini) secGemini.style.display = (prov === "gemini") ? "block" : "none";
  if (secOllama) secOllama.style.display = (prov === "ollama") ? "block" : "none";
  if (secScripted) secScripted.style.display = (prov === "none") ? "block" : "none";
  if (secCompare) secCompare.style.display = (prov === "gemini") ? "block" : "none";

  if (badge) {
    if (prov === "gemini") {
      badge.innerHTML = `<span style="color:#60a5fa">🌐 Fournisseur actif : Google Gemini API (avec bascule automatique de quota)</span>`;
      badge.style.borderColor = "#2563eb";
    } else if (prov === "ollama") {
      badge.innerHTML = `<span style="color:#34d399">💻 Fournisseur actif : Ollama (LLM Local hors-ligne)</span>`;
      badge.style.borderColor = "#10b981";
    } else {
      badge.innerHTML = `<span style="color:#94a3b8">📄 Fournisseur actif : Appelant scripté local (sans IA, scénarios prédéfinis)</span>`;
      badge.style.borderColor = "#334155";
    }
  }
}

function renderServerSyncStatus(){
  const secOllama = document.getElementById("secOllama");
  if (!secOllama) return;
  let box = document.getElementById("aiServerSyncBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "aiServerSyncBox";
    box.style.cssText = "margin:8px 0;padding:8px 10px;border-radius:6px;background:#061426;border:1px solid #1c3d69;font-size:11px;display:flex;align-items:center;gap:8px;flex-wrap:wrap";
    const urlInput = secOllama.querySelector("#s_u");
    const anchor = urlInput ? urlInput.closest("div") || urlInput.parentElement : secOllama.firstElementChild;
    if (anchor && anchor.parentElement === secOllama) secOllama.insertBefore(box, anchor);
    else secOllama.appendChild(box);
  }
  const cfg = lastServerLlmCfg;
  if (cfg && (cfg.url || cfg.configured)) {
    const shownUrl = cfg.url ? `<code>${String(cfg.url).replace(/</g, "&lt;")}</code>` : "relais serveur actif";
    const shownMod = cfg.model ? ` · Modèle : <code>${String(cfg.model).replace(/</g, "&lt;")}</code>` : "";
    box.style.borderColor = "#059669";
    box.innerHTML = `<span style="color:#34d399;flex:1">☁️ <b>Sauvegardé sur le serveur :</b> ${shownUrl}${shownMod} <span style="color:#94a3b8">(conservé lors des mises à jour)</span></span>
      <button type="button" class="btn btn-sm" id="btnReloadServerLlm">🔄 Restaurer depuis le serveur</button>`;
    const btn = document.getElementById("btnReloadServerLlm");
    if (btn) {
      btn.onclick = async () => {
        btn.disabled = true;
        await hydrateAISettingsFromServer(true);
        syncAISettingsUI();
        if (typeof initAI === "function") await initAI();
        if (typeof drawTop === "function") drawTop();
        const fb = document.getElementById("testOllamaFeedback");
        if (fb) fb.innerHTML = `<span style="color:#34d399">✅ Réglages IA restaurés depuis le serveur.</span>`;
        btn.disabled = false;
      };
    }
  } else {
    box.style.borderColor = "#1c3d69";
    box.innerHTML = `<span style="color:#94a3b8">☁️ Serveur : aucun LLM réseau encore mémorisé. Saisissez votre URL LAN (ex. <code>http://10.0.0.24:8000/v1</code>) puis cliquez sur <b>Enregistrer &amp; Activer</b> pour la conserver entre les mises à jour.</span>`;
  }
}

function openAISettings(){
  if (typeof isUserLoggedIn === "function" && !isUserLoggedIn()) {
    if (typeof showAuthModal === "function") showAuthModal("login");
    alert("Veuillez vous connecter avec un compte administrateur pour accéder aux réglages de l'IA.");
    return;
  }
  if (typeof isCurrentUserAdmin === "function" && !isCurrentUserAdmin()) {
    alert("Accès refusé : Seul l'administrateur du site est autorisé à modifier les réglages de l'IA et les clés API.");
    return;
  }
  syncAISettingsUI();
  renderServerSyncStatus();
  const d = document.getElementById("dlg");
  if (d && typeof d.showModal === "function") {
    if (!d.open) d.showModal();
  }
  hydrateAISettingsFromServer().then(res => {
    syncAISettingsUI();
    renderServerSyncStatus();
    if (res && res.changed && typeof initAI === "function") {
      initAI().then(() => { if (typeof drawTop === "function") drawTop(); }).catch(() => {});
    }
  }).catch(() => {});
}

function closeAISettings(){
  const d = document.getElementById("dlg");
  if (d && typeof d.close === "function") {
    d.close();
  }
}

// Tests et détections avec détection intelligente et bascule de secours
async function testGeminiConn(){
  const d = document.getElementById("dlg");
  const fb = document.getElementById("testGeminiFeedback");
  if (!d || !fb) return;

  const key = (d.querySelector("#s_k")?.value || "").trim();
  let model = (d.querySelector("#s_m_select")?.value || d.querySelector("#s_m")?.value || "gemini-2.5-flash").trim();

  if (!key) {
    fb.innerHTML = `<span style="color:#f87171">⚠️ Veuillez saisir votre clé API Google d'abord.</span>`;
    return;
  }

  let detected = [];
  try { detected = await fetchGeminiModels(key); } catch(e) { /* on continue avec la liste statique */ }
  const candidates = Array.from(new Set([
    model,
    ...detected.slice(0, 6),
    "gemini-3-flash-preview",
    "gemini-3.1-flash-preview",
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite"
  ].filter(Boolean)));
  const _eh = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  fb.innerHTML = `<span style="color:#93c5fd">⏳ Test d'envoi vers Google Gemini (${_eh(model)})...</span>`;
  
  let lastErr = null;
  for (const candidate of candidates) {
    const t0 = performance.now();
    try {
      const prov = await makeProvider({ provider: "gemini", key, model: candidate, autoFallback: false });
      if (!prov) throw new Error("Client Gemini non instancié");
      const testJson = await prov.json("Tu es un test. Réponds en JSON strict : {\"statut\": \"ok\", \"message\": \"Connexion réussie\"}");
      const ms = Math.round(performance.now() - t0);
      
      const inpM = d.querySelector("#s_m");
      const selM = d.querySelector("#s_m_select");
      if (inpM) inpM.value = candidate;
      if (selM) {
        const optExists = Array.from(selM.options).some(o => o.value === candidate);
        if (!optExists) {
          const opt = document.createElement("option");
          opt.value = candidate;
          opt.textContent = candidate;
          selM.appendChild(opt);
        }
        selM.value = candidate;
      }

      const _eh = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
      if (candidate !== model) {
        fb.innerHTML = `<span style="color:#34d399">✅ Connexion réussie en ${ms} ms ! Le modèle "${_eh(model)}" n'était pas disponible, basculé sur <b>"${_eh(candidate)}"</b> (Recommandé). (${_eh(testJson.message || 'OK')})</span>`;
      } else {
        fb.innerHTML = `<span style="color:#34d399">✅ Connexion réussie en ${ms} ms ! Modèle <b>"${_eh(candidate)}"</b> opérationnel. (${_eh(testJson.message || 'OK')})</span>`;
      }
      return;
    } catch(e) {
      lastErr = e;
      if (e.message && (e.message.includes("404") || e.message.includes("no longer available") || e.message.includes("not found") || e.message.includes("429") || e.message.includes("RESOURCE_EXHAUSTED"))) {
        continue;
      }
      break;
    }
  }
  const _ehErr = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  fb.innerHTML = `<span style="color:#f87171">❌ Échec de la connexion Gemini : ${_ehErr(lastErr ? lastErr.message : "Erreur inconnue")}</span>`;
}

async function testOllamaConn(){
  const d = document.getElementById("dlg");
  const fb = document.getElementById("testOllamaFeedback");
  if (!d || !fb) return;

  const _eh = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const url = (d.querySelector("#s_u")?.value || "http://localhost:11434").trim().replace(/\/$/, "");
  const model = (d.querySelector("#s_o")?.value || "llama3.1").trim();

  fb.innerHTML = `<span style="color:#93c5fd">⏳ Connexion à Ollama (${_eh(url)})...</span>`;
  const t0 = performance.now();
  try {
    const installed = await fetchOllamaModels(url);
    const ms = Math.round(performance.now() - t0);
    const hasMod = installed.some(n => n.startsWith(model));
    fb.innerHTML = `<span style="color:#34d399">✅ Serveur Ollama détecté en ${ms} ms !</span><br><span style="font-size:11px;color:#cbd5e1">Modèles installés : ${installed.length ? installed.map(_eh).join(', ') : 'aucun'} ${hasMod ? '· Modèle présent ✓' : '· ⚠️ Modèle "' + _eh(model) + '" non trouvé dans Ollama'}</span>`;
  } catch(e) {
    const httpsLocalHint = (typeof location === "object" && location.protocol === "https:" && isLocalhostUrl(url))
      ? "<br><span style='font-size:11px;color:#fbbf24'>⚠️ Vous êtes en HTTPS : <code>localhost</code> cible ce navigateur/PC, pas le relais du serveur (ex. <code>http://10.0.0.24:8000/v1</code>).</span>"
      : "";
    fb.innerHTML = `<span style="color:#f87171">❌ Échec connexion Ollama : ${_eh(e.message)}</span>${httpsLocalHint}<br><span style="font-size:11px;color:#94a3b8">Ollama sur ce PC : lancez-le avec <code>set OLLAMA_ORIGINS=* && ollama serve</code>. Serveur du réseau local : saisissez son adresse IP LAN puis cliquez sur <b>Enregistrer &amp; Activer</b> avec un compte administrateur.</span>`;
  }
}

// Détection automatique des modèles Gemini
async function onDetectGeminiClick(){
  const d = document.getElementById("dlg");
  const st = document.getElementById("geminiDetectStatus");
  const sel = document.getElementById("s_m_select");
  const key = (d?.querySelector("#s_k")?.value || "").trim();

  if (!key) {
    if (st) st.innerHTML = `<span style="color:#f87171">⚠️ Collez d'abord votre clé API Google ci-dessus pour détecter vos modèles disponibles.</span>`;
    return;
  }

  if (st) st.innerHTML = `<span style="color:#93c5fd">⏳ Interrogation de Google AI Studio...</span>`;
  try {
    const models = await fetchGeminiModels(key);
    if (!models.length) {
      if (st) st.innerHTML = `<span style="color:#f59e0b">Aucun modèle compatible 'generateContent' trouvé.</span>`;
      return;
    }
    if (sel) {
      const currentVal = sel.value;
      sel.innerHTML = "";
      models.forEach(m => {
        const opt = document.createElement("option");
        opt.value = m;
        let label = m;
        if (m === "gemini-2.0-flash") label += " (Recommandé · Rapide & Intelligent)";
        else if (m === "gemini-1.5-flash") label += " (Stable & Quota large)";
        else if (m === "gemini-2.0-flash-lite") label += " (Ultra rapide · Quota élevé)";
        else if (m === "gemini-1.5-pro") label += " (Précis · Raisonnement complexe)";
        opt.textContent = label;
        sel.appendChild(opt);
      });
      if (models.includes(currentVal)) {
        sel.value = currentVal;
      } else {
        sel.value = models[0];
      }
      const inpM = document.getElementById("s_m");
      if (inpM) inpM.value = sel.value;
    }

    // Mettre à jour la chaîne de fallback automatiquement si souhaité
    const chainInp = document.getElementById("s_fallback_chain");
    if (chainInp) {
      chainInp.value = models.slice(0, 6).join(", ");
    }

    if (st) st.innerHTML = `<span style="color:#34d399">✅ ${models.length} modèles détectés avec succès sur votre clé Google ! Vous pouvez en choisir un ci-dessous.</span>`;
  } catch(e) {
    const _eh = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
    if (st) st.innerHTML = `<span style="color:#f87171">❌ Impossible de détecter les modèles : ${_eh(e.message)}</span>`;
  }
}

// Détection automatique des modèles Ollama
async function onDetectOllamaClick(){
  const d = document.getElementById("dlg");
  const url = (d?.querySelector("#s_u")?.value || "http://localhost:11434").trim();
  const inpO = document.getElementById("s_o");
  const fb = document.getElementById("testOllamaFeedback");
  const _eh = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  if (fb) fb.innerHTML = `<span style="color:#93c5fd">⏳ Détection des modèles locaux Ollama...</span>`;
  try {
    const list = await fetchOllamaModels(url);
    if (!list.length) {
      if (fb) fb.innerHTML = `<span style="color:#f59e0b">Ollama fonctionne mais aucun modèle n'est installé (ex: lancez <code>ollama pull llama3.1</code>).</span>`;
      return;
    }
    if (inpO && !list.includes(inpO.value)) {
      inpO.value = list[0];
    }
    if (fb) fb.innerHTML = `<span style="color:#34d399">✅ ${list.length} modèle(s) détecté(s) : <b>${list.map(_eh).join(', ')}</b></span>`;
  } catch(e) {
    if (fb) fb.innerHTML = `<span style="color:#f87171">❌ Impossible de joindre Ollama : ${_eh(e.message)}</span>`;
  }
}

// Initialisation globale
document.addEventListener("DOMContentLoaded", () => {
  const d = document.getElementById("dlg");
  const bSet = document.getElementById("bSet");
  const pAI = document.getElementById("pAI");
  const bClose = document.getElementById("btnCloseAIDlg");
  const bCancel = document.getElementById("btnCancelAIDlg");
  const sp = document.getElementById("s_p");
  const smSelect = document.getElementById("s_m_select");
  const inpM = document.getElementById("s_m");

  if (bSet) bSet.addEventListener("click", openAISettings);
  if (pAI) pAI.addEventListener("click", openAISettings);
  if (bClose) bClose.addEventListener("click", closeAISettings);
  if (bCancel) bCancel.addEventListener("click", closeAISettings);

  document.getElementById("btnNavAISettings")?.addEventListener("click", openAISettings);
  document.getElementById("bOpenAISettingsFromPostes")?.addEventListener("click", openAISettings);

  if (sp) {
    sp.addEventListener("change", updateAISectionsVisibility);
  }

  if (smSelect && inpM) {
    smSelect.addEventListener("change", () => {
      inpM.value = smSelect.value;
    });
  }

  // Toggle affichage clé
  const btnToggleKey = document.getElementById("btnToggleShowKey");
  if (btnToggleKey) {
    btnToggleKey.addEventListener("click", () => {
      const k = document.getElementById("s_k");
      if (k) {
        k.type = (k.type === "password") ? "text" : "password";
        btnToggleKey.textContent = (k.type === "password") ? "👁 Afficher / Masquer" : "🔒 Masquer";
      }
    });
  }

  // Clics sur les chips modèles suggestions
  d?.querySelectorAll(".ai-model-chip")?.forEach(chip => {
    chip.addEventListener("click", () => {
      const targetInputId = chip.dataset.targetInput;
      const val = chip.dataset.modelVal;
      const inp = document.getElementById(targetInputId);
      if (inp && val) {
        inp.value = val;
        if (targetInputId === "s_m" && smSelect) {
          const exists = Array.from(smSelect.options).some(o => o.value === val);
          if (!exists) {
            const opt = document.createElement("option");
            opt.value = val;
            opt.textContent = val;
            smSelect.appendChild(opt);
          }
          smSelect.value = val;
        }
      }
    });
  });

  // Détections
  document.getElementById("btnDetectGeminiModels")?.addEventListener("click", onDetectGeminiClick);
  document.getElementById("btnDetectOllamaModels")?.addEventListener("click", onDetectOllamaClick);

  // Tests
  document.getElementById("btnTestGemini")?.addEventListener("click", testGeminiConn);
  document.getElementById("btnTestOllama")?.addEventListener("click", testOllamaConn);

  // Formulaire de sauvegarde
  const aiForm = document.getElementById("aiForm") || d?.querySelector("form");
  if (aiForm) {
    aiForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const s = {
        provider: d.querySelector("#s_p")?.value || "none",
        key: (d.querySelector("#s_k")?.value || "").trim(),
        model: (d.querySelector("#s_m")?.value || "gemini-2.5-flash").trim(),
        autoFallback: d.querySelector("#s_auto_fallback") ? d.querySelector("#s_auto_fallback").checked : true,
        fallbackChain: (d.querySelector("#s_fallback_chain")?.value || DEFAULT_FALLBACK_MODELS.join(", ")).trim(),
        enableUnitsAI: d.querySelector("#s_enable_units_ai") ? d.querySelector("#s_enable_units_ai").checked : true,
        url: (d.querySelector("#s_u")?.value || "http://localhost:11434").trim(),
        ollamaModel: (d.querySelector("#s_o")?.value || "llama3.1").trim()
      };
      const syncRes = await saveAISettingsAndSync(s, { forceLocalhost: true });

      // Met à jour l'instance AI
      if (typeof initAI === "function") {
        await initAI();
      } else {
        sampleFn = await makeProvider(syncRes.merged || s);
      }

      if (typeof drawTop === "function") drawTop();
      renderServerSyncStatus();

      const fb = document.getElementById("aiSaveFeedback");
      const needServer = s.provider === "ollama" && typeof llmUseRelay === "function" && llmUseRelay(s.url);
      const _ehFb = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
      if (fb) {
        if (needServer && !syncRes.serverOk) {
          fb.innerHTML = `<span style="color:#fbbf24">⚠️ Enregistré localement, MAIS refusé par le serveur (${_ehFb(syncRes.serverError || "admin requis")}) : reconnectez-vous en administrateur pour conserver ce réglage lors des mises à jour.</span>`;
          return;
        }
        const srvSuffix = syncRes.serverOk ? " <small style='color:#a7f3d0'>(☁️ sauvegardés sur le serveur · persistants aux mises à jour)</small>" : "";
        fb.innerHTML = `<span style="color:#34d399">✅ Réglages enregistrés ! Moteur : <b>${_ehFb(s.provider.toUpperCase())}</b>${srvSuffix}</span>`;
        setTimeout(() => { if (fb) fb.innerHTML = ""; closeAISettings(); }, 1200);
      } else {
        closeAISettings();
      }
    });
  }

  renderServerSyncStatus();
  hydrateAISettingsFromServer().then(res => {
    if (res && res.changed && typeof initAI === "function") {
      initAI().then(() => { if (typeof drawTop === "function") drawTop(); }).catch(() => {});
    }
  }).catch(() => {});

  // Comparaison de modèles
  const bCmp = document.getElementById("bCmp");
  if (bCmp) {
    bCmp.addEventListener("click", async () => {
      const keyEl = d.querySelector("#s_k");
      const currentKey = keyEl ? keyEl.value.trim() : "";
      if (currentKey) {
        const s = loadAISettings();
        s.key = currentKey;
        saveAISettings(s);
      }
      const list = (document.getElementById("cmpList")?.value || "").split(",").map(x => x.trim()).filter(Boolean);
      const out = document.getElementById("cmpOut");
      if (!out) return;
      out.innerHTML = "<p class='stat'>Test des modèles en cours…</p>";
      const rows = [];
      const _ehCmp = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
      for (const m of list) {
        rows.push(await testModel(m));
        out.innerHTML = "<table style='width:100%;font-size:12px;margin-top:8px'><tr><th style='text-align:left'>Modèle</th><th>Délai</th><th>Fiche</th><th style='text-align:left'>Réponse</th></tr>" +
          rows.map(r => `<tr><td><b>${_ehCmp(r.model)}</b></td><td style='text-align:center'>${r.ms} ms</td><td style='text-align:center;color:${r.ok ? "var(--ok)" : "var(--bad)"}'>${r.ok ? "✓ OK" : "Incomplète"}</td><td>${_ehCmp(r.reply)}</td></tr>`).join("") + "</table>";
      }
    });
  }
});

// Comparaison de modèles Gemini
const TEST_D = {
  callerName: "Sophie Lemonnier",
  callerPhone: "06 12 34 56 78",
  commune: "Argences",
  address: "14 rue des Écoles",
  landmark: "près de la boulangerie",
  patients: [{ name: "Jean Lemonnier", age: 72, sex: "homme", conscious: "non", breathing: "oui", complaint: "malaise" }],
  details: "Mon mari s'est effondré dans le salon, il respire mais ne répond plus."
};

async function testModel(model){
  const t0 = performance.now();
  try{
    const sys = `Tu joues l'APPELANT d'un appel d'urgence (18/112) dans ${typeof DEPT_LIEU!=="undefined"?DEPT_LIEU:"le Calvados"}. Français, phrases courtes, émotion réaliste, reste dans le rôle. Dossier secret: ${JSON.stringify(TEST_D)}. Réponds seulement à la question. JSON strict: {"reply":"...","reveals":{...}} avec clés possibles: callerName, callerPhone, commune, address, landmark, patientName, patientAge, patientSex, conscious, breathing, complaint, details.`;
    const p = await makeProvider({ provider: "gemini", model, autoFallback: false });
    if (!p) throw new Error("Clé API manquante");
    const j = await p.json(sys + "\n\nOpérateur: Quelle est l'adresse exacte, et il a quel âge ?\n\nRéponds maintenant.");
    const ms = Math.round(performance.now() - t0);
    const rv = j.reveals || {};
    const ok = !!j.reply && /écoles/i.test(String(rv.address || "")) && String(rv.patientAge || "") === "72";
    return { model, ms, ok, reply: String(j.reply || "").slice(0, 90) };
  } catch(e) {
    return { model, ms: Math.round(performance.now() - t0), ok: false, reply: "Erreur : " + e.message };
  }
}

// Exports globaux
window.DEFAULT_FALLBACK_MODELS = DEFAULT_FALLBACK_MODELS;
window.AI_DEF = AI_DEF;
window.loadAISettings = loadAISettings;
window.saveAISettings = saveAISettings;
window.saveAISettingsAndSync = saveAISettingsAndSync;
window.hydrateAISettingsFromServer = hydrateAISettingsFromServer;
window.getLastServerLlmConfig = () => lastServerLlmCfg;
window.openAISettings = openAISettings;
window.closeAISettings = closeAISettings;
window.fetchGeminiModels = fetchGeminiModels;
window.fetchOllamaModels = fetchOllamaModels;
window.makeProvider = makeProvider;
window.testGeminiConn = testGeminiConn;
window.testOllamaConn = testOllamaConn;
