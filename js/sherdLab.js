// 《碎玉重生》 — True 3D Voronoi Ceramic Sherd Slicer & 5-Stage Archaeology Restoration Engine v5.0
// Slices real 3D double-walled ceramic vessels into curved outer+inner sherds WITH genuine bisque fracture cross-sections,
// adds foreign decoy fragments, and runs Cleaning -> Identification -> 3D Assembly Snapping -> Gap Filling -> Report!
window.CA = window.CA || {};

CA.SherdLab = (() => {
  const { clamp, lerp } = CA.Math;

  function seededRand(seed) {
    let s = Math.floor(Math.abs(seed || 0.518) * 2147483647) % 2147483647;
    if (s <= 0) s = 987654;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  // Slice any real VesselModel into N authentic curved 3D double-walled sherds WITH real bisque fracture edge faces!
  function buildSherdGeometries(vessel, numSherds = 8, seed = 0.518) {
    const rng = seededRand(seed);
    const nU = 48; // circumferential grid
    const nV = 24; // vertical grid
    const H = vessel.height;
    const yOff = vessel.getBaseYOffset ? vessel.getBaseYOffset() : 0;

    // Generate Voronoi seeds: cell 0 is always the intact base foot ring (anchor cradle!)
    const seeds = [{ u: 0.5, v: 0.04, isBase: true }];
    for (let k = 1; k < numSherds; k++) {
      const band = k <= Math.ceil((numSherds - 1) / 2) ? 0 : 1;
      const idxInBand = band === 0 ? k - 1 : k - 1 - Math.ceil((numSherds - 1) / 2);
      const bandCount = band === 0 ? Math.ceil((numSherds - 1) / 2) : Math.floor((numSherds - 1) / 2);
      const u = ((idxInBand + 0.25 + rng() * 0.5) / Math.max(1, bandCount)) % 1;
      const v = band === 0 ? (0.34 + rng() * 0.16) : (0.72 + rng() * 0.18);
      seeds.push({ u, v, isBase: false });
    }

    // Assign each (iv, iu) quad to a Voronoi cell (base band v < 0.16 always belongs to cell 0)
    const cellGrid = new Int16Array(nV * nU);
    for (let iv = 0; iv < nV; iv++) {
      const v = (iv + 0.5) / nV;
      for (let iu = 0; iu < nU; iu++) {
        const u = (iu + 0.5) / nU;
        if (v < 0.16) {
          cellGrid[iv * nU + iu] = 0;
          continue;
        }
        let bestK = 1, bestD = 1e9;
        for (let k = 1; k < seeds.length; k++) {
          let du = Math.abs(u - seeds[k].u);
          if (du > 0.5) du = 1 - du;
          const dv = v - seeds[k].v;
          // Organic jagged boundary perturbation
          const jag = 0.032 * Math.sin(u * Math.PI * 12 + k * 2.1) * Math.cos(v * Math.PI * 8);
          const d = Math.hypot(du * 1.45, dv) + jag;
          if (d < bestD) { bestD = d; bestK = k; }
        }
        cellGrid[iv * nU + iu] = bestK;
      }
    }

    // Helper: sample exact 3D outer & inner surface point at grid corner (iv, iu)
    function samplePair(iv, iu) {
      const v = iv / nV;
      const u = (iu % nU) / nU;
      const th = u * Math.PI * 2;
      const rOut = vessel.sampleSurfaceRadius ? vessel.sampleSurfaceRadius(u, v) : vessel.sampleRadius(v);
      const wall = vessel.sampleLocalThickness ? vessel.sampleLocalThickness(u, v) : vessel.sampleThickness(v);
      const rIn = Math.max(0.05, rOut - wall);
      const y = yOff + v * H;
      const ct = Math.cos(th), st = Math.sin(th);
      const vPrev = Math.max(0, v - 0.02), vNext = Math.min(1, v + 0.02);
      const dr = (vessel.sampleRadius(vNext) - vessel.sampleRadius(vPrev));
      const dy = (vNext - vPrev) * H;
      const len = Math.hypot(dr, dy) || 1;
      const nr = dy / len, ny = -dr / len;
      return {
        out: [rOut * ct, y, rOut * st],
        inn: [rIn * ct, y, rIn * st],
        nOut: [nr * ct, ny, nr * st],
        nIn: [-nr * ct, -ny, -nr * st],
        u, v, wallMm: wall * 100,
      };
    }

    function pushQuad(vList, iList, p0, p1, p2, p3, n0, n1, n2, n3, uv0, uv1, uv2, uv3, surf) {
      const base = vList.length / 11;
      const pts = [p0, p1, p2, p3];
      const ns = [n0, n1, n2, n3];
      const uvs = [uv0, uv1, uv2, uv3];
      for (let m = 0; m < 4; m++) {
        vList.push(pts[m][0], pts[m][1], pts[m][2], ns[m][0], ns[m][1], ns[m][2], uvs[m][0], uvs[m][1], surf[0], surf[1], surf[2]);
      }
      iList.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    function flatNorm(a, b, c) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      return [nx / l, ny / l, nz / l];
    }

    const sherds = [];
    for (let k = 0; k < seeds.length; k++) {
      const vList = [];
      const iList = [];
      let sumX = 0, sumY = 0, sumZ = 0, count = 0, wallSum = 0;
      let fractureEdgeCount = 0;

      for (let iv = 0; iv < nV; iv++) {
        for (let iu = 0; iu < nU; iu++) {
          if (cellGrid[iv * nU + iu] !== k) continue;
          const p00 = samplePair(iv, iu);
          const p10 = samplePair(iv + 1, iu);
          const p11 = samplePair(iv + 1, iu + 1);
          const p01 = samplePair(iv, iu + 1);
          const u1 = (iu + 1) / nU;

          // Outer curved glazed surface (foot=1 on lowest band)
          const footFlag = iv === 0 ? 0.9 : 0.0;
          pushQuad(vList, iList,
            p00.out, p10.out, p11.out, p01.out,
            p00.nOut, p10.nOut, p11.nOut, p01.nOut,
            [p00.u, p00.v], [p10.u, p10.v], [u1, p11.v], [u1, p01.v],
            [0.0, 0.0, footFlag]
          );

          // Inner curved glazed surface (isInner=1)
          pushQuad(vList, iList,
            p00.inn, p01.inn, p11.inn, p10.inn,
            p00.nIn, p01.nIn, p11.nIn, p10.nIn,
            [p00.u, p00.v], [u1, p01.v], [u1, p11.v], [p10.u, p10.v],
            [1.0, 0.45, 0.0]
          );

          // REAL FRACTURE CROSS-SECTION WALLS (foot=1.0 -> cream bisque ceramic clay fracture thickness!)
          const nbDown = iv > 0 ? cellGrid[(iv - 1) * nU + iu] : -1;
          const nbUp = iv < nV - 1 ? cellGrid[(iv + 1) * nU + iu] : -1;
          const nbLeft = cellGrid[iv * nU + ((iu - 1 + nU) % nU)];
          const nbRight = cellGrid[iv * nU + ((iu + 1) % nU)];

          const addFractureWall = (aOut, bOut, bIn, aIn) => {
            const fn = flatNorm(aOut, bOut, bIn);
            pushQuad(vList, iList, aOut, bOut, bIn, aIn, fn, fn, fn, fn, [0, 0], [0, 0], [0, 0], [0, 0], [0.0, 0.0, 1.0]);
            fractureEdgeCount++;
          };

          if (nbDown !== k) addFractureWall(p00.out, p01.out, p01.inn, p00.inn);
          if (nbUp !== k) addFractureWall(p11.out, p10.out, p10.inn, p11.inn);
          if (nbLeft !== k) addFractureWall(p10.out, p00.out, p00.inn, p10.inn);
          if (nbRight !== k) addFractureWall(p01.out, p11.out, p11.inn, p01.inn);

          sumX += p00.out[0]; sumY += p00.out[1]; sumZ += p00.out[2];
          wallSum += p00.wallMm;
          count++;
        }
      }

      if (!count) continue;
      const cx = sumX / count, cy = sumY / count, cz = sumZ / count;
      // Add flat ceramic base floor on shard 0
      if (k === 0) {
        const rFoot = vessel.radii[0];
        const baseV = vList.length / 11;
        vList.push(0, yOff + 0.02, 0, 0, 1, 0, 0.5, 0.02, 1.0, 1.0, 1.0);
        for (let iu = 0; iu <= nU; iu++) {
          const th = (iu / nU) * Math.PI * 2;
          vList.push(rFoot * 0.9 * Math.cos(th), yOff + 0.02, rFoot * 0.9 * Math.sin(th), 0, 1, 0, iu / nU, 0.02, 1.0, 1.0, 1.0);
        }
        for (let iu = 1; iu <= nU; iu++) iList.push(baseV, baseV + iu, baseV + iu + 1);
      }

      // Compute centroid-relative geometry too? Keep original vessel-space coordinates so exact assembly is identity (0,0,0) with ZERO drift,
      // and store centroid so table display centers each sherd cleanly!
      sherds.push({
        cellId: k,
        isBase: k === 0,
        vertices: new Float32Array(vList),
        indices: new Uint32Array(iList),
        indexCount: iList.length,
        centroid: [cx, cy, cz],
        avgWallMm: Number((wallSum / count).toFixed(1)),
        quadCount: count,
        fractureEdgeCount,
        bandLabel: k === 0 ? '圈足底胎' : cy < H * 0.52 ? '中下腹片' : '肩颈口沿片',
      });
    }
    return sherds;
  }

  class SherdWorkbench {
    constructor() {
      this.active = false;
      this.stage = 'clean'; // 'clean' | 'inspect' | 'assemble' | 'fill' | 'report'
      this.title = '明清青花缠枝莲赏瓶（出土残件）';
      this.glazeKey = 'white';
      this.glazeId = 0;
      this.sourceVessel = null;
      this.sourcePainter = null;
      this.sherds = [];
      this.selectedIdx = -1;
      this.missingIdx = -1;
      this.fillMode = 'bisque'; // 'bisque' | 'paint' | 'kintsugi' | 'gap'
      this.showBeforeCompare = false;
      this.archaeologistNote = '';
      this.dirty = true;
    }

    // Launch 《碎玉重生》 from ANY existing VesselModel + GlazePainter (including an 800-year-old heirloom from 百年窑记!)
    initFromVessel({ vessel, painter, glazeKey = 'white', title = '古窑出土青花赏瓶', seed = 0.518 }) {
      const rng = seededRand(seed);
      this.active = true;
      this.stage = 'clean';
      this.title = title;
      this.glazeKey = glazeKey;
      const gDef = CA.Glaze.GLAZES.find((g) => g.id === glazeKey) || CA.Glaze.GLAZES[1];
      this.glazeId = gDef.idx;
      this.sourceVessel = vessel;
      this.sourcePainter = painter;
      this.fillMode = 'bisque';
      this.showBeforeCompare = false;
      this.archaeologistNote = '';

      // 1. Slice target vessel into 8 real curved double-walled sherds
      const raw = buildSherdGeometries(vessel, 8, seed);
      // Mark 1 upper shard as "遗失残片" (for Stage 4 补缺!)
      const missingCell = raw.length >= 6 ? raw.length - 1 : -1;

      // 2. Build 2 foreign decoy sherds from a contrasting vessel (different glaze & thicker wall!)
      const decoyVessel = new CA.Geometry.VesselModel();
      decoyVessel.loadPreset(glazeKey === 'celadon' ? 'meiping' : 'teabowl', false);
      for (let i = 0; i < decoyVessel.n; i++) decoyVessel.thickness[i] = 0.125; // noticeably thicker bisque wall (12.5mm)
      const decoyRaw = buildSherdGeometries(decoyVessel, 6, seed + 0.31);
      const decoyGlazeKey = glazeKey === 'celadon' ? 'ge' : 'celadon';
      const decoyGlazeDef = CA.Glaze.GLAZES.find((g) => g.id === decoyGlazeKey) || CA.Glaze.GLAZES[2];

      this.sherds = [];
      const tableSlots = [
        [-2.55, 0.35, -0.75], [-1.75, 0.35, 0.95], [1.75, 0.35, 0.92], [2.55, 0.35, -0.68],
        [-2.75, 0.35, 0.55], [2.75, 0.35, 0.45], [-1.95, 0.35, -1.15], [1.95, 0.35, -1.10],
        [-0.95, 0.35, 1.38], [0.95, 0.35, 1.35],
      ];

      let slotCursor = 0;
      raw.forEach((sh, idx) => {
        const isMissing = idx === missingCell;
        const slot = sh.isBase ? [0, 0, 0] : (tableSlots[slotCursor++ % tableSlots.length]);
        this.sherds.push({
          ...sh,
          id: `sherd_${idx}`,
          label: sh.isBase ? '01 · 圈足底胎（基座）' : `${String(idx + 1).padStart(2, '0')} · ${sh.bandLabel}`,
          isDecoy: false,
          isMissing,
          glazeKey,
          glazeId: this.glazeId,
          mud: sh.isBase ? 0.65 : (isMissing ? 0.0 : 0.92),
          decision: sh.isBase ? 'keep' : 'pending', // 'pending' | 'keep' | 'reject'
          assembled: sh.isBase,
          misaligned: false,
          // Table scatter position & interactive assembly offset (0, 0, 0 = exact assembled match!)
          tablePos: slot,
          tableYaw: (rng() - 0.5) * 1.4,
          asmYawDeg: sh.isBase ? 0 : Math.round((rng() > 0.5 ? 1 : -1) * (35 + rng() * 55)),
          asmDy: sh.isBase ? 0 : Number(((rng() - 0.5) * 0.65).toFixed(2)),
          asmDr: sh.isBase ? 0 : Number((0.45 + rng() * 0.35).toFixed(2)),
        });
      });

      // Insert 2 foreign decoy shards into the excavation pool!
      for (let d = 0; d < 2; d++) {
        const dsh = decoyRaw[Math.min(decoyRaw.length - 1, d + 2)];
        if (!dsh) continue;
        const slot = tableSlots[slotCursor++ % tableSlots.length];
        this.sherds.push({
          ...dsh,
          id: `decoy_${d}`,
          label: `异窑残片 ${d === 0 ? '甲' : '乙'}（待鉴别）`,
          isBase: false,
          isDecoy: true,
          isMissing: false,
          glazeKey: decoyGlazeKey,
          glazeId: decoyGlazeDef.idx,
          mud: 0.94,
          decision: 'pending',
          assembled: false,
          misaligned: false,
          tablePos: slot,
          tableYaw: (rng() - 0.5) * 2.0,
          asmYawDeg: 45, asmDy: 0.3, asmDr: 0.6,
        });
      }

      this.missingIdx = this.sherds.findIndex((s) => s.isMissing);
      this.selectedIdx = this.sherds.findIndex((s) => !s.isBase && !s.isMissing);
      this.dirty = true;
      return this.getProgress();
    }

    scrubShard(idx, amt = 0.35) {
      const sh = this.sherds[idx];
      if (!sh || sh.isMissing) return false;
      const before = sh.mud;
      sh.mud = clamp(sh.mud - amt, 0, 1);
      return sh.mud < before;
    }

    scrubAllCleanStep(idx) {
      return this.scrubShard(idx, 0.52);
    }

    classifyShard(idx, decision) {
      const sh = this.sherds[idx];
      if (!sh || sh.isBase || sh.isMissing) return null;
      sh.decision = decision; // 'keep' | 'reject'
      const correct = (decision === 'reject' && sh.isDecoy) || (decision === 'keep' && !sh.isDecoy);
      return { sherd: sh, correct };
    }

    nudgeAssembly(idx, dYawDeg, dY, dR) {
      const sh = this.sherds[idx];
      if (!sh || sh.isBase || sh.isMissing || sh.isDecoy || sh.assembled) return null;
      sh.asmYawDeg = clamp(sh.asmYawDeg + dYawDeg, -180, 180);
      sh.asmDy = clamp(Number((sh.asmDy + dY).toFixed(2)), -1.0, 1.0);
      sh.asmDr = clamp(Number((sh.asmDr + dR).toFixed(2)), 0.0, 1.2);
      return this.checkAlignment(idx);
    }

    setAssemblyTransform(idx, yawDeg, dy, dr) {
      const sh = this.sherds[idx];
      if (!sh || sh.isBase || sh.isMissing || sh.isDecoy || sh.assembled) return null;
      sh.asmYawDeg = clamp(yawDeg, -180, 180);
      sh.asmDy = clamp(dy, -1.0, 1.0);
      sh.asmDr = clamp(dr, 0.0, 1.2);
      return this.checkAlignment(idx);
    }

    checkAlignment(idx) {
      const sh = this.sherds[idx];
      if (!sh) return { withinSnap: false, errNorm: 1 };
      let yawErr = Math.abs(((sh.asmYawDeg + 180) % 360 + 360) % 360 - 180);
      const yErr = Math.abs(sh.asmDy);
      const rErr = Math.abs(sh.asmDr);
      const withinSnap = yawErr <= 16 && yErr <= 0.16 && rErr <= 0.18;
      return { withinSnap, yawErr: Math.round(yawErr), yErr: Number(yErr.toFixed(2)), rErr: Number(rErr.toFixed(2)) };
    }

    commitAssembly(idx, force = false) {
      const sh = this.sherds[idx];
      if (!sh || sh.isBase || sh.isMissing || sh.isDecoy || sh.assembled) return null;
      const al = this.checkAlignment(idx);
      if (al.withinSnap) {
        sh.asmYawDeg = 0; sh.asmDy = 0; sh.asmDr = 0;
        sh.assembled = true;
        sh.misaligned = false;
        this._selectNextUnassembled();
        return { snapped: true, misaligned: false, sherd: sh };
      }
      if (force) {
        sh.assembled = true;
        sh.misaligned = true;
        this._selectNextUnassembled();
        return { snapped: false, misaligned: true, sherd: sh };
      }
      return { snapped: false, misaligned: false, al };
    }

    _selectNextUnassembled() {
      const next = this.sherds.findIndex((s) => !s.isBase && !s.isMissing && !s.isDecoy && !s.assembled);
      if (next >= 0) this.selectedIdx = next;
    }

    getProgress() {
      const visible = this.sherds.filter((s) => !s.isMissing);
      const cleaned = visible.filter((s) => s.mud <= 0.12).length;
      const cleanPct = visible.length ? Math.round((cleaned / visible.length) * 100) : 0;

      const decoys = this.sherds.filter((s) => s.isDecoy);
      const genuine = this.sherds.filter((s) => !s.isDecoy && !s.isMissing);
      const decoysRejected = decoys.filter((s) => s.decision === 'reject').length;
      const genuineKept = genuine.filter((s) => s.decision === 'keep').length;
      const sortTotal = decoys.length + Math.max(0, genuine.length - 1);
      const sortCorrect = decoysRejected + Math.max(0, genuineKept - 1);
      const sortPct = sortTotal ? Math.round((sortCorrect / sortTotal) * 100) : 100;

      const assembledCount = genuine.filter((s) => s.assembled).length;
      const misalignedCount = genuine.filter((s) => s.misaligned).length;
      const assemblePct = genuine.length ? Math.round((assembledCount / genuine.length) * 100) : 0;

      const totalGenuineQuads = this.sherds.filter((s) => !s.isDecoy).reduce((a, b) => a + b.quadCount, 0);
      const recoveredQuads = genuine.filter((s) => s.assembled).reduce((a, b) => a + b.quadCount, 0);
      const originalRetentionPct = totalGenuineQuads ? Math.round((recoveredQuads / totalGenuineQuads) * 100) : 0;
      const missingQuads = this.missingIdx >= 0 ? this.sherds[this.missingIdx].quadCount : 0;
      const fillRatioPct = (this.fillMode !== 'gap' && totalGenuineQuads) ? Math.round((missingQuads / totalGenuineQuads) * 100) : 0;

      const score = Math.max(0, Math.min(100, Math.round(
        cleanPct * 0.20 +
        sortPct * 0.25 +
        assemblePct * 0.45 +
        (this.fillMode !== 'gap' ? 10 : 6) -
        misalignedCount * 10
      )));

      return {
        totalExcavated: visible.length,
        genuineCount: genuine.length,
        decoyCount: decoys.length,
        cleaned, cleanPct,
        decoysRejected, sortPct,
        assembledCount, misalignedCount, assemblePct,
        originalRetentionPct,
        fillRatioPct,
        fillMode: this.fillMode,
        score,
      };
    }

    buildReport() {
      const p = this.getProgress();
      const fillLabels = {
        bisque: '曲面推演素胎补全',
        paint: '补绘青花纹样接续',
        kintsugi: '大漆 24K 金缮留残',
        gap: '保留原始考古缺损',
      };
      return {
        title: this.title,
        date: new Date().toLocaleDateString('zh-CN'),
        excavatedCount: p.totalExcavated,
        genuineCount: p.genuineCount,
        decoyRejected: `${p.decoysRejected}/${p.decoyCount}`,
        cleanPct: p.cleanPct,
        assemblePct: p.assemblePct,
        misalignedCount: p.misalignedCount,
        originalRetentionPct: p.originalRetentionPct,
        fillRatioPct: p.fillRatioPct,
        fillLabel: fillLabels[this.fillMode] || fillLabels.bisque,
        score: p.score,
        note: this.archaeologistNote || `本件文物出土时共清理 ${p.totalExcavated} 块残片，成功剔除 ${p.decoysRejected} 块异窑干扰片；原胎拼接留存率 ${p.originalRetentionPct}%，遗失缺口采用「${fillLabels[this.fillMode]}」处理。`,
      };
    }
  }

  return { buildSherdGeometries, SherdWorkbench };
})();
