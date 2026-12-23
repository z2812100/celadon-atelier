// Real Technical Firing Curve Simulation, Deterministic Recipe Exchange & Live 2D Curve Plotter v5.0
// Same inputs + same seed => 100% Bit-Identical Reproducible Kiln Transmutation!
window.CA = window.CA || {};

CA.KilnCurve = (() => {
  const { clamp, lerp, smoothstep } = CA.Math;

  const GLAZE_CURVES = {
    none:    { name: '素胎原坯', peakLo: 1180, peakHi: 1245, idealAtmo: 'any',       idealCool: 'slow',   desc: '低温素烧（未施底釉）' },
    white:   { name: '景德镇甜白', peakLo: 1255, peakHi: 1305, idealAtmo: 'reduction', idealCool: 'slow',   desc: '1255–1305°C 还原焰保温 · 缓冷养玉' },
    celadon: { name: '汝窑天青', peakLo: 1250, peakHi: 1295, idealAtmo: 'reduction', idealCool: 'quench', desc: '1250–1295°C 强还原保温 · 急冷催片' },
    ge:      { name: '哥窑米黄', peakLo: 1245, peakHi: 1295, idealAtmo: 'any',       idealCool: 'quench', desc: '1245–1295°C 稳温保温 · 急冷金丝铁线' },
    cobalt:  { name: '官窑霁蓝', peakLo: 1235, peakHi: 1290, idealAtmo: 'oxidation', idealCool: 'slow',   desc: '1235–1290°C 全程氧化护金 · 缓冷' },
    jun:     { name: '钧窑窑变', peakLo: 1290, peakHi: 1330, idealAtmo: 'reduction', idealCool: 'slow',   desc: '1290–1330°C 极温强还原 · 催发流霞窑变' },
    tenmoku: { name: '曜变天目', peakLo: 1295, peakHi: 1335, idealAtmo: 'reduction', idealCool: 'slow',   desc: '1295–1335°C 极温还原保温 · 缓冷星晕' },
  };

  class KilnCurveSession {
    constructor(cfg) {
      this.cfg = cfg;
      this.fireId = cfg.fireId || `fire_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      this.glazeKey = cfg.glazeKey || 'none';
      this.curve = GLAZE_CURVES[this.glazeKey] || GLAZE_CURVES.white;
      this.manual = !!cfg.manualFire;
      this.duration = this.manual ? 8.4 : 4.7;
      this.elapsed = 0;

      // Live furnace physical state
      this.tempC = 26;
      this.targetTemp = cfg.targetTemp || 1280;
      this.atmo = cfg.atmosphere || 'reduction';
      this.cooling = cfg.cooling || 'slow';
      this.bellowsPressed = false;
      // Deterministic seed support: passing explicit cfg.seed guarantees 100% reproducible kiln result!
      this.seed = Number.isFinite(cfg.seed) ? clamp(Number(cfg.seed), 0.00001, 0.99999) : Number(Math.random().toFixed(5));

      // Accumulated physical curve integrals
      this.peakTemp = 26;
      this.soakTempSum = 0;
      this.soakInBandTime = 0;
      this.soakTotalTime = 0;
      this.soakRedTime = 0;
      this.soakOxiTime = 0;
      this.overHeatTime = 0;
      this.rampStress = 0;
      this.history = [{ t: 0, tempC: 26, atmo: this.atmo }];
      this.bellowsLog = []; // Compact recorded control tape for reproducible recipe export!
      this._lastHistT = 0;
      this.done = false;
      this.phase = '素烧预热';
    }

    setBellows(pressed) {
      const p = !!pressed;
      if (p !== this.bellowsPressed) {
        this.bellowsPressed = p;
        this.bellowsLog.push({ t: Number((this.elapsed / this.duration).toFixed(3)), b: p ? 1 : 0, a: this.atmo, c: this.cooling });
      }
    }
    setAtmo(atmo) {
      if (atmo === 'reduction' || atmo === 'oxidation') {
        this.atmo = atmo;
        this.bellowsLog.push({ t: Number((this.elapsed / this.duration).toFixed(3)), b: this.bellowsPressed ? 1 : 0, a: this.atmo, c: this.cooling });
      }
    }
    setCooling(cool) {
      if (cool === 'slow' || cool === 'quench') {
        this.cooling = cool;
        this.bellowsLog.push({ t: Number((this.elapsed / this.duration).toFixed(3)), b: this.bellowsPressed ? 1 : 0, a: this.atmo, c: this.cooling });
      }
    }

    step(dt) {
      if (this.done) return null;
      this.elapsed += dt;
      const t = clamp(this.elapsed / this.duration, 0, 1);

      if (!this.manual) {
        if (t < 0.25) {
          const u = t / 0.25;
          this.tempC = lerp(26, 720, u * u);
          this.phase = '辅助升温 · 坯体脱水';
        } else if (t < 0.74) {
          const u = (t - 0.25) / 0.49;
          const ramp = Math.min(1, u * 2.1);
          this.tempC = lerp(720, this.targetTemp, Math.sin(ramp * Math.PI * 0.5)) + Math.sin(this.elapsed * 9) * 2.5;
          this.phase = this.atmo === 'reduction' ? '高火保温 · 还原焰玻化' : '高火保温 · 氧化焰熔釉';
          this._recordSoak(dt);
        } else {
          const u = (t - 0.74) / 0.26;
          this.tempC = lerp(this.targetTemp, 62, u * u);
          this.phase = this.cooling === 'quench' ? '急冷开片 · 蝉翼冰裂' : '缓冷养釉 · 温润出窑';
        }
      } else {
        if (t < 0.22) {
          const baseRate = 430;
          const pumpAdd = this.bellowsPressed ? 240 : 0;
          this.tempC = clamp(this.tempC + (baseRate + pumpAdd) * dt, 26, 1210);
          if (this.bellowsPressed && this.tempC > 650) this.rampStress += dt * 0.28;
          this.phase = this.bellowsPressed ? '急火升温 · 留意热应力' : '稳火升温 · 坯体脱水';
        } else if (t < 0.76) {
          const ambientFloor = 1040;
          const coolPull = Math.max(0, (this.tempC - ambientFloor) * 0.48) + 38;
          const firePush = this.bellowsPressed ? (this.atmo === 'oxidation' ? 275 : 248) : 0;
          this.tempC = clamp(this.tempC + (firePush - coolPull) * dt, 980, 1365);
          this._recordSoak(dt);

          const lo = this.curve.peakLo, hi = this.curve.peakHi;
          if (this.tempC < lo - 20) this.phase = '炉温偏低 · 请按空格鼓风添薪';
          else if (this.tempC > hi + 20) this.phase = '炉温偏高 · 请松开风箱缓火';
          else this.phase = this.atmo === 'reduction' ? '正火保温 · 还原焰成色' : '正火保温 · 氧化焰成色';
        } else {
          const coolRate = this.cooling === 'quench' ? 760 : 470;
          this.tempC = Math.max(58, this.tempC - coolRate * dt);
          this.phase = this.cooling === 'quench' ? '急冷开片 · 蝉翼冰裂' : '缓冷养釉 · 温润出窑';
        }
      }

      if (this.tempC > this.peakTemp) this.peakTemp = this.tempC;
      if (t - this._lastHistT >= 0.025 || t >= 1) {
        this._lastHistT = t;
        this.history.push({ t: Number(t.toFixed(3)), tempC: Math.round(this.tempC), atmo: this.atmo });
      }

      const heat = clamp((this.tempC - 520) / 780, 0, 1);
      const firedProgress = clamp((this.peakTemp - 600) / 640, 0, 1);
      const soakAcc = this.soakTotalTime > 0.05 ? Math.round((this.soakInBandTime / this.soakTotalTime) * 100) : 0;

      if (t >= 1) {
        this.done = true;
        return { done: true, t: 1, tempC: Math.round(this.tempC), heat: 0, firedProgress: 1, phase: this.phase, soakAcc, result: this._computeFinalResult() };
      }
      return { done: false, t, tempC: Math.round(this.tempC), heat, firedProgress, phase: this.phase, soakAcc };
    }

    _recordSoak(dt) {
      this.soakTotalTime += dt;
      this.soakTempSum += this.tempC * dt;
      if (this.atmo === 'reduction') this.soakRedTime += dt;
      else this.soakOxiTime += dt;

      const bandLo = this.manual ? this.curve.peakLo - 12 : Math.min(this.targetTemp - 25, this.curve.peakLo);
      const bandHi = this.manual ? this.curve.peakHi + 12 : Math.max(this.targetTemp + 25, this.curve.peakHi);
      if (this.tempC >= bandLo && this.tempC <= bandHi) this.soakInBandTime += dt;
      if (this.tempC > 1322) this.overHeatTime += dt;
    }

    _computeFinalResult() {
      const avgSoak = this.soakTotalTime > 0 ? Math.round(this.soakTempSum / this.soakTotalTime) : Math.round(this.peakTemp);
      const effectiveTemp = this.manual ? Math.round(avgSoak * 0.65 + this.peakTemp * 0.35) : Math.round(this.targetTemp);
      const redRatio = this.soakTotalTime > 0 ? this.soakRedTime / this.soakTotalTime : (this.atmo === 'reduction' ? 1 : 0);
      const dominantAtmo = redRatio >= 0.5 ? 'reduction' : 'oxidation';
      const soakPrecisionPct = this.soakTotalTime > 0 ? Math.round((this.soakInBandTime / this.soakTotalTime) * 100) : 0;
      const glazeKey = this.glazeKey;
      const glazeThick = this.cfg.glazeThickness ?? 0.85;
      const minWallMm = this.cfg.minWallMm ?? 8.0;
      const hasGold = !!this.cfg.hasGold;
      const seed = this.seed;

      let vitrification = 1.0;
      if (effectiveTemp < 1210) vitrification = clamp(lerp(0.28, 0.66, (effectiveTemp - 1080) / 130), 0.25, 0.68);
      else if (effectiveTemp < 1250) vitrification = lerp(0.66, 0.94, (effectiveTemp - 1210) / 40);

      const atmoShift = clamp(lerp(0.88, -0.88, redRatio) + (seed - 0.5) * 0.16, -1.0, 1.0);
      const overTemp = smoothstep(1295, 1345, this.peakTemp);
      const flowAmount = clamp(overTemp * glazeThick * (0.75 + seed * 0.4), 0, 1.0);

      let crackleBase = 0.0;
      if (glazeKey === 'ge') crackleBase = this.cooling === 'quench' ? 1.1 : 0.65;
      else if (glazeKey === 'celadon') crackleBase = this.cooling === 'quench' ? 0.88 : 0.16;
      else if (glazeKey === 'white' || glazeKey === 'jun') crackleBase = this.cooling === 'quench' ? 0.42 : 0.0;
      else if (glazeKey === 'cobalt') crackleBase = this.cooling === 'quench' ? 0.25 : 0.0;
      const crackleDensity = clamp(crackleBase * (0.85 + seed * 0.28), 0, 1.15);

      const cracked = glazeKey !== 'none' && (
        (this.peakTemp >= 1328 && this.cooling === 'quench') ||
        (this.overHeatTime > 0.85 && this.cooling === 'quench') ||
        (this.peakTemp >= 1315 && minWallMm < 4.7 && seed > 0.48)
      );
      const kilnWarp = (this.peakTemp >= 1312 && minWallMm < 5.0)
        ? clamp(((this.peakTemp - 1305) / 45) * ((5.4 - minWallMm) / 2.2) * 0.065, 0, 0.075)
        : 0.0;

      let fireQuality = 90;
      if (glazeKey === 'none') {
        fireQuality = 55;
      } else if (effectiveTemp < 1170) {
        fireQuality = Math.round(clamp(32 + (effectiveTemp - 1040) * 0.14, 30, 50));
      } else if (effectiveTemp < 1215) {
        fireQuality = Math.round(lerp(50, 68, (effectiveTemp - 1170) / 45));
      } else {
        if (this.manual) {
          fireQuality = Math.round(clamp(62 + (soakPrecisionPct / 100) * 34 - this.rampStress * 8, 42, 98));
          if (this.curve.idealAtmo === 'reduction') fireQuality += Math.round((redRatio - 0.5) * 10);
          else if (this.curve.idealAtmo === 'oxidation') fireQuality += Math.round((0.5 - redRatio) * 10);
          fireQuality = clamp(fireQuality, 35, 100);
        } else {
          let base = 92;
          if (effectiveTemp < this.curve.peakLo) base -= Math.round((this.curve.peakLo - effectiveTemp) * 0.45);
          else if (effectiveTemp > this.curve.peakHi) base -= Math.round((effectiveTemp - this.curve.peakHi) * 0.35);
          if (this.curve.idealAtmo !== 'any' && dominantAtmo !== this.curve.idealAtmo) base -= 10;
          fireQuality = clamp(base, 40, 96);
        }
      }
      if (cracked) fireQuality = Math.min(fireQuality, 74);

      let traitId = 'zhengshao';
      let kilnTrait = '正烧圆满 · 胎釉莹润';
      const skilledCurve = this.manual && soakPrecisionPct >= 68;

      if (glazeKey === 'none') {
        traitId = 'sutai'; kilnTrait = '素烧白胎 · 返璞归真';
      } else if (cracked) {
        traitId = 'kintsugi_raw'; kilnTrait = '热震窑裂 · 待施手工金缮';
      } else if (effectiveTemp < 1210) {
        traitId = 'qianhuo'; kilnTrait = '欠火生釉 · 釉面微哑';
      } else if (glazeKey === 'tenmoku' && effectiveTemp >= 1290 && redRatio >= 0.65 && (skilledCurve || seed > 0.42)) {
        traitId = 'yaobian'; kilnTrait = '曜变星晕 · 窑变稀有';
        fireQuality = Math.max(fireQuality, 97);
      } else if (glazeKey === 'jun' && effectiveTemp >= 1285 && redRatio >= 0.62) {
        if (skilledCurve || seed > 0.48) {
          traitId = 'liuxia'; kilnTrait = '窑变流霞 · 出窑万彩';
          fireQuality = Math.max(fireQuality, 98);
        } else {
          traitId = 'meiguizi'; kilnTrait = '玫瑰紫韵 · 窑变上品';
        }
      } else if ((glazeKey === 'celadon' || glazeKey === 'ge') && this.cooling === 'quench' && effectiveTemp >= 1240) {
        traitId = glazeKey === 'ge' ? 'jinsi' : 'tianqing';
        kilnTrait = glazeKey === 'ge' ? '金丝铁线 · 冰裂开片' : '雨过天青 · 冰裂蝉翼';
      } else if (overTemp > 0.50 && glazeThick > 0.95) {
        traitId = 'chuiyou'; kilnTrait = '高温垂釉 · 釉厚如堆脂';
      } else if (glazeKey === 'cobalt' && dominantAtmo === 'oxidation') {
        traitId = hasGold ? 'jilan_gold' : 'jilan_pure';
        kilnTrait = hasGold ? '霁蓝莹澈 · 描金流光' : '霁蓝莹澈 · 宝石净釉';
      }

      return {
        fireId: this.fireId,
        manualFire: this.manual,
        targetTemp: effectiveTemp,
        peakTemp: Math.round(this.peakTemp),
        avgSoakTemp: avgSoak,
        atmosphere: dominantAtmo,
        reductionPct: Math.round(redRatio * 100),
        cooling: this.cooling,
        glazeKey,
        glazeThickness: glazeThick,
        hasGold,
        soakPrecisionPct,
        vitrification: Number(vitrification.toFixed(5)),
        atmoShift: Number(atmoShift.toFixed(5)),
        flowAmount: Number(flowAmount.toFixed(5)),
        crackleDensity: Number(crackleDensity.toFixed(5)),
        kilnSeed: Number(seed.toFixed(5)),
        kilnWarp: Number(kilnWarp.toFixed(5)),
        cracked,
        crackSeed: Number(seed.toFixed(5)),
        kintsugiRepaired: false,
        kintsugiScore: null,
        kintsugiMetal: 0,
        traitId,
        kilnTrait,
        fireQuality,
        originalFireQuality: fireQuality,
        curveHistory: this.history,
        bellowsLog: this.bellowsLog,
      };
    }
  }

  // 100% Deterministic offline kiln simulation (fixed 1/60s step + explicit seed + optional control log!)
  function simulateDeterministic(cfg) {
    const sess = new KilnCurveSession({
      ...cfg,
      manualFire: !!cfg.manualFire && Array.isArray(cfg.bellowsLog) && cfg.bellowsLog.length > 0,
      seed: Number.isFinite(cfg.seed) ? cfg.seed : 0.4242,
    });
    const log = Array.isArray(cfg.bellowsLog) ? cfg.bellowsLog : [];
    let logIdx = 0;
    const dt = 1 / 60;
    let tick = null;
    for (let guard = 0; guard < 900 && !sess.done; guard++) {
      const tNorm = sess.elapsed / sess.duration;
      while (logIdx < log.length && log[logIdx].t <= tNorm + 1e-4) {
        const ev = log[logIdx++];
        sess.bellowsPressed = !!ev.b;
        if (ev.a) sess.atmo = ev.a;
        if (ev.c) sess.cooling = ev.c;
      }
      tick = sess.step(dt);
    }
    return tick ? tick.result : sess._computeFinalResult();
  }

  function exportRecipe(res, recipeName = '私房窑火方') {
    if (!res) return null;
    return {
      format: 'celadon-kiln-recipe.v5',
      disclaimer: '游戏内数值模拟配方，仅供体验复现，非现实陶瓷烧制工艺指南。',
      name: recipeName,
      createdAt: new Date().toLocaleDateString('zh-CN'),
      glazeKey: res.glazeKey,
      glazeThickness: res.glazeThickness,
      targetTemp: res.targetTemp,
      atmosphere: res.atmosphere,
      cooling: res.cooling,
      manualFire: !!res.manualFire,
      seed: res.kilnSeed,
      bellowsLog: res.bellowsLog || [],
      expectedTrait: res.kilnTrait,
      expectedFireScore: res.originalFireQuality ?? res.fireQuality,
    };
  }

  function validateRecipe(obj) {
    if (!obj || obj.format !== 'celadon-kiln-recipe.v5') return false;
    if (!GLAZE_CURVES[obj.glazeKey]) return false;
    if (!Number.isFinite(obj.targetTemp) || obj.targetTemp < 1000 || obj.targetTemp > 1400) return false;
    if (!Number.isFinite(obj.seed)) return false;
    return true;
  }

  function drawFiringCurve(canvas, session, glazeKey, previewCfg = null) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const isPaper = document.body.classList.contains('theme-paper');

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isPaper ? '#f3efe6' : '#13161b';
    ctx.fillRect(0, 0, w, h);

    const padL = 38, padR = 10, padT = 12, padB = 20;
    const pw = w - padL - padR, ph = h - padT - padB;
    const tToX = (t) => padL + clamp(t, 0, 1) * pw;
    const tempToY = (c) => padT + ph * (1 - clamp((c - 0) / 1400, 0, 1));

    ctx.strokeStyle = isPaper ? 'rgba(36,32,27,0.10)' : 'rgba(238,231,218,0.09)';
    ctx.lineWidth = 1;
    ctx.font = '10px ui-monospace, Consolas, monospace';
    ctx.fillStyle = isPaper ? '#6c655a' : '#8d887f';
    for (const tc of [400, 800, 1200, 1320]) {
      const y = Math.round(tempToY(tc)) + 0.5;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(String(tc), 4, y + 3);
    }

    ctx.setLineDash([3, 3]);
    for (const tx of [0.22, 0.76]) {
      const x = Math.round(tToX(tx)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, h - padB); ctx.stroke();
    }
    ctx.setLineDash([]);

    const gc = GLAZE_CURVES[glazeKey] || GLAZE_CURVES.white;
    const yHi = tempToY(gc.peakHi);
    const yLo = tempToY(gc.peakLo);
    ctx.fillStyle = isPaper ? 'rgba(60, 110, 102, 0.18)' : 'rgba(115, 173, 163, 0.20)';
    ctx.fillRect(tToX(0.22), yHi, tToX(0.76) - tToX(0.22), Math.max(4, yLo - yHi));
    ctx.strokeStyle = isPaper ? 'rgba(60, 110, 102, 0.55)' : 'rgba(115, 173, 163, 0.55)';
    ctx.strokeRect(tToX(0.22), yHi, tToX(0.76) - tToX(0.22), Math.max(4, yLo - yHi));

    const yWarn = tempToY(1328);
    ctx.strokeStyle = 'rgba(198, 71, 58, 0.45)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(padL, yWarn); ctx.lineTo(w - padR, yWarn); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = isPaper ? '#6c655a' : '#969087';
    ctx.font = '10px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('升温', padL + 8, h - 5);
    ctx.fillText(`正火甜区 ${gc.peakLo}–${gc.peakHi}°C`, tToX(0.25), h - 5);
    ctx.fillText('冷却', tToX(0.81), h - 5);

    const hist = session ? session.history : null;
    if (hist && hist.length > 1) {
      ctx.lineWidth = 2.4;
      for (let i = 1; i < hist.length; i++) {
        const p0 = hist[i - 1], p1 = hist[i];
        ctx.strokeStyle = p1.atmo === 'reduction'
          ? (isPaper ? '#2e6f73' : '#65cfc5')
          : (isPaper ? '#b8502a' : '#eb8d44');
        ctx.beginPath();
        ctx.moveTo(tToX(p0.t), tempToY(p0.tempC));
        ctx.lineTo(tToX(p1.t), tempToY(p1.tempC));
        ctx.stroke();
      }
      const last = hist[hist.length - 1];
      ctx.fillStyle = isPaper ? '#a63226' : '#ffcf6e';
      ctx.beginPath();
      ctx.arc(tToX(last.t), tempToY(last.tempC), 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (previewCfg) {
      const target = previewCfg.targetTemp || 1280;
      ctx.strokeStyle = isPaper ? 'rgba(140,106,56,0.55)' : 'rgba(200,168,112,0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(tToX(0), tempToY(26));
      ctx.lineTo(tToX(0.22), tempToY(820));
      ctx.lineTo(tToX(0.32), tempToY(target));
      ctx.lineTo(tToX(0.76), tempToY(target));
      ctx.lineTo(tToX(1.0), tempToY(65));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  return {
    GLAZE_CURVES,
    KilnCurveSession,
    simulateDeterministic,
    exportRecipe,
    validateRecipe,
    drawFiringCurve,
  };
})();
