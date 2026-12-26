// WebGL2 Real-Time 3D Engine v5.0 — All 5 Interactive 3D Modes:
// 1. Workshop (Lathe + Local Asymmetric Pinch/Relief + Calligraphic Brush + 4-Stage Kintsugi + 800-Year Patina)
// 2. Chinese Tea Room Pouring Sandbox (Parametric Teapot + Hollow Spout + Tilting Free-Surface Tea Stream + Song Teabowl)
// 3. 《碎玉重生》 3D Sherd Excavation Workbench (Curved Double-Walled Voronoi Sherds + Mud Scrubbing + 3D Snap Assembly)
// 4. 「窑火实验室」 4-Way Synchronized Comparative Firing Bench
// 5. Private 3D Museum with First-Person WASD Roaming + 2.8× Optical Glaze Loupe + Zero-Leak GPU Resource Management
window.CA = window.CA || {};

CA.Engine = (() => {
  const {
    clamp, lerp, smoothstep,
    mat4Identity, mat4Perspective, mat4LookAt, mat4Multiply,
    mat4RotateX, mat4RotateY, mat4RotateZ, mat4Translate, mat4Scale, mat4Invert,
    mat4TransformPoint, unprojectRay, intersectVessel, intersectSculptPlane, intersectSphere,
  } = CA.Math;

  const LIGHT_BACKDROPS = {
    museum:  { id: 0, top: [0.060, 0.068, 0.082], center: [0.140, 0.155, 0.178], bottom: [0.042, 0.048, 0.056] },
    palace:  { id: 1, top: [0.155, 0.105, 0.082], center: [0.295, 0.205, 0.150], bottom: [0.095, 0.065, 0.050] },
    morning: { id: 2, top: [0.76, 0.74, 0.69],    center: [0.86, 0.84, 0.79],    bottom: [0.70, 0.68, 0.63] },
    kiln:    { id: 3, top: [0.075, 0.048, 0.048], center: [0.215, 0.100, 0.062], bottom: [0.052, 0.030, 0.024] },
  };

  const ZERO_PATINA = [0, 0, 0, 0];
  const ZERO_TINT = [0, 0, 0, 0];
  const ZERO_CURSOR = [0, 0, 0, 0];
  const EMPTY_NODES = new Float32Array(9);

  class AtelierEngine {
    constructor(canvas, vessel, painter, kintsugi, callbacks = {}) {
      this.canvas = canvas;
      this.vessel = vessel;
      this.painter = painter;
      this.kintsugi = kintsugi;
      this.cb = callbacks;

      const gl = canvas.getContext('webgl2', {
        antialias: true,
        alpha: false,
        stencil: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      if (!gl) throw new Error('WebGL2 is required for Celadon Atelier.');
      this.gl = gl;

      // View Mode & GPU Resource Leak Telemetry
      this.viewMode = 'workshop'; // 'workshop' | 'tearoom' | 'sherdlab' | 'kilnlab' | 'showroom'
      this.gpuStats = { activeTempVaos: 0, activeTempTextures: 0, modeSwitches: 0 };

      // Scene & Craft State
      this.stage = 'sculpt';
      this.stageVal = 0;
      this.galleryBlend = 0;
      this.hasFired = false;
      this.firedProgress = 0;
      this.kilnHeat = 0;
      this.firingActive = false;
      this.kilnSession = null;
      this.lastCrackleTime = 0;

      // Technical Firing Mode
      this.manualFire = true;
      this.lastBellowsPuff = 0;

      // Visual, Manual Kintsugi, Cutaway & 800-Year Chronicle Patina State
      this.cutaway = false;
      this.crackLevel = 0.0;
      this.kintsugiMode = false;
      this.agePatina = [0, 0, 0, 0];
      this.paintCursor = [0, 0, 0.04, 0];
      this._lastKintsugiEvalTime = 0;

      // Mode-Specific GPU Bundles (explicitly allocated & freed on exit!)
      this.showroomEntries = [];
      this.selectedShowroomIdx = -1;
      this.teaRoom = null;
      this.sherdLab = null;
      this.kilnLab = null;
      this.labAngle = 0;
      this._savedCamState = null;

      // First-Person Museum Roaming (WASD + Mobile Touch D-Pad)
      this.fpsMode = false;
      this.fpsPos = [0, 1.55, 6.2];
      this.fpsYaw = 0.0;
      this.fpsPitch = -0.05;
      this.keysDown = {};
      this.touchMove = { fwd: false, back: false, left: false, right: false };

      // Multi-Touch Gesture State (Pinch-to-Zoom & Two-Finger Orbit)
      this.activePointers = new Map();
      this._pinchDist = 0;
      this._pinchMid = null;
      this.touchOrbitLock = false;
      this.sculptFeedback = null;
      this._sculptStartHit = null;
      this._paintStartSnapPushed = false;
      this.paintStampScale = 1.0;
      this.firingSpeed = 1.0;
      this._pointerDownTime = 0;
      this._sculptStartSnapPushed = false;
      this._pausedHidden = false;

      // 2.8× Optical Glaze & Kintsugi Loupe
      this.loupeEnabled = false;
      this.loupeCanvas = document.getElementById('loupeCanvas');
      this._loupePointer = null;

      // Real Glaze & Kiln Chemistry Uniforms
      this.glazeId = -1;
      this.glazeThick = 0.85;
      this.vitrification = 0.92;
      this.atmoShift = -0.75;
      this.glazeFlow = 0.0;
      this.crackle = 0.0;
      this.kilnSeed = 0.42;

      this.lightKey = 'morning';
      this.showGhost = true;
      this.ghostPreset = 'teabowl';
      this.commissionMatch = 0;

      // Wheel & Motion
      this.wheelAngle = 0;
      this.wheelRpm = 58;
      this.glazeSpinning = true;
      this.galleryAutoRotate = true;
      this.time = 0;
      this.tapRipple = 0;

      // Camera
      this.camYaw = 0.36;
      this.camPitch = 0.25;
      this.camDist = 5.4;
      this.camTargetY = 1.05;
      this.camTargetX = 0.0;
      this.targetYaw = 0.36;
      this.targetPitch = 0.25;
      this.targetDist = 5.4;
      this.targetLookX = 0.0;

      // Tool Settings (including v5.0 Calligraphic Ink Moisture & Density)
      this.sculptTool = 'shape';
      this.sculptBrushSigma = 0.18;
      this.sculptStrength = 0.65;
      this.paintMode = 'brush';
      this.paintSize = 20;
      this.paintSym = 4;
      this.paintMoisture = 0.48;
      this.paintDensity = 0.85;
      this.paintPigment = CA.Glaze.PIGMENTS[0];
      this.paintStamp = 'lotus';

      // Pointer State
      this.pointerMode = null;
      this.pointerStart = { x: 0, y: 0 };
      this.pointerMoved = false;
      this.lastPointer = { x: 0, y: 0 };
      this.lastSculptHit = null;
      this.asymAnchorUV = null;
      this.lastPaintUV = null;
      this._lastPaintMoveTime = 0;
      this._lastTeaUiTick = 0;
      this.hoverY = -1;
      this.sculptPressure = 0;
      this.lastBrushSound = 0;
      this.recording = false;

      // GPU Particles
      this.maxParticles = 320;
      this.particles = [];
      this.particleData = new Float32Array(this.maxParticles * 8);

      this._initGL();
      this._initEvents();
      this.resize();
      this._seedAmbientDust();

      this._lastFrame = performance.now();
      this._raf = requestAnimationFrame((now) => this._loop(now));
    }

    get showroomMode() {
      return this.viewMode === 'showroom';
    }

    _initGL() {
      const gl = this.gl;
      const S = CA.Shaders;

      this.progBackdrop = S.createProgram(gl, S.BACKDROP_VS, S.BACKDROP_FS);
      this.progCeramic = S.createProgram(gl, S.CERAMIC_VS, S.CERAMIC_FS);
      this.progStage = S.createProgram(gl, S.STAGE_VS, S.STAGE_FS);
      this.progGhost = S.createProgram(gl, S.GHOST_VS, S.GHOST_FS);
      this.progParticle = S.createProgram(gl, S.PARTICLE_VS, S.PARTICLE_FS);

      // 1. Backdrop
      this.backdropVao = gl.createVertexArray();
      gl.bindVertexArray(this.backdropVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      // 2. Main Vessel VAO
      this.vesselVao = gl.createVertexArray();
      gl.bindVertexArray(this.vesselVao);
      this.vesselVbo = gl.createBuffer();
      this.vesselIbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vesselVbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.vesselIbo);
      const stride = 11 * 4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 32);
      this.rebuildVesselMesh(true);

      // 3. Single Stage / Wheel VAO
      const st = CA.Geometry.buildStageMesh();
      this.stageIndexCount = st.indexCount;
      this.stageTopIndexCount = st.topIndexCount;
      this.stageVao = gl.createVertexArray();
      gl.bindVertexArray(this.stageVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, st.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, st.indices, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);

      // 3b. Wide Bench / Museum Long Plinth VAO (shared across Museum, Tea Room, Sherd Lab, Kiln Lab!)
      const sr = CA.Geometry.buildShowroomPlinthMesh();
      this.showroomPlinthIndexCount = sr.indexCount;
      this.showroomPlinthTopIndexCount = sr.topIndexCount;
      this.showroomPlinthVao = gl.createVertexArray();
      gl.bindVertexArray(this.showroomPlinthVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, sr.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sr.indices, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);

      // 4. Ghost Silhouette VAO
      this.ghostVao = gl.createVertexArray();
      gl.bindVertexArray(this.ghostVao);
      this.ghostVbo = gl.createBuffer();
      this.ghostIbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ghostVbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ghostIbo);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      this.setGhostPreset(this.ghostPreset);

      // 5. Particles VAO
      this.particleVao = gl.createVertexArray();
      gl.bindVertexArray(this.particleVao);
      this.particleVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.particleVbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.particleData.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
      gl.bindVertexArray(null);

      // 6. Core Dynamic Textures + Shared Blank 1x1 Texture
      this.texPaint = this._createDynamicTexture(false);
      this.texGold = this._createDynamicTexture(false);
      this.texCrack = this._createDynamicTexture(false);
      this.texKintsugi = this._createDynamicTexture(false);
      this.texBlank = this._createDynamicTexture(false);
      this._uploadPaintTextures();
      this._uploadKintsugiTextures();

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
    }

    _createDynamicTexture(trackTemp = true) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      if (trackTemp) this.gpuStats.activeTempTextures++;
      return tex;
    }

    _deleteTempTex(tex) {
      if (!tex || tex === this.texBlank || tex === this.texPaint || tex === this.texGold || tex === this.texCrack || tex === this.texKintsugi) return;
      this.gl.deleteTexture(tex);
      this.gpuStats.activeTempTextures = Math.max(0, this.gpuStats.activeTempTextures - 1);
    }

    _uploadTempMesh(mesh, usage = null) {
      const gl = this.gl;
      const u = usage || gl.STATIC_DRAW;
      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      const ibo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, u);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, u);
      const stride = 11 * 4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 32);
      gl.bindVertexArray(null);
      this.gpuStats.activeTempVaos++;
      return { vao, vbo, ibo, indexCount: mesh.indexCount };
    }

    _deleteTempMesh(m) {
      if (!m) return;
      const gl = this.gl;
      if (m.vao) gl.deleteVertexArray(m.vao);
      if (m.vbo) gl.deleteBuffer(m.vbo);
      if (m.ibo) gl.deleteBuffer(m.ibo);
      this.gpuStats.activeTempVaos = Math.max(0, this.gpuStats.activeTempVaos - 1);
    }

    _uploadCanvasToTexture(tex, canvasEl) {
      const gl = this.gl;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvasEl);
    }

    _loadDataUrlIntoTexture(tex, url) {
      return new Promise((resolve) => {
        if (!url) return resolve();
        const img = new Image();
        img.onload = () => {
          const gl = this.gl;
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = url;
      });
    }

    _uploadPaintTextures() {
      this._uploadCanvasToTexture(this.texPaint, this.painter.paintCanvas);
      this._uploadCanvasToTexture(this.texGold, this.painter.goldCanvas);
      this.painter.dirty = false;
    }

    _uploadKintsugiTextures() {
      if (!this.kintsugi) return;
      this._uploadCanvasToTexture(this.texCrack, this.kintsugi.crackCanvas);
      this._uploadCanvasToTexture(this.texKintsugi, this.kintsugi.workCanvas);
      this.kintsugi.dirty = false;
    }

    rebuildVesselMesh(silent = false) {
      const gl = this.gl;
      const data = this.vessel.buildMeshData();
      this.vesselIndexCount = data.indexCount;
      gl.bindVertexArray(this.vesselVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vesselVbo);
      gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.vesselIbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.DYNAMIC_DRAW);
      gl.bindVertexArray(null);
      if (!silent && this.cb.onVesselChanged) this.cb.onVesselChanged();
    }

    setGhostPreset(presetKey, sherdBands = null, yOffset = 0.0) {
      this.ghostPreset = presetKey;
      const gl = this.gl;
      const gm = CA.Geometry.buildGhostMesh(presetKey, sherdBands, yOffset);
      this.ghostIndexCount = gm.indexCount;
      gl.bindVertexArray(this.ghostVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ghostVbo);
      gl.bufferData(gl.ARRAY_BUFFER, gm.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ghostIbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gm.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    }

    setCutaway(enabled) {
      this.cutaway = !!enabled;
    }

    setAgePatina(patinaObj) {
      if (!patinaObj) {
        this.agePatina = [0, 0, 0, 0];
      } else {
        this.agePatina = [
          patinaObj.teaStain || 0,
          patinaObj.glossWear || 0,
          patinaObj.crackleStain || 0,
          patinaObj.earthPatina || 0,
        ];
      }
    }

    setLoupe(enabled) {
      this.loupeEnabled = !!enabled;
      if (!this.loupeCanvas) this.loupeCanvas = document.getElementById('loupeCanvas');
      if (this.loupeCanvas) {
        this.loupeCanvas.classList.toggle('hidden', !this.loupeEnabled);
      }
    }

    setFpsMode(enabled) {
      this.fpsMode = !!enabled && this.viewMode === 'showroom';
      this.touchMove = { fwd: false, back: false, left: false, right: false };
      if (this.fpsMode) {
        this.fpsPos = [this.camTargetX, 1.55, 6.2];
        this.fpsYaw = 0.0;
        this.fpsPitch = -0.06;
      }
    }

    setTouchMove(dir, active) {
      if (dir in this.touchMove) this.touchMove[dir] = !!active;
    }

    haptic(pattern = 12) {
      try { if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(pattern); } catch (_) {}
    }

    setBellows(pressed) {
      const p = !!pressed;
      if (this.kilnSession) {
        const was = this.kilnSession.bellowsPressed;
        this.kilnSession.setBellows(p);
        if (p && !was && this.firingActive && this.manualFire) {
          const now = performance.now();
          if (now - this.lastBellowsPuff > 160) {
            this.lastBellowsPuff = now;
            CA.Audio.playBellowsPuff();
            for (let i = 0; i < 10; i++) this._spawnKilnEmber();
          }
        }
      }
    }

    setKilnAtmo(atmo) {
      if (this.kilnSession) this.kilnSession.setAtmo(atmo);
    }

    setKilnCooling(cool) {
      if (this.kilnSession) this.kilnSession.setCooling(cool);
    }

    _idealCamDist(scale = 1.0) {
      const totalH = this.vessel.height + this.vessel.getBaseYOffset();
      const hDist = totalH * 2.15 + 0.72;
      const attExtra = this.vessel.attachment === 'teapot' ? 0.52 : this.vessel.attachment !== 'none' ? 0.25 : 0;
      const wDist = (this.vessel.getMaxRadius() + attExtra) * 4.4;
      return clamp(Math.max(4.9, hDist, wDist) * scale, 4.2, 7.9);
    }

    frameVessel() {
      this.targetDist = this._idealCamDist(1.0);
    }

    focusOnCrack() {
      if (!this.kintsugi || !this.kintsugi.hasCrack || !this.kintsugi.nodes.length) return;
      const mid = this.kintsugi.nodes[1] || this.kintsugi.nodes[0];
      const th = mid.u * Math.PI * 2;
      this.targetYaw = Math.PI * 0.5 - th + this.wheelAngle;
      this.targetPitch = 0.18;
      this.targetDist = this._idealCamDist(0.84);
    }

    setKintsugiMode(enabled) {
      this.kintsugiMode = !!enabled && !!(this.kintsugi && this.kintsugi.hasCrack);
      if (this.kintsugi) this.kintsugi.active = this.kintsugiMode;
      this.paintCursor[3] = 0;
      if (this.kintsugiMode) {
        this.galleryAutoRotate = false;
        this.cutaway = false;
        this.focusOnCrack();
      }
    }

    applyFiringResult(res) {
      if (!res) {
        this.hasFired = false;
        this.firedProgress = 0;
        this.vitrification = 0.0;
        this.glazeFlow = 0.0;
        this.crackle = 0.0;
        this.crackLevel = 0.0;
        this.kintsugiMode = false;
        if (this.kintsugi) this.kintsugi.clear();
        return;
      }
      this.hasFired = true;
      this.firedProgress = 1.0;
      this.vitrification = res.vitrification ?? 1.0;
      this.atmoShift = res.atmoShift ?? -0.6;
      this.glazeFlow = res.flowAmount ?? 0.0;
      this.crackle = res.crackleDensity ?? 0.0;
      this.kilnSeed = res.kilnSeed ?? 0.42;
      this.crackLevel = res.cracked ? 1.0 : 0.0;
      if (res.cracked && this.kintsugi && !this.kintsugi.hasCrack) {
        this.kintsugi.generateCrack(res.crackSeed || res.kilnSeed || 0.42);
      } else if (!res.cracked && this.kintsugi) {
        this.kintsugi.clear();
      }
    }

    // === UNIFIED ZERO-LEAK SPECIAL MODE CLEANUP ===
    _saveCamIfWorkshop() {
      if (this.viewMode === 'workshop') {
        this._savedCamState = {
          yaw: this.targetYaw, pitch: this.targetPitch, dist: this.targetDist, lookX: this.targetLookX,
        };
      }
    }

    _restoreCamToWorkshop() {
      if (this._savedCamState) {
        this.targetYaw = this._savedCamState.yaw;
        this.targetPitch = this._savedCamState.pitch;
        this.targetDist = this._savedCamState.dist;
        this.targetLookX = this._savedCamState.lookX;
      } else {
        this.targetLookX = 0;
        this.frameVessel();
      }
    }

    _clearShowroomResources() {
      for (const e of this.showroomEntries) {
        this._deleteTempMesh(e.meshGpu);
        this._deleteTempTex(e.texPaint);
        this._deleteTempTex(e.texGold);
        this._deleteTempTex(e.texCrack);
        this._deleteTempTex(e.texKintsugi);
      }
      this.showroomEntries = [];
      this.selectedShowroomIdx = -1;
      this.fpsMode = false;
    }

    _clearTeaRoomResources() {
      if (!this.teaRoom) return;
      this._deleteTempMesh(this.teaRoom.bodyGpu);
      this._deleteTempMesh(this.teaRoom.lidGpu);
      this._deleteTempMesh(this.teaRoom.cupGpu);
      this._deleteTempMesh(this.teaRoom.liquidGpu);
      this.teaRoom = null;
    }

    _clearSherdLabResources() {
      if (!this.sherdLab) return;
      for (const m of this.sherdLab.sherdMeshes) this._deleteTempMesh(m);
      this._deleteTempTex(this.sherdLab.texPaint);
      this._deleteTempTex(this.sherdLab.texGold);
      this.sherdLab = null;
    }

    _clearKilnLabResources() {
      if (!this.kilnLab) return;
      for (const en of this.kilnLab.entries) {
        this._deleteTempMesh(en.meshGpu);
        this._deleteTempTex(en.texCrack);
      }
      this.kilnLab = null;
    }

    exitSpecialModes(restoreCam = true) {
      if (this.viewMode === 'workshop') return;
      this._clearShowroomResources();
      this._clearTeaRoomResources();
      this._clearSherdLabResources();
      this._clearKilnLabResources();
      this.viewMode = 'workshop';
      this.gpuStats.modeSwitches++;
      this.pointerMode = null;
      if (restoreCam) this._restoreCamToWorkshop();
    }

    // === MODE 2: CHINESE TEA ROOM POURING SANDBOX («茶室试壶») ===
    enterTeaRoom(teaSim, cupVessel, cupGlazeId = 1) {
      this._saveCamIfWorkshop();
      this.exitSpecialModes(false);
      this.viewMode = 'tearoom';
      this.gpuStats.modeSwitches++;
      this.kintsugiMode = false;
      this.cutaway = false;
      this.hoverY = -1;
      this.paintCursor[3] = 0;

      const bodyGpu = this._uploadTempMesh(this.vessel.buildMeshData({ includeLid: false }));
      const lidMesh = this.vessel.buildLidMeshData();
      const lidGpu = lidMesh ? this._uploadTempMesh(lidMesh) : null;
      const cupGpu = this._uploadTempMesh(cupVessel.buildMeshData());
      const liqMesh = CA.Teapot.buildCupLiquidMesh(teaSim.cupPos[0], 0.02, cupVessel);
      const liquidGpu = this._uploadTempMesh(liqMesh, this.gl.DYNAMIC_DRAW);

      this.teaRoom = {
        sim: teaSim,
        cupVessel,
        cupGlazeId,
        bodyGpu,
        lidGpu,
        cupGpu,
        liquidGpu,
        lastCupMl: -1,
      };
      this.targetLookX = 0.12;
      this.targetYaw = 0.08;
      this.targetPitch = 0.22;
      this.targetDist = 6.3;
    }

    exitTeaRoom() {
      if (this.viewMode === 'tearoom') this.exitSpecialModes(true);
    }

    // === MODE 3: 《碎玉重生》 TRUE 3D SHERD ARCHAEOLOGY WORKBENCH ===
    enterSherdLab(workbench) {
      this._saveCamIfWorkshop();
      this.exitSpecialModes(false);
      this.viewMode = 'sherdlab';
      this.gpuStats.modeSwitches++;
      this.kintsugiMode = false;
      this.cutaway = false;
      this.hoverY = -1;
      this.paintCursor[3] = 0;

      const sherdMeshes = workbench.sherds.map((sh) => this._uploadTempMesh(sh));
      const texPaint = this._createDynamicTexture(true);
      const texGold = this._createDynamicTexture(true);
      const srcPainter = workbench.sourcePainter || this.painter;
      this._uploadCanvasToTexture(texPaint, srcPainter.paintCanvas);
      this._uploadCanvasToTexture(texGold, srcPainter.goldCanvas);

      this.sherdLab = {
        wb: workbench,
        sherdMeshes,
        texPaint,
        texGold,
      };
      this.labAngle = 0.35;
      this.targetLookX = 0.0;
      this.targetYaw = 0.04;
      this.targetPitch = 0.42;
      this.targetDist = 8.4;
    }

    exitSherdLab() {
      if (this.viewMode === 'sherdlab') this.exitSpecialModes(true);
    }

    _getSherdWorldMatrix(sh, idx) {
      const wb = this.sherdLab.wb;
      const spreadMode = wb.showBeforeCompare || wb.stage === 'clean' || wb.stage === 'inspect' || sh.isDecoy || sh.decision === 'reject';

      if (sh.isMissing) {
        if (wb.showBeforeCompare || (wb.stage !== 'fill' && wb.stage !== 'report') || wb.fillMode === 'gap') {
          return null;
        }
        return mat4RotateY(this.labAngle);
      }

      if (sh.isBase) {
        return spreadMode ? mat4Identity() : mat4RotateY(this.labAngle);
      }

      if (spreadMode || (!sh.assembled && idx !== wb.selectedIdx)) {
        const slot = sh.tablePos || [2.0, 0.35, 0.5];
        const x = sh.decision === 'reject' ? (slot[0] < 0 ? -4.4 : 4.4) : slot[0];
        const z = sh.decision === 'reject' ? -1.05 : slot[2];
        const yLift = 0.42;
        const c = sh.centroid;
        return mat4Multiply(
          mat4Translate(x, yLift, z),
          mat4Multiply(mat4RotateY(sh.tableYaw || 0), mat4Translate(-c[0], -c[1], -c[2]))
        );
      }

      if (sh.assembled) {
        if (sh.misaligned) {
          const c = sh.centroid;
          const len = Math.hypot(c[0], c[2]) || 1;
          const local = mat4Multiply(
            mat4Translate((c[0] / len) * sh.asmDr, sh.asmDy, (c[2] / len) * sh.asmDr),
            mat4RotateY((sh.asmYawDeg * Math.PI) / 180)
          );
          return mat4Multiply(mat4RotateY(this.labAngle), local);
        }
        return mat4RotateY(this.labAngle);
      }

      // Active unassembled sherd hovering around the vessel for 3D snap positioning!
      const c = sh.centroid;
      const len = Math.hypot(c[0], c[2]) || 1;
      const local = mat4Multiply(
        mat4Translate((c[0] / len) * sh.asmDr, sh.asmDy, (c[2] / len) * sh.asmDr),
        mat4RotateY((sh.asmYawDeg * Math.PI) / 180)
      );
      return mat4Multiply(mat4RotateY(this.labAngle), local);
    }

    _pickSherdAt(clientX, clientY) {
      if (!this.sherdLab) return -1;
      const { ray } = this._pointerToRay(clientX, clientY);
      const wb = this.sherdLab.wb;
      let bestIdx = -1, bestT = 1e9;
      for (let i = 0; i < wb.sherds.length; i++) {
        const sh = wb.sherds[i];
        if (sh.isMissing) continue;
        const m = this._getSherdWorldMatrix(sh, i);
        if (!m) continue;
        const worldC = mat4TransformPoint(m, sh.centroid);
        const t = intersectSphere(ray, worldC, sh.isBase ? 0.95 : 0.72);
        if (t !== null && t < bestT) {
          bestT = t;
          bestIdx = i;
        }
      }
      return bestIdx;
    }

    // === MODE 4: 「窑火实验室」 4-WAY SYNCHRONIZED COMPARATIVE FIRING ===
    enterKilnLab(vessel, labManager, glazeId) {
      this._saveCamIfWorkshop();
      this.exitSpecialModes(false);
      this.viewMode = 'kilnlab';
      this.gpuStats.modeSwitches++;
      this.kintsugiMode = false;
      this.cutaway = false;
      this.hoverY = -1;
      this.paintCursor[3] = 0;

      this.kilnLab = { vessel, manager: labManager, glazeId, entries: [] };
      this.refreshKilnLab(glazeId);

      this.labAngle = 0.25;
      this.targetLookX = 0.0;
      this.targetYaw = 0.02;
      this.targetPitch = 0.21;
      this.targetDist = 10.6;
    }

    refreshKilnLab(glazeId) {
      if (!this.kilnLab) return;
      for (const en of this.kilnLab.entries) {
        this._deleteTempMesh(en.meshGpu);
        this._deleteTempTex(en.texCrack);
      }
      this.kilnLab.entries = [];
      if (glazeId !== undefined) this.kilnLab.glazeId = glazeId;

      const results = this.kilnLab.manager.results || [];
      const xs = [-3.15, -1.05, 1.05, 3.15];
      const baseData = this.kilnLab.vessel.serialize();

      results.forEach((entry, idx) => {
        const vm = new CA.Geometry.VesselModel();
        vm.deserialize(baseData);
        if (entry.result.kilnWarp > 0.002) {
          vm.kilnWarp = entry.result.kilnWarp;
          vm.kilnWarpSeed = entry.result.kilnSeed;
        }
        const meshGpu = this._uploadTempMesh(vm.buildMeshData());
        let texCrack = this.texBlank;
        if (entry.result.cracked) {
          texCrack = this._createDynamicTexture(true);
          const tmpKs = new CA.Kintsugi.KintsugiStudio();
          tmpKs.generateCrack(entry.result.crackSeed || entry.result.kilnSeed || 0.42);
          this._uploadCanvasToTexture(texCrack, tmpKs.crackCanvas);
        }
        this.kilnLab.entries.push({
          idx,
          offsetX: xs[idx] ?? 0,
          vessel: vm,
          meshGpu,
          texCrack,
          group: entry.group,
          result: entry.result,
          tapRipple: 0,
        });
      });
    }

    exitKilnLab() {
      if (this.viewMode === 'kilnlab') this.exitSpecialModes(true);
    }

    // === MODE 5: PRIVATE 3D MUSEUM (6 vessels, First-Person WASD, Aged Patina!) ===
    async enterShowroom(savedItems) {
      const list = (savedItems || []).slice(0, 6);
      if (!list.length) return false;
      this._saveCamIfWorkshop();
      this.exitSpecialModes(false);
      this.viewMode = 'showroom';
      this.gpuStats.modeSwitches++;

      const count = list.length;
      const span = count === 1 ? 0 : Math.min(9.2, (count - 1) * 1.90);
      const texPromises = [];

      for (let idx = 0; idx < count; idx++) {
        const item = list[idx];
        const vModel = new CA.Geometry.VesselModel();
        if (item.vesselData) vModel.deserialize(item.vesselData);
        const meshGpu = this._uploadTempMesh(vModel.buildMeshData());

        const texPaint = this._createDynamicTexture(true);
        const texGold = this._createDynamicTexture(true);
        const texCrack = this._createDynamicTexture(true);
        const texKintsugi = this._createDynamicTexture(true);
        if (item.paintState) {
          texPromises.push(this._loadDataUrlIntoTexture(texPaint, item.paintState.paintDataUrl));
          texPromises.push(this._loadDataUrlIntoTexture(texGold, item.paintState.goldDataUrl));
        }

        const res = item.firingResult || {
          vitrification: 1.0, atmoShift: -0.6, flowAmount: 0.1, crackleDensity: 0.0, kilnSeed: 0.42,
        };

        let kintsugiMetal = res.kintsugiMetal ?? 0;
        let hasVisualCrack = !!res.cracked;
        if (item.kintsugiState && item.kintsugiState.hasCrack) {
          hasVisualCrack = true;
          const tmpKs = new CA.Kintsugi.KintsugiStudio();
          kintsugiMetal = item.kintsugiState.metalType ?? 0;
          texPromises.push(tmpKs.importState(item.kintsugiState).then(() => {
            this._uploadCanvasToTexture(texCrack, tmpKs.crackCanvas);
            this._uploadCanvasToTexture(texKintsugi, tmpKs.workCanvas);
          }));
        } else if (res.cracked) {
          const tmpKs = new CA.Kintsugi.KintsugiStudio();
          tmpKs.generateCrack(res.crackSeed || res.kilnSeed || 0.42);
          this._uploadCanvasToTexture(texCrack, tmpKs.crackCanvas);
        }

        // Compute persisted 800-Year Chronicle patina for museum display!
        let agePatina = [0, 0, 0, 0];
        if (item.chronicleState && item.chronicleState.active && CA.Chronicle) {
          const tmpCh = new CA.Chronicle.ChronicleEngine();
          const chRes = tmpCh.importState(item.chronicleState);
          if (chRes && chRes.patina) {
            agePatina = [chRes.patina.teaStain, chRes.patina.glossWear, chRes.patina.crackleStain, chRes.patina.earthPatina];
          }
        }

        const gDef = CA.Glaze.GLAZES.find((g) => g.id === item.glazeKey) || CA.Glaze.GLAZES[1];
        const offsetX = count === 1 ? 0 : -span * 0.5 + (span * idx) / (count - 1);

        this.showroomEntries.push({
          item,
          vessel: vModel,
          meshGpu,
          texPaint, texGold, texCrack, texKintsugi,
          kintsugiMetal,
          hasVisualCrack,
          agePatina,
          offsetX,
          angle: idx * 0.85,
          glazeId: gDef.idx,
          glazeThick: item.glazeThickness ?? 0.85,
          firingResult: res,
          tapRipple: 0,
          hz: vModel.computeAcousticFreq(),
        });
      }
      await Promise.all(texPromises);

      this.kintsugiMode = false;
      this.cutaway = false;
      this.hoverY = -1;
      this.paintCursor[3] = 0;
      this.targetYaw = 0.04;
      this.targetPitch = 0.21;
      this.targetLookX = 0.0;
      this.targetDist = count <= 2 ? 7.2 : count <= 4 ? 9.4 : 11.4;
      return true;
    }

    focusShowroomVessel(idx) {
      const en = this.showroomEntries[idx];
      if (!en) return;
      this.selectedShowroomIdx = idx;
      if (this.fpsMode) {
        this.fpsPos = [en.offsetX, 1.48, 3.8];
        this.fpsYaw = 0;
        this.fpsPitch = -0.08;
      } else {
        this.targetLookX = en.offsetX;
        this.targetDist = 5.6;
        this.targetYaw = 0.10;
      }
      en.tapRipple = 1.0;
      CA.Audio.playPorcelainTap(en.hz);
      if (this.cb.onShowroomPick) this.cb.onShowroomPick(en.item, en.hz, idx);
    }

    resetShowroomOverview() {
      const count = this.showroomEntries.length;
      this.fpsMode = false;
      this.targetLookX = 0.0;
      this.targetYaw = 0.04;
      this.targetPitch = 0.21;
      this.targetDist = count <= 2 ? 7.2 : count <= 4 ? 9.4 : 11.4;
    }

    exitShowroom() {
      if (this.viewMode === 'showroom') this.exitSpecialModes(true);
    }

    playShowroomChimeScale() {
      if (this.viewMode !== 'showroom' || !this.showroomEntries.length) return;
      CA.Audio.ensure();
      this.showroomEntries.forEach((entry, idx) => {
        setTimeout(() => {
          if (this.viewMode !== 'showroom') return;
          entry.tapRipple = 1.0;
          CA.Audio.playPorcelainTap(entry.hz);
          this.selectedShowroomIdx = idx;
          if (this.cb.onShowroomPick) this.cb.onShowroomPick(entry.item, entry.hz, idx);
        }, idx * 360);
      });
    }

    setStage(stage) {
      if (this.viewMode !== 'workshop') this.exitSpecialModes(true);
      this.stage = stage;
      this.hoverY = -1;
      this.paintCursor[3] = 0;
      this.pointerMode = null;
      this.sculptPressure = 0;
      if (stage !== 'gallery') this.setKintsugiMode(false);

      if (stage === 'sculpt') {
        this.kilnHeat = 0;
        this.firingActive = false;
        this.firedProgress = 0;
        this.targetPitch = 0.22;
        this.targetDist = this._idealCamDist(1.02);
      } else if (stage === 'glaze') {
        this.kilnHeat = 0;
        this.firingActive = false;
        this.firedProgress = this.hasFired ? 0.15 : 0;
        this.targetPitch = 0.24;
        this.targetDist = this._idealCamDist(0.96);
      } else if (stage === 'fire') {
        this.cutaway = false;
        this.targetPitch = 0.23;
        this.targetDist = this._idealCamDist(0.98);
      } else if (stage === 'gallery') {
        this.kilnHeat = 0;
        this.firingActive = false;
        this.firedProgress = this.hasFired ? 1.0 : 0.0;
        this.targetPitch = 0.26;
        this.targetDist = this._idealCamDist(0.98);
      }
    }

    startKilnFiring(fireCfg, onProgress, onComplete) {
      if (this.firingActive) return;
      CA.Audio.ensure();

      const minWallMm = this.vessel.getSpecsCm().minWallMm;
      this.kilnSession = new CA.KilnCurve.KilnCurveSession({
        ...fireCfg,
        manualFire: this.manualFire,
        minWallMm,
      });

      this.firingActive = true;
      this.hasFired = false;
      this.firedProgress = 0;
      this.kilnHeat = 0;
      this.crackLevel = 0;
      if (this.kintsugi) this.kintsugi.clear();

      this.kilnSeed = this.kilnSession.seed;
      this.atmoShift = this.kilnSession.atmo === 'reduction' ? -0.78 : 0.78;
      this.vitrification = 0.25;
      this.glazeFlow = 0.0;
      this.crackle = 0.0;

      this._firingOnProgress = onProgress;
      this._firingOnComplete = onComplete;
      this.targetPitch = 0.21;
      this.targetDist = this._idealCamDist(0.95);
    }

    spawnWaterSplash() {
      const H = this.vessel.height;
      const yOff = this.vessel.getBaseYOffset();
      for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const y = yOff + 0.3 + Math.random() * (H * 0.7);
        const r = this.vessel.sampleRadius(clamp((y - yOff) / H, 0, 1)) + 0.05;
        if (this.particles.length < this.maxParticles) {
          this.particles.push({
            type: 'water',
            x: Math.cos(ang) * r, y, z: Math.sin(ang) * r,
            vx: Math.cos(ang) * (0.4 + Math.random() * 0.6),
            vy: 0.4 + Math.random() * 0.7,
            vz: Math.sin(ang) * (0.4 + Math.random() * 0.6),
            size: 0.032 + Math.random() * 0.03,
            life: 0, maxLife: 0.55 + Math.random() * 0.3,
            col: [0.52, 0.78, 0.88, 0.80],
          });
        }
      }
    }

    _spawnDustAt(pt) {
      if (this.particles.length > this.maxParticles - 6) return;
      for (let i = 0; i < 4; i++) {
        this.particles.push({
          type: 'clay',
          x: pt[0] + (Math.random() - 0.5) * 0.25,
          y: pt[1] + 0.08 + Math.random() * 0.15,
          z: pt[2] + (Math.random() - 0.5) * 0.25,
          vx: (Math.random() - 0.5) * 0.7,
          vy: 0.35 + Math.random() * 0.45,
          vz: (Math.random() - 0.5) * 0.7,
          size: 0.042 + Math.random() * 0.03,
          life: 0, maxLife: 0.55 + Math.random() * 0.3,
          col: [0.56, 0.47, 0.36, 0.76],
        });
      }
    }

    _spawnGoldSparkAt(worldPt, metalType = 0) {
      if (this.particles.length > this.maxParticles - 4) return;
      const col = metalType === 1 ? [0.92, 0.94, 1.0, 0.95]
        : metalType === 2 ? [0.96, 0.58, 0.36, 0.95]
        : [1.0, 0.84, 0.36, 0.95];
      for (let i = 0; i < 2; i++) {
        this.particles.push({
          type: 'gold',
          x: worldPt[0] + (Math.random() - 0.5) * 0.08,
          y: worldPt[1] + (Math.random() - 0.5) * 0.08,
          z: worldPt[2] + (Math.random() - 0.5) * 0.08,
          vx: (Math.random() - 0.5) * 0.45,
          vy: 0.25 + Math.random() * 0.45,
          vz: (Math.random() - 0.5) * 0.45,
          size: 0.032 + Math.random() * 0.03,
          life: 0, maxLife: 0.65 + Math.random() * 0.35,
          col: col.slice(),
        });
      }
    }

    triggerPorcelainTap() {
      const hz = this.vessel.computeAcousticFreq();
      CA.Audio.playPorcelainTap(hz);
      this.haptic(12);
      this.tapRipple = 1.0;
      if (this.cb.onAcousticTap) this.cb.onAcousticTap(hz);
    }

    resize() {
      const isCompact = window.innerWidth <= 900 || (navigator.maxTouchPoints || 0) > 1;
      const dpr = Math.min(window.devicePixelRatio || 1, isCompact ? 1.65 : 2);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(2, Math.floor(rect.width * dpr));
      const h = Math.max(2, Math.floor(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.dpr = dpr;
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    _getCameraMatrices() {
      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const proj = mat4Perspective((38 * Math.PI) / 180, aspect, 0.1, 110.0);

      if (this.viewMode === 'showroom' && this.fpsMode) {
        const eye = this.fpsPos;
        const cp = Math.cos(this.fpsPitch);
        const fwd = [Math.sin(this.fpsYaw) * cp, Math.sin(this.fpsPitch), -Math.cos(this.fpsYaw) * cp];
        const target = [eye[0] + fwd[0], eye[1] + fwd[1], eye[2] + fwd[2]];
        return { eye, vp: mat4Multiply(proj, mat4LookAt(eye, target, [0, 1, 0])) };
      }

      const targetY = this.viewMode === 'showroom' ? 1.22
        : this.viewMode === 'tearoom' ? 1.08
        : this.viewMode === 'sherdlab' ? 0.85
        : this.viewMode === 'kilnlab' ? 1.15
        : (this.vessel.getBaseYOffset() + this.vessel.height * 0.49);

      // Automatic horizontal-FOV compensation for portrait mobile viewports (so wide benches/teapots never crop!)
      let aspectComp = 1.0;
      if (aspect < 0.96) {
        const inv = 0.96 / Math.max(0.42, aspect);
        aspectComp = this.viewMode === 'workshop'
          ? clamp(1.0 + (inv - 1.0) * 0.42, 1.0, 1.38)
          : clamp(1.0 + (inv - 1.0) * 1.08, 1.0, 2.35);
      }
      const effDist = this.camDist * aspectComp;

      // On portrait phones in special modes, shift camera target slightly lower so vessel sits comfortably in upper open half!
      const portraitShiftY = (aspect < 0.80 && this.viewMode !== 'workshop') ? -0.48 : 0.0;
      this.camTargetY = lerp(this.camTargetY, targetY + portraitShiftY, 0.10);
      this.camTargetX = lerp(this.camTargetX, this.targetLookX, 0.12);
      const cp = Math.cos(this.camPitch);
      const eye = [
        this.camTargetX + Math.sin(this.camYaw) * cp * effDist,
        this.camTargetY + Math.sin(this.camPitch) * effDist,
        Math.cos(this.camYaw) * cp * effDist,
      ];
      const view = mat4LookAt(eye, [this.camTargetX, this.camTargetY, 0], [0, 1, 0]);
      return { eye, vp: mat4Multiply(proj, view) };
    }

    _pointerToRay(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
      const { eye, vp } = this._getCameraMatrices();
      return { ray: unprojectRay(ndcX, ndcY, mat4Invert(vp), eye), eye };
    }

    _isAsymTool() {
      return this.sculptTool === 'local_push' || this.sculptTool === 'relief';
    }

    _initEvents() {
      const c = this.canvas;
      c.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        this.keysDown[e.code] = true;
      });
      window.addEventListener('keyup', (e) => {
        this.keysDown[e.code] = false;
      });

      c.addEventListener('pointerleave', () => {
        this._loupePointer = null;
        if (!this.pointerMode) {
          this.hoverY = -1;
          this.paintCursor[3] = 0;
        }
      });

      c.addEventListener('pointerdown', (e) => {
        CA.Audio.ensure();
        try { c.setPointerCapture(e.pointerId); } catch (_) {}
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        // Multi-Touch Pinch-to-Zoom & Two-Finger Orbit on Mobile/Tablet!
        if (this.activePointers.size >= 2) {
          // If a second finger lands quickly after an accidental single-finger sculpt/paint touch, roll back cleanly!
          if ((this.pointerMode === 'sculpt' || this.pointerMode === 'asym') && this._sculptStartSnapPushed && (performance.now() - this._pointerDownTime) < 220) {
            this.vessel.undo();
            this.rebuildVesselMesh(true);
            this._sculptStartSnapPushed = false;
          } else if (this.pointerMode === 'paint' && this._paintStartSnapPushed && (performance.now() - this._pointerDownTime) < 220) {
            this.painter.undo();
            this._paintStartSnapPushed = false;
      this.paintStampScale = 1.0;
      this.firingSpeed = 1.0;
            if (this.cb.onPaintChanged) this.cb.onPaintChanged();
          }
          this.sculptFeedback = null;
          if (this.cb.onSculptGesture) this.cb.onSculptGesture(null);
          const pts = Array.from(this.activePointers.values());
          this._pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          this._pinchMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
          this.pointerMode = 'pinch';
          this.pointerMoved = true;
          this.hoverY = -1;
          this.paintCursor[3] = 0;
          c.classList.remove('sculpting', 'painting');
          c.classList.add('dragging');
          return;
        }

        this._pointerDownTime = performance.now();
        this._sculptStartSnapPushed = false;
        this._paintStartSnapPushed = false;
      this.paintStampScale = 1.0;
      this.firingSpeed = 1.0;
        this.pointerStart = { x: e.clientX, y: e.clientY };
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.pointerMoved = false;

        if (e.button === 2 || (this.touchOrbitLock && this.viewMode === 'workshop' && (this.stage === 'sculpt' || this.stage === 'glaze'))) {
          this.pointerMode = 'orbit';
          c.classList.add('dragging');
          return;
        }

        // === MODE 3: SHERD ARCHAEOLOGY WORKBENCH POINTER ===
        if (this.viewMode === 'sherdlab' && this.sherdLab) {
          const hitIdx = this._pickSherdAt(e.clientX, e.clientY);
          if (hitIdx >= 0 && this.sherdLab.wb.stage === 'clean') {
            this.sherdLab.wb.selectedIdx = hitIdx;
            this.pointerMode = 'scrub';
            this._scrubSherdIdx(hitIdx, e.clientX, e.clientY);
            c.classList.add('painting');
            return;
          }
          this.pointerMode = 'orbit';
          c.classList.add('dragging');
          return;
        }

        // === SPECIAL VIEW MODES (Museum / Tea Room / Kiln Lab) -> Orbit / Look ===
        if (this.viewMode !== 'workshop') {
          this.pointerMode = 'orbit';
          c.classList.add('dragging');
          return;
        }

        const { ray, eye } = this._pointerToRay(e.clientX, e.clientY);
        const hit = intersectVessel(ray, this.vessel, this.wheelAngle);

        // === WORKSHOP STAGE 1: SCULPT ===
        if (this.stage === 'sculpt' && hit && !this.vessel.collapsed) {
          this.vessel.pushUndo();
          this._sculptStartSnapPushed = true;
          if (this._isAsymTool()) {
            this.pointerMode = 'asym';
            this.lastSculptHit = intersectSculptPlane(ray, eye);
            this.asymAnchorUV = { u: hit.u, v: hit.v };
            this.hoverY = -1;
            this.paintCursor = [hit.u, hit.v, this.sculptTool === 'relief' ? 0.044 : 0.072, 2.0];
            c.classList.add('sculpting');
            if (this.sculptTool === 'relief') {
              this.vessel.applyAsymmetricSculpt('relief', hit.u, hit.v, 0.015, this.sculptBrushSigma * 0.45, this.sculptBrushSigma * 0.55, this.sculptStrength);
              this.rebuildVesselMesh();
            }
            return;
          }

          this.pointerMode = 'sculpt';
          this.lastSculptHit = intersectSculptPlane(ray, eye);
          this._sculptStartHit = this.lastSculptHit ? { radial: this.lastSculptHit.radial, y: this.lastSculptHit.y } : null;
          this.hoverY = hit.point[1];
          c.classList.add('sculpting');
          this.sculptFeedback = {
            x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY,
            dRadialMm: 0, dHeightMm: 0, tool: this.sculptTool, pressure: 0.35,
          };
          if (this.cb.onSculptGesture) this.cb.onSculptGesture(this.sculptFeedback);
          if (this.sculptTool !== 'shape') {
            const res = this.vessel.applySculpt(this.sculptTool, hit.v, 0.014, 0, this.sculptBrushSigma, this.sculptStrength * 0.55, this.wheelRpm);
            this.rebuildVesselMesh();
            if (res.collapsedNow && this.cb.onCollapse) this.cb.onCollapse();
          }
          return;
        }

        // === WORKSHOP STAGE 2: GLAZE & CALLIGRAPHIC PAINT ===
        if (this.stage === 'glaze' && hit) {
          this.painter.pushUndo();
          this._paintStartSnapPushed = true;
          this.pointerMode = 'paint';
          this.lastPaintUV = { u: hit.u, v: hit.v };
          this.paintCursor = [hit.u, hit.v, this.paintMode === 'stamp' ? 0.085 * (this.paintStampScale || 1.0) : Math.max(0.018, this.paintSize / 512), 1.0];
          c.classList.add('painting');
          this._applyPaintAt(hit.u, hit.v, true);
          return;
        }

        // === WORKSHOP STAGE 4: 4-STAGE MANUAL KINTSUGI ===
        if (this.stage === 'gallery' && this.kintsugiMode && this.kintsugi && this.kintsugi.hasCrack && hit) {
          if (this.kintsugi.stage === 'find') {
            const res = this.kintsugi.inspectAt(hit.u, hit.v);
            if (res.hit) {
              CA.Audio.playChime(res.foundCount + 1, 0.09);
              this._spawnGoldSparkAt(hit.point, 0);
              if (this.cb.onKintsugiInspect) this.cb.onKintsugiInspect(res);
              return;
            }
            this.pointerMode = 'orbit';
            c.classList.add('dragging');
            return;
          }
          this.pointerMode = 'kintsugi';
          this.lastPaintUV = { u: hit.u, v: hit.v };
          this.paintCursor = [hit.u, hit.v, Math.max(0.016, this.kintsugi.brushSize / 512), 3.0];
          c.classList.add('painting');
          this._applyKintsugiAt(hit, true);
          return;
        }

        this.pointerMode = 'orbit';
        c.classList.add('dragging');
      });

      c.addEventListener('pointermove', (e) => {
        if (this.activePointers.has(e.pointerId)) {
          this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        // Handle smooth two-finger pinch zoom + two-finger orbit!
        if (this.pointerMode === 'pinch') {
          if (this.activePointers.size >= 2) {
            const pts = Array.from(this.activePointers.values());
            const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
            if (this._pinchDist > 8) {
              const dScale = dist - this._pinchDist;
              if (this.viewMode === 'showroom' && this.fpsMode) {
                const step = dScale * 0.018;
                this.fpsPos[0] = clamp(this.fpsPos[0] + Math.sin(this.fpsYaw) * step, -6.8, 6.8);
                this.fpsPos[2] = clamp(this.fpsPos[2] - Math.cos(this.fpsYaw) * step, 1.8, 11.2);
              } else {
                const maxD = this.viewMode === 'workshop' ? 8.6 : 16.5;
                const minD = this.viewMode === 'workshop' ? 2.6 : 3.6;
                this.targetDist = clamp(this.targetDist - dScale * 0.014, minD, maxD);
              }
            }
            if (this._pinchMid) {
              const mdx = mid.x - this._pinchMid.x;
              const mdy = mid.y - this._pinchMid.y;
              if (this.viewMode === 'showroom' && this.fpsMode) {
                this.fpsYaw -= mdx * 0.005;
                this.fpsPitch = clamp(this.fpsPitch - mdy * 0.004, -0.55, 0.55);
              } else {
                this.targetYaw -= mdx * 0.008;
                this.targetPitch = clamp(this.targetPitch + mdy * 0.006, -0.05, 1.18);
              }
            }
            this._pinchDist = dist;
            this._pinchMid = mid;
          }
          return;
        }

        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        const moveThresh = e.pointerType === 'touch' ? 9 : 4;
        if (Math.hypot(e.clientX - this.pointerStart.x, e.clientY - this.pointerStart.y) > moveThresh) this.pointerMoved = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };

        const rect = c.getBoundingClientRect();
        this._loupePointer = {
          localX: e.clientX - rect.left,
          localY: e.clientY - rect.top,
          rectW: rect.width,
          rectH: rect.height,
        };

        if (!this.pointerMode) {
          if (this.viewMode === 'workshop') {
            const hit = intersectVessel(this._pointerToRay(e.clientX, e.clientY).ray, this.vessel, this.wheelAngle);
            if (this.stage === 'sculpt' && hit) {
              if (this._isAsymTool()) {
                this.hoverY = -1;
                this.paintCursor = [hit.u, hit.v, this.sculptTool === 'relief' ? 0.044 : 0.072, 2.0];
              } else {
                this.hoverY = hit.point[1];
                this.paintCursor[3] = 0.0;
              }
              c.classList.add('sculpting');
              c.classList.remove('painting');
            } else if (this.stage === 'glaze' && hit) {
              this.hoverY = -1;
              const radV = this.paintMode === 'stamp' ? 0.085 : Math.max(0.018, this.paintSize / 512);
              this.paintCursor = [hit.u, hit.v, radV, 1.0];
              c.classList.add('painting');
              c.classList.remove('sculpting');
            } else if (this.stage === 'gallery' && this.kintsugiMode && hit) {
              this.hoverY = -1;
              const radV = this.kintsugi.stage === 'find' ? 0.042 : Math.max(0.016, this.kintsugi.brushSize / 512);
              this.paintCursor = [hit.u, hit.v, radV, 3.0];
              c.classList.add('painting');
              c.classList.remove('sculpting');
            } else {
              this.hoverY = -1;
              this.paintCursor[3] = 0.0;
              c.classList.remove('sculpting', 'painting');
            }
          }
          return;
        }

        if (this.pointerMode === 'scrub' && this.viewMode === 'sherdlab' && this.sherdLab) {
          const hitIdx = this._pickSherdAt(e.clientX, e.clientY);
          if (hitIdx >= 0) this._scrubSherdIdx(hitIdx, e.clientX, e.clientY);
          return;
        }

        if (this.pointerMode === 'orbit') {
          if (this.viewMode === 'showroom' && this.fpsMode) {
            this.fpsYaw -= dx * 0.0048;
            this.fpsPitch = clamp(this.fpsPitch - dy * 0.0042, -0.55, 0.55);
            return;
          }
          this.targetYaw -= dx * 0.0085;
          if (this.viewMode === 'showroom' || this.viewMode === 'kilnlab') {
            this.targetYaw = clamp(this.targetYaw, -0.88, 0.88);
            this.targetPitch = clamp(this.targetPitch + dy * 0.0060, 0.04, 0.80);
          } else {
            this.targetPitch = clamp(this.targetPitch + dy * 0.0065, -0.05, 1.22);
          }
          if (this.cb.onOrbitChanged) this.cb.onOrbitChanged(this.targetYaw);
          return;
        }

        if (this.pointerMode === 'asym' && !this.vessel.collapsed) {
          const { ray, eye } = this._pointerToRay(e.clientX, e.clientY);
          if (this.sculptTool === 'relief') {
            const hit = intersectVessel(ray, this.vessel, this.wheelAngle);
            if (hit) {
              this.paintCursor = [hit.u, hit.v, 0.044, 2.0];
              this.vessel.applyAsymmetricSculpt('relief', hit.u, hit.v, 0.014, this.sculptBrushSigma * 0.45, this.sculptBrushSigma * 0.55, this.sculptStrength);
              this.rebuildVesselMesh();
            }
          } else {
            const cur = intersectSculptPlane(ray, eye);
            if (cur && this.lastSculptHit && this.asymAnchorUV) {
              const dRadial = cur.radial - this.lastSculptHit.radial;
              this.vessel.applyAsymmetricSculpt('local_push', this.asymAnchorUV.u, this.asymAnchorUV.v, dRadial * 0.92, this.sculptBrushSigma * 0.52, this.sculptBrushSigma * 0.65, this.sculptStrength);
              this.rebuildVesselMesh();
              this.lastSculptHit = cur;
            }
          }
          return;
        }

        if (this.pointerMode === 'sculpt' && !this.vessel.collapsed) {
          const { ray, eye } = this._pointerToRay(e.clientX, e.clientY);
          const cur = intersectSculptPlane(ray, eye);
          if (cur && this.lastSculptHit) {
            const yOff = this.vessel.getBaseYOffset();
            const dRadial = cur.radial - this.lastSculptHit.radial;
            const dY = cur.y - this.lastSculptHit.y;
            const vNorm = clamp((cur.y - yOff) / this.vessel.height, 0, 1);
            this.hoverY = clamp(cur.y, yOff, yOff + this.vessel.height);
            const moveAmt = Math.hypot(dRadial, dY);
            this.sculptPressure = clamp(0.32 + moveAmt * 18, 0.25, 1.0);

            let res;
            if (this.sculptTool === 'shape') {
              res = this.vessel.applySculpt('shape', vNorm, dRadial * 0.90, dY * 0.40, this.sculptBrushSigma, this.sculptStrength, this.wheelRpm);
            } else if (this.sculptTool === 'smooth') {
              res = this.vessel.applySculpt('smooth', vNorm, 0, 0, this.sculptBrushSigma, this.sculptStrength, this.wheelRpm);
            } else {
              res = this.vessel.applySculpt(this.sculptTool, vNorm, Math.max(0.011, moveAmt * 0.68), 0, this.sculptBrushSigma, this.sculptStrength, this.wheelRpm);
            }
            this.rebuildVesselMesh();
            this._spawnClayDroplets(cur.point[1], this.vessel.sampleRadius(vNorm));
            this.lastSculptHit = cur;
            if (this._sculptStartHit) {
              this.sculptFeedback = {
                x: e.clientX, y: e.clientY,
                startX: this.pointerStart ? this.pointerStart.x : e.clientX,
                startY: this.pointerStart ? this.pointerStart.y : e.clientY,
                dRadialMm: (cur.radial - this._sculptStartHit.radial) * 100,
                dHeightMm: (cur.y - this._sculptStartHit.y) * 100,
                tool: this.sculptTool,
                pressure: this.sculptPressure,
              };
              if (this.cb.onSculptGesture) this.cb.onSculptGesture(this.sculptFeedback);
            }
            if (res && res.collapsedNow) {
              this.pointerMode = null;
              CA.Audio.playCollapseThud();
              if (this.cb.onCollapse) this.cb.onCollapse();
            }
          }
          return;
        }

        if (this.pointerMode === 'paint') {
          const hit = intersectVessel(this._pointerToRay(e.clientX, e.clientY).ray, this.vessel, this.wheelAngle);
          if (hit) {
            const radV = this.paintMode === 'stamp' ? 0.085 * (this.paintStampScale || 1.0) : Math.max(0.018, this.paintSize / 512);
            this.paintCursor = [hit.u, hit.v, radV, 1.0];
            if (this.paintMode !== 'stamp') this._applyPaintAt(hit.u, hit.v, false);
            this.lastPaintUV = { u: hit.u, v: hit.v };
          }
          return;
        }

        if (this.pointerMode === 'kintsugi') {
          const hit = intersectVessel(this._pointerToRay(e.clientX, e.clientY).ray, this.vessel, this.wheelAngle);
          if (hit) {
            this.paintCursor = [hit.u, hit.v, Math.max(0.016, this.kintsugi.brushSize / 512), 3.0];
            this._applyKintsugiAt(hit, false);
            this.lastPaintUV = { u: hit.u, v: hit.v };
          }
        }
      });

      const endPointer = (e) => {
        this.activePointers.delete(e.pointerId);
        if (this.pointerMode === 'pinch') {
          this._pinchDist = 0;
          this._pinchMid = null;
          if (this.activePointers.size === 0) {
            this.pointerMode = null;
            c.classList.remove('dragging', 'sculpting', 'painting');
          }
          return;
        }
        if (!this.pointerMoved && (e.button === 0 || e.pointerType === 'touch')) {
          if (this.viewMode === 'showroom') {
            const { ray } = this._pointerToRay(e.clientX, e.clientY);
            let bestIdx = -1, bestT = 1e9;
            for (let i = 0; i < this.showroomEntries.length; i++) {
              const en = this.showroomEntries[i];
              const h = intersectVessel(ray, en.vessel, en.angle, en.offsetX, 0);
              if (h && h.t < bestT) { bestT = h.t; bestIdx = i; }
            }
            if (bestIdx >= 0) {
              const en = this.showroomEntries[bestIdx];
              en.tapRipple = 1.0;
              this.selectedShowroomIdx = bestIdx;
              CA.Audio.playPorcelainTap(en.hz);
              if (this.cb.onShowroomPick) this.cb.onShowroomPick(en.item, en.hz, bestIdx);
            }
          } else if (this.viewMode === 'kilnlab' && this.kilnLab) {
            const { ray } = this._pointerToRay(e.clientX, e.clientY);
            let bestIdx = -1, bestT = 1e9;
            for (let i = 0; i < this.kilnLab.entries.length; i++) {
              const en = this.kilnLab.entries[i];
              const h = intersectVessel(ray, en.vessel, this.labAngle, en.offsetX, 0);
              if (h && h.t < bestT) { bestT = h.t; bestIdx = i; }
            }
            if (bestIdx >= 0) {
              this.kilnLab.entries[bestIdx].tapRipple = 1.0;
              this.kilnLab.manager.selectedIdx = bestIdx;
              CA.Audio.playPorcelainTap(this.kilnLab.entries[bestIdx].vessel.computeAcousticFreq());
              if (this.cb.onKilnLabPick) this.cb.onKilnLabPick(bestIdx);
            }
          } else if (this.viewMode === 'sherdlab' && this.sherdLab) {
            const hitIdx = this._pickSherdAt(e.clientX, e.clientY);
            if (hitIdx >= 0) {
              this.sherdLab.wb.selectedIdx = hitIdx;
              CA.Audio.playChime(hitIdx % 6, 0.06);
              if (this.cb.onSherdChanged) this.cb.onSherdChanged();
            }
          } else if (this.viewMode === 'workshop' && this.stage === 'gallery' && !this.kintsugiMode) {
            if (intersectVessel(this._pointerToRay(e.clientX, e.clientY).ray, this.vessel, this.wheelAngle)) {
              this.triggerPorcelainTap();
            }
          }
        }
        if (this.pointerMode === 'kintsugi' && this.cb.onKintsugiChanged) {
          this.cb.onKintsugiChanged(this.kintsugi.evaluateCraft());
        }
        this.pointerMode = null;
        this.lastSculptHit = null;
        this._sculptStartHit = null;
        this.sculptFeedback = null;
        if (this.cb.onSculptGesture) this.cb.onSculptGesture(null);
        this.asymAnchorUV = null;
        this.lastPaintUV = null;
        this.sculptPressure = 0;
        c.classList.remove('dragging', 'sculpting', 'painting');
      };

      c.addEventListener('pointerup', endPointer);
      c.addEventListener('pointercancel', endPointer);
      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (this.viewMode === 'showroom' && this.fpsMode) {
          const step = -Math.sign(e.deltaY) * 0.45;
          this.fpsPos[0] = clamp(this.fpsPos[0] + Math.sin(this.fpsYaw) * step, -6.8, 6.8);
          this.fpsPos[2] = clamp(this.fpsPos[2] - Math.cos(this.fpsYaw) * step, 1.8, 11.2);
          return;
        }
        const maxD = this.viewMode === 'workshop' ? 8.4 : 16.0;
        const minD = this.viewMode === 'workshop' ? 2.8 : 3.8;
        this.targetDist = clamp(this.targetDist + e.deltaY * 0.0036, minD, maxD);
      }, { passive: false });
      window.addEventListener('resize', () => this.resize());
      document.addEventListener('visibilitychange', () => {
        this._pausedHidden = !!document.hidden;
        if (!this._pausedHidden) this._lastFrame = performance.now();
        else { CA.Audio.updateWheel(0, 0); CA.Audio.updateKiln(0); }
      });
      c.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this._pausedHidden = true;
      });
      c.addEventListener('webglcontextrestored', () => {
        this._pausedHidden = false;
        this._lastFrame = performance.now();
      });
    }

    _scrubSherdIdx(idx) {
      if (!this.sherdLab) return;
      const wb = this.sherdLab.wb;
      const changed = wb.scrubShard(idx, 0.14);
      if (changed) {
        const sh = wb.sherds[idx];
        const m = this._getSherdWorldMatrix(sh, idx);
        if (m) this._spawnDustAt(mat4TransformPoint(m, sh.centroid));
        const now = performance.now();
        if (now - this.lastBrushSound > 90) {
          CA.Audio.playBrushTick(0.45);
          this.lastBrushSound = now;
        }
        if (this.cb.onSherdChanged) this.cb.onSherdChanged();
      }
    }

    _applyKintsugiAt(hit, isStart) {
      if (!this.kintsugi || !this.kintsugi.hasCrack) return;
      if (!isStart && this.lastPaintUV) {
        this.kintsugi.stroke(this.lastPaintUV.u, this.lastPaintUV.v, hit.u, hit.v);
      } else {
        this.kintsugi.dab(hit.u, hit.v);
      }
      if (this.kintsugi.stage === 'powder' || this.kintsugi.stage === 'polish') {
        if (Math.random() < 0.45) this._spawnGoldSparkAt(hit.point, this.kintsugi.metalType);
      }
      const now = performance.now();
      if (now - this.lastBrushSound > 85) {
        CA.Audio.playBrushTick(hit.v);
        this.lastBrushSound = now;
      }
      if (now - this._lastKintsugiEvalTime > 220 && this.cb.onKintsugiChanged) {
        this._lastKintsugiEvalTime = now;
        this.cb.onKintsugiChanged(this.kintsugi.evaluateCraft());
      }
    }

    _applyPaintAt(u, v, isStart) {
      const now = performance.now();
      const dtMs = isStart ? 18 : clamp(now - this._lastPaintMoveTime, 8, 60);
      this._lastPaintMoveTime = now;

      const opts = {
        pigment: this.paintPigment,
        radiusPx: this.paintMode === 'stamp' ? Math.round(24 * (this.paintStampScale || 1.0)) : this.paintSize,
        symmetry: this.paintSym,
        erase: this.paintMode === 'erase',
        moisture: this.paintMoisture,
        density: this.paintDensity,
        dtMs,
      };
      if (this.paintMode === 'stamp') {
        if (isStart) {
          this.painter.stampMotif(this.paintStamp, u, v, opts);
          CA.Audio.playChime(Math.floor(v * 6), 0.075);
          if (this.cb.onPaintChanged) this.cb.onPaintChanged();
        }
        return;
      }
      if (this.paintMode === 'band') {
        const prevU = this.lastPaintUV ? this.lastPaintUV.u : u;
        this.painter.paintWheelBand(prevU, u, isStart ? v : this.lastPaintUV.v, opts);
        if (this.lastPaintUV) this.lastPaintUV.u = u;
      } else if (!isStart && this.lastPaintUV) {
        this.painter.stroke(this.lastPaintUV.u, this.lastPaintUV.v, u, v, opts);
      } else {
        this.painter.dab(u, v, opts);
      }
      if (now - this.lastBrushSound > 75) {
        CA.Audio.playBrushTick(v);
        this.lastBrushSound = now;
      }
      if (this.cb.onPaintChanged) this.cb.onPaintChanged();
    }

    _tickWheelBandHold() {
      if (this.viewMode === 'workshop' && this.stage === 'glaze' && this.pointerMode === 'paint' && this.paintMode === 'band' && this.glazeSpinning && this.lastPaintUV) {
        const hit = intersectVessel(this._pointerToRay(this.lastPointer.x, this.lastPointer.y).ray, this.vessel, this.wheelAngle);
        if (hit) {
          this.painter.paintWheelBand(this.lastPaintUV.u, hit.u, this.lastPaintUV.v, {
            pigment: this.paintPigment, radiusPx: this.paintSize, symmetry: this.paintSym,
            moisture: this.paintMoisture, density: this.paintDensity, erase: false,
          });
          this.lastPaintUV.u = hit.u;
          if (this.cb.onPaintChanged) this.cb.onPaintChanged();
        }
      }
    }

    _seedAmbientDust() {
      for (let i = 0; i < 36; i++) {
        this.particles.push({
          type: 'dust',
          x: (Math.random() - 0.5) * 4.5, y: Math.random() * 3.6, z: (Math.random() - 0.5) * 4.5,
          vx: (Math.random() - 0.5) * 0.06, vy: 0.03 + Math.random() * 0.05, vz: (Math.random() - 0.5) * 0.06,
          size: 0.028 + Math.random() * 0.035, life: 0, maxLife: 1, col: [0.85, 0.76, 0.58, 0.22],
        });
      }
    }

    _spawnClayDroplets(y, r) {
      if (this.particles.length > this.maxParticles - 10) return;
      const speed = (this.wheelRpm / 60) * 1.4;
      for (let i = 0; i < 2; i++) {
        const ang = Math.random() * Math.PI * 2;
        this.particles.push({
          type: 'clay',
          x: Math.cos(ang) * r, y: clamp(y + (Math.random() - 0.5) * 0.14, 0.05, this.vessel.height + this.vessel.getBaseYOffset()), z: Math.sin(ang) * r,
          vx: -Math.sin(ang) * speed + (Math.random() - 0.5) * 0.35, vy: 0.28 + Math.random() * 0.35, vz: Math.cos(ang) * speed + (Math.random() - 0.5) * 0.35,
          size: 0.032 + Math.random() * 0.03, life: 0, maxLife: 0.52 + Math.random() * 0.3, col: [0.72, 0.62, 0.52, 0.72],
        });
      }
    }

    _spawnKilnEmber() {
      if (this.particles.length > this.maxParticles - 6) return;
      const ang = Math.random() * Math.PI * 2, rad = 0.45 + Math.random() * 1.4;
      this.particles.push({
        type: 'ember',
        x: Math.cos(ang) * rad, y: -0.05, z: Math.sin(ang) * rad,
        vx: (Math.random() - 0.5) * 0.35, vy: 1.0 + Math.random() * 1.4, vz: (Math.random() - 0.5) * 0.35,
        size: 0.05 + Math.random() * 0.055, life: 0, maxLife: 1.1 + Math.random() * 0.7, col: [1.0, 0.56 + Math.random() * 0.35, 0.14, 0.90],
      });
    }

    _updateParticles(dt) {
      if (this.viewMode === 'workshop' && this.kilnHeat > 0.12) {
        const extra = (this.kilnSession && this.kilnSession.bellowsPressed) ? 3 : 0;
        for (let i = 0; i < Math.ceil(this.kilnHeat * 4) + extra; i++) this._spawnKilnEmber();
      }
      let count = 0;
      const isBrightDay = this.lightKey === 'morning';
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.type === 'dust') {
          if (p.y > 3.8) p.y = 0.1;
          p.col[3] = (isBrightDay ? 0.08 : (this.stage === 'gallery' || this.viewMode !== 'workshop' ? 0.25 : 0.12)) * (0.6 + 0.4 * Math.sin(this.time * 1.8 + i));
        } else {
          if (p.type === 'clay' || p.type === 'water') p.vy -= 3.6 * dt;
          else if (p.type === 'gold') p.vx += Math.cos(this.time * 5 + i) * 0.25 * dt;
          else p.vx += Math.sin(this.time * 4 + i) * 0.4 * dt;
          p.life += dt;
          p.col[3] = (p.type === 'ember' || p.type === 'gold' ? 0.95 : 0.78) * (1 - p.life / p.maxLife);
          if (p.life >= p.maxLife || p.y < -0.1) { this.particles.splice(i, 1); continue; }
        }
        if (count < this.maxParticles) {
          const o = count * 8;
          this.particleData[o] = p.x; this.particleData[o + 1] = p.y; this.particleData[o + 2] = p.z;
          this.particleData[o + 3] = p.size;
          this.particleData[o + 4] = p.col[0]; this.particleData[o + 5] = p.col[1]; this.particleData[o + 6] = p.col[2]; this.particleData[o + 7] = p.col[3];
          count++;
        }
      }

      // Append live parabolic amber tea stream drops in Tea Room mode!
      if (this.viewMode === 'tearoom' && this.teaRoom && this.teaRoom.sim) {
        for (const d of this.teaRoom.sim.drops) {
          if (count >= this.maxParticles) break;
          const o = count * 8;
          this.particleData[o] = d.x;
          this.particleData[o + 1] = d.y;
          this.particleData[o + 2] = d.z;
          this.particleData[o + 3] = d.r * 2.1;
          if (d.isLeak) {
            this.particleData[o + 4] = 0.88; this.particleData[o + 5] = 0.44; this.particleData[o + 6] = 0.16; this.particleData[o + 7] = 0.88;
          } else {
            this.particleData[o + 4] = 0.72; this.particleData[o + 5] = 0.36; this.particleData[o + 6] = 0.08; this.particleData[o + 7] = 0.94;
          }
          count++;
        }
      }
      this.activeParticleCount = count;
    }

    _updateFiring(dt) {
      if (!this.firingActive || !this.kilnSession) { CA.Audio.updateKiln(0); return; }
      const speedMul = Math.max(1.0, this.firingSpeed || 1.0);
      const tick = this.kilnSession.step(dt * speedMul);
      if (!tick) return;

      this.kilnHeat = tick.heat;
      this.firedProgress = tick.firedProgress;
      const targetShift = this.kilnSession.atmo === 'reduction' ? -0.82 : 0.82;
      this.atmoShift = lerp(this.atmoShift, targetShift, dt * 3.0);
      this.vitrification = clamp((this.kilnSession.peakTemp - 960) / 300, 0.2, 1.0);
      this.targetYaw += dt * 0.62;
      CA.Audio.updateKiln(this.kilnHeat);

      if (tick.t > 0.78 && tick.t < 0.96) {
        const pingGap = this.kilnSession.cooling === 'quench' ? 0.14 : 0.45;
        if ((this.kilnSession.glazeKey === 'celadon' || this.kilnSession.glazeKey === 'ge' || this.kilnSession.cooling === 'quench')
            && this.time - this.lastCrackleTime > pingGap) {
          this.lastCrackleTime = this.time;
          CA.Audio.playCracklePing();
        }
      }

      if (this._firingOnProgress) this._firingOnProgress(tick, this.kilnSession);

      if (tick.done) {
        this.firingActive = false;
        this.kilnHeat = 0;
        CA.Audio.updateKiln(0);
        const res = tick.result;
        this.hasFired = true;
        this.firedProgress = 1.0;
        this.vitrification = res.vitrification;
        this.atmoShift = res.atmoShift;
        this.glazeFlow = res.flowAmount;
        this.crackle = res.crackleDensity;
        this.kilnSeed = res.kilnSeed;

        if (res.kilnWarp > 0.002) {
          this.vessel.kilnWarp = res.kilnWarp;
          this.vessel.kilnWarpSeed = res.kilnSeed;
          this.rebuildVesselMesh(true);
        }

        if (res.cracked && this.kintsugi) {
          this.kintsugi.generateCrack(res.crackSeed);
          this._uploadKintsugiTextures();
          this.crackLevel = 1.0;
          CA.Audio.playCrackSnap();
        } else {
          this.crackLevel = 0.0;
        }

        if (this._firingOnComplete) this._firingOnComplete(res);
      }
    }

    _updateTeaRoom(dt) {
      if (this.viewMode !== 'tearoom' || !this.teaRoom) return;
      const tr = this.teaRoom;
      tr.sim.step(dt);

      // Update cup liquid surface mesh smoothly whenever volume changes
      if (Math.abs(tr.sim.cupMl - tr.lastCupMl) > 0.35) {
        tr.lastCupMl = tr.sim.cupMl;
        const frac = clamp(tr.sim.cupMl / tr.sim.cupCapacityMl, 0, 1);
        const liq = CA.Teapot.buildCupLiquidMesh(tr.sim.cupPos[0], frac, tr.cupVessel);
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, tr.liquidGpu.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, liq.vertices, gl.DYNAMIC_DRAW);
      }

      const now = performance.now();
      if (now - this._lastTeaUiTick > 85 && this.cb.onTeaRoomTick) {
        this._lastTeaUiTick = now;
        this.cb.onTeaRoomTick(tr.sim);
      }
    }

    _updateFpsWalk(dt) {
      if (this.viewMode !== 'showroom' || !this.fpsMode) return;
      const speed = 3.2 * dt;
      const fwdX = Math.sin(this.fpsYaw), fwdZ = -Math.cos(this.fpsYaw);
      const rightX = Math.cos(this.fpsYaw), rightZ = Math.sin(this.fpsYaw);
      if (this.keysDown.KeyW || this.keysDown.ArrowUp || this.touchMove.fwd) {
        this.fpsPos[0] += fwdX * speed;
        this.fpsPos[2] += fwdZ * speed;
      }
      if (this.keysDown.KeyS || this.keysDown.ArrowDown || this.touchMove.back) {
        this.fpsPos[0] -= fwdX * speed;
        this.fpsPos[2] -= fwdZ * speed;
      }
      if (this.keysDown.KeyD || this.keysDown.ArrowRight || this.touchMove.right) {
        this.fpsPos[0] += rightX * speed;
        this.fpsPos[2] += rightZ * speed;
      }
      if (this.keysDown.KeyA || this.keysDown.ArrowLeft || this.touchMove.left) {
        this.fpsPos[0] -= rightX * speed;
        this.fpsPos[2] -= rightZ * speed;
      }
      this.fpsPos[0] = clamp(this.fpsPos[0], -6.8, 6.8);
      this.fpsPos[2] = clamp(this.fpsPos[2], 1.8, 11.2);
    }

    _loop(now) {
      if (this._pausedHidden) {
        this._lastFrame = now;
        this._raf = requestAnimationFrame((t) => this._loop(t));
        return;
      }
      const dt = Math.min(0.05, (now - this._lastFrame) / 1000);
      this._lastFrame = now;
      this.time += dt;

      this.camYaw = lerp(this.camYaw, this.targetYaw, 0.14);
      this.camPitch = lerp(this.camPitch, this.targetPitch, 0.14);
      this.camDist = lerp(this.camDist, this.targetDist, 0.14);

      if (this.viewMode === 'showroom') {
        this._updateFpsWalk(dt);
        for (const en of this.showroomEntries) {
          if (this.galleryAutoRotate) en.angle += dt * 0.35;
          en.tapRipple = Math.max(0, en.tapRipple - dt * 1.15);
        }
        CA.Audio.updateWheel(0, 0);
      } else if (this.viewMode === 'tearoom') {
        this._updateTeaRoom(dt);
        CA.Audio.updateWheel(0, 0);
      } else if (this.viewMode === 'sherdlab') {
        if (this.sherdLab && (this.sherdLab.wb.stage === 'fill' || this.sherdLab.wb.stage === 'report')) {
          this.labAngle += dt * 0.28;
        }
        CA.Audio.updateWheel(0, 0);
      } else if (this.viewMode === 'kilnlab') {
        if (this.galleryAutoRotate) this.labAngle += dt * 0.34;
        if (this.kilnLab) {
          for (const en of this.kilnLab.entries) en.tapRipple = Math.max(0, en.tapRipple - dt * 1.15);
        }
        CA.Audio.updateWheel(0, 0);
      } else {
        let effectiveRpm = 0;
        if (this.stage === 'sculpt') {
          effectiveRpm = (this.vessel.collapsed || this._isAsymTool()) ? 0 : this.wheelRpm;
        } else if (this.stage === 'glaze') {
          effectiveRpm = this.glazeSpinning ? 22 : 0;
        } else if (this.stage === 'fire') {
          effectiveRpm = this.firingActive ? 14 : 5;
        } else if (this.stage === 'gallery') {
          effectiveRpm = (!this.kintsugiMode && (this.galleryAutoRotate || this.recording)) ? 10 : 0;
        }

        this.wheelAngle += (effectiveRpm * Math.PI * 2 / 60) * dt;
        const targetStageVal = this.stage === 'sculpt' ? 0 : this.stage === 'glaze' ? 1 : this.stage === 'fire' ? 2 : 3;
        this.stageVal = lerp(this.stageVal, targetStageVal, 0.1);
        this.galleryBlend = lerp(this.galleryBlend, this.stage === 'gallery' ? 1 : 0, 0.08);
        this.tapRipple = Math.max(0, this.tapRipple - dt * 1.15);

        if (this.stage === 'sculpt' && !this.vessel.collapsed && !this._isAsymTool()) {
          CA.Audio.updateWheel(effectiveRpm, this.sculptPressure);
          this.sculptPressure *= 0.88;
        } else {
          CA.Audio.updateWheel(0, 0);
        }
      }

      this._tickWheelBandHold();
      this._updateFiring(dt);
      this._updateParticles(dt);
      if (this.painter.dirty) this._uploadPaintTextures();
      if (this.kintsugi && this.kintsugi.dirty) this._uploadKintsugiTextures();

      this._render();
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }

    _drawVesselUniforms(gl, prog, cfg) {
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uModel'), false, cfg.modelMat);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uViewProj'), false, cfg.vp);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uCamPos'), cfg.eye);
      gl.uniform1f(gl.getUniformLocation(prog, 'uTime'), this.time);
      gl.uniform1f(gl.getUniformLocation(prog, 'uStage'), cfg.stageVal);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFired'), cfg.firedProgress);
      gl.uniform1f(gl.getUniformLocation(prog, 'uVitrification'), cfg.vitrification);
      gl.uniform1f(gl.getUniformLocation(prog, 'uAtmoShift'), cfg.atmoShift);
      gl.uniform1f(gl.getUniformLocation(prog, 'uGlazeFlow'), cfg.glazeFlow);
      gl.uniform1f(gl.getUniformLocation(prog, 'uGlazeThick'), cfg.glazeThick);
      gl.uniform1f(gl.getUniformLocation(prog, 'uKilnSeed'), cfg.kilnSeed);
      gl.uniform1f(gl.getUniformLocation(prog, 'uKilnHeat'), cfg.kilnHeat);
      gl.uniform1i(gl.getUniformLocation(prog, 'uGlazeId'), cfg.glazeId);
      gl.uniform1f(gl.getUniformLocation(prog, 'uCrackle'), cfg.crackle);
      gl.uniform1f(gl.getUniformLocation(prog, 'uSmoothness'), cfg.smoothness);
      gl.uniform1f(gl.getUniformLocation(prog, 'uMoisture'), cfg.moisture);
      gl.uniform1f(gl.getUniformLocation(prog, 'uHoverY'), cfg.hoverY);
      gl.uniform1f(gl.getUniformLocation(prog, 'uHoverSigma'), cfg.hoverSigma);
      gl.uniform1f(gl.getUniformLocation(prog, 'uTapRipple'), cfg.tapRipple);
      gl.uniform1f(gl.getUniformLocation(prog, 'uWobbleAmp'), cfg.wobbleAmp);
      gl.uniform1i(gl.getUniformLocation(prog, 'uLightPreset'), cfg.lightId);

      // v3.0 + v4.0 + v5.0 Uniforms
      gl.uniform1f(gl.getUniformLocation(prog, 'uCutaway'), cfg.cutaway);
      gl.uniform1f(gl.getUniformLocation(prog, 'uReflection'), cfg.reflection);
      gl.uniform1f(gl.getUniformLocation(prog, 'uReflOpacity'), cfg.reflOpacity);
      gl.uniform1f(gl.getUniformLocation(prog, 'uReflBoundsX'), cfg.reflBoundsX);
      gl.uniform1f(gl.getUniformLocation(prog, 'uReflBoundsZ'), cfg.reflBoundsZ);
      gl.uniform1f(gl.getUniformLocation(prog, 'uCrackLevel'), cfg.crackLevel);
      gl.uniform1i(gl.getUniformLocation(prog, 'uKintsugiMetal'), cfg.kintsugiMetal);
      gl.uniform1f(gl.getUniformLocation(prog, 'uKintsugiFindMode'), cfg.kintsugiFindMode);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uCrackNodes'), cfg.crackNodes || EMPTY_NODES);
      gl.uniform4fv(gl.getUniformLocation(prog, 'uPaintCursor'), cfg.paintCursor || ZERO_CURSOR);
      gl.uniform1i(gl.getUniformLocation(prog, 'uPaintSym'), cfg.paintSym || 1);
      gl.uniform1f(gl.getUniformLocation(prog, 'uWallStress'), cfg.wallStress || 0);
      gl.uniform4fv(gl.getUniformLocation(prog, 'uAgePatina'), cfg.agePatina || ZERO_PATINA);
      gl.uniform1f(gl.getUniformLocation(prog, 'uMudLevel'), cfg.mudLevel || 0);
      gl.uniform4fv(gl.getUniformLocation(prog, 'uOverrideTint'), cfg.overrideTint || ZERO_TINT);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, cfg.texPaint || this.texBlank);
      gl.uniform1i(gl.getUniformLocation(prog, 'uPaintTex'), 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, cfg.texGold || this.texBlank);
      gl.uniform1i(gl.getUniformLocation(prog, 'uGoldTex'), 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, cfg.texCrack || this.texBlank);
      gl.uniform1i(gl.getUniformLocation(prog, 'uCrackTex'), 2);

      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, cfg.texKintsugi || this.texBlank);
      gl.uniform1i(gl.getUniformLocation(prog, 'uKintsugiTex'), 3);

      gl.bindVertexArray(cfg.vao);
      gl.drawElements(gl.TRIANGLES, cfg.indexCount, gl.UNSIGNED_INT, 0);
    }

    _buildRenderList(vp, eye, lightId) {
      // === MODE 5: PRIVATE 3D MUSEUM ===
      if (this.viewMode === 'showroom') {
        return this.showroomEntries.map((en) => {
          const r = en.firingResult;
          const rot = mat4RotateY(en.angle);
          const trans = mat4Translate(en.offsetX, 0, 0);
          return {
            vao: en.meshGpu.vao, indexCount: en.meshGpu.indexCount,
            texPaint: en.texPaint, texGold: en.texGold,
            texCrack: en.texCrack, texKintsugi: en.texKintsugi,
            uprightMat: mat4Multiply(trans, rot),
            reflMat: mat4Multiply(trans, mat4Multiply(mat4Scale(1, -1, 1), rot)),
            vp, eye, lightId,
            stageVal: 3.0, firedProgress: 1.0,
            vitrification: r.vitrification ?? 1.0,
            atmoShift: r.atmoShift ?? -0.6,
            glazeFlow: r.flowAmount ?? 0.0,
            glazeThick: en.glazeThick,
            kilnSeed: r.kilnSeed ?? 0.42,
            kilnHeat: 0.0,
            glazeId: en.glazeId,
            crackle: r.crackleDensity ?? 0.0,
            smoothness: en.vessel.smoothness,
            moisture: 0.2,
            hoverY: -1, hoverSigma: 0.2,
            tapRipple: en.tapRipple, wobbleAmp: 0.0,
            cutaway: 0.0,
            reflBoundsX: 5.88, reflBoundsZ: 1.44,
            crackLevel: en.hasVisualCrack ? 1.0 : 0.0,
            kintsugiMetal: en.kintsugiMetal ?? 0,
            kintsugiFindMode: 0.0,
            crackNodes: EMPTY_NODES,
            paintCursor: ZERO_CURSOR, paintSym: 1, wallStress: 0.0,
            agePatina: en.agePatina || ZERO_PATINA,
            mudLevel: 0.0, overrideTint: ZERO_TINT,
          };
        });
      }

      // === MODE 2: CHINESE TEA ROOM POURING SANDBOX ===
      if (this.viewMode === 'tearoom' && this.teaRoom) {
        const tr = this.teaRoom;
        const sim = tr.sim;
        const potMat = sim.getPotModelMatrix();
        const lidMat = sim.getLidModelMatrix(potMat);
        const cupMat = mat4Translate(sim.cupPos[0], sim.cupPos[1], sim.cupPos[2]);
        const mirrorY = mat4Scale(1, -1, 1);
        const baseCfg = {
          vp, eye, lightId,
          stageVal: 3.0, firedProgress: this.hasFired ? 1.0 : 0.88,
          vitrification: this.hasFired ? this.vitrification : 0.92,
          atmoShift: this.atmoShift, glazeFlow: this.glazeFlow, glazeThick: this.glazeThick,
          kilnSeed: this.kilnSeed, kilnHeat: 0.0,
          glazeId: this.glazeId < 0 ? 1 : this.glazeId,
          crackle: this.crackle, smoothness: this.vessel.smoothness, moisture: 0.2,
          hoverY: -1, hoverSigma: 0.2, tapRipple: 0, wobbleAmp: 0, cutaway: 0,
          reflBoundsX: 5.88, reflBoundsZ: 1.44,
          crackLevel: this.crackLevel, kintsugiMetal: this.kintsugi ? this.kintsugi.metalType : 0,
          kintsugiFindMode: 0, crackNodes: EMPTY_NODES, paintCursor: ZERO_CURSOR, paintSym: 1, wallStress: 0,
          agePatina: this.agePatina, mudLevel: 0, overrideTint: ZERO_TINT,
        };
        const out = [
          {
            ...baseCfg,
            vao: tr.bodyGpu.vao, indexCount: tr.bodyGpu.indexCount,
            texPaint: this.texPaint, texGold: this.texGold, texCrack: this.texCrack, texKintsugi: this.texKintsugi,
            uprightMat: potMat, reflMat: mat4Multiply(mirrorY, potMat),
          },
        ];
        if (tr.lidGpu) {
          out.push({
            ...baseCfg,
            vao: tr.lidGpu.vao, indexCount: tr.lidGpu.indexCount,
            texPaint: this.texPaint, texGold: this.texGold, texCrack: this.texCrack, texKintsugi: this.texKintsugi,
            uprightMat: lidMat, reflMat: mat4Multiply(mirrorY, lidMat),
          });
        }
        // Matching Song Teabowl
        out.push({
          ...baseCfg,
          vao: tr.cupGpu.vao, indexCount: tr.cupGpu.indexCount,
          texPaint: this.texBlank, texGold: this.texBlank, texCrack: this.texBlank, texKintsugi: this.texBlank,
          glazeId: tr.cupGlazeId, crackle: 0.25, crackLevel: 0, agePatina: ZERO_PATINA,
          uprightMat: cupMat, reflMat: mat4Multiply(mirrorY, cupMat),
        });
        // Rising Amber Tea Surface inside Teabowl!
        if (sim.cupMl > 1.5) {
          out.push({
            ...baseCfg,
            vao: tr.liquidGpu.vao, indexCount: tr.liquidGpu.indexCount,
            texPaint: this.texBlank, texGold: this.texBlank, texCrack: this.texBlank, texKintsugi: this.texBlank,
            glazeId: 0, crackle: 0, crackLevel: 0, agePatina: ZERO_PATINA,
            overrideTint: [0.60, 0.31, 0.08, 0.94],
            uprightMat: mat4Identity(), reflMat: mat4Scale(1, -1, 1),
          });
        }
        return out;
      }

      // === MODE 3: 《碎玉重生》 3D ARCHAEOLOGICAL SHERD WORKBENCH ===
      if (this.viewMode === 'sherdlab' && this.sherdLab) {
        const wb = this.sherdLab.wb;
        const out = [];
        const mirrorY = mat4Scale(1, -1, 1);
        for (let i = 0; i < wb.sherds.length; i++) {
          const sh = wb.sherds[i];
          const m = this._getSherdWorldMatrix(sh, i);
          if (!m) continue;
          const gpu = this.sherdLab.sherdMeshes[i];
          let overrideTint = ZERO_TINT;
          if (sh.isMissing) {
            if (wb.fillMode === 'bisque') overrideTint = [0.85, 0.80, 0.72, 0.92];
            else if (wb.fillMode === 'kintsugi') overrideTint = [0.96, 0.77, 0.28, 0.95];
          } else if (i === wb.selectedIdx && wb.stage !== 'report') {
            overrideTint = [0.95, 0.76, 0.36, 0.16];
          }
          out.push({
            vao: gpu.vao, indexCount: gpu.indexCount,
            texPaint: (sh.isDecoy || (sh.isMissing && wb.fillMode !== 'paint')) ? this.texBlank : this.sherdLab.texPaint,
            texGold: (sh.isDecoy || sh.isMissing) ? this.texBlank : this.sherdLab.texGold,
            texCrack: this.texBlank, texKintsugi: this.texBlank,
            uprightMat: m, reflMat: mat4Multiply(mirrorY, m),
            vp, eye, lightId,
            stageVal: 3.0, firedProgress: 1.0, vitrification: 0.96,
            atmoShift: -0.65, glazeFlow: 0.12, glazeThick: 0.90, kilnSeed: 0.42, kilnHeat: 0.0,
            glazeId: sh.glazeId, crackle: sh.glazeKey === 'celadon' || sh.glazeKey === 'ge' ? 0.55 : 0.08,
            smoothness: 0.85, moisture: 0.2,
            hoverY: -1, hoverSigma: 0.2, tapRipple: 0, wobbleAmp: 0, cutaway: 0,
            reflBoundsX: 5.88, reflBoundsZ: 1.44,
            crackLevel: 0, kintsugiMetal: 0, kintsugiFindMode: 0,
            crackNodes: EMPTY_NODES, paintCursor: ZERO_CURSOR, paintSym: 1, wallStress: 0,
            agePatina: [0.22, 0.28, 0.35, 0.20],
            mudLevel: sh.isMissing ? 0.0 : sh.mud,
            overrideTint,
          });
        }
        return out;
      }

      // === MODE 4: 「窑火实验室」 4-WAY COMPARATIVE FIRING ===
      if (this.viewMode === 'kilnlab' && this.kilnLab) {
        const sel = this.kilnLab.manager.selectedIdx;
        return this.kilnLab.entries.map((en) => {
          const r = en.result;
          const rot = mat4RotateY(this.labAngle);
          const trans = mat4Translate(en.offsetX, 0, 0);
          return {
            vao: en.meshGpu.vao, indexCount: en.meshGpu.indexCount,
            texPaint: this.texPaint, texGold: this.texGold,
            texCrack: en.texCrack, texKintsugi: this.texBlank,
            uprightMat: mat4Multiply(trans, rot),
            reflMat: mat4Multiply(trans, mat4Multiply(mat4Scale(1, -1, 1), rot)),
            vp, eye, lightId,
            stageVal: 3.0, firedProgress: 1.0,
            vitrification: r.vitrification,
            atmoShift: r.atmoShift,
            glazeFlow: r.flowAmount,
            glazeThick: en.group.glazeThickness,
            kilnSeed: r.kilnSeed,
            kilnHeat: 0.0,
            glazeId: this.kilnLab.glazeId < 0 ? 1 : this.kilnLab.glazeId,
            crackle: r.crackleDensity,
            smoothness: en.vessel.smoothness,
            moisture: 0.2,
            hoverY: -1, hoverSigma: 0.2,
            tapRipple: en.tapRipple, wobbleAmp: 0, cutaway: 0,
            reflBoundsX: 5.88, reflBoundsZ: 1.44,
            crackLevel: r.cracked ? 1.0 : 0.0,
            kintsugiMetal: 0, kintsugiFindMode: 0,
            crackNodes: EMPTY_NODES, paintCursor: ZERO_CURSOR, paintSym: 1, wallStress: 0,
            agePatina: ZERO_PATINA, mudLevel: 0.0,
            overrideTint: en.idx === sel ? [0.95, 0.80, 0.42, 0.06] : ZERO_TINT,
          };
        });
      }

      // === MODE 1: MAIN WORKSHOP ===
      const nodesArr = new Float32Array(9);
      if (this.kintsugi && this.kintsugi.nodes) {
        for (let i = 0; i < Math.min(3, this.kintsugi.nodes.length); i++) {
          const nd = this.kintsugi.nodes[i];
          nodesArr[i * 3] = nd.u;
          nodesArr[i * 3 + 1] = nd.v;
          nodesArr[i * 3 + 2] = nd.found ? 1.0 : 0.0;
        }
      }
      const isFindMode = this.kintsugiMode && this.kintsugi && this.kintsugi.stage === 'find' ? 1.0 : 0.0;
      const rot = mat4RotateY(this.wheelAngle);

      return [{
        vao: this.vesselVao, indexCount: this.vesselIndexCount,
        texPaint: this.texPaint, texGold: this.texGold,
        texCrack: this.texCrack, texKintsugi: this.texKintsugi,
        uprightMat: rot,
        reflMat: mat4Multiply(mat4Scale(1, -1, 1), rot),
        vp, eye, lightId,
        stageVal: this.stageVal, firedProgress: this.firedProgress,
        vitrification: this.vitrification,
        atmoShift: this.atmoShift,
        glazeFlow: this.glazeFlow,
        glazeThick: this.glazeThick,
        kilnSeed: this.kilnSeed,
        kilnHeat: this.kilnHeat,
        glazeId: this.glazeId,
        crackle: this.crackle,
        smoothness: this.vessel.smoothness,
        moisture: this.vessel.moisture,
        hoverY: this.hoverY,
        hoverSigma: this.sculptBrushSigma * this.vessel.height,
        tapRipple: this.tapRipple,
        wobbleAmp: this.stage === 'sculpt' ? this.vessel.wobbleAmp : 0.0,
        cutaway: this.cutaway ? 1.0 : 0.0,
        reflBoundsX: 1.52, reflBoundsZ: 1.52,
        crackLevel: this.crackLevel,
        kintsugiMetal: this.kintsugi ? this.kintsugi.metalType : 0,
        kintsugiFindMode: isFindMode,
        crackNodes: nodesArr,
        paintCursor: this.paintCursor,
        paintSym: this.paintSym,
        wallStress: this.vessel.stress,
        agePatina: this.stage === 'gallery' ? this.agePatina : ZERO_PATINA,
        mudLevel: 0.0,
        overrideTint: ZERO_TINT,
      }];
    }

    _drawLoupeOverlay() {
      if (!this.loupeEnabled) return;
      if (!this.loupeCanvas) this.loupeCanvas = document.getElementById('loupeCanvas');
      const lc = this.loupeCanvas;
      if (!lc || !this._loupePointer) return;

      const { localX, localY, rectW, rectH } = this._loupePointer;
      const w = lc.width, h = lc.height;
      const ctx = lc.getContext('2d');

      // Position circular loupe neatly offset from cursor inside viewport
      const leftPx = clamp(localX + 24, 12, Math.max(12, rectW - w - 12));
      const topPx = clamp(localY - h * 0.5, 12, Math.max(12, rectH - h - 12));
      lc.style.left = `${leftPx}px`;
      lc.style.top = `${topPx}px`;

      const dpr = this.dpr || 1;
      const zoom = 2.8;
      const srcW = (w / zoom) * dpr;
      const srcH = (h / zoom) * dpr;
      const sx = clamp(localX * dpr - srcW * 0.5, 0, Math.max(0, this.canvas.width - srcW));
      const sy = clamp(localY * dpr - srcH * 0.5, 0, Math.max(0, this.canvas.height - srcH));

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(this.canvas, sx, sy, srcW, srcH, 0, 0, w, h);

      // Subtle optical museum reticle & magnification badge
      ctx.strokeStyle = 'rgba(200, 168, 112, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 12, h / 2); ctx.lineTo(w / 2 + 12, h / 2);
      ctx.moveTo(w / 2, h / 2 - 12); ctx.lineTo(w / 2, h / 2 + 12);
      ctx.stroke();

      ctx.fillStyle = 'rgba(15, 18, 22, 0.65)';
      ctx.fillRect(w / 2 - 24, h - 24, 48, 16);
      ctx.fillStyle = '#e5cf9c';
      ctx.font = '600 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('2.8× 釉检', w / 2, h - 12);
      ctx.restore();
    }

    _render() {
      const gl = this.gl;
      const { eye, vp } = this._getCameraMatrices();
      const lightCfg = LIGHT_BACKDROPS[this.lightKey] || LIGHT_BACKDROPS.morning;

      gl.clearColor(lightCfg.center[0], lightCfg.center[1], lightCfg.center[2], 1.0);
      gl.stencilMask(0xFF);
      gl.clearStencil(0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

      // 1. Backdrop
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.STENCIL_TEST);
      gl.useProgram(this.progBackdrop);
      gl.uniform3fv(gl.getUniformLocation(this.progBackdrop, 'uBgTop'), lightCfg.top);
      gl.uniform3fv(gl.getUniformLocation(this.progBackdrop, 'uBgCenter'), lightCfg.center);
      gl.uniform3fv(gl.getUniformLocation(this.progBackdrop, 'uBgBottom'), lightCfg.bottom);
      gl.uniform1f(gl.getUniformLocation(this.progBackdrop, 'uKilnHeat'), this.viewMode === 'workshop' ? this.kilnHeat : 0);
      gl.uniform1f(gl.getUniformLocation(this.progBackdrop, 'uTime'), this.time);
      gl.uniform1i(gl.getUniformLocation(this.progBackdrop, 'uLightPreset'), lightCfg.id);
      gl.bindVertexArray(this.backdropVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);

      const useWidePlinth = this.viewMode !== 'workshop';
      const stageModel = useWidePlinth ? mat4Identity() : mat4RotateY(this.wheelAngle);
      const stageVao = useWidePlinth ? this.showroomPlinthVao : this.stageVao;
      const stageCount = useWidePlinth ? this.showroomPlinthIndexCount : this.stageIndexCount;
      const stageTopCount = useWidePlinth ? this.showroomPlinthTopIndexCount : this.stageTopIndexCount;

      const doReflection = (this.galleryBlend > 0.08 || useWidePlinth) && !this.cutaway && eye[1] > 0.05 && this.viewMode !== 'sherdlab';
      const reflOpacity = (this.lightKey === 'morning' ? 0.22 : 0.34) * (useWidePlinth ? 1.0 : this.galleryBlend);

      // 2. Stage / Wheel / Wide Plinth
      gl.useProgram(this.progStage);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progStage, 'uModel'), false, stageModel);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progStage, 'uViewProj'), false, vp);
      gl.uniform3fv(gl.getUniformLocation(this.progStage, 'uCamPos'), eye);
      gl.uniform1f(gl.getUniformLocation(this.progStage, 'uGalleryBlend'), useWidePlinth ? (this.viewMode === 'tearoom' ? 0.25 : 1.0) : this.galleryBlend);
      gl.uniform1f(gl.getUniformLocation(this.progStage, 'uFootRadius'), this.vessel.radii[0]);
      gl.uniform1f(gl.getUniformLocation(this.progStage, 'uMaxRadius'), this.vessel.getMaxRadius());
      gl.uniform1f(gl.getUniformLocation(this.progStage, 'uKilnHeat'), useWidePlinth ? 0.0 : this.kilnHeat);
      gl.uniform1i(gl.getUniformLocation(this.progStage, 'uLightPreset'), lightCfg.id);
      gl.uniform1f(gl.getUniformLocation(this.progStage, 'uShowroomMode'), useWidePlinth ? 1.0 : 0.0);
      gl.bindVertexArray(stageVao);

      if (doReflection) {
        gl.enable(gl.STENCIL_TEST);
        gl.stencilMask(0xFF);
        gl.stencilFunc(gl.ALWAYS, 1, 0xFF);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        gl.drawElements(gl.TRIANGLES, stageTopCount, gl.UNSIGNED_INT, 0);
        gl.stencilFunc(gl.ALWAYS, 0, 0xFF);
        gl.drawElements(gl.TRIANGLES, stageCount - stageTopCount, gl.UNSIGNED_INT, stageTopCount * 4);
      } else {
        gl.drawElements(gl.TRIANGLES, stageCount, gl.UNSIGNED_INT, 0);
      }

      const renderList = this._buildRenderList(vp, eye, lightCfg.id);

      // 2b. Planar Mirror Reflection Pass (strictly clipped to top surface stencil == 1)
      if (doReflection) {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.stencilMask(0x00);
        gl.stencilFunc(gl.EQUAL, 1, 0xFF);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);

        gl.useProgram(this.progCeramic);

        gl.colorMask(false, false, false, false);
        gl.depthMask(true);
        gl.depthFunc(gl.LEQUAL);
        for (const item of renderList) {
          this._drawVesselUniforms(gl, this.progCeramic, {
            ...item, modelMat: item.reflMat, reflection: 1.0, reflOpacity,
          });
        }

        gl.colorMask(true, true, true, true);
        gl.depthFunc(gl.EQUAL);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        for (const item of renderList) {
          this._drawVesselUniforms(gl, this.progCeramic, {
            ...item, modelMat: item.reflMat, reflection: 1.0, reflOpacity,
          });
        }

        gl.disable(gl.BLEND);
        gl.disable(gl.STENCIL_TEST);
        gl.stencilMask(0xFF);
        gl.depthMask(true);
        gl.depthFunc(gl.LEQUAL);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.colorMask(false, false, false, false);
        gl.useProgram(this.progStage);
        gl.bindVertexArray(stageVao);
        gl.drawElements(gl.TRIANGLES, stageCount, gl.UNSIGNED_INT, 0);
        gl.colorMask(true, true, true, true);
      }

      // 3. Upright Ceramic Vessel(s) / Teapot + Cup / Sherds / 4-Way Lab Samples
      gl.useProgram(this.progCeramic);
      for (const item of renderList) {
        this._drawVesselUniforms(gl, this.progCeramic, {
          ...item, modelMat: item.uprightMat, reflection: 0.0, reflOpacity: 0.0,
        });
      }

      // 4. Target Ghost Silhouette (Workshop Sculpt only)
      if (this.viewMode === 'workshop' && this.showGhost && this.stage === 'sculpt' && this.ghostIndexCount > 0) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.useProgram(this.progGhost);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.progGhost, 'uViewProj'), false, vp);
        gl.uniform3fv(gl.getUniformLocation(this.progGhost, 'uCamPos'), eye);
        gl.uniform1f(gl.getUniformLocation(this.progGhost, 'uTime'), this.time);
        gl.uniform1f(gl.getUniformLocation(this.progGhost, 'uMatch'), this.commissionMatch / 100);
        gl.bindVertexArray(this.ghostVao);
        gl.drawElements(gl.TRIANGLES, this.ghostIndexCount, gl.UNSIGNED_INT, 0);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }

      // 5. Particles (Ambient Dust + Clay + Kiln Embers + Kintsugi Gold Sparks + Tea Stream!)
      if (this.activeParticleCount > 0) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.useProgram(this.progParticle);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.progParticle, 'uViewProj'), false, vp);
        gl.uniform1f(gl.getUniformLocation(this.progParticle, 'uDpr'), this.dpr || 1);
        gl.bindVertexArray(this.particleVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.particleVbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particleData.subarray(0, this.activeParticleCount * 8));
        gl.drawArrays(gl.POINTS, 0, this.activeParticleCount);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);

      // 6. Optical 2.8× Loupe Overlay
      this._drawLoupeOverlay();
    }

    captureThumbnail() {
      const thumb = document.createElement('canvas');
      thumb.width = 400; thumb.height = 300;
      const ctx = thumb.getContext('2d');
      const sw = this.canvas.width, sh = this.canvas.height;
      let cw = sw, ch = sh, sx = 0, sy = 0;
      if (sw / sh > 4 / 3) { cw = sh * 4 / 3; sx = (sw - cw) / 2; }
      else { ch = sw * 3 / 4; sy = (sh - ch) / 2; }
      ctx.drawImage(this.canvas, sx, sy, cw, ch, 0, 0, 400, 300);
      return thumb.toDataURL('image/jpeg', 0.88);
    }

    generateMuseumPoster({
      title, glazeName, specs, score, sealText, kilnNote,
      kintsugiScore = null, customSeal = '天工瓷坊',
      collectorName = '', collectorQuote = '', valuationTaels = null,
    }) {
      const pw = 1080, ph = 1440;
      const c = document.createElement('canvas');
      c.width = pw; c.height = ph;
      const ctx = c.getContext('2d');
      const isPaper = this.lightKey === 'morning';

      // Classical Song–Ming Xuan Silk Scroll Background
      ctx.fillStyle = isPaper ? '#f4efe3' : '#121619';
      ctx.fillRect(0, 0, pw, ph);

      // Double-Ruled Classical Song-Edition Frame + Corner Fretwork
      const lineMain = isPaper ? 'rgba(68, 52, 34, 0.30)' : 'rgba(206, 172, 114, 0.36)';
      const lineSub  = isPaper ? 'rgba(142, 105, 50, 0.16)' : 'rgba(206, 172, 114, 0.16)';
      ctx.strokeStyle = lineMain; ctx.lineWidth = 2.5;
      ctx.strokeRect(34, 34, pw - 68, ph - 68);
      ctx.strokeStyle = lineSub; ctx.lineWidth = 1.2;
      ctx.strokeRect(43, 43, pw - 86, ph - 86);

      // Four-Corner Classical Brackets
      ctx.strokeStyle = isPaper ? '#8e6932' : '#cfa96e';
      ctx.lineWidth = 3;
      for (const [cx, cy, sx, sy] of [[34,34,1,1],[pw-34,34,-1,1],[34,ph-34,1,-1],[pw-34,ph-34,-1,-1]]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + sy * 28); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * 28, cy);
        ctx.stroke();
      }

      const sw = this.canvas.width, sh = this.canvas.height;
      const frameW = pw - 116, frameH = 880;
      const scale = Math.max(frameW / sw, frameH / sh);
      const dw = sw * scale, dh = sh * scale;

      ctx.save();
      ctx.beginPath(); ctx.rect(58, 58, frameW, frameH); ctx.clip();
      ctx.drawImage(this.canvas, 58 + (frameW - dw) / 2, 58 + (frameH - dh) / 2, dw, dh);
      const grad = ctx.createLinearGradient(0, 780, 0, 938);
      grad.addColorStop(0, isPaper ? 'rgba(244,239,227,0)' : 'rgba(18,22,25,0)');
      grad.addColorStop(1, isPaper ? 'rgba(244,239,227,1)' : 'rgba(18,22,25,1)');
      ctx.fillStyle = grad;
      ctx.fillRect(58, 780, frameW, 158);
      ctx.restore();

      const valBadge = valuationTaels ? `   ·   汴京雅集润格 ${valuationTaels} 两` : '';
      ctx.fillStyle = isPaper ? '#396b62' : '#cfa96e';
      ctx.font = '600 20px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(`天工瓷坊 · 宋明雅集典藏立轴${valBadge}`, 82, 1004);

      ctx.fillStyle = isPaper ? '#221c16' : '#f2ece0';
      ctx.font = '700 50px "Songti SC", "SimSun", Georgia, serif';
      ctx.fillText(title || '素雅瓷瓶', 82, 1076);

      ctx.fillStyle = isPaper ? '#5e564a' : '#aca497';
      ctx.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(`${glazeName}   |   高 ${specs.heightCm.toFixed(1)} cm · 腹径 ${specs.maxDiaCm.toFixed(1)} cm · 最薄壁 ${specs.minWallMm.toFixed(1)} mm`, 82, 1132);

      if (collectorQuote) {
        ctx.fillStyle = isPaper ? '#755628' : '#d5b37c';
        ctx.font = '400 20px "Songti SC", "SimSun", serif';
        const colLine = `${collectorName ? collectorName + '题跋：' : ''}${collectorQuote}`.slice(0, 40);
        ctx.fillText(colLine, 82, 1182);
      }

      const dateStr = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
      const kStr = kintsugiScore != null ? ` · 金缮 ${kintsugiScore}分` : '';
      ctx.fillStyle = isPaper ? '#7a7266' : '#857e73';
      ctx.font = '400 19px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(`${kilnNote || '正烧成器'}   |   总评 ${score}分${kStr}   |   底款：${customSeal}   |   ${dateStr}`, 82, 1236);

      ctx.fillStyle = isPaper ? 'rgba(57, 107, 98, 0.72)' : 'rgba(114, 179, 167, 0.75)';
      ctx.font = '500 17px ui-monospace, Consolas, monospace';
      ctx.fillText('在线赏玩工坊 · z2812100.github.io/celadon-atelier', 82, 1366);

      // Cinnabar Appraisal Seal
      ctx.save();
      ctx.translate(932, 1084);
      ctx.rotate(-0.05);
      ctx.fillStyle = 'rgba(168, 50, 37, 0.12)';
      ctx.strokeStyle = '#a83225';
      ctx.lineWidth = 4;
      ctx.fillRect(-52, -52, 104, 104);
      ctx.strokeRect(-52, -52, 104, 104);
      ctx.fillStyle = '#a83225';
      ctx.font = '700 31px "Songti SC", "SimSun", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = (sealText || '天工\n雅器').split('\n');
      ctx.fillText(lines[0] || '天工', 0, -17);
      ctx.fillText(lines[1] || '雅器', 0, 21);
      ctx.restore();

      // Reign / Studio Bottom 4-Char Seal
      const mark = (customSeal || '天工瓷坊').slice(0, 4).padEnd(4, '制');
      ctx.save();
      ctx.translate(932, 1336);
      ctx.strokeStyle = isPaper ? '#2a4a82' : '#7ca4e6';
      ctx.lineWidth = 2;
      ctx.strokeRect(-32, -32, 64, 64);
      ctx.strokeRect(-27, -27, 54, 54);
      ctx.fillStyle = isPaper ? '#2a4a82' : '#7ca4e6';
      ctx.font = '700 18px "Songti SC", "SimSun", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mark[0], 11, -11);
      ctx.fillText(mark[1], 11, 12);
      ctx.fillText(mark[2], -11, -11);
      ctx.fillText(mark[3], -11, 12);
      ctx.restore();

      return c.toDataURL('image/png');
    }

    recordTurntableVideo(durationMs = 5600, onProgress, onDone, onError) {
      if (this.recording) return;
      if (typeof MediaRecorder === 'undefined' || !this.canvas.captureStream) {
        if (onError) onError('当前预览环境不支持画布视频录制，请在 Chrome/Edge 中打开。');
        return;
      }
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
      try {
        const stream = this.canvas.captureStream(30);
        const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4500000 } : undefined);
        const chunks = [];
        recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
        recorder.onstop = () => { this.recording = false; if (onDone) onDone(new Blob(chunks, { type: mime || 'video/webm' })); };
        this.recording = true;
        const startYaw = this.targetYaw, startTime = performance.now();
        recorder.start(100);
        const tick = () => {
          if (!this.recording) return;
          const p = clamp((performance.now() - startTime) / durationMs, 0, 1);
          this.targetYaw = startYaw + p * Math.PI * 2;
          this.targetPitch = 0.25 + Math.sin(p * Math.PI * 2) * 0.08;
          if (onProgress) onProgress(p);
          if (p >= 1) recorder.stop();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } catch (err) {
        this.recording = false;
        if (onError) onError('视频录制失败：' + err.message);
      }
    }

    recordMuseumTourVideo(durationMs = 6800, onProgress, onDone, onError) {
      if (this.recording || this.viewMode !== 'showroom' || !this.showroomEntries.length) return;
      if (typeof MediaRecorder === 'undefined' || !this.canvas.captureStream) {
        if (onError) onError('当前预览环境不支持画布视频录制，请在 Chrome/Edge 中打开。');
        return;
      }
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
      try {
        const stream = this.canvas.captureStream(30);
        const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4500000 } : undefined);
        const chunks = [];
        recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
        recorder.onstop = () => { this.recording = false; this.resetShowroomOverview(); if (onDone) onDone(new Blob(chunks, { type: mime || 'video/webm' })); };
        this.recording = true;
        this.fpsMode = false;
        const minX = this.showroomEntries[0].offsetX;
        const maxX = this.showroomEntries[this.showroomEntries.length - 1].offsetX;
        const startTime = performance.now();
        recorder.start(100);
        const tick = () => {
          if (!this.recording) return;
          const p = clamp((performance.now() - startTime) / durationMs, 0, 1);
          const ease = p * p * (3 - 2 * p);
          this.targetLookX = lerp(minX, maxX, ease);
          this.targetYaw = lerp(-0.34, 0.34, ease);
          this.targetPitch = 0.19 + Math.sin(p * Math.PI) * 0.08;
          this.targetDist = lerp(6.2, 8.6, Math.sin(p * Math.PI));
          if (onProgress) onProgress(p);
          if (p >= 1) recorder.stop();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } catch (err) {
        this.recording = false;
        if (onError) onError('巡展录像失败：' + err.message);
      }
    }
  }

  return { AtelierEngine };
})();
