// =========================================================================
// Dotation minimale des casernes (v0.75)
// Complète le parc d'engins de chaque centre de secours selon sa catégorie,
// sur le modèle des SDIS français :
//  - CSP (centre de secours principal, garde postée 24h/24) : 4 VSAV, 2 FPT,
//    1 FPTSR, 2 VTU, 1 CCF, 1 VL de chef de groupe
//  - CIS « renforcé » (centre doté d'une échelle) : 3 VSAV, 2 FPT, 1 VTU, 1 CCF, 1 VL
//  - CIS : 2 VSAV, 1 FPT, et 1 VTU s'il avait déjà 2 VSAV
//  - SAMU : 4 équipes SMUR au siège du SAMU départemental
// Le calcul est déterministe : l'hôte et les invités d'une session obtiennent
// exactement les mêmes engins.
// =========================================================================
(function(){
  if (typeof buildUnits !== "function") return;
  const orig = buildUnits;

  const FIRE = ["VSAV", "FPT", "FPTSR", "EPA", "VTU", "CCF", "VL", "VPC", "SAV"];

  function baseLabel(units){
    // « VSAV ARGENCES 2 » -> « ARGENCES »
    for (const u of units) {
      const m = String(u.name || "").match(/^(?:VSAV|FPT|FPTSR|VTU|CCF|EPA|VL|VLHR)\s+(.+?)(?:\s+\d+)?$/i);
      if (m) return m[1].toUpperCase();
    }
    const st = String(units[0].st || "").replace(/^(CSP|CIS|CPI)\s+/i, "").split("(")[0].trim();
    return st.toUpperCase();
  }

  function augment(list){
    let nextId = list.reduce((m, u) => Math.max(m, u.id || 0), 0) + 1;
    // Regroupement par caserne (ordre stable)
    const byStation = new Map();
    list.forEach(u => {
      if (!FIRE.includes(u.t)) return;
      const key = String(u.stId || u.st);
      if (!byStation.has(key)) byStation.set(key, []);
      byStation.get(key).push(u);
    });
    const added = [];
    [...byStation.keys()].sort().forEach(key => {
      const us = byStation.get(key);
      const st = us[0].st || "";
      if (!/^(CSP|CIS|CPI)\b/i.test(st) && !us.some(u => u.t === "VSAV")) return;
      const cnt = t => us.filter(u => u.t === t).length + added.filter(a => a._k === key && a.t === t).length;
      const vsav0 = us.filter(u => u.t === "VSAV").length;
      let want;
      if (/^CSP\b/i.test(st)) want = { VSAV: 4, FPT: 2, FPTSR: 1, VTU: 2, CCF: 1, VL: 1 };
      else if (us.some(u => u.t === "EPA")) want = { VSAV: 3, FPT: 2, VTU: 1, CCF: 1, VL: 1 };
      else if (/^CPI\b/i.test(st)) want = { VSAV: 1 };
      else want = vsav0 >= 2 ? { VSAV: 2, FPT: 1, VTU: 1 } : { VSAV: 2, FPT: 1 };
      const label = baseLabel(us);
      const ref = us[0];
      Object.entries(want).forEach(([t, n]) => {
        let have = cnt(t);
        while (have < n) {
          have++;
          added.push({
            _k: key, id: nextId++, t, stId: ref.stId, st: ref.st, name: `${t} ${label} ${have}`,
            status: 2, homePos: ref.homePos.slice(), pos: ref.homePos.slice(), mission: null, extra: true
          });
        }
      });
    });
    // Équipes SMUR : 4 au siège du SAMU (le centre qui en a déjà le plus)
    const smurBy = new Map();
    list.filter(u => u.t === "SMUR").forEach(u => { const k = String(u.stId || u.st); smurBy.set(k, (smurBy.get(k) || []).concat(u)); });
    const top = [...smurBy.values()].sort((a, b) => b.length - a.length)[0];
    if (top) {
      const label = (String(top[0].name).match(/^SMUR\s+(.+?)(?:\s+\d+)?$/i) || [0, "SAMU"])[1].toUpperCase();
      for (let n = top.length + 1; n <= 4; n++) {
        added.push({ id: nextId++, t: "SMUR", stId: top[0].stId, st: top[0].st, name: `SMUR ${label} ${n}`, status: 2, homePos: top[0].homePos.slice(), pos: top[0].homePos.slice(), mission: null, extra: true });
      }
    }
    added.forEach(a => { delete a._k; list.push(a); });
    return list;
  }

  window.buildUnits = function(){ return augment(orig.apply(this, arguments)); };
})();
