// =========================================================================
// JOUEUR / CO-OPÉRATEUR IA PARAMÉTRABLE (v1.06)
//  - Fonctionne en solo (« salle simulée ») ET sur l'hôte en session partagée
//  - Permet de tester le multijoueur (verrouillage des appels, dossiers, chat)
//    et d'ajouter du piment / de la concurrence sur les moyens du département.
// =========================================================================
(function(){
  const lc = s => String(s || "").trim().toLowerCase();
  const botRuntime = new Map(); // nameLc -> { nextActAt, welcomedAt, lastChatAt }
  let lastEnabledSig = "";
  let lastGlobalAiPickAt = 0;

  function getBotState(name){
    const k = lc(name);
    if (!botRuntime.has(k)) botRuntime.set(k, { nextActAt: 0, welcomedAt: 0, lastChatAt: 0 });
    return botRuntime.get(k);
  }

  function getAiRoster(){
    if (typeof window !== "undefined" && window.NET_ROLE === "guest") {
      return (typeof G !== "undefined" && Array.isArray(G.aiRoster)) ? G.aiRoster : [];
    }
    if (typeof SET === "undefined" || !SET.aiPlayerEnabled) return [];
    const me = (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "";
    const rawBase = String(SET.aiPlayerName || "").trim() || "Opérateur IA";
    const count = Math.max(1, Math.min(3, parseInt(SET.aiPlayerCount, 10) || 1));
    const basePoste = Math.max(2, Math.min(6, parseInt(SET.aiPlayerPoste, 10) || 2));
    const out = [];
    for (let i = 0; i < count; i++) {
      let name = count > 1 ? (rawBase + " " + (i + 1)) : rawBase;
      if (me && lc(name) === lc(me)) name += " (IA)";
      const poste = ((basePoste - 1 + i) % 6) + 1;
      out.push({ idx: i, id: "ai-" + (i + 1), name, poste });
    }
    return out;
  }

  function aiPlayerCountActive(){ return getAiRoster().length; }
  function isAiPlayerActive(){ return getAiRoster().length > 0; }
  function isAiOwner(owner){
    if (!owner) return false;
    return getAiRoster().some(b => lc(b.name) === lc(owner));
  }

  function catOfCall(c){
    if (!c) return "fire";
    if (c.transport) return "tp";
    const kw = c.kw;
    if (!kw) return "fire";
    if (typeof KW_PROFILE !== "undefined" && KW_PROFILE[kw.id] && KW_PROFILE[kw.id].cat) {
      return KW_PROFILE[kw.id].cat;
    }
    if (kw.fdo || kw.fam === "police") return "fdo";
    if (kw.sp || kw.fam === "samu") return "amb";
    return "fire";
  }

  function matchesScope(c, scope){
    const sc = scope || "all";
    if (sc === "all") return true;
    const cat = catOfCall(c);
    if (sc === "transports") return cat === "tp";
    if (sc === "fdo") return cat === "fdo";
    if (sc === "medical") return cat === "amb";
    if (sc === "fire") return cat === "fire";
    return true;
  }

  function timingProfile(){
    const spd = (typeof SET !== "undefined" && SET.aiPlayerSpeed) || "normal";
    const style = (typeof SET !== "undefined" && SET.aiPlayerStyle) || "coop";
    let t = spd === "fast"
      ? { minCallAgeMs: 6000,  yieldWaitMs: 15000, actionCooldownMs: 2000, radioWaitMs: 1600, maxOpenCalls: 2, globalPickGapMs: 2500 }
      : spd === "slow"
        ? { minCallAgeMs: 28000, yieldWaitMs: 42000, actionCooldownMs: 6500, radioWaitMs: 5000, maxOpenCalls: 1, globalPickGapMs: 8000 }
        : { minCallAgeMs: 16000, yieldWaitMs: 28000, actionCooldownMs: 3800, radioWaitMs: 3200, maxOpenCalls: 1, globalPickGapMs: 5500 };
    if (style === "competitor") {
      t.minCallAgeMs = Math.max(4500, Math.round(t.minCallAgeMs * 0.65));
      t.yieldWaitMs = Math.max(9000, Math.round(t.yieldWaitMs * 0.65));
      t.actionCooldownMs = Math.max(1200, Math.round(t.actionCooldownMs * 0.7));
      t.globalPickGapMs = Math.max(2000, Math.round(t.globalPickGapMs * 0.6));
      t.maxOpenCalls = Math.max(2, t.maxOpenCalls);
    }
    return t;
  }

  function postBotChat(bot, text, opts){
    if (typeof SET === "undefined" || !SET.aiPlayerAutoChat) return;
    if (!(typeof window !== "undefined" && window.R14Chat && typeof R14Chat.postBot === "function")) return;
    const st = getBotState(bot.name);
    const now = Date.now();
    if (!(opts && opts.force) && now - st.lastChatAt < 12000) return;
    st.lastChatAt = now;
    R14Chat.postBot(bot.name, bot.poste, text);
  }

  function pickAdaptedHosp(it, pzc){
    if (typeof hospList !== "function") return null;
    const list = hospList(it, pzc);
    if (!list || !list.length) return null;
    const style = (typeof SET !== "undefined" && SET.aiPlayerStyle) || "coop";
    if (style === "realistic" && list.length > 1 && Math.random() < 0.18) {
      return list[0].h; // parfois choisit l'hôpital le plus proche sans vérifier la spécialité (« piment »)
    }
    return (list.find(x => x.ok && !x.full) || list.find(x => x.ok) || list[0]).h;
  }

  function applyLocationFromDossier(it){
    const c = it.call || {};
    const d = c.dossier || {};
    const f = it.fiche;
    if (c.transport) {
      if (!f.commune && c.commune) f.commune = c.commune;
      if (!f.address && d.location && d.location.address) f.address = d.location.address;
      if (!f.address && c.commune) f.address = c.transport.fromName || ("Centre hospitalier " + c.commune);
    } else if (d.location) {
      if (!f.commune && d.location.commune) f.commune = d.location.commune;
      if (!f.address && d.location.address) f.address = d.location.address;
      if (!f.landmark && d.location.landmark) f.landmark = d.location.landmark;
    } else {
      if (!f.commune && d.commune) f.commune = d.commune;
      if (!f.address && d.address) f.address = d.address;
      if (!f.landmark && d.landmark) f.landmark = d.landmark;
    }
    if (!f.commune && c.commune) f.commune = c.commune;
    if (!f.postalCode && (d.postalCode || (d.location && d.location.postalCode))) {
      f.postalCode = d.postalCode || d.location.postalCode;
    } else if (!f.postalCode && f.commune && typeof lookupPostalCodeSync === "function") {
      f.postalCode = lookupPostalCodeSync(f.commune) || "";
    }
    if (f.address && (!f.streetName || f.streetNum == null || f.streetNum === "") && typeof splitFrenchAddress === "function") {
      const sp = splitFrenchAddress(f.address);
      if (!f.streetNum) f.streetNum = sp.streetNum;
      if (!f.streetName) f.streetName = sp.streetName;
    }
    if (!f.buildingType && d.buildingType) f.buildingType = d.buildingType;
    if (!f.floor && d.floor) f.floor = d.floor;
    if (d.caller) {
      if (!f.callerName && d.caller.name) f.callerName = d.caller.name;
      if (!f.callerPhone && (d.caller.phone || c.phone)) f.callerPhone = d.caller.phone || c.phone;
    } else {
      if (!f.callerName && d.callerName) f.callerName = d.callerName;
      if (!f.callerPhone && (d.callerPhone || c.phone)) f.callerPhone = d.callerPhone || c.phone;
    }
    if (it.maritimeSpot && it.maritimeSpot.pos) it.pos = it.maritimeSpot.pos.slice();
    else if (it.motorwaySpot && it.motorwaySpot.pos) it.pos = it.motorwaySpot.pos.slice();
    else if (it.waterSpot && it.waterSpot.pos) it.pos = it.waterSpot.pos.slice();
    else if (d.location && Array.isArray(d.location.pos) && d.location.pos.length === 2) it.pos = d.location.pos.slice();
    else if (Array.isArray(d.pos) && d.pos.length === 2) it.pos = d.pos.slice();
    else if (typeof syncInterventionLocation === "function") syncInterventionLocation(it, { fromAuto: true });
    else if (f.commune && typeof COMMUNES !== "undefined" && COMMUNES[f.commune]) it.pos = COMMUNES[f.commune].slice();
  }

  function applyClinicalFromDossier(it){
    const d = (it.call && it.call.dossier) || {};
    const f = it.fiche;
    const t = it.truth || (it.call && it.call.kw);
    const pts = Array.isArray(d.patients) ? d.patients : [];
    const medicalIds = ["avp", "avp_voie_rapide", "malaise", "chute", "acr", "brulure", "intoxication", "blessure", "detresse_resp", "detresse_respi", "asthme", "thorax", "douleur_tho", "infarctus", "avc", "inconscient", "noyade", "rixe", "pendaison", "hemorragie", "sauvetage_mer", "navire_detresse"];
    const needsVic = pts.length > 0 || (t && (t.sp || medicalIds.includes(t.id)));
    if ((!Array.isArray(it.victims) || !it.victims.length) && needsVic) {
      const n = Math.max(1, pts.length);
      it.victims = [];
      for (let i = 0; i < n; i++) {
        it.victims.push({
          id: i + 1, name: "", age: "", sex: "", conscious: "", breathing: "",
          complaint: t ? t.l : "", pzc: "", dest: "", status: "sur_place",
          transportUnitId: null, hospitalId: null, ta: "", fc: "", spo2: "", fr: "", gly: "", gcs: "", temp: "", eva: "", gestes: "", med: ""
        });
      }
    }
    if (Array.isArray(it.victims) && it.victims.length) {
      it.victims.forEach((v, idx) => {
        const src = pts[idx] || pts[0];
        if (src) {
          if (!v.name && src.name) v.name = src.name;
          if (!v.age && src.age) v.age = String(src.age);
          if (!v.sex && src.sex) v.sex = src.sex;
          if (!v.conscious && src.conscious) v.conscious = src.conscious;
          if (!v.breathing && src.breathing) v.breathing = src.breathing;
          if (!v.complaint && src.complaint) v.complaint = src.complaint;
          if (!v.pzc && src.pzc) v.pzc = src.pzc;
        }
        if (!v.complaint && t) v.complaint = t.l;
      });
    }
    const style = (typeof SET !== "undefined" && SET.aiPlayerStyle) || "coop";
    if (t) {
      f.kw = t.id;
      f.nat = t.l;
      let pzc = (typeof KW_PZC !== "undefined" && KW_PZC[t.id]) || "U01";
      if (style === "realistic" && pzc === "U01" && Math.random() < 0.15) pzc = "U02";
      if (!f.pzc) f.pzc = pzc;
      if (Array.isArray(it.victims)) {
        it.victims.forEach(v => {
          if (!v.pzc) v.pzc = pzc;
          if ((v.pzc === "U01" || v.pzc === "U02" || v.pzc === "U1" || v.pzc === "U2" || t.sp) && !v.dest) {
            const h = pickAdaptedHosp(it, v.pzc);
            if (h) { v.dest = h.id; v.hospitalId = h.id; if (!f.dest) f.dest = h.id; }
          }
        });
      }
      if (!f.dest && t.sp) {
        const h = pickAdaptedHosp(it, f.pzc);
        if (h) f.dest = h.id;
      }
    }
  }

  function advanceBotIntake(it, bot, prof, now){
    if (!it || it.closed || it.hung) return false;
    if (it._aiBusyUntil && now < it._aiBusyUntil) return false;

    const stage = it._aiStage || 0;
    const f = it.fiche || {};
    if (stage === 0) {
      // Étape 1 : demander l'adresse / localisation
      it._aiStage = 1;
      it._aiBusyUntil = now + prof.actionCooldownMs;
      const q = (it.call && it.call.transport)
        ? "Pouvez-vous confirmer le lieu de prise en charge et la destination du patient ?"
        : "Quelle est l'adresse exacte et la commune de l'intervention ?";
      if (typeof ask === "function") {
        ask(it, q).then(() => {
          if (!it || it.closed || it.hung || lc(it.owner) !== lc(bot.name)) return;
          applyLocationFromDossier(it);
          it._aiBusyUntil = Math.min(it._aiBusyUntil || Infinity, Date.now() + Math.round(prof.actionCooldownMs * 0.7));
        }).catch(() => {
          if (!it || it.closed || it.hung || lc(it.owner) !== lc(bot.name)) return;
          applyLocationFromDossier(it);
        });
      } else {
        applyLocationFromDossier(it);
      }
      return true;
    }

    if (stage === 1) {
      // Étape 2 : préciser l'état des victimes / circonstances
      it._aiStage = 2;
      it._aiBusyUntil = now + prof.actionCooldownMs;
      applyLocationFromDossier(it);
      const q = (it.call && it.call.transport)
        ? "Quel est le nom du patient et son niveau d'urgence ?"
        : ((it.victims && it.victims.length)
          ? "La victime est-elle consciente et respire-t-elle ? Quel est son nom ?"
          : "Pouvez-vous me décrire la situation exacte et s'il y a des victimes ?");
      if (typeof ask === "function") {
        ask(it, q).then(() => {
          if (!it || it.closed || it.hung || lc(it.owner) !== lc(bot.name)) return;
          applyClinicalFromDossier(it);
          it._aiBusyUntil = Math.min(it._aiBusyUntil || Infinity, Date.now() + Math.round(prof.actionCooldownMs * 0.7));
        }).catch(() => {
          if (!it || it.closed || it.hung || lc(it.owner) !== lc(bot.name)) return;
          applyClinicalFromDossier(it);
        });
      } else {
        applyClinicalFromDossier(it);
      }
      return true;
    }

    // Étape 3 : finaliser la fiche, raccrocher et engager les secours
    applyLocationFromDossier(it);
    applyClinicalFromDossier(it);
    it._aiStage = 3;
    it.hung = true;
    let dispatched = 0;
    if (typeof propose === "function" && typeof engage === "function") {
      const prop = propose(it);
      prop.forEach(x => { if (!it.units.some(u => u.id === x.u.id) && engage(it, x.u)) dispatched++; });
      if (dispatched === 0 && (!it.units || !it.units.length) && typeof autoDispatchInt === "function") {
        dispatched += autoDispatchInt(it) || 0;
      }
    }
    if (typeof addIntLog === "function") {
      addIntLog(it, bot.name + " termine l'appel et engage " + dispatched + " moyen(s)", "🤖");
    }
    const kwL = (KW_BY_ID && KW_BY_ID[f.kw] && KW_BY_ID[f.kw].l) || f.kw || "Intervention";
    if (dispatched === 0) {
      postBotChat(bot, "⚠️ Plus de moyen disponible immédiatement sur mon secteur pour #" + String(it.id).slice(-4) + " (" + kwL + ") !", { force: true });
    } else if (KW_BY_ID && KW_BY_ID[f.kw] && KW_BY_ID[f.kw].pr === 3) {
      postBotChat(bot, "🚨 P1 prise en charge (#" + String(it.id).slice(-4) + " · " + (f.commune || "Calvados") + ") : " + kwL + " (" + dispatched + " moy.).");
    }
    if (typeof emit === "function") emit();
    return true;
  }

  function handleBotRadio(bot, prof, now){
    if (typeof SET !== "undefined" && SET.aiPlayerHandleRadio === false) return false;
    if (typeof G === "undefined" || !G.units) return false;
    const waiting = G.units.filter(u => {
      if (!u || !u.talk || !u.mission || u.mission.isEnquete) return false;
      const isBotSec = !!(u.mission.isSecondary && u.mission.req && lc(u.mission.req.assignedBy) === lc(bot.name));
      const isBotInt = !!(lc(u.mission.owner) === lc(bot.name));
      return (isBotInt || isBotSec) && (now - (u.talk.at || now) >= prof.radioWaitMs);
    });
    if (!waiting.length) return false;
    let acted = false;
    for (const u of waiting) {
      const ea = u.talk.expertAction;
      if (ea && typeof applyExpertUnitAction === "function") {
        let chosen = null;
        const acts = Array.isArray(ea.actions) ? ea.actions : [];
        if (ea.kind === "arrival") {
          const shoreW = acts.find(a => a.id === "wait_shore_victim");
          const nonFullEvac = acts.find(a => a.id && a.id.startsWith("evac:") && !(Array.isArray(ea.hospChoices) && ea.hospChoices.some(h => ("evac:" + h.id) === a.id && h.full)));
          const work = acts.find(a => a.id && (a.id.startsWith("work:") || a.id.startsWith("as:")));
          chosen = (shoreW && shoreW.id) || (nonFullEvac && nonFullEvac.id) || (work && work.id) || (acts[0] && acts[0].id);
        } else if (ea.kind === "scene_done") {
          const askSmur = acts.find(a => a.id === "ask_smur");
          const hChoices = Array.isArray(ea.hospChoices) ? ea.hospChoices : [];
          const preChoice = ea.preHospId ? hChoices.find(h => h.id === ea.preHospId) : null;
          const hospPick = (preChoice && !preChoice.full) ? preChoice : (hChoices.find(h => h.ok && !h.full) || hChoices.find(h => !h.full) || hChoices[0]);
          const specAct = acts.find(a => ["ferry_shore", "tow_vessel_port", "tow_garage", "pf_iml_go", "escort", "crise_pma_standby"].includes(a.id) || (a.id && a.id.startsWith("as:") && !["as:SURVEILLANCE", "as:DEBLAIS"].includes(a.id)));
          const evacAct = acts.find(a => a.id && a.id.startsWith("evac:") && !(hChoices.some(h => ("evac:" + h.id) === a.id && h.full)));
          const secGo = acts.find(a => a.id === "secondary_go");
          const rel = acts.find(a => a.id === "release");
          chosen = (askSmur && askSmur.id)
            || (hospPick ? "evac:" + hospPick.id : null)
            || (specAct && specAct.id)
            || (evacAct && evacAct.id)
            || (secGo && secGo.id)
            || (rel && rel.id)
            || (acts[0] && acts[0].id);
        } else if (ea.kind === "hosp_done") {
          chosen = "release";
        }
        if (chosen && applyExpertUnitAction(u.id, chosen)) acted = true;
        continue; // Ne jamais tomber dans answerTalk(u, "ack") si l'action Expert est bloquée/différée !
      }
      if (u.talk.discoveredVictim && typeof registerDiscoveredVictim === "function") {
        registerDiscoveredVictim(u, true);
        acted = true;
        continue;
      }
      if (u.talk.isHospWait && u.mission) {
        const vic = u.mission.victims && u.mission.victims.find(v => v.id === u.talk.victimId);
        const h = pickAdaptedHosp(u.mission, (vic && vic.pzc) || u.mission.fiche?.pzc);
        if (h) {
          if (vic) { vic.dest = h.id; vic.hospitalId = h.id; }
          u.mission.fiche.dest = h.id;
          u.mission.hospital = h;
          u.talk = null;
          if (u.status === 5) u.status = 4;
          if (typeof tick === "function") tick();
          if (typeof emit === "function") emit();
          acted = true;
          continue;
        }
      }
      if (u.talk.ask && typeof answerTalk === "function") {
        const canGrant = (typeof nearestFor === "function" && u.mission) ? nearestFor(u.mission, u.talk.ask).length > 0 : false;
        answerTalk(u, canGrant ? "grant" : "deny");
        acted = true;
        continue;
      }
      if (typeof answerTalk === "function") {
        answerTalk(u, "ack");
        acted = true;
      }
    }
    return acted;
  }

  function handleBotSecondary(bot, prof, now){
    if (typeof SET === "undefined" || !SET.aiPlayerHandleSecondary) return false;
    if (SET.aiPlayerScope !== "all" && SET.aiPlayerScope !== "transports") return false;
    const pending = (G.secondary || []).filter(s => s.status === "pending" && (now - (s.createdAt || s.born || now) >= prof.minCallAgeMs));
    if (!pending.length || typeof dispatchSecondaryAuto !== "function") return false;
    let acted = false;
    for (const req of pending) {
      if (dispatchSecondaryAuto(req.id)) {
        req.assignedBy = bot.name;
        postBotChat(bot, "🚑 Transport / SOS #" + String(req.id).slice(-4) + " pris en charge.");
        acted = true;
      }
    }
    return acted;
  }

  async function claimAndAnswer(c, bot){
    if (!c || c.state !== "ringing" || c.takenBy || c._aiClaiming) return;
    c._aiClaiming = true;
    let claimCtrl = null, claimTimer = null;
    try {
      if (typeof window !== "undefined" && window.NET_ROLE === "host" && G.session && G.session.regId && typeof fetch === "function") {
        try {
          const accTok = (() => { try { return localStorage.getItem("r14_acc_token") || ""; } catch (e) { return ""; } })();
          claimCtrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
          claimTimer = claimCtrl ? setTimeout(() => { try { claimCtrl.abort(); } catch(_){} }, 5000) : null;
          const sig = (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") ? AbortSignal.timeout(5000) : (claimCtrl ? claimCtrl.signal : undefined);
          const r = await fetch("api/sessions/" + encodeURIComponent(G.session.regId) + "/claim", {
            method: "POST",
            headers: Object.assign({ "Content-Type": "application/json" }, accTok ? { "X-Account-Token": accTok } : {}),
            signal: sig,
            body: JSON.stringify({ user: bot.name, callId: c.id, isAiBot: true })
          });
          if (r.status === 409) {
            let by = "un autre opérateur";
            try { const d = await r.json(); by = d.by || by; } catch (e) {}
            c._aiLostTo = by;
            if (!c.takenBy) c.takenBy = by;
            if (typeof logEv === "function") logEv("🔒 " + bot.name + " : ligne " + c.id + " déjà prise par " + by, "warn");
            if (typeof drawCalls === "function") drawCalls();
            return;
          }
        } catch (e) { /* hors-ligne ou erreur réseau : on poursuit localement */ }
        finally { if (claimTimer) clearTimeout(claimTimer); }
      }
      if (c.state !== "ringing" || c.takenBy) return;
      const it = typeof answerCall === "function" ? answerCall(c.id, { operator: bot.name, isAi: true }) : null;
      if (it) {
        it.owner = bot.name;
        it.ownerBot = true;
        it._aiStage = 0;
        it._aiBusyUntil = Date.now() + Math.max(900, Math.round(timingProfile().actionCooldownMs * 0.7));
        if (typeof logEv === "function") {
          logEv("🤖 " + bot.name + " (P" + bot.poste + ") a décroché la ligne " + c.id + " (" + (c.commune || "Calvados") + ")", "ok");
        }
        if (typeof draw === "function") draw();
      }
    } finally {
      c._aiClaiming = false;
    }
  }

  function stepAiPlayers(){
    updateAiPill();
    if (typeof sessionActive === "undefined" || !sessionActive || sessionDeleted) return;
    if (typeof window !== "undefined" && window.NET_ROLE === "guest") return;
    const roster = getAiRoster();
    const sig = roster.map(b => b.name + ":" + b.poste).join("|");
    if (sig && sig !== lastEnabledSig) {
      lastEnabledSig = sig;
      roster.forEach(b => postBotChat(b, "🤖 " + b.name + " en poste P" + b.poste + " (" + (SET.aiPlayerScope === "all" ? "tous appels" : SET.aiPlayerScope) + ").", { force: true }));
    } else if (!sig) {
      lastEnabledSig = "";
      return;
    }
    if (typeof simPaused !== "undefined" && simPaused) return;

    const now = Date.now();
    const prof = timingProfile();

    roster.forEach(bot => {
      const rt = getBotState(bot.name);
      if (now < rt.nextActAt) return;

      // 1. D'abord gérer les radios / Mode Expert en attente sur ses dossiers
      if (handleBotRadio(bot, prof, now)) {
        rt.nextActAt = now + Math.max(800, Math.round(prof.actionCooldownMs * 0.6));
        return;
      }

      // 2. Poursuivre l'interrogatoire / l'engagement d'un dossier ouvert du bot
      const myOpenCalls = (G.ints || []).filter(i => !i.closed && !i.hung && lc(i.owner) === lc(bot.name));
      for (const it of myOpenCalls) {
        if (advanceBotIntake(it, bot, prof, now)) {
          rt.nextActAt = now + prof.actionCooldownMs;
          return;
        }
      }

      // 3. Décrocher un appel entrant si la charge et le délai de courtoisie le permettent
      if (myOpenCalls.length < prof.maxOpenCalls && (now - lastGlobalAiPickAt) >= prof.globalPickGapMs) {
        const ringing = (G.calls || []).filter(c =>
          c.state === "ringing" &&
          !c.takenBy &&
          !c._aiClaiming &&
          !c._aiLostTo &&
          matchesScope(c, SET.aiPlayerScope)
        ).sort((a, b) => (a.born || 0) - (b.born || 0));
        if (ringing.length) {
          const yieldOn = typeof SET !== "undefined" && !!SET.aiPlayerYieldFirst;
          const humanBusy = (G.ints || []).some(i => !i.closed && !i.hung && !isAiOwner(i.owner));
          let cand = null;
          if (!yieldOn || humanBusy) {
            cand = ringing.find(c => (now - (c.born || now)) >= prof.minCallAgeMs);
          } else if (ringing.length > 1) {
            // Joueur humain libre avec 2+ appels : préserver l'appel le plus récent pour lui
            const pool = ringing.slice(0, -1);
            cand = pool.find(c => (now - (c.born || now)) >= prof.minCallAgeMs)
              || ringing.find(c => (now - (c.born || now)) >= prof.yieldWaitMs);
          } else {
            // Un seul appel et joueur humain libre : attendre yieldWaitMs avant que l'IA intervienne
            cand = ringing.find(c => (now - (c.born || now)) >= prof.yieldWaitMs);
          }
          if (cand) {
            lastGlobalAiPickAt = now;
            rt.nextActAt = now + prof.actionCooldownMs;
            claimAndAnswer(cand, bot);
            return;
          }
        }
      }

      // 4. Transports & SOS hors régulation
      if (handleBotSecondary(bot, prof, now)) {
        rt.nextActAt = now + prof.actionCooldownMs;
      }
    });
  }

  function onAiDossierTakenOver(it, newOwner, prevOwner){
    const roster = getAiRoster();
    const bot = roster.find(b => lc(b.name) === lc(prevOwner));
    if (!bot) return;
    postBotChat(bot, "✋ Dossier #" + String(it.id).slice(-4) + " transmis à " + newOwner + ", je passe sur les autres lignes.", { force: true });
  }

  function onSalleChatMessage(msg){
    if (!msg || !msg.text) return;
    if (typeof window !== "undefined" && window.NET_ROLE === "guest") return;
    const roster = getAiRoster();
    if (!roster.length) return;
    if (roster.some(b => lc(b.name) === lc(msg.user))) return; // ne pas répondre aux bots eux-mêmes
    const txt = lc(msg.text);
    const bot = roster.find(b => txt.includes(lc(b.name))) || roster[0];
    if (!bot) return;
    const addressed = txt.includes("@ia") || txt.includes("ia") || txt.includes(lc(bot.name)) || txt.includes("aide") || txt.includes("statut") || txt.includes("bilan") || txt.includes("test");
    if (!addressed) return;

    const activeMine = (G.ints || []).filter(i => !i.closed && lc(i.owner) === lc(bot.name));
    const handledMine = (G.ints || []).filter(i => i.closed && lc(i.owner) === lc(bot.name)).length;
    const reply = txt.includes("aide")
      ? "🤖 Reçu " + msg.user + " ! Je gère " + activeMine.length + " dossier(s) en cours et je reste prêt à prendre les prochains appels."
      : "🤖 Poste P" + bot.poste + " opérationnel (" + activeMine.length + " dossier(s) actif(s), " + handledMine + " clôturé(s) · style " + ((SET && SET.aiPlayerStyle) || "coop") + ").";
    setTimeout(() => postBotChat(bot, reply, { force: true }), 500);
  }

  function applyQuickAiSettings(enabled, count, style, speed, yieldFirst){
    if (typeof SET === "undefined") return;
    if (typeof window !== "undefined" && window.NET_ROLE === "guest") {
      if (typeof logEv === "function") logEv("Seul l'hôte de la session peut activer ou régler les joueurs IA.", "warn");
      return;
    }
    const wasEnabled = !!SET.aiPlayerEnabled;
    SET.aiPlayerEnabled = !!enabled;
    if (count !== undefined && count !== null) {
      SET.aiPlayerCount = Math.max(1, Math.min(3, parseInt(count, 10) || 1));
    }
    if (style === "coop" || style === "competitor" || style === "realistic") {
      SET.aiPlayerStyle = style;
    }
    if (speed === "slow" || speed === "normal" || speed === "fast") {
      SET.aiPlayerSpeed = speed;
    }
    if (typeof yieldFirst === "boolean") {
      SET.aiPlayerYieldFirst = yieldFirst;
    }
    if (typeof saveSettings === "function") saveSettings(SET);
    if (typeof G !== "undefined" && G.session) G.session.settings = Object.assign({}, SET);
    if (typeof document !== "undefined") {
      const elEn = document.getElementById("set_aiPlayerEnabled");
      const elCnt = document.getElementById("set_aiPlayerCount");
      const elSt = document.getElementById("set_aiPlayerStyle");
      const elSpd = document.getElementById("set_aiPlayerSpeed");
      const elYld = document.getElementById("set_aiPlayerYieldFirst");
      if (elEn) elEn.checked = !!SET.aiPlayerEnabled;
      if (elCnt) elCnt.value = String(SET.aiPlayerCount || 1);
      if (elSt) elSt.value = SET.aiPlayerStyle || "coop";
      if (elSpd) elSpd.value = SET.aiPlayerSpeed || "normal";
      if (elYld) elYld.checked = !!SET.aiPlayerYieldFirst;
    }
    if (!wasEnabled && SET.aiPlayerEnabled) {
      // Laisser un court délai de mise en poste pour ne pas rafler un appel instantanément au clic
      lastGlobalAiPickAt = Date.now();
    }
    updateAiPill();
    renderAiPopover();
    if (typeof scheduleNextCall === "function") scheduleNextCall();
    if (typeof R14Chat !== "undefined" && typeof R14Chat.poll === "function") R14Chat.poll();
    if (typeof logEv === "function") {
      const spdLbl = SET.aiPlayerSpeed === "slow" ? "Calme" : (SET.aiPlayerSpeed === "fast" ? "Rapide" : "Normal");
      logEv(SET.aiPlayerEnabled
        ? ("🤖 " + SET.aiPlayerCount + " joueur(s) IA activé(s) · rythme " + spdLbl + " · style " + (SET.aiPlayerStyle || "coop") + (SET.aiPlayerYieldFirst ? " · priorité joueur" : ""))
        : "🤖 Joueur(s) IA désactivé(s)", SET.aiPlayerEnabled ? "ok" : "");
    }
    if (SET.aiPlayerEnabled) stepAiPlayers();
    if (typeof draw === "function") draw();
    if (typeof drawTop === "function") drawTop();
    if (typeof sync === "function") sync();
  }

  function renderAiPopover(){
    if (typeof document === "undefined") return;
    const pop = document.getElementById("aiPlayerPopover");
    if (!pop) return;
    const on = typeof SET !== "undefined" && !!SET.aiPlayerEnabled;
    const cnt = Math.max(1, Math.min(3, parseInt(SET && SET.aiPlayerCount, 10) || 1));
    const st = (SET && SET.aiPlayerStyle) || "coop";
    const spd = (SET && SET.aiPlayerSpeed) || "normal";
    const yld = !!(SET && SET.aiPlayerYieldFirst);
    const prof = timingProfile();
    const minSec = Math.round(prof.minCallAgeMs / 1000);
    const yieldSec = Math.round(prof.yieldWaitMs / 1000);
    const isGuest = typeof window !== "undefined" && window.NET_ROLE === "guest";
    if (isGuest) {
      const roster = getAiRoster();
      pop.innerHTML = `<div class="aip-head"><b>🤖 Joueurs IA (hôte)</b><button type="button" class="aip-x" data-ai-close="1">✕</button></div>
        <div class="aip-note">${roster.length ? (roster.length + " joueur(s) IA actif(s) sur cette session.") : "Aucun joueur IA activé par l'hôte."}</div>`;
      return;
    }
    pop.innerHTML = `
      <div class="aip-head">
        <b>🤖 Joueur(s) IA en salle</b>
        <button type="button" class="aip-x" data-ai-close="1" title="Fermer">✕</button>
      </div>
      <div class="aip-lbl">Combien de joueurs IA activer ?</div>
      <div class="aip-counts">
        ${[1, 2, 3].map(n => `<button type="button" class="btn ${on && cnt === n ? "acc" : ""}" data-ai-count="${n}">${n} joueur${n > 1 ? "s" : ""} IA</button>`).join("")}
      </div>
      <div class="aip-lbl" style="margin-top:7px">Rythme de décroché :</div>
      <div class="aip-styles aip-speeds">
        <button type="button" class="btn ${spd === "slow" ? "on" : ""}" data-ai-speed="slow" title="L'IA attend longtemps avant de décrocher">🐢 Calme</button>
        <button type="button" class="btn ${spd === "normal" ? "on" : ""}" data-ai-speed="normal" title="Rythme équilibré">⚖️ Normal</button>
        <button type="button" class="btn ${spd === "fast" ? "on" : ""}" data-ai-speed="fast" title="Rythme soutenu">⚡ Rapide</button>
      </div>
      <div class="aip-lbl" style="margin-top:7px">Style de jeu / Piment :</div>
      <div class="aip-styles">
        <button type="button" class="btn ${st === "coop" ? "on" : ""}" data-ai-style="coop">🤝 Coop</button>
        <button type="button" class="btn ${st === "competitor" ? "on" : ""}" data-ai-style="competitor">🔥 Compét.</button>
        <button type="button" class="btn ${st === "realistic" ? "on" : ""}" data-ai-style="realistic">🎭 Réaliste</button>
      </div>
      <button type="button" class="btn aip-yield ${yld ? "on" : ""}" data-ai-yield="1" title="Quand vous êtes libre, l'IA attend avant de prendre un appel">
        ${yld ? `✋ Priorité au joueur humain (${yieldSec}s seul / ${minSec}s si occupé)` : `⚡ Priorité libre : décroche dès ~${minSec}s`}
      </button>
      <div class="aip-foot">
        ${on ? `<button type="button" class="btn red" data-ai-off="1">⏹ Désactiver l'IA</button>` : `<span class="aip-note">Active immédiatement sans fermer la session</span>`}
        <button type="button" class="btn" data-ai-adv="1" title="Nom, poste, domaine géré, vitesse...">⚙ Options</button>
      </div>`;
  }

  function ensureAiPopover(){
    if (typeof document === "undefined") return null;
    let pop = document.getElementById("aiPlayerPopover");
    if (!pop) {
      pop = document.createElement("div");
      pop.id = "aiPlayerPopover";
      pop.className = "ai-pop";
      pop.hidden = true;
      pop.style.display = "none";
      document.body.appendChild(pop);
      pop.addEventListener("click", e => {
        const cBtn = e.target.closest && e.target.closest("[data-ai-count]");
        if (cBtn) {
          applyQuickAiSettings(true, +cBtn.dataset.aiCount);
          toggleAiPopover(false);
          return;
        }
        const spdBtn = e.target.closest && e.target.closest("[data-ai-speed]");
        if (spdBtn) {
          applyQuickAiSettings(!!(SET && SET.aiPlayerEnabled), SET.aiPlayerCount || 1, null, spdBtn.dataset.aiSpeed);
          return;
        }
        const sBtn = e.target.closest && e.target.closest("[data-ai-style]");
        if (sBtn) {
          applyQuickAiSettings(true, SET.aiPlayerCount || 1, sBtn.dataset.aiStyle);
          return;
        }
        if (e.target.closest && e.target.closest("[data-ai-yield]")) {
          applyQuickAiSettings(!!(SET && SET.aiPlayerEnabled), SET.aiPlayerCount || 1, null, null, !(SET && SET.aiPlayerYieldFirst));
          return;
        }
        if (e.target.closest && e.target.closest("[data-ai-off]")) {
          applyQuickAiSettings(false);
          toggleAiPopover(false);
          return;
        }
        if (e.target.closest && e.target.closest("[data-ai-adv]")) {
          toggleAiPopover(false);
          const b = document.getElementById("bSettingsTop") || document.getElementById("bOpenSettings");
          if (b) b.click();
          setTimeout(() => {
            const sec = document.getElementById("aiPlayerSettingsSection");
            if (sec && typeof sec.scrollIntoView === "function") sec.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 80);
          return;
        }
        if (e.target.closest && e.target.closest("[data-ai-close]")) {
          toggleAiPopover(false);
        }
      });
      document.addEventListener("click", e => {
        if (pop.hidden) return;
        const t = e.target;
        if (t && t.closest && (t.closest("#aiPlayerPopover") || t.closest("#pAiPlayer"))) return;
        toggleAiPopover(false);
      });
      document.addEventListener("keydown", e => {
        if (e && e.key === "Escape" && !pop.hidden) toggleAiPopover(false);
      });
    }
    return pop;
  }

  function toggleAiPopover(force){
    if (typeof document === "undefined") return false;
    const pop = ensureAiPopover();
    if (!pop) return false;
    const nextOpen = (typeof force === "boolean") ? force : !!pop.hidden;
    pop.hidden = !nextOpen;
    pop.style.display = nextOpen ? "block" : "none";
    if (nextOpen) {
      renderAiPopover();
      const pillEl = document.getElementById("pAiPlayer");
      if (pillEl && typeof pillEl.getBoundingClientRect === "function") {
        const r = pillEl.getBoundingClientRect();
        if (r && r.bottom) {
          pop.style.top = Math.round(r.bottom + 5) + "px";
          pop.style.left = Math.max(8, Math.round(r.left || 8)) + "px";
        }
      }
    }
    return nextOpen;
  }

  function updateAiPill(){
    if (typeof document === "undefined") return;
    const ref = document.getElementById("pMode") || document.getElementById("pSpd");
    if (!ref) return;
    let p = document.getElementById("pAiPlayer");
    if (!p) {
      p = document.createElement("span");
      p.id = "pAiPlayer";
      p.className = "pill pill-switch";
      p.style.cursor = "pointer";
      p.title = "Activer / choisir le nombre de joueurs IA (sans ouvrir les paramètres)";
      p.addEventListener("click", e => {
        e.stopPropagation();
        toggleAiPopover();
      });
      ref.after(p);
    }
    const roster = getAiRoster();
    if (!roster.length) {
      p.textContent = "🤖 Joueur IA : OFF";
      p.style.color = "#8ea6c6";
      p.style.borderColor = "";
      return;
    }
    const nAct = (typeof G !== "undefined" && G.ints) ? G.ints.filter(i => !i.closed && isAiOwner(i.owner)).length : 0;
    p.textContent = "🤖 Joueur IA : " + roster.length + (nAct ? " · " + nAct + " dos." : " (ON)");
    p.style.color = "#38bdf8";
    p.style.borderColor = "#38bdf8";
  }

  window.getAiRoster = getAiRoster;
  window.aiPlayerCountActive = aiPlayerCountActive;
  window.isAiPlayerActive = isAiPlayerActive;
  window.isAiOwner = isAiOwner;
  window.stepAiPlayers = stepAiPlayers;
  window.onAiDossierTakenOver = onAiDossierTakenOver;
  window.onSalleChatMessage = onSalleChatMessage;
  window.updateAiPill = updateAiPill;
  window.setAiPlayerQuick = applyQuickAiSettings;
  window.toggleAiPopover = toggleAiPopover;

  setInterval(stepAiPlayers, 1000);
  if (typeof window !== "undefined") setTimeout(updateAiPill, 200);
})();
