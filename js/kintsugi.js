// Authentic 4-Stage Interactive Manual Kintsugi Engine v5.0 (寻裂 → 填漆 → 敷金 → 打磨)
// P0 Fixes: Strict 4-Stage Completion Enforcement (Zero Skipping!) + True Kiln-Transmutation & 800-Year Patina PBR Baking!
window.CA = window.CA || {};

CA.Kintsugi = (() => {
  const { clamp, lerp, smoothstep } = CA.Math;
  const W = 1024;
  const H = 512;

  const METALS = [
    { id: 0, key: 'gold',   name: '24K 赤金', color: '#e6b84c', swatch: 'linear-gradient(135deg, #fff1ba, #dfab3b 55%, #9a6c1a)' },
    { id: 1, key: 'silver', name: '素月纯银', color: '#d7dce5', swatch: 'linear-gradient(135deg, #ffffff, #cdd4df 55%, #8892a2)' },
    { id: 2, key: 'copper', name: '赤铜古红', color: '#d4744c', swatch: 'linear-gradient(135deg, #ffd2b8, #cf6c45 55%, #80391f)' },
  ];

  function seededRand(seed) {
    let s = Math.floor(Math.abs(seed || 0.42) * 2147483647) % 2147483647;
    if (s <= 0) s = 1234567;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  class KintsugiStudio {
    constructor() {
      this.w = W;
      this.h = H;
      this.active = false;
      this.hasCrack = false;
      this.seed = 0.42;
      this.stage = 'find'; // 'find' | 'lacquer' | 'powder' | 'polish'
      this.metalType = 0;
      this.brushSize = 11;
      this.nodes = [];
      this.dirty = true;

      this.crackCanvas = document.createElement('canvas');
      this.crackCanvas.width = W; this.crackCanvas.height = H;
      this.cCtx = this.crackCanvas.getContext('2d', { willReadFrequently: true });

      this.workCanvas = document.createElement('canvas');
      this.workCanvas.width = W; this.workCanvas.height = H;
      this.wCtx = this.workCanvas.getContext('2d', { willReadFrequently: true });

      this.clear();
    }

    clear() {
      this.active = false;
      this.hasCrack = false;
      this.stage = 'find';
      this.nodes = [];
      this.cCtx.clearRect(0, 0, W, H);
      this.wCtx.clearRect(0, 0, W, H);
      this.dirty = true;
    }

    generateCrack(seed = Math.random()) {
      this.seed = Number(seed.toFixed(5));
      this.hasCrack = true;
      this.stage = 'find';
      this.wCtx.clearRect(0, 0, W, H);

      const rng = seededRand(this.seed);
      const uStart = 0.14 + rng() * 0.24;

      const mainPts = [];
      let curU = uStart;
      const segs = 14;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const v = 0.88 - t * 0.74;
        if (i > 0) curU += (rng() - 0.48) * 0.042;
        mainPts.push([((curU % 1) + 1) % 1, v]);
      }

      const forkPt = mainPts[6];
      const branchPts = [[forkPt[0], forkPt[1]]];
      let bU = forkPt[0], bV = forkPt[1];
      const dir = rng() > 0.5 ? 1 : -1;
      for (let i = 1; i <= 7; i++) {
        bU += dir * (0.024 + rng() * 0.018);
        bV -= (0.018 + rng() * 0.032);
        branchPts.push([((bU % 1) + 1) % 1, Math.max(0.14, bV)]);
      }

      this.nodes = [
        { u: mainPts[1][0], v: mainPts[1][1], found: false, label: '上沿裂口' },
        { u: forkPt[0],     v: forkPt[1],     found: false, label: '腹心分叉' },
        { u: branchPts[branchPts.length - 1][0], v: branchPts[branchPts.length - 1][1], found: false, label: '支脉断尾' },
      ];

      this._rasterizeCrackMask([mainPts, branchPts]);
      this.dirty = true;
    }

    _drawWrappedPolyline(ctx, pts) {
      for (const ox of [-W, 0, W]) {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          let u = pts[i][0];
          if (i > 0) {
            const prevU = pts[i - 1][0];
            if (u - prevU > 0.5) u -= 1;
            else if (u - prevU < -0.5) u += 1;
          }
          const x = u * W + ox;
          const y = (1 - pts[i][1]) * H;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    _rasterizeCrackMask(polylines) {
      const ctx = this.cCtx;
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';

      ctx.strokeStyle = 'rgb(0, 255, 0)';
      ctx.lineWidth = 26;
      for (const poly of polylines) this._drawWrappedPolyline(ctx, poly);

      ctx.strokeStyle = 'rgb(255, 0, 0)';
      ctx.lineWidth = 9;
      for (const poly of polylines) this._drawWrappedPolyline(ctx, poly);

      ctx.globalCompositeOperation = 'source-over';
    }

    inspectAt(u, v) {
      if (!this.hasCrack) return { hit: false, allFound: false };
      let hitNode = null;
      for (const nd of this.nodes) {
        if (nd.found) continue;
        let du = Math.abs(u - nd.u);
        if (du > 0.5) du = 1 - du;
        const dv = Math.abs(v - nd.v);
        if (Math.hypot(du * 1.8, dv) < 0.095) {
          nd.found = true;
          hitNode = nd;
          break;
        }
      }
      const foundCount = this.nodes.filter((n) => n.found).length;
      return { hit: !!hitNode, node: hitNode, foundCount, total: this.nodes.length, allFound: foundCount === this.nodes.length };
    }

    dab(u, v, stage = this.stage, radiusPx = this.brushSize) {
      if (!this.hasCrack || stage === 'find') return;
      const col = stage === 'lacquer' ? 'rgba(255, 0, 0, 0.78)'
        : stage === 'powder' ? 'rgba(0, 255, 0, 0.85)'
        : 'rgba(0, 0, 255, 0.80)';
      const ctx = this.wCtx;
      const y = (1 - v) * H;
      const r = Math.max(5, radiusPx);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const ox of [-W, 0, W]) {
        const px = u * W + ox;
        if (px < -r * 2 || px > W + r * 2) continue;
        const grad = ctx.createRadialGradient(px, y, r * 0.25, px, y, r);
        grad.addColorStop(0, col);
        grad.addColorStop(0.65, col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      this.dirty = true;
    }

    stroke(u0, v0, u1, v1, stage = this.stage, radiusPx = this.brushSize) {
      if (!this.hasCrack || stage === 'find') return;
      let du = u1 - u0;
      if (du > 0.5) du -= 1;
      if (du < -0.5) du += 1;
      const dv = v1 - v0;
      const distPx = Math.hypot(du * W, dv * H);
      const step = Math.max(2, radiusPx * 0.28);
      const steps = Math.max(1, Math.ceil(distPx / step));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        let u = (u0 + du * t) % 1;
        if (u < 0) u += 1;
        this.dab(u, Math.max(0.02, Math.min(0.98, v0 + dv * t)), stage, radiusPx);
      }
    }

    // Helper for historical 百年窑记 auto-Kintsugi application along the exact crack line
    applyHistoricalGold(metalType = 0) {
      if (!this.hasCrack) return;
      this.metalType = metalType;
      for (const nd of this.nodes) nd.found = true;
      const cd = this.cCtx.getImageData(0, 0, W, H).data;
      const out = this.wCtx.createImageData(W, H);
      const od = out.data;
      for (let i = 0; i < cd.length; i += 4) {
        if (cd[i] > 60) {
          od[i] = 240;     // lacquer
          od[i + 1] = 235; // metal
          od[i + 2] = 220; // polish
          od[i + 3] = 255;
        }
      }
      this.wCtx.putImageData(out, 0, 0);
      this.dirty = true;
    }

    // === v5.0 P0 FIX #1: Strict 4-Stage Independent Completion Check (NEVER lets skipped stages pass!) ===
    evaluateCraft() {
      if (!this.hasCrack) return null;
      const cd = this.cCtx.getImageData(0, 0, W, H).data;
      const wd = this.wCtx.getImageData(0, 0, W, H).data;

      let crackPx = 0, sealedPx = 0, gildedCrackPx = 0, polishedGildedPx = 0;
      let totalPaintedPx = 0, overflowPx = 0;

      for (let y = 0; y < H; y += 2) {
        const row = y * W * 4;
        for (let x = 0; x < W; x += 2) {
          const i = row + x * 4;
          const isCrack = cd[i] > 95;
          const inCorridor = cd[i + 1] > 50;
          const hasLac = wd[i] > 75;
          const hasMet = hasLac && wd[i + 1] > 75;
          const hasPol = hasMet && wd[i + 2] > 75;

          if (isCrack) {
            crackPx++;
            if (hasLac) sealedPx++;
            if (hasMet) gildedCrackPx++;
            if (hasPol) polishedGildedPx++;
          }
          if (hasLac) {
            totalPaintedPx++;
            if (!inCorridor) overflowPx++;
          }
        }
      }

      const nodesFound = this.nodes.filter((n) => n.found).length;
      const totalNodes = Math.max(1, this.nodes.length);
      const lacPct = crackPx ? Math.round((sealedPx / crackPx) * 100) : 0;
      const metPct = crackPx ? Math.round((gildedCrackPx / crackPx) * 100) : 0;
      const polPct = gildedCrackPx ? Math.round((polishedGildedPx / gildedCrackPx) * 100) : 0;
      const overflowRatio = totalPaintedPx ? (overflowPx / totalPaintedPx) : 0;
      const precisionPct = totalPaintedPx ? Math.max(0, Math.round((1 - overflowRatio * 1.45) * 100)) : 100;

      // Strict per-stage completion requirements (blocks skipping 寻裂 or 打磨!)
      const stageFlags = {
        find: nodesFound >= totalNodes,
        lacquer: lacPct >= 55,
        powder: metPct >= 45,
        polish: polPct >= 50,
      };
      const missingStages = [];
      if (!stageFlags.find) missingStages.push(`寻裂未完(${nodesFound}/${totalNodes})`);
      if (!stageFlags.lacquer) missingStages.push(`填漆不足(${lacPct}%<55%)`);
      if (!stageFlags.powder) missingStages.push(`敷金不足(${metPct}%<45%)`);
      if (!stageFlags.polish) missingStages.push(`打磨不足(${polPct}%<50%)`);
      const stagesComplete = missingStages.length === 0;

      const nodePts = (nodesFound / totalNodes) * 16;
      const lacPts = Math.min(1, lacPct / 88) * 30;
      const metPts = Math.min(1, metPct / 76) * 22;
      const precPts = (precisionPct / 100) * 16 * Math.min(1, lacPct / 20);
      const polPts = Math.min(1, polPct / 82) * 16;
      let kintsugiScore = Math.max(0, Math.min(100, Math.round(nodePts + lacPts + metPts + precPts + polPts)));

      // HARD CAP if ANY of the 4 stages was skipped or incomplete -> NEVER reaches 75 pass mark!
      if (!stagesComplete) {
        kintsugiScore = Math.min(kintsugiScore, 58);
      }

      const metalName = (METALS[this.metalType] || METALS[0]).name;
      let note = '';
      if (!stagesComplete) {
        note = `工序尚未齐备（${missingStages.join('、')}），请补齐四步方得完整金缮定评。`;
      } else if (precisionPct < 65) {
        note = `四步工序皆备，已敷${metalName}推光，惟缝外溢漆略多，线条尚可更收敛。`;
      } else if (kintsugiScore >= 90) {
        note = `勘裂精准、大漆走缝干净，${metalName}推光如镜，堪称传世金缮手艺。`;
      } else {
        note = `完整经寻裂、填漆、敷${metalName}与推光四步，残缺自然化作独一无二的金脉气韵。`;
      }

      return {
        nodesFound,
        totalNodes,
        lacPct,
        metPct,
        polPct,
        precisionPct,
        overflowPct: Math.round(overflowRatio * 100),
        stageFlags,
        stagesComplete,
        missingStages,
        kintsugiScore,
        metalType: this.metalType,
        metalName,
        note,
      };
    }

    exportState() {
      if (!this.hasCrack) return null;
      return {
        hasCrack: true,
        seed: this.seed,
        metalType: this.metalType,
        nodes: this.nodes.map((n) => ({ ...n })),
        workDataUrl: this.workCanvas.toDataURL('image/png'),
      };
    }

    async importState(data) {
      this.clear();
      if (!data || !data.hasCrack) return;
      this.generateCrack(data.seed || 0.42);
      this.metalType = data.metalType ?? 0;
      if (Array.isArray(data.nodes) && data.nodes.length === this.nodes.length) {
        this.nodes = data.nodes.map((n) => ({ ...n }));
      }
      if (data.workDataUrl) {
        await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { this.wCtx.clearRect(0, 0, W, H); this.wCtx.drawImage(img, 0, 0, W, H); resolve(); };
          img.onerror = () => resolve();
          img.src = data.workDataUrl;
        });
      }
      this.dirty = true;
    }

    // === v5.0 P0 FIX #6: True Kiln-Transmutation + Crackle + Glaze Flow + 800-Year Patina Baked PBR Texture! ===
    bakePorcelainPng(glazeKey, painter, firingResult = null, agingPatina = null) {
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');

      const fr = firingResult || {};
      const atmoShift = fr.atmoShift ?? -0.6;
      const flowAmount = fr.flowAmount ?? 0.0;
      const crackleDensity = fr.crackleDensity ?? 0.0;
      const vit = fr.vitrification ?? 1.0;
      const seed = fr.kilnSeed ?? 0.42;
      const rng = seededRand(seed);
      const tAtmo = clamp(0.5 + 0.5 * atmoShift, 0, 1);

      const mixRGB = (a, b, t) => [
        Math.round(lerp(a[0], b[0], t)),
        Math.round(lerp(a[1], b[1], t)),
        Math.round(lerp(a[2], b[2], t)),
      ];
      const toCss = (rgb) => `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;

      // 1. Real atmosphere-driven & kiln-transmuted base glaze gradient
      if (glazeKey === 'jun') {
        const lowCol = mixRGB([165, 34, 52], [122, 72, 62], smoothstep(-0.3, 0.8, atmoShift));
        const midCol = mixRGB([145, 39, 96], [112, 62, 98], smoothstep(-0.3, 0.8, atmoShift));
        const topCol = [106, 165, 198];
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, toCss(topCol));
        g.addColorStop(clamp(0.45 + flowAmount * 0.16, 0.25, 0.72), toCss(midCol));
        g.addColorStop(1, toCss(lowCol));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        // Organic marbled kiln-transmutation clouds (流霞窑变!)
        for (let i = 0; i < 42; i++) {
          const cx = rng() * W, cy = rng() * H;
          const rx = 55 + rng() * 140, ry = 35 + rng() * 90;
          const col = rng() > 0.45 ? 'rgba(110, 175, 206, 0.22)' : 'rgba(182, 42, 78, 0.24)';
          const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
          rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
        }
      } else if (glazeKey === 'tenmoku') {
        ctx.fillStyle = '#12151e';
        ctx.fillRect(0, 0, W, H);
        // Authentic Yohen iridescent blue-gold star halos!
        const haloCount = Math.round(36 + vit * 48 + flowAmount * 25);
        for (let i = 0; i < haloCount; i++) {
          const x = rng() * W, y = rng() * H, r = 8 + rng() * 24;
          const rg = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
          rg.addColorStop(0, 'rgba(18, 22, 32, 0.95)');
          rg.addColorStop(0.55, `rgba(${Math.round(52 + rng() * 45)}, ${Math.round(135 + rng() * 75)}, 238, ${0.42 * vit})`);
          rg.addColorStop(0.82, `rgba(218, 152, 64, ${0.28 * vit})`);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const baseMap = {
          none:    [[206, 195, 178], [212, 200, 182]],
          white:   [[238, 241, 236], [244, 235, 219]],
          celadon: [[150, 189, 181], [174, 181, 150]],
          ge:      [[212, 201, 176], [222, 199, 161]],
          cobalt:  [[20, 46, 114],   [28, 56, 128]],
        };
        const pair = baseMap[glazeKey] || baseMap.white;
        const rgb = mixRGB(pair[0], pair[1], tAtmo);
        const lowRgb = rgb.map((v) => Math.max(0, Math.round(v * (0.91 - flowAmount * 0.08))));
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, toCss(rgb));
        g.addColorStop(1, toCss(lowRgb));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // High-temp glaze flow drips near lower belly (垂釉)
      if (flowAmount > 0.15 && glazeKey !== 'none') {
        for (let i = 0; i < 28; i++) {
          const dx = rng() * W;
          const dy = H * (0.58 + rng() * 0.34);
          const dr = 12 + rng() * 24;
          const rg = ctx.createRadialGradient(dx, dy, 2, dx, dy, dr);
          rg.addColorStop(0, `rgba(255,255,255,${0.12 * flowAmount})`);
          rg.addColorStop(0.7, `rgba(20,32,36,${0.14 * flowAmount})`);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.ellipse(dx, dy, dr * 0.65, dr * 1.4, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 2. Composite underglaze paint
      if (painter && painter.paintCanvas) ctx.drawImage(painter.paintCanvas, 0, 0);

      // 3. Authentic baked Voronoi crackle / Ge gold-and-iron wire veins!
      if (crackleDensity > 0.08 && glazeKey !== 'none') {
        const teaStain = agingPatina ? (agingPatina.crackleStain || 0) : 0;
        const pts = [];
        const cellCount = Math.round(45 + crackleDensity * 65);
        for (let i = 0; i < cellCount; i++) pts.push([rng() * W, rng() * H]);
        ctx.save();
        ctx.lineCap = 'round';
        const isGe = glazeKey === 'ge';
        ctx.strokeStyle = teaStain > 0.2
          ? `rgba(116, 72, 34, ${clamp(0.32 + teaStain * 0.48, 0, 0.82)})`
          : isGe ? `rgba(82, 56, 33, ${clamp(0.42 * crackleDensity, 0.15, 0.65)})`
          : `rgba(86, 112, 112, ${clamp(0.34 * crackleDensity, 0.12, 0.55)})`;
        ctx.lineWidth = isGe ? 1.5 : 1.1;
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
            if (d < 135) {
              ctx.beginPath();
              ctx.moveTo(pts[i][0], pts[i][1]);
              const mx = (pts[i][0] + pts[j][0]) * 0.5 + (rng() - 0.5) * 18;
              const my = (pts[i][1] + pts[j][1]) * 0.5 + (rng() - 0.5) * 18;
              ctx.quadraticCurveTo(mx, my, pts[j][0], pts[j][1]);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      // 4. Composite 24K painted gold strokes
      if (painter && painter.goldCanvas) {
        const tmp = document.createElement('canvas');
        tmp.width = W; tmp.height = H;
        const tCtx = tmp.getContext('2d');
        tCtx.drawImage(painter.goldCanvas, 0, 0);
        tCtx.globalCompositeOperation = 'source-in';
        tCtx.fillStyle = '#e7be56';
        tCtx.fillRect(0, 0, W, H);
        ctx.drawImage(tmp, 0, 0);
      }

      // 5. Bake 800-Year Chronicle Patina (tea stain + soil patina near base)
      if (agingPatina) {
        if (agingPatina.teaStain > 0.02) {
          const tg = ctx.createLinearGradient(0, 0, 0, H);
          tg.addColorStop(0, `rgba(128, 86, 42, ${agingPatina.teaStain * 0.18})`);
          tg.addColorStop(1, `rgba(110, 68, 28, ${agingPatina.teaStain * 0.30})`);
          ctx.fillStyle = tg;
          ctx.fillRect(0, 0, W, H);
        }
        if (agingPatina.earthPatina > 0.02) {
          const eg = ctx.createLinearGradient(0, H * 0.55, 0, H);
          eg.addColorStop(0, 'rgba(132, 108, 78, 0)');
          eg.addColorStop(1, `rgba(122, 98, 68, ${agingPatina.earthPatina * 0.42})`);
          ctx.fillStyle = eg;
          ctx.fillRect(0, H * 0.55, W, H * 0.45);
        }
      }

      // 6. Composite real cracks & hand-painted Kintsugi!
      if (this.hasCrack) {
        const cd = this.cCtx.getImageData(0, 0, W, H).data;
        const wd = this.wCtx.getImageData(0, 0, W, H).data;
        const out = ctx.getImageData(0, 0, W, H);
        const od = out.data;
        const mRGB = this.metalType === 1 ? [224, 230, 240] : this.metalType === 2 ? [226, 126, 82] : [245, 200, 78];
        for (let i = 0; i < od.length; i += 4) {
          const cr = cd[i] / 255;
          const lac = wd[i] / 255;
          const met = Math.min(lac, wd[i + 1] / 255);
          if (met > 0.12) {
            od[i] = od[i] * (1 - met) + mRGB[0] * met;
            od[i + 1] = od[i + 1] * (1 - met) + mRGB[1] * met;
            od[i + 2] = od[i + 2] * (1 - met) + mRGB[2] * met;
          } else if (lac > 0.12) {
            od[i] = od[i] * (1 - lac) + 32 * lac;
            od[i + 1] = od[i + 1] * (1 - lac) + 18 * lac;
            od[i + 2] = od[i + 2] * (1 - lac) + 12 * lac;
          } else if (cr > 0.25) {
            od[i] = od[i] * (1 - cr * 0.85) + 22 * cr * 0.85;
            od[i + 1] = od[i + 1] * (1 - cr * 0.85) + 18 * cr * 0.85;
            od[i + 2] = od[i + 2] * (1 - cr * 0.85) + 16 * cr * 0.85;
          }
        }
        ctx.putImageData(out, 0, 0);
      }

      const dataUrl = c.toDataURL('image/png');
      const b64 = dataUrl.split(',')[1];
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { dataUrl, bytes };
    }
  }

  return { METALS, KintsugiStudio };
})();
