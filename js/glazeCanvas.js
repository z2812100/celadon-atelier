// Seamless 1024x512 3D Surface Painting Engine v2.0 — Layered Ming Qinghua Motifs, Per-Channel Telemetry & Dynamic Naming
window.CA = window.CA || {};

CA.Glaze = (() => {
  const TEX_W = 1024;
  const TEX_H = 512;

  const GLAZES = [
    { id: 'none',    idx: -1, name: '未施釉·素胎', sub: '高岭原坯', orb: 'radial-gradient(circle at 35% 30%, #dfd7ca, #c0b4a2 75%, #998c7a)' },
    { id: 'white',   idx: 0,  name: '景德镇甜白',  sub: '青花底釉', orb: 'radial-gradient(circle at 35% 30%, #ffffff, #e5e0d4 75%, #bcb4a4)' },
    { id: 'celadon', idx: 1,  name: '汝窑天青',    sub: '雨过天青', orb: 'radial-gradient(circle at 35% 30%, #c8e3dc, #7faea6 70%, #527871)' },
    { id: 'ge',      idx: 2,  name: '哥窑米黄',    sub: '金丝铁线', orb: 'radial-gradient(circle at 35% 30%, #efe4ce, #cbb894 70%, #927e5c)' },
    { id: 'cobalt',  idx: 3,  name: '官窑霁蓝',    sub: '宝石霁蓝', orb: 'radial-gradient(circle at 35% 30%, #3d69c7, #173275 70%, #0d1c45)' },
    { id: 'jun',     idx: 4,  name: '钧窑窑变',    sub: '玫瑰紫红', orb: 'linear-gradient(155deg, #62a4c9 10%, #8f3066 55%, #a12232 95%)' },
    { id: 'tenmoku', idx: 5,  name: '曜变天目',    sub: '黑釉油滴', orb: 'radial-gradient(circle at 35% 30%, #3d6296, #141926 55%, #06070a)' },
  ];

  const PIGMENTS = [
    { id: 'qinghua', name: '青花料', color: '#14337a', isGold: false, swatch: '#1a3f94' },
    { id: 'crimson', name: '釉里红', color: '#942126', isGold: false, swatch: '#aa282e' },
    { id: 'jade',    name: '松石绿', color: '#246b60', isGold: false, swatch: '#2e8476' },
    { id: 'ink',     name: '焦墨黑', color: '#1b1d21', isGold: false, swatch: '#2c3038' },
    { id: 'gold',    name: '24K金',  color: '#e5bc62', isGold: true,  swatch: 'linear-gradient(135deg, #fff1ba, #d8a441 55%, #9d6f1f)' },
  ];

  const MOTIF_NAMES = {
    lotus: '缠枝莲',
    cloud: '如意云',
    wave: '海水江崖',
    meander: '回纹',
    bamboo: '墨竹',
    plum: '折枝梅',
    band: '弦纹',
    brush: '写意',
  };

  class GlazePainter {
    constructor() {
      this.w = TEX_W;
      this.h = TEX_H;

      this.paintCanvas = document.createElement('canvas');
      this.paintCanvas.width = this.w;
      this.paintCanvas.height = this.h;
      this.pCtx = this.paintCanvas.getContext('2d', { willReadFrequently: true });

      this.goldCanvas = document.createElement('canvas');
      this.goldCanvas.width = this.w;
      this.goldCanvas.height = this.h;
      this.gCtx = this.goldCanvas.getContext('2d', { willReadFrequently: true });

      this.motifsUsed = new Set();
      this.undoStack = [];
      this.inkMoisture = 0.58; // 0.2 dry bristle .. 1.0 wet ink-wash bleed
      this.inkDensity = 0.82;  // 0.35 pale wash .. 1.0 deep pigment
      this._strokeSpeedSmooth = 0;
      this.dirty = true;
      this.clear();
    }

    pushUndo() {
      const cloneCanvas = (src) => {
        const c = document.createElement('canvas');
        c.width = this.w;
        c.height = this.h;
        c.getContext('2d').drawImage(src, 0, 0);
        return c;
      };
      this.undoStack.push({
        paint: cloneCanvas(this.paintCanvas),
        gold: cloneCanvas(this.goldCanvas),
        motifs: Array.from(this.motifsUsed),
      });
      if (this.undoStack.length > 12) this.undoStack.shift();
    }

    canUndo() {
      return this.undoStack.length > 0;
    }

    undo() {
      if (!this.undoStack.length) return false;
      const snap = this.undoStack.pop();
      this.pCtx.clearRect(0, 0, this.w, this.h);
      this.pCtx.drawImage(snap.paint, 0, 0);
      this.gCtx.clearRect(0, 0, this.w, this.h);
      this.gCtx.drawImage(snap.gold, 0, 0);
      this.motifsUsed = new Set(snap.motifs);
      this.dirty = true;
      return true;
    }

    clearUndo() {
      this.undoStack = [];
    }

    clear(clearHistory = true) {
      this.pCtx.clearRect(0, 0, this.w, this.h);
      this.gCtx.clearRect(0, 0, this.w, this.h);
      this.motifsUsed.clear();
      if (clearHistory) this.undoStack = [];
      this.dirty = true;
    }

    exportState() {
      return {
        paintDataUrl: this.paintCanvas.toDataURL('image/png'),
        goldDataUrl: this.goldCanvas.toDataURL('image/png'),
        motifsUsed: Array.from(this.motifsUsed),
      };
    }

    async importState(data) {
      this.clear();
      if (!data) return;
      if (Array.isArray(data.motifsUsed)) {
        data.motifsUsed.forEach((m) => this.motifsUsed.add(m));
      }
      const loadImg = (url, ctx) => new Promise((resolve) => {
        if (!url) return resolve();
        const img = new Image();
        img.onload = () => { ctx.clearRect(0, 0, this.w, this.h); ctx.drawImage(img, 0, 0, this.w, this.h); resolve(); };
        img.onerror = () => resolve();
        img.src = url;
      });
      await Promise.all([
        loadImg(data.paintDataUrl, this.pCtx),
        loadImg(data.goldDataUrl, this.gCtx),
      ]);
      this.dirty = true;
    }

    _withWrappedSymmetry(u, v, symmetry, drawFn) {
      const sym = Math.max(1, symmetry | 0);
      const y = (1 - v) * this.h;
      for (let s = 0; s < sym; s++) {
        const su = (u + s / sym) % 1;
        const cx = su * this.w;
        for (const ox of [-this.w, 0, this.w]) {
          const px = cx + ox;
          if (px > -200 && px < this.w + 200) drawFn(px, y);
        }
      }
    }

    // v5.0 Expressive Calligraphic Brush (起笔顿锋 · 行笔粗细随速 · 含水晕染 · 分水叠色)
    dab(u, v, opts) {
      const {
        pigment, radiusPx = 18, symmetry = 4, erase = false,
        opacity, tag = 'brush', angle = 0, aspect = 1.0,
      } = opts;
      const moist = opts.moisture ?? this.inkMoisture;
      const dens = opts.density ?? this.inkDensity;

      if (erase) {
        this._withWrappedSymmetry(u, v, symmetry, (px, py) => {
          for (const ctx of [this.pCtx, this.gCtx]) {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            const g = ctx.createRadialGradient(px, py, radiusPx * 0.2, px, py, radiusPx);
            g.addColorStop(0, 'rgba(0,0,0,1)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(px, py, radiusPx, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        });
        this.dirty = true;
        return;
      }

      const isGold = pigment.isGold;
      const targetCtx = isGold ? this.gCtx : this.pCtx;
      const col = isGold ? '#ffffff' : pigment.color;
      const effAlpha = opacity ?? (isGold ? 0.88 : Math.max(0.20, dens * (0.95 - moist * 0.45)));

      this._withWrappedSymmetry(u, v, symmetry, (px, py) => {
        targetCtx.save();
        targetCtx.translate(px, py);
        if (angle) targetCtx.rotate(angle);
        targetCtx.scale(aspect, 1 / Math.max(0.6, aspect));

        if (!isGold && moist > 0.45) {
          const bleedR = radiusPx * (1.12 + moist * 0.52);
          targetCtx.globalAlpha = effAlpha * (moist - 0.35) * 0.28;
          const bg = targetCtx.createRadialGradient(0, 0, radiusPx * 0.3, 0, 0, bleedR);
          bg.addColorStop(0, col);
          bg.addColorStop(0.65, col);
          bg.addColorStop(1, 'rgba(0,0,0,0)');
          targetCtx.fillStyle = bg;
          targetCtx.beginPath(); targetCtx.arc(0, 0, bleedR, 0, Math.PI * 2); targetCtx.fill();
        }

        targetCtx.globalAlpha = effAlpha;
        const innerStop = isGold ? 0.55 : (0.72 - moist * 0.42);
        const grad = targetCtx.createRadialGradient(0, 0, radiusPx * 0.08, 0, 0, radiusPx);
        grad.addColorStop(0, col);
        grad.addColorStop(Math.max(0.18, innerStop), col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        targetCtx.fillStyle = grad;
        targetCtx.beginPath(); targetCtx.arc(0, 0, radiusPx, 0, Math.PI * 2); targetCtx.fill();

        if (!isGold && moist < 0.42 && radiusPx >= 8) {
          targetCtx.globalAlpha = effAlpha * 0.45;
          targetCtx.strokeStyle = col;
          targetCtx.lineWidth = 1.2;
          for (let b = -1; b <= 1; b++) {
            targetCtx.beginPath();
            targetCtx.moveTo(-radiusPx * 0.55, b * radiusPx * 0.32);
            targetCtx.lineTo(radiusPx * 0.55, b * radiusPx * 0.32);
            targetCtx.stroke();
          }
        }
        targetCtx.restore();
      });

      this.motifsUsed.add(tag);
      this.dirty = true;
    }

    // Velocity-sensitive tapered calligraphy stroke (起笔顿、行笔随速粗细、收笔提锋)
    stroke(u0, v0, u1, v1, opts) {
      let du = u1 - u0;
      if (du > 0.5) du -= 1;
      if (du < -0.5) du += 1;
      const dv = v1 - v0;
      const distPx = Math.hypot(du * this.w, dv * this.h);
      const dtMs = Math.max(8, opts.dtMs || 22);
      const speedPxPerMs = distPx / dtMs;
      this._strokeSpeedSmooth = this._strokeSpeedSmooth * 0.65 + speedPxPerMs * 0.35;

      const speedMod = Math.max(0.46, Math.min(1.28, 1.18 - this._strokeSpeedSmooth * 0.34));
      const baseR = (opts.radiusPx || 16) * speedMod;
      const angle = Math.atan2(-dv * this.h, du * this.w);
      const aspect = opts.erase ? 1.0 : Math.min(1.38, 1.0 + this._strokeSpeedSmooth * 0.16);

      const step = Math.max(1.8, baseR * 0.24);
      const steps = Math.max(1, Math.ceil(distPx / step));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        let u = (u0 + du * t) % 1;
        if (u < 0) u += 1;
        const v = Math.max(0.01, Math.min(0.99, v0 + dv * t));
        const endTaper = (opts.isEnd && t > 0.6) ? (1.0 - (t - 0.6) * 0.85) : 1.0;
        this.dab(u, v, { ...opts, radiusPx: Math.max(2.5, baseR * endTaper), angle, aspect });
      }
    }

    // Live 2D Unwrapped Surface Painting Preview (曲面展开画室)
    renderUnwrapPreview(targetCanvas, glazeKey = 'white') {
      if (!targetCanvas) return;
      const ctx = targetCanvas.getContext('2d');
      const cw = targetCanvas.width, ch = targetCanvas.height;
      const bgMap = {
        none: '#cfc5b6', white: '#efeee8', celadon: '#9abcb5',
        ge: '#d9ceb5', cobalt: '#193176', jun: '#8b3e62', tenmoku: '#151822',
      };
      ctx.fillStyle = bgMap[glazeKey] || '#efeee8';
      ctx.fillRect(0, 0, cw, ch);

      ctx.strokeStyle = glazeKey === 'cobalt' || glazeKey === 'tenmoku' ? 'rgba(255,255,255,0.16)' : 'rgba(36,32,27,0.12)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      for (const yFrac of [0.18, 0.50, 0.82]) {
        const y = Math.round(ch * yFrac) + 0.5;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
      }
      for (const xFrac of [0.25, 0.5, 0.75]) {
        const x = Math.round(cw * xFrac) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke();
      }
      ctx.setLineDash([]);

      ctx.drawImage(this.paintCanvas, 0, 0, cw, ch);

      const tmp = document.createElement('canvas');
      tmp.width = cw; tmp.height = ch;
      const tCtx = tmp.getContext('2d');
      tCtx.drawImage(this.goldCanvas, 0, 0, cw, ch);
      tCtx.globalCompositeOperation = 'source-in';
      tCtx.fillStyle = '#e7be56';
      tCtx.fillRect(0, 0, cw, ch);
      ctx.drawImage(tmp, 0, 0);

      ctx.fillStyle = 'rgba(198, 71, 58, 0.55)';
      ctx.fillRect(0, 0, 2, ch);
      ctx.fillRect(cw - 2, 0, 2, ch);
    }

    paintWheelBand(u0, u1, v, opts) {
      this.stroke(u0, v, u1, v, { ...opts, tag: 'band', symmetry: Math.max(1, opts.symmetry || 1) });
    }

    // Authentic Layered Ming/Qing Blue-and-White Brushwork Motifs (分水重瓣技法!)
    stampMotif(motif, u, v, opts) {
      const { pigment, radiusPx = 22, symmetry = 4 } = opts;
      const isGold = pigment.isGold;
      const ctx = isGold ? this.gCtx : this.pCtx;
      const col = isGold ? '#ffffff' : pigment.color;
      const scale = Math.min(1.52, Math.max(0.58, radiusPx / 19));

      this.motifsUsed.add(motif);

      if (motif === 'meander') {
        // Continuous 360-degree Double-Framed 回纹锦带
        const y = (1 - v) * this.h;
        const cell = Math.round(30 * Math.min(1.3, scale));
        const count = Math.max(10, Math.round(this.w / cell));
        const cw = this.w / count;
        const ch = cw * 0.72;
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.globalAlpha = 0.94;

        // Outer double bowstring border
        ctx.lineWidth = Math.max(2.2, cw * 0.09);
        ctx.beginPath();
        ctx.moveTo(0, y - ch * 0.74); ctx.lineTo(this.w, y - ch * 0.74);
        ctx.moveTo(0, y + ch * 0.74); ctx.lineTo(this.w, y + ch * 0.74);
        ctx.stroke();

        ctx.lineWidth = Math.max(1.3, cw * 0.055);
        ctx.beginPath();
        ctx.moveTo(0, y - ch * 0.56); ctx.lineTo(this.w, y - ch * 0.56);
        ctx.moveTo(0, y + ch * 0.56); ctx.lineTo(this.w, y + ch * 0.56);
        ctx.stroke();

        ctx.lineWidth = Math.max(1.8, cw * 0.095);
        for (let i = 0; i < count; i++) {
          const x0 = i * cw;
          const p = cw * 0.13;
          ctx.beginPath();
          ctx.moveTo(x0 + p, y + ch * 0.40);
          ctx.lineTo(x0 + p, y - ch * 0.40);
          ctx.lineTo(x0 + cw - p, y - ch * 0.40);
          ctx.lineTo(x0 + cw - p, y + ch * 0.40);
          ctx.lineTo(x0 + cw * 0.35, y + ch * 0.40);
          ctx.lineTo(x0 + cw * 0.35, y - ch * 0.16);
          ctx.lineTo(x0 + cw * 0.67, y - ch * 0.16);
          ctx.lineTo(x0 + cw * 0.67, y + ch * 0.16);
          ctx.stroke();
        }
        ctx.restore();
        this.dirty = true;
        return;
      }

      this._withWrappedSymmetry(u, v, symmetry, (px, py) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(scale, scale);
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (motif === 'lotus') {
          // === 明清青花分水缠枝莲 (Layered Wash Petals + Pointed Lotus Crown + Scrolling Trefoil Foliage) ===
          // 1. Flowing S-curve scrolling vines with curled Qinghua foliage (卷草叶)
          ctx.lineWidth = 2.1;
          ctx.globalAlpha = 0.88;
          for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * 26, 8);
            ctx.bezierCurveTo(dir * 46, -16, dir * 68, -14, dir * 82, 8);
            ctx.bezierCurveTo(dir * 92, 24, dir * 74, 38, dir * 56, 26);
            ctx.bezierCurveTo(dir * 46, 18, dir * 52, 6, dir * 62, 10);
            ctx.stroke();

            // Upper counter-scroll tendril
            ctx.beginPath();
            ctx.moveTo(dir * 48, -6);
            ctx.bezierCurveTo(dir * 52, -28, dir * 72, -36, dir * 82, -22);
            ctx.stroke();

            // Shaded trefoil scrolling leaves (青花分水卷草叶)
            const drawLeaf = (lx, ly, ang, sc) => {
              ctx.save();
              ctx.translate(lx, ly);
              ctx.rotate(ang);
              ctx.scale(sc, sc);
              // Light cobalt wash body
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.bezierCurveTo(10, -10, 24, -8, 32, -2);
              ctx.bezierCurveTo(22, 4, 24, 10, 14, 10);
              ctx.bezierCurveTo(6, 10, 4, 4, 0, 0);
              ctx.globalAlpha = 0.42;
              ctx.fill();
              // Crisp dark vein & outline
              ctx.globalAlpha = 0.92;
              ctx.lineWidth = 1.6;
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(2, 1); ctx.quadraticCurveTo(14, -2, 26, -1);
              ctx.lineWidth = 1.1;
              ctx.stroke();
              ctx.restore();
            };
            drawLeaf(dir * 44, 16, dir > 0 ? 0.5 : Math.PI - 0.5, 0.95);
            drawLeaf(dir * 60, -12, dir > 0 ? -0.45 : Math.PI + 0.45, 0.85);
            drawLeaf(dir * 72, 14, dir > 0 ? 1.15 : Math.PI - 1.15, 0.72);
          }

          // 2. Outer layer: 7 pointed Ming lotus petals with graded分水 wash
          const drawPointedPetal = (len, wid, washAlpha, strokeW) => {
            ctx.beginPath();
            ctx.moveTo(0, -10);
            ctx.bezierCurveTo(wid, -15, wid * 1.12, -len * 0.72, 0, -len);
            ctx.bezierCurveTo(-wid * 1.12, -len * 0.72, -wid, -15, 0, -10);
            const g = ctx.createLinearGradient(0, -10, 0, -len);
            g.addColorStop(0, col);
            g.addColorStop(0.55, col);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = washAlpha;
            ctx.fillStyle = g;
            ctx.fill();
            ctx.fillStyle = col;
            ctx.globalAlpha = 0.95;
            ctx.lineWidth = strokeW;
            ctx.stroke();
          };

          for (let i = 0; i < 8; i++) {
            ctx.save();
            ctx.rotate((i / 8) * Math.PI * 2 + Math.PI / 8);
            drawPointedPetal(44, 14.5, 0.34, 1.8);
            ctx.restore();
          }

          // 3. Foreground crown: 8 overlapping inner lotus petals with deep core shade
          for (let i = 0; i < 8; i++) {
            ctx.save();
            ctx.rotate((i / 8) * Math.PI * 2);
            drawPointedPetal(37, 12.2, 0.58, 2.2);
            // Inner petal median vein
            ctx.globalAlpha = 0.78;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(0, -13); ctx.lineTo(0, -29);
            ctx.stroke();
            ctx.restore();
          }

          // 4. Center lotus heart & crisp double ring seedpod
          ctx.globalAlpha = 0.96;
          ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 0.38;
          ctx.fill();
          ctx.globalAlpha = 0.95;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.stroke();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            ctx.beginPath(); ctx.arc(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 1.4, 0, Math.PI * 2); ctx.fill();
          }
          ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, Math.PI * 2); ctx.fill();
        } else if (motif === 'cloud') {
          // === 分水如意祥云 (Filigree crisp outline when painted in 24K Gold!) ===
          if (!isGold) {
            ctx.globalAlpha = 0.30;
            ctx.beginPath();
            ctx.arc(0, -10, 17, Math.PI * 0.95, Math.PI * 2.05);
            ctx.arc(18, -2, 13, Math.PI * 1.1, Math.PI * 0.3);
            ctx.arc(-18, -2, 13, Math.PI * 0.7, Math.PI * 1.9);
            ctx.fill();
          }

          ctx.globalAlpha = 0.94;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-48, 12);
          ctx.bezierCurveTo(-28, 12, -26, -14, -4, -18);
          ctx.bezierCurveTo(14, -22, 26, -6, 12, 2);
          ctx.bezierCurveTo(2, 6, -4, -2, 4, -5);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-24, 4);
          ctx.bezierCurveTo(-34, -14, -14, -32, 10, -25);
          ctx.bezierCurveTo(32, -18, 44, -2, 28, 11);
          ctx.bezierCurveTo(14, 21, -8, 15, 52, 17);
          ctx.stroke();

          // Trailing silk cloud ribbons
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-36, 18); ctx.quadraticCurveTo(0, 26, 44, 22);
          ctx.moveTo(-16, 25); ctx.quadraticCurveTo(18, 30, 56, 26);
          ctx.stroke();
        } else if (motif === 'wave') {
          // === 海水江崖纹 (Scalloped Waves + Imperial Cliff Peak + Foam Spray) ===
          ctx.globalAlpha = 0.92;
          // Stylized mountain cliff (江崖)
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-18, 22); ctx.lineTo(-4, -18); ctx.lineTo(4, -22); ctx.lineTo(18, 22);
          ctx.stroke();
          ctx.globalAlpha = 0.30; ctx.fill();
          ctx.globalAlpha = 0.92;

          // Concentric lapping wave scallops
          ctx.lineWidth = 2.0;
          for (const ox of [-30, 0, 30]) {
            for (let ring = 1; ring <= 4; ring++) {
              ctx.beginPath();
              ctx.arc(ox, 24, ring * 8.5, Math.PI * 1.14, Math.PI * 1.86);
              ctx.stroke();
            }
          }
          // Curling foam crests
          ctx.lineWidth = 1.9;
          for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * 16, -16);
            ctx.bezierCurveTo(dir * 34, -30, dir * 50, -10, dir * 34, -4);
            ctx.stroke();
          }
        } else if (motif === 'bamboo') {
          // === 清风墨竹 (Wash Culm + Sharp Calligraphic Leaves) ===
          ctx.globalAlpha = 0.88;
          ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.moveTo(-5, 44); ctx.lineTo(-2, 14);
          ctx.moveTo(-1, 9);  ctx.lineTo(2, -19);
          ctx.moveTo(3, -24); ctx.lineTo(6, -46);
          ctx.stroke();
          // Bamboo joint knots
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(-7, 11); ctx.lineTo(4, 11);
          ctx.moveTo(-4, -21); ctx.lineTo(8, -21);
          ctx.stroke();
          // Fine twigs
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-1, 10); ctx.quadraticCurveTo(18, -4, 34, -10);
          ctx.moveTo(2, -21); ctx.quadraticCurveTo(-18, -32, -32, -34);
          ctx.stroke();

          const leaves = [
            { x: 12, y: 1, ang: -0.58, len: 34, a: 0.92 },
            { x: 14, y: 1, ang: -0.18, len: 28, a: 0.65 },
            { x: 24, y: -6, ang: 0.22, len: 26, a: 0.85 },
            { x: -10, y: -27, ang: -2.42, len: 32, a: 0.90 },
            { x: -12, y: -27, ang: -2.84, len: 27, a: 0.60 },
            { x: 5, y: -34, ang: -0.42, len: 26, a: 0.82 },
          ];
          for (const lf of leaves) {
            ctx.save();
            ctx.translate(lf.x, lf.y);
            ctx.rotate(lf.ang);
            ctx.globalAlpha = lf.a;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(lf.len * 0.42, -5.2, lf.len, 0);
            ctx.quadraticCurveTo(lf.len * 0.42, 5.2, 0, 0);
            ctx.fill();
            ctx.restore();
          }
        } else if (motif === 'plum') {
          // === 折枝寒梅 ===
          ctx.globalAlpha = 0.90;
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(-46, 26);
          ctx.bezierCurveTo(-22, 16, -6, 12, 12, -4);
          ctx.bezierCurveTo(26, -16, 36, -18, 48, -26);
          ctx.stroke();
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-8, 10); ctx.quadraticCurveTo(-24, -10, -34, -22);
          ctx.moveTo(14, -5); ctx.quadraticCurveTo(28, 6, 40, 10);
          ctx.stroke();

          const drawPlum = (bx, by, r) => {
            ctx.save();
            ctx.translate(bx, by);
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
              const px2 = Math.cos(a) * r, py2 = Math.sin(a) * r;
              ctx.beginPath(); ctx.arc(px2, py2, r * 0.66, 0, Math.PI * 2);
              ctx.globalAlpha = 0.44; ctx.fill();
              ctx.globalAlpha = 0.92; ctx.lineWidth = 1.4; ctx.stroke();
            }
            // Delicate stamens
            ctx.globalAlpha = 0.95;
            ctx.lineWidth = 1.0;
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * Math.PI * 2;
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); ctx.stroke();
              ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 1.2, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
          };
          drawPlum(4, -5, 10.5);
          drawPlum(-24, -12, 7.2);
          drawPlum(32, 6, 6.5);
          // Buds
          ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.arc(46, -24, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(-34, -22, 2.8, 0, Math.PI * 2); ctx.fill();
        }

        ctx.restore();
      });

      this.dirty = true;
    }

    // === v5.0 P0 FIX #4: True Structural Composition, Stroke Complexity & Hue Telemetry ===
    computeTelemetry() {
      const pd = this.pCtx.getImageData(0, 0, this.w, this.h).data;
      const gd = this.gCtx.getImageData(0, 0, this.w, this.h).data;
      const step = 4;
      const cols = this.w / step;
      const rows = this.h / step;

      let total = 0, anyFilled = 0, paintFilled = 0, cobaltFilled = 0, crimsonFilled = 0, jadeFilled = 0, goldFilled = 0;
      const cobaltMask = new Uint8Array(cols * rows);
      const cobaltOpaqueMask = new Uint8Array(cols * rows);
      const anyMask = new Uint8Array(cols * rows);
      const cobaltSectors = new Uint32Array(8);
      const cobaltQuads = new Uint32Array(4);
      const cobaltBands = new Uint32Array(4);
      const goldSectors = new Uint32Array(8);

      for (let gy = 0; gy < rows; gy++) {
        const y = gy * step;
        const band = Math.min(3, Math.floor((y / this.h) * 4));
        const rowOff = y * this.w * 4;
        for (let gx = 0; gx < cols; gx++) {
          const x = gx * step;
          const i = rowOff + x * 4;
          const sec = Math.min(7, Math.floor((x / this.w) * 8));
          const quad = Math.min(3, Math.floor((x / this.w) * 4));
          const mIdx = gy * cols + gx;

          total++;
          const pr = pd[i], pg = pd[i + 1], pb = pd[i + 2], pa = pd[i + 3];
          const ga = gd[i + 3];
          const hasP = pa > 26;
          const hasG = ga > 26;
          if (hasP || hasG) { anyFilled++; anyMask[mIdx] = 1; }
          if (hasP) {
            paintFilled++;
            if (pb > pr + 28 && pb > pg + 22 && pb > 70) {
              cobaltFilled++;
              cobaltMask[mIdx] = 1;
              if (pa > 125) cobaltOpaqueMask[mIdx] = 1;
              cobaltSectors[sec]++;
              cobaltQuads[quad]++;
              cobaltBands[band]++;
            } else if (pr > pg + 30 && pr > pb + 28 && pr > 80) crimsonFilled++;
            else if (pg > pr + 22 && pg >= pb - 4 && pg > 65) jadeFilled++;
          }
          if (hasG) {
            goldFilled++;
            goldSectors[sec]++;
          }
        }
      }

      let cobaltEdges = 0, anyEdges = 0, cobaltSolidCore = 0, cobaltDenseBlock = 0;
      for (let gy = 1; gy < rows - 1; gy++) {
        const r = gy * cols;
        for (let gx = 0; gx < cols; gx++) {
          const idx = r + gx;
          const gxL = gx === 0 ? cols - 1 : gx - 1;
          const gxR = gx === cols - 1 ? 0 : gx + 1;
          if (cobaltMask[idx]) {
            if (!cobaltMask[r + gxL] || !cobaltMask[r + gxR] || !cobaltMask[idx - cols] || !cobaltMask[idx + cols]) cobaltEdges++;
            // 1. Check 5x5 grid (20x20 px) OPAQUE solid interior core (pa > 125)
            if (cobaltOpaqueMask[idx] && gy >= 2 && gy < rows - 2) {
              let allSolid = true;
              for (let dy = -2; dy <= 2 && allSolid; dy++) {
                const rr = (gy + dy) * cols;
                for (let dx = -2; dx <= 2; dx++) {
                  const nx = (gx + dx + cols) % cols;
                  if (!cobaltOpaqueMask[rr + nx]) { allSolid = false; break; }
                }
              }
              if (allSolid) cobaltSolidCore++;
            }
            // 2. Check 7x7 grid (28x28 px) dense-fill block ratio (>= 42 of 49 cells painted = >= 85% solid area!)
            // Catches both fillRect squares AND fast horizontal overlapping brush-painted blue squares,
            // while NEVER false-triggering on open calligraphic lines, lotus petals, bamboo, plum, or clouds!
            if (gy >= 3 && gy < rows - 3) {
              let filledN = 0;
              for (let dy = -3; dy <= 3; dy++) {
                const rr = (gy + dy) * cols;
                for (let dx = -3; dx <= 3; dx++) {
                  if (cobaltMask[rr + ((gx + dx + cols) % cols)]) filledN++;
                }
              }
              if (filledN >= 42) cobaltDenseBlock++;
            }
          }
          if (anyMask[idx]) {
            if (!anyMask[r + gxL] || !anyMask[r + gxR] || !anyMask[idx - cols] || !anyMask[idx + cols]) anyEdges++;
          }
        }
      }

      const inv = total ? 1 / total : 0;
      const cobaltCov = cobaltFilled * inv;
      const goldCov = goldFilled * inv;
      const cobaltEdgeRatio = cobaltFilled > 10 ? cobaltEdges / cobaltFilled : 0;
      const anyEdgeRatio = anyFilled > 10 ? anyEdges / anyFilled : 0;
      const solidCoreRatio = cobaltFilled > 20 ? cobaltSolidCore / cobaltFilled : 0;
      const denseBlockRatio = cobaltFilled > 20 ? cobaltDenseBlock / cobaltFilled : 0;

      let sectorCoverage = 0;
      for (let s = 0; s < 8; s++) if (cobaltSectors[s] >= 12) sectorCoverage++;
      let quadCoverage = 0;
      for (let q = 0; q < 4; q++) if (cobaltQuads[q] >= 18) quadCoverage++;
      let goldSectorCoverage = 0;
      for (let s = 0; s < 8; s++) if (goldSectors[s] >= 8) goldSectorCoverage++;
      let bandSpread = 0;
      for (let b = 0; b < 4; b++) if (cobaltBands[b] >= 12) bandSpread++;

      // Catch solid blue squares/circles/blocks (fillRect OR brushed strokes, 1x OR 4x) while rewarding delicate brushwork & motifs!
      const isSolidBlob = cobaltFilled > 35 && (
        denseBlockRatio > 0.44 ||
        solidCoreRatio > 0.30 ||
        cobaltEdgeRatio < 0.18 ||
        (cobaltCov > 0.32 && cobaltEdgeRatio < 0.25)
      );
      const isSingleSided = cobaltFilled > 35 && quadCoverage <= 2;
      const blockPenalty = Math.max(0, denseBlockRatio - 0.24) * 1.4 + Math.max(0, solidCoreRatio - 0.14) * 1.2;
      const complexityPts = Math.min(1, cobaltEdgeRatio / 0.30) * 46 * Math.max(0, 1 - blockPenalty);
      const symmetryDistPts = Math.min(1, quadCoverage / 4) * 24 + Math.min(1, sectorCoverage / 6) * 14;
      const densityBalancePts = (cobaltCov > 0.45 ? Math.max(0, 1 - (cobaltCov - 0.45) * 3) : Math.min(1, cobaltCov / 0.035)) * 16;
      let structureScore = cobaltFilled > 10 ? Math.max(8, Math.round(Math.max(0, complexityPts) + symmetryDistPts + densityBalancePts)) : 0;
      if (isSolidBlob) structureScore = Math.min(structureScore, 32);
      else if (isSingleSided) structureScore = Math.min(structureScore, 44);

      let compositionNote = '尚无彩绘纹饰';
      if (cobaltFilled > 10) {
        if (isSolidBlob) compositionNote = `检测到实心色块堆积（实块比 ${Math.round(Math.max(denseBlockRatio, solidCoreRatio) * 100)}%），缺少青花笔墨线条与镂空层次`;
        else if (isSingleSided) compositionNote = `纹饰仅偏于一侧（仅覆 ${quadCoverage}/4 周向象限），构图失衡`;
        else if (structureScore >= 80) compositionNote = '笔墨线条疏密有致，周向构图均衡雅正';
        else compositionNote = '已具青花纹样雏形，丰富枝叶线条或周向分布可更佳';
      }

      return {
        totalCov: anyFilled * inv,
        paintCov: paintFilled * inv,
        cobaltCov,
        crimsonCov: crimsonFilled * inv,
        jadeCov: jadeFilled * inv,
        goldCov,
        cobaltEdgeRatio: Number(cobaltEdgeRatio.toFixed(3)),
        anyEdgeRatio: Number(anyEdgeRatio.toFixed(3)),
        solidCoreRatio: Number(solidCoreRatio.toFixed(3)),
        denseBlockRatio: Number(denseBlockRatio.toFixed(3)),
        sectorCoverage,
        quadCoverage,
        goldSectorCoverage,
        bandSpread,
        isSolidBlob,
        isSingleSided,
        structureScore,
        compositionNote,
      };
    }
  }

  // Honest Dynamic Vessel Naming — reflects what the player ACTUALLY made!
  function suggestVesselName({ glazeKey, shapeName, telemetry, motifsUsed, firingResult }) {
    const hasCobalt = telemetry.cobaltCov >= 0.008;
    const hasCrimson = telemetry.crimsonCov >= 0.008;
    const hasJade = (telemetry.jadeCov || 0) >= 0.008;
    const hasGold = telemetry.goldCov >= 0.008;
    const hasAnyPaint = telemetry.totalCov >= 0.006;

    // 1. Glaze & underglaze prefix
    let prefix = '素胎';
    if (glazeKey === 'white') {
      if (hasCobalt && hasCrimson) prefix = '青花釉里红';
      else if (hasCobalt) prefix = '青花';
      else if (hasCrimson) prefix = '釉里红';
      else if (hasJade) prefix = '松石绿彩';
      else prefix = '甜白';
    } else if (glazeKey === 'celadon') {
      prefix = (firingResult && firingResult.crackleDensity > 0.45) ? '汝窑冰裂天青' : '汝窑天青';
    } else if (glazeKey === 'ge') {
      prefix = '哥窑金丝铁线';
    } else if (glazeKey === 'cobalt') {
      prefix = '霁蓝';
    } else if (glazeKey === 'jun') {
      prefix = (firingResult && firingResult.flowAmount > 0.45) ? '钧窑流霞窑变' : '钧窑紫红';
    } else if (glazeKey === 'tenmoku') {
      prefix = '曜变天目';
    }

    // 2. Gold & Kintsugi modifier (ONLY if genuinely present!)
    if (hasGold) prefix += '描金';
    if (firingResult && firingResult.kintsugiRepaired) {
      const mLabel = firingResult.kintsugiMetal === 1 ? '银缮' : firingResult.kintsugiMetal === 2 ? '铜缮' : '金缮';
      prefix = mLabel + prefix;
    }

    // 3. Actual motif descriptor (NEVER hallucinates waves if you painted lotus!)
    let motifPart = '';
    const priority = ['lotus', 'plum', 'bamboo', 'cloud', 'wave', 'meander', 'band', 'brush'];
    for (const m of priority) {
      if (motifsUsed && motifsUsed.has(m)) {
        motifPart = MOTIF_NAMES[m];
        break;
      }
    }
    if (!hasAnyPaint) motifPart = '素面';

    return `${prefix}${motifPart}${shapeName || '瓷瓶'}`;
  }

  return {
    GLAZES,
    PIGMENTS,
    MOTIF_NAMES,
    GlazePainter,
    suggestVesselName,
  };
})();
