// Functional Parametric Teapot Engineering Evaluator & Chinese Tea Room Pouring Physics v5.0
// Evaluates hollow spout geometry, lid fit clearance, handle attachment, 3D center-of-mass stability,
// and simulates real-time tilted free-surface tea pouring into a matching 3D Song teabowl!
window.CA = window.CA || {};

CA.Teapot = (() => {
  const { clamp, lerp, mat4RotateZ, mat4Translate, mat4Multiply, mat4TransformPoint, mat4TransformDir } = CA.Math;

  // Rigorous Functional Engineering Evaluation (catches inverted spouts, tiny lids, floating handles, tipping CoM!)
  function evaluateTeapotEngineering(vessel) {
    if (!vessel || vessel.attachment !== 'teapot') {
      return { isTeapot: false, passed: true, teapotScore: null, faults: [], metrics: null };
    }
    const pp = vessel.partParams || CA.Geometry.DEFAULT_PART_PARAMS;
    const tg = vessel.getTeapotGeometry();
    const capacityMl = vessel.computeInnerCapacityMl();
    const comEmpty = vessel.computeCenterOfMass(0);
    const comFull = vessel.computeCenterOfMass(Math.round(capacityMl * 0.72));
    const faults = [];

    // 1. Capacity Score (180..1800 mL ideal tea vessel range)
    let capacityScore = 95;
    if (capacityMl < 120) { capacityScore = 45; faults.push(`内腔容积过小（仅 ${capacityMl} mL）`); }
    else if (capacityMl < 180) capacityScore = 76;
    else if (capacityMl > 2200) capacityScore = 82;

    // 2. Pouring Performance (spout exit angle, spout tip elevation vs belly, bore diameter)
    let pourScore = 96;
    const spoutDownward = pp.spoutAngle < 0 || tg.exitAngleDeg < -4;
    const spoutBelowBelly = tg.tipPos[1] < vessel.getBaseYOffset() + vessel.height * 0.56;
    if (spoutDownward) {
      pourScore = 22;
      faults.push(`壶嘴倾角向下（${pp.spoutAngle}°），注水即提前倒灌滴漏`);
    } else if (spoutBelowBelly) {
      pourScore = 48;
      faults.push('壶嘴高度低于壶腹中线，无法满注茶汤');
    } else if (pp.spoutAngle > 50) {
      pourScore = 76;
    }
    if (tg.boreMm < 5.5) {
      pourScore = Math.min(pourScore, 58);
      faults.push(`壶嘴内径过细（${tg.boreMm} mm），水流受阻不畅`);
    } else if (tg.boreMm > 14.5) {
      pourScore = Math.min(pourScore, 74);
    }

    // 3. Clean Cutoff / Anti-Dribble Score (depends on upward tip geometry & bore sharpness)
    let cutoffScore = 94;
    if (spoutDownward) cutoffScore = 20;
    else if (tg.exitAngleDeg < 8) cutoffScore = 58;
    else if (tg.boreMm > 13.5) cutoffScore = 68;
    else if (pp.spoutCurve > 0.35 && pp.spoutAngle >= 18 && pp.spoutAngle <= 42) cutoffScore = 97;

    // 4. Stability & Structural Integrity (3D CoM vs support foot + detached/floating handle check!)
    let stabilityScore = Math.min(comEmpty.stabilityScore, comFull.stabilityScore);
    if (comFull.isTipping || comEmpty.isTipping) {
      stabilityScore = Math.min(stabilityScore, 30);
      faults.push(`重心偏出支撑足圈（偏移 ${comFull.lateralOffsetCm} cm / 足半径 ${comFull.supportRadiusCm} cm），静置易倾覆`);
    } else if (comFull.marginRatio > 0.45) {
      faults.push(`重心略偏（偏移 ${comFull.lateralOffsetCm} cm），握持手感失衡`);
    }
    if (tg.handleGapCm > 0.25) {
      stabilityScore = Math.min(stabilityScore, 24);
      faults.push(`壶柄悬空脱节（间隙 ${tg.handleGapCm} cm），结构断裂无法提壶`);
    }

    // 5. Lid Seal Clearance (catches tiny undersized lid falling in OR oversized overhanging lid!)
    let sealScore = 96;
    if (pp.lidFitScale < 0.88) {
      sealScore = 24;
      faults.push(`壶盖直径过小（比例 ${Math.round(pp.lidFitScale * 100)}%），倾倒时脱盖漏水`);
    } else if (pp.lidFitScale > 1.09) {
      sealScore = 44;
      faults.push(`壶盖过大（比例 ${Math.round(pp.lidFitScale * 100)}%），无法严密嵌合口沿`);
    } else if (pp.lidFitScale < 0.94 || pp.lidFitScale > 1.04) {
      sealScore = 78;
    }
    if (pp.lidLipDepth < 0.018) {
      sealScore = Math.min(sealScore, 64);
      faults.push('盖墙嵌合过浅，大角度倾壶易滑脱');
    }

    let teapotScore = Math.round(
      capacityScore * 0.14 +
      pourScore * 0.26 +
      cutoffScore * 0.18 +
      stabilityScore * 0.22 +
      sealScore * 0.20
    );

    const hasCriticalFault = spoutDownward || tg.handleGapCm > 0.25 || pp.lidFitScale < 0.88 || comFull.isTipping;
    if (hasCriticalFault) teapotScore = Math.min(teapotScore, 46);
    const passed = !hasCriticalFault && teapotScore >= 70;

    const summary = passed
      ? `容积 ${capacityMl} mL，出水流畅、断水利落、盖口密合且重心平稳，合乎实用佳壶法度。`
      : `器用结构存在显著缺陷：${faults.slice(0, 2).join('；')}。`;

    return {
      isTeapot: true,
      passed,
      hasCriticalFault,
      teapotScore,
      faults,
      metrics: {
        capacityMl,
        exitAngleDeg: tg.exitAngleDeg,
        spoutAngleSetting: pp.spoutAngle,
        boreMm: tg.boreMm,
        lidGapMm: tg.lidGapMm,
        lidFitPct: Math.round(pp.lidFitScale * 100),
        handleGapCm: tg.handleGapCm,
        comOffsetCm: comFull.lateralOffsetCm,
        supportRadiusCm: comFull.supportRadiusCm,
      },
      breakdown: { capacityScore, pourScore, cutoffScore, stabilityScore, sealScore },
      summary,
    };
  }

  // Real-Time Chinese Tea Room Pouring Physics Sandbox
  class TeapotPourSim {
    constructor(vessel) {
      this.vessel = vessel;
      this.eng = evaluateTeapotEngineering(vessel);
      this.capacityMl = Math.max(150, vessel.computeInnerCapacityMl());
      this.teaMl = Math.round(this.capacityMl * 0.72);
      this.cupCapacityMl = 240;
      this.cupMl = 0;
      this.spilledMl = 0;

      // Interactive Tea Room Controls
      this.lidOpen = false;
      this.lidLift = 0.0;       // 0 closed .. 1 lifted aside
      this.lidSlipped = false;
      this.tiltDeg = 0;         // 0 .. 85 deg clockwise around -Z (tilting +X spout down!)
      this.targetTiltDeg = 0;

      // Tea Room Layout Positions (World Units)
      this.potPos = [-1.05, 0.36, 0.0]; // Slightly lifted ready to pour when tilting
      this.cupPos = [1.28, 0.0, 0.0];
      this.cupRimY = 1.18;
      this.cupRimR = 0.86;

      // Live Fluid Telemetry
      this.flowRateMlS = 0;
      this.rimLeakMlS = 0;
      this.dribbleTimer = 0;
      this.pouredTotalMl = 0;
      this.dribbleDrops = 0;
      this.drops = []; // { x, y, z, vx, vy, vz, r, life, maxLife, isLeak }
      this.maxDrops = 160;
      this.statusNote = '拖动「倾壶角度」倒茶，或先揭盖注水测试壶嘴出水与断水表现';
    }

    refillTea() {
      this.teaMl = Math.round(this.capacityMl * 0.85);
      this.lidSlipped = false;
      this.statusNote = `已注满乌龙茶汤 ${this.teaMl} mL（总容积 ${this.capacityMl} mL）`;
    }

    emptyCup() {
      this.cupMl = 0;
      this.spilledMl = 0;
      this.dribbleDrops = 0;
      this.statusNote = '已清空茶盏，可再次试壶';
    }

    toggleLid() {
      this.lidOpen = !this.lidOpen;
      if (!this.lidOpen) this.lidSlipped = false;
      this.statusNote = this.lidOpen ? '已揭开壶盖，可注水查看内腔液面' : '已盖合壶盖，可倾斜试倒茶汤';
    }

    setTilt(deg) {
      this.targetTiltDeg = clamp(deg, 0, 86);
    }

    // Transform matrix for the tilted teapot in the Tea Room
    getPotModelMatrix() {
      const liftY = lerp(0.0, 1.05, clamp(this.tiltDeg / 26, 0, 1));
      const pivotY = this.vessel.height * 0.45;
      // Rotate clockwise around Z (-rad) so +X spout tips downward toward the cup at +X!
      const rad = -(this.tiltDeg * Math.PI) / 180;
      const toPivot = mat4Translate(0, -pivotY, 0);
      const rotZ = mat4RotateZ(rad);
      const fromPivot = mat4Translate(this.potPos[0], liftY + pivotY, this.potPos[2]);
      return mat4Multiply(fromPivot, mat4Multiply(rotZ, toPivot));
    }

    getLidModelMatrix(potMat) {
      const pp = this.vessel.partParams || CA.Geometry.DEFAULT_PART_PARAMS;
      if (this.lidLift > 0.01) {
        // Smoothly lifts off the rim and rests on the tea tray beside the pot!
        const t = this.lidLift;
        const x = lerp(this.potPos[0], -2.65, t);
        const y = lerp(0.0, -(this.vessel.height - 0.02), t) + Math.sin(t * Math.PI) * 0.95;
        return mat4Translate(x, y, 0.35 * t);
      }
      if (this.lidSlipped) {
        // Undersized lid visibly tips/slips inside/off the rim!
        const slipRot = mat4RotateZ(-0.42);
        return mat4Multiply(potMat, mat4Multiply(mat4Translate(0.14, -0.08, 0), slipRot));
      }
      // Subtle drop inside rim if undersized even while closed
      const dropY = pp.lidFitScale < 0.88 ? -0.055 : 0;
      return mat4Multiply(potMat, mat4Translate(0, dropY, 0));
    }

    step(dt) {
      this.eng = evaluateTeapotEngineering(this.vessel);
      this.tiltDeg = lerp(this.tiltDeg, this.targetTiltDeg, clamp(dt * 8, 0, 1));
      this.lidLift = lerp(this.lidLift, this.lidOpen ? 1.0 : 0.0, clamp(dt * 7, 0, 1));

      const pp = this.vessel.partParams || CA.Geometry.DEFAULT_PART_PARAMS;
      const tg = this.vessel.getTeapotGeometry();
      const potMat = this.getPotModelMatrix();
      const tipWorld = mat4TransformPoint(potMat, tg.tipPos);
      const dirWorld = mat4TransformDir(potMat, tg.exitDir);
      const dLen = Math.hypot(dirWorld[0], dirWorld[1], dirWorld[2]) || 1;
      dirWorld[0] /= dLen; dirWorld[1] /= dLen; dirWorld[2] /= dLen;

      // Approximate tilted free-surface elevation inside the vessel cavity
      const fillFrac = clamp(this.teaMl / Math.max(1, this.capacityMl), 0, 1);
      const tiltRad = (this.tiltDeg * Math.PI) / 180;
      const localFluidTop = [
        Math.sin(tiltRad) * this.vessel.getMaxRadius() * 0.55,
        this.vessel.getBaseYOffset() + this.vessel.height * (0.12 + fillFrac * 0.82),
        0,
      ];
      const fluidWorld = mat4TransformPoint(potMat, localFluidTop);

      // Compute head pressure above spout tip!
      // Downward spout (spoutAngle < 0) lowers tipWorld[1] below fluidWorld[1] EVEN AT 0° tilt -> premature leak!
      const head = fluidWorld[1] - tipWorld[1];
      const wasFlowing = this.flowRateMlS > 6;
      this.flowRateMlS = 0;
      this.rimLeakMlS = 0;

      if (this.teaMl > 0.5 && head > 0.015) {
        // Torricelli flow rate proportional to bore area * sqrt(head)
        const boreAreaFactor = Math.pow(tg.boreMm / 9.0, 1.75);
        const rawFlow = 92 * boreAreaFactor * Math.sqrt(clamp(head, 0, 2.2));
        this.flowRateMlS = Math.min(rawFlow, this.teaMl / Math.max(0.05, dt));
        const dVol = this.flowRateMlS * dt;
        this.teaMl = Math.max(0, this.teaMl - dVol);
        this.pouredTotalMl += dVol;

        // Emit continuous amber tea stream particles from true transformed spout tip!
        const emitCount = Math.max(1, Math.min(5, Math.ceil(this.flowRateMlS / 26)));
        const speed = clamp(1.25 + Math.sqrt(head) * 2.15 * (9.0 / Math.max(5, tg.boreMm)), 0.8, 4.4);
        const scatter = (pp.spoutAngle < 0 || tg.boreMm > 14) ? 0.42 : 0.07;

        for (let i = 0; i < emitCount; i++) {
          if (this.drops.length < this.maxDrops) {
            this.drops.push({
              x: tipWorld[0] + (Math.random() - 0.5) * 0.02,
              y: tipWorld[1] + (Math.random() - 0.5) * 0.02,
              z: tipWorld[2] + (Math.random() - 0.5) * 0.02,
              vx: dirWorld[0] * speed + (Math.random() - 0.5) * scatter,
              vy: dirWorld[1] * speed + (Math.random() - 0.5) * scatter * 0.5,
              vz: (Math.random() - 0.5) * scatter * 0.5,
              r: 0.036 + clamp(tg.boreMm / 260, 0.01, 0.055),
              volMl: dVol / emitCount,
              life: 0, maxLife: 1.4, isLeak: pp.spoutAngle < 0 && this.tiltDeg < 12,
            });
          }
        }
      } else if (wasFlowing && this.eng.breakdown.cutoffScore < 72) {
        // Poor spout geometry dribbles messy drops after tilting back up!
        this.dribbleTimer = 0.55;
      }

      if (this.dribbleTimer > 0 && this.teaMl > 0) {
        this.dribbleTimer -= dt;
        if (Math.random() < dt * 9) {
          this.dribbleDrops++;
          this.spilledMl += 1.2;
          if (this.drops.length < this.maxDrops) {
            this.drops.push({
              x: tipWorld[0], y: tipWorld[1] - 0.03, z: 0,
              vx: 0.12, vy: -0.4, vz: 0, r: 0.034, volMl: 1.2, life: 0, maxLife: 0.9, isLeak: true,
            });
          }
        }
      }

      // Check lid slippage & rim leak if lid is open OR undersized/ill-fitting during high tilt!
      const badLid = this.lidOpen || pp.lidFitScale < 0.88 || pp.lidFitScale > 1.09 || pp.lidLipDepth < 0.018;
      if (this.teaMl > 1 && badLid && this.tiltDeg > (this.lidOpen ? 26 : 36)) {
        if (!this.lidOpen && pp.lidFitScale < 0.88) this.lidSlipped = true;
        const rimWorld = mat4TransformPoint(potMat, [tg.rimR * 0.95, this.vessel.getBaseYOffset() + this.vessel.height, 0]);
        this.rimLeakMlS = (this.tiltDeg - 24) * 1.4;
        const leakVol = Math.min(this.teaMl, this.rimLeakMlS * dt);
        this.teaMl = Math.max(0, this.teaMl - leakVol);
        this.spilledMl += leakVol;
        if (Math.random() < 0.55 && this.drops.length < this.maxDrops) {
          this.drops.push({
            x: rimWorld[0], y: rimWorld[1], z: (Math.random() - 0.5) * 0.18,
            vx: 0.45 + Math.random() * 0.3, vy: -0.6, vz: (Math.random() - 0.5) * 0.25,
            r: 0.038, volMl: leakVol, life: 0, maxLife: 1.0, isLeak: true,
          });
        }
      }

      // Advance parabolic tea particles & check cup capture vs tray spill!
      const cupSurfaceY = 0.18 + (this.cupMl / this.cupCapacityMl) * (this.cupRimY - 0.28);
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        d.vy -= 9.2 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        d.life += dt;

        const distCupXZ = Math.hypot(d.x - this.cupPos[0], d.z - this.cupPos[2]);
        if (d.y <= cupSurfaceY && d.y >= 0.08 && distCupXZ < this.cupRimR * 0.88 && !d.isLeak) {
          if (this.cupMl < this.cupCapacityMl) {
            this.cupMl = Math.min(this.cupCapacityMl, this.cupMl + d.volMl);
          } else {
            this.spilledMl += d.volMl;
          }
          this.drops.splice(i, 1);
          continue;
        }
        if (d.y <= 0.02 || d.life >= d.maxLife) {
          if (d.y <= 0.02 && !d.isLeak) this.spilledMl += d.volMl;
          this.drops.splice(i, 1);
        }
      }

      // Live status feedback
      if (this.lidSlipped) {
        this.statusNote = '警告：壶盖过小已滑脱，茶汤正从口沿溢漏！';
      } else if (pp.spoutAngle < 0 && this.flowRateMlS > 1 && this.tiltDeg < 12) {
        this.statusNote = '缺陷暴露：壶嘴倾角向下，未倾壶茶汤已自行倒灌滴漏！';
      } else if (this.flowRateMlS > 4) {
        this.statusNote = `正在倾壶出汤：流速 ${Math.round(this.flowRateMlS)} mL/s · 茶盏 ${Math.round(this.cupMl)}/${this.cupCapacityMl} mL`;
      } else if (this.teaMl <= 1) {
        this.statusNote = `壶内茶汤已倾尽（入盏 ${Math.round(this.cupMl)} mL · 洒漏 ${Math.round(this.spilledMl)} mL）`;
      }
    }
  }

  // Build horizontal circular tea surface mesh inside the Song teabowl
  function buildCupLiquidMesh(cupX, fillFrac, cupVessel) {
    const f = clamp(fillFrac, 0, 1);
    const yNorm = lerp(0.14, 0.84, f);
    const y = yNorm * cupVessel.height;
    const r = Math.max(0.15, cupVessel.sampleRadius(yNorm) - cupVessel.sampleThickness(yNorm) - 0.01);
    const segs = 32;
    const vList = [];
    const iList = [];
    // Center vertex (11 floats matching ceramic VAO stride!)
    vList.push(cupX, y, 0, 0, 1, 0, 0.5, 0.5, 0, 0, 0);
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      vList.push(cupX + Math.cos(th) * r, y, Math.sin(th) * r, 0, 1, 0, 0.5 + 0.5 * Math.cos(th), 0.5 + 0.5 * Math.sin(th), 0, 0, 0);
    }
    for (let i = 1; i <= segs; i++) iList.push(0, i, i + 1);
    return { vertices: new Float32Array(vList), indices: new Uint32Array(iList), indexCount: iList.length };
  }

  return { evaluateTeapotEngineering, TeapotPourSim, buildCupLiquidMesh };
})();
