// Application Controller v5.0 — Complete Integration of All 7 Round-5 Pillars:
// P0 Fixes (Strict 4-Stage Kintsugi, Metric GLB, 3D Asymmetric Physics, Structural Qinghua Check, Dynamic History, Kiln-Baked GLB)
// + Functional Parametric Teapot & Chinese Tea Room Pouring Sandbox («茶室试壶»)
// + 《碎玉重生》 True 3D Voronoi Sherd Excavation & Restoration Workbench
// + 「百年窑记」 800-Year Procedural Ceramic Chronicle & Sherd Loop
// + 「窑火实验室」 4-Way Comparative Firing & Deterministic Recipe Exchange (.JSON)
// + Calligraphic Ink-Wash Brush & Live 2D UV Unroll Painting Studio
// + Roamable First-Person Private 3D Museum + 2.8× Optical Loupe + Editable .celadon.json Project Exchange
(() => {
  const {
    PRESETS, ATTACHMENTS, DEFAULT_PART_PARAMS, COMMISSIONS, LOST_ARCHIVES, COMPENDIUM_TRAITS,
    getCraftsmanRank, generateDailyCommission, VesselModel,
  } = CA.Geometry;
  const { GLAZES, PIGMENTS, GlazePainter, suggestVesselName } = CA.Glaze;
  const { KintsugiStudio } = CA.Kintsugi;
  const { GLAZE_CURVES, drawFiringCurve } = CA.KilnCurve;
  const { AtelierEngine } = CA.Engine;

  const STAGES = ['sculpt', 'glaze', 'fire', 'gallery'];
  const STAGE_HINTS = {
    sculpt:  '拖动泥坯贴合目标金线 · 点「转90°」看背面',
    glaze:   '先选釉再绘彩（已开 4× 对称）· 可切「青花纹样」一键印纹',
    fire:    '选好窑温气氛，点「封窑点火」即可出窑',
    gallery: '360° 展台 · 轻点听声 · 可收藏入瓷博馆、试壶或百年窑记',
  };

  const KINTSUGI_GUIDES = {
    find:    '<strong>壹·寻裂：</strong>旋转瓷器，轻点器身 3 处脉动赤红裂口节点完成勘裂固胎（不可跳过）。',
    lacquer: '<strong>贰·填漆：</strong>沿裂隙细细涂抹生漆封缝；走缝越干净（少溢至缝外），精度分越高。',
    powder:  '<strong>叁·敷金：</strong>择赤金、纯银或赤铜粉敷于生漆之上（仅附着于已填漆处）。',
    polish:  '<strong>肆·打磨：</strong>沿金脉往复推光增亮至 ≥ 35%，随后点击「完成定评」结算满额工艺分。',
  };

  const SHERD_GUIDES = {
    clean:    '<strong>壹·清理：</strong>在 3D 案台上直接拖动软刷清除残片覆土，露出原釉色与青花纹饰。',
    inspect:  '<strong>贰·鉴别：</strong>比对胎壁厚度、釉色与断面弧度，保留本器残片并剔除 2 块异窑干扰片。',
    assemble: '<strong>叁·拼合：</strong>选中未拼合残片，调节旋转、高度与径向推入至吸附容差内点击「吸附咬合」。',
    fill:     '<strong>肆·补缺：</strong>针对 1 块考古遗失残片，选择素胎推演、补绘青花、24K 金缮或留残。',
    report:   '<strong>伍·报告：</strong>审阅虚拟考古修复档案，可切换修复前后 3D 对照并收入私人瓷博馆。',
  };

  const $ = (id) => document.getElementById(id);

  const vessel = new VesselModel();
  const painter = new GlazePainter();
  const kintsugi = new KintsugiStudio();
  const chronicle = new CA.Chronicle.ChronicleEngine();
  const kilnLab = new CA.KilnLab.KilnLabManager();
  const sherdWb = new CA.SherdLab.SherdWorkbench();
  let engine = null;

  const savedProfile = CA.Storage.loadProfile();
  let savedEasyMode = true;
  try { savedEasyMode = localStorage.getItem('celadon_easy_mode') !== '0'; } catch (_) {}

  const state = {
    mode: 'commission', // 'commission' | 'free' | 'archive' | 'daily'
    easyMode: savedEasyMode,
    stage: 'sculpt',
    theme: 'paper',
    archiveIdx: 0,
    missionIdx: 0,
    dailyCommission: generateDailyCommission(),
    clearedMissions: new Set(savedProfile.clearedMissions || []),
    clearedArchives: new Set(savedProfile.clearedArchives || []),
    unlockedTraits: new Set(savedProfile.unlockedTraits || []),
    dailyClearedDates: new Set(savedProfile.dailyClearedDates || []),
    rewardedFireIds: new Set(savedProfile.rewardedFireIds || []),
    soldFireIds: new Set(savedProfile.soldFireIds || []),
    xp: savedProfile.xp || 0,
    totalFired: savedProfile.totalFired || 0,
    customSeal: savedProfile.customSeal || '天工瓷坊',
    exhibitionMeta: savedProfile.exhibitionMeta || {
      title: '天工瓷坊 · 私人三维瓷博馆',
      curator: savedProfile.customSeal || '天工瓷坊',
      preface: '手拉湿泥、窑火炼釉、岁月包浆，一器一世界。',
    },
    glazeKey: 'none',
    glazeThickness: 0.85,
    kilnTargetTemp: 1280,
    kilnAtmo: 'reduction',
    kilnCool: 'slow',
    manualFire: !savedEasyMode,
    hasFired: false,
    firingResult: null,
    restoredAppraisal: null,
    telemetry: {
      totalCov: 0, paintCov: 0, cobaltCov: 0, crimsonCov: 0, jadeCov: 0, goldCov: 0,
      cobaltEdgeRatio: 0, sectorCoverage: 0, isSolidBlob: false, structureScore: 0, compositionNote: '尚无彩绘',
    },
    userEditedName: false,
    userEditedPlaque: false,
    lastAppraisal: null,
    shelf: [],
    selectedMuseumIdx: -1,
    museumLightIdx: 0,
    unwrapOpen: false,
    chronicleOpen: false,
    teaSim: null,
  };

  function persistProfile() {
    CA.Storage.saveProfile({
      xp: state.xp,
      clearedMissions: Array.from(state.clearedMissions),
      clearedArchives: Array.from(state.clearedArchives),
      unlockedTraits: Array.from(state.unlockedTraits),
      dailyClearedDates: Array.from(state.dailyClearedDates),
      rewardedFireIds: Array.from(state.rewardedFireIds),
      soldFireIds: Array.from(state.soldFireIds),
      customSeal: state.customSeal,
      totalFired: state.totalFired,
      exhibitionMeta: state.exhibitionMeta,
    });
    updateRankHUD();
  }

  function updateRankHUD() {
    const rank = getCraftsmanRank(state.xp);
    $('rankLabel').textContent = rank.name;
    $('traitCountBadge').textContent = `${state.unlockedTraits.size}/${COMPENDIUM_TRAITS.length}`;
  }

  function unlockTrait(traitId) {
    const def = COMPENDIUM_TRAITS.find((t) => t.id === traitId);
    if (!def || state.unlockedTraits.has(traitId)) return false;
    state.unlockedTraits.add(traitId);
    state.xp += 45;
    persistProfile();
    return def;
  }

  function renderCompendiumModal() {
    const rank = getCraftsmanRank(state.xp);
    $('compendiumSummary').textContent =
      `当前品阶：${rank.name} · 匠历 ${state.xp} · 失传复原 ${state.clearedArchives.size}/${LOST_ARCHIVES.length} · 御窑 ${state.clearedMissions.size}/${COMMISSIONS.length} · 窑变图鉴 ${state.unlockedTraits.size}/${COMPENDIUM_TRAITS.length}`;
    $('rankCurrentText').textContent = rank.name;
    if (rank.nextXp) {
      $('rankNextText').textContent = `${state.xp} / ${rank.nextXp} 匠历`;
      const pct = Math.min(100, Math.round(((state.xp - rank.minXp) / (rank.nextXp - rank.minXp)) * 100));
      $('rankProgressFill').style.width = `${Math.max(4, pct)}%`;
    } else {
      $('rankNextText').textContent = `${state.xp} 匠历 · 已登宗师之境`;
      $('rankProgressFill').style.width = '100%';
    }
    const grid = $('compendiumGrid');
    grid.innerHTML = '';
    COMPENDIUM_TRAITS.forEach((tr) => {
      const unlocked = state.unlockedTraits.has(tr.id);
      const card = document.createElement('div');
      card.className = 'trait-card' + (unlocked ? ' unlocked' : '');
      card.innerHTML = `
        <div class="trait-head">
          <span class="trait-name">${tr.title}</span>
          <span class="trait-rarity">${tr.rarity}</span>
        </div>
        <div class="trait-recipe">${tr.recipe}</div>
        <div class="trait-status">${unlocked ? '已收录入册' : '未收录'}</div>
      `;
      grid.appendChild(card);
    });
  }

  let toastTimer = null;
  function showToast(msg, ms = 3000) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 220);
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => document.body.removeChild(a), 150);
  }

  function getActiveDecree() {
    if (state.mode === 'archive') return LOST_ARCHIVES[state.archiveIdx];
    if (state.mode === 'daily') return state.dailyCommission;
    if (state.mode === 'commission') return COMMISSIONS[state.missionIdx];
    return null;
  }

  // P0 FIX #5: Dynamic Honest Plaque generated strictly from actually completed craft actions!
  function buildHonestPlaque() {
    const g = GLAZES.find((x) => x.id === state.glazeKey) || GLAZES[0];
    const res = state.firingResult;
    const parts = [`底釉「${g.name}」`];
    if (vessel.attachment === 'teapot') {
      const tp = CA.Teapot.evaluateTeapotEngineering(vessel);
      parts.push(`执壶容积 ${tp.metrics.capacityMl} mL（器用评 ${tp.teapotScore} 分）`);
    }
    if (!res) {
      parts.push('尚未入窑烧成');
    } else {
      parts.push(`经 ${res.targetTemp}°C ${res.atmosphere === 'oxidation' ? '氧化焰' : '还原焰'}烧成（原火 ${res.originalFireQuality ?? res.fireQuality} 分）`);
      if (res.cracked) {
        if (res.kintsugiRepaired && res.kintsugiEval && res.kintsugiEval.stagesComplete) {
          parts.push(`已亲手完成寻裂、填漆、敷${res.kintsugiEval.metalName}、打磨四道金缮修复（金缮 ${res.kintsugiScore} 分）`);
        } else if (res.kintsugiScore != null) {
          parts.push(`器身窑裂，金缮尚有工序未竟（当前 ${res.kintsugiScore} 分）`);
        } else {
          parts.push('器身存有裂脉，尚未施以金缮修复');
        }
      }
    }
    if (chronicle.active && chronicle.year > 1) {
      parts.push(`虚构百年推演至第 ${chronicle.year} 年（${chronicle.evaluateAtYear().era}）`);
    }
    return parts.join('；') + '。';
  }

  function refreshAutoPlaque() {
    if (!state.userEditedPlaque) {
      $('plaqueInput').value = buildHonestPlaque();
    }
  }

  function invalidateFiring() {
    state.hasFired = false;
    state.firingResult = null;
    state.restoredAppraisal = null;
    chronicle.active = false;
    chronicle.year = 1;
    kintsugi.clear();
    if (engine) {
      engine.applyFiringResult(null);
      engine.setAgePatina(null);
    }
    closeKintsugiWorkshop(false);
    closeChronicleDock(false);
    updateStepperLocks();
  }

  function updateStepperLocks() {
    const galleryBtn = document.querySelector('.step-btn[data-stage="gallery"]');
    if (galleryBtn) galleryBtn.classList.toggle('locked', !state.hasFired);
  }

  function syncCutawayButton() {
    const btn = $('btnCutaway');
    if (!btn || !engine) return;
    const allowed = engine.viewMode === 'workshop' && !engine.kintsugiMode && (state.stage === 'sculpt' || state.stage === 'glaze' || state.stage === 'gallery');
    btn.classList.toggle('hidden', !allowed);
    btn.classList.toggle('active', engine.cutaway);
  }

  function syncPartParamsUI() {
    const pp = vessel.partParams || DEFAULT_PART_PARAMS;
    const isTeapot = vessel.attachment === 'teapot';
    $('partParamsSection').classList.toggle('hidden', !isTeapot);
    if (!isTeapot) return;
    $('ppSpoutAngle').value = pp.spoutAngle;
    $('ppSpoutAngleVal').textContent = `${pp.spoutAngle}°`;
    $('ppSpoutBore').value = pp.spoutBoreMm;
    $('ppSpoutBoreVal').textContent = `${pp.spoutBoreMm} mm`;
    $('ppSpoutLen').value = pp.spoutLength;
    $('ppSpoutLenVal').textContent = Number(pp.spoutLength).toFixed(2);
    $('ppLidFit').value = pp.lidFitScale;
    $('ppLidFitVal').textContent = `${Math.round(pp.lidFitScale * 100)}%`;
    $('ppHandleGap').value = pp.handleAttachOffset;
    $('ppHandleGapVal').textContent = `${(pp.handleAttachOffset * 10).toFixed(1)} cm`;
    $('ppFootShift').value = pp.footShiftX;
    $('ppFootShiftVal').textContent = `${(pp.footShiftX * 10).toFixed(1)} cm`;

    const tp = CA.Teapot.evaluateTeapotEngineering(vessel);
    $('teapotPrecheckNote').textContent = tp.passed
      ? `器用预检通过（${tp.teapotScore}分）：容积 ${tp.metrics.capacityMl} mL · 盖密合 ${tp.metrics.lidFitPct}%`
      : `器用预警（${tp.teapotScore}分）：${tp.faults[0] || '结构失格'}`;
    $('teapotPrecheckNote').className = 'micro-note' + (tp.passed ? '' : ' warn-text');
  }

  function syncAttachmentUI() {
    $('attachmentChips').querySelectorAll('[data-attach]').forEach((b) => {
      b.classList.toggle('active', b.dataset.attach === vessel.attachment);
    });
    const att = ATTACHMENTS.find((a) => a.id === vessel.attachment) || ATTACHMENTS[0];
    $('attachDesc').textContent = `${att.name}：${att.sub}`;
    syncPartParamsUI();
  }

  function syncMagneticSnap() {
    const m = getActiveDecree();
    const ghostOn = $('toggleGhost') ? $('toggleGhost').checked : true;
    const snapOn = $('chkMagneticSnap') ? $('chkMagneticSnap').checked : true;
    if ($('magneticSnapRow')) $('magneticSnapRow').classList.toggle('hidden', !m);
    vessel.magneticSnap = !!(m && ghostOn && snapOn);
    vessel.snapPresetKey = (m && ghostOn && snapOn) ? m.preset : null;
  }

  function refreshGhostForDecree(m) {
    if (!engine || !m) return;
    const yOff = m.requiredAttachment === 'tripod' ? 0.34 : vessel.getBaseYOffset();
    engine.setGhostPreset(m.preset, m.isArchive ? m.sherdBands : null, yOff);
    syncMagneticSnap();
  }

  function populateGlazeControls() {
    const grid = $('glazeGrid');
    grid.innerHTML = '';
    GLAZES.forEach((g) => {
      const btn = document.createElement('button');
      btn.className = 'glaze-card' + (g.id === state.glazeKey ? ' active' : '');
      btn.dataset.glaze = g.id;
      btn.innerHTML = `
        <span class="glaze-orb" style="background:${g.orb}"></span>
        <span class="glaze-meta">
          <div class="glaze-name">${g.name}</div>
          <div class="glaze-sub">${g.sub}</div>
        </span>
      `;
      btn.addEventListener('click', () => selectGlaze(g.id, true));
      grid.appendChild(btn);
    });

    const pRow = $('pigmentRow');
    pRow.innerHTML = '';
    PIGMENTS.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.className = 'pigment-btn' + (idx === 0 ? ' active' : '');
      btn.dataset.pigment = p.id;
      btn.innerHTML = `<span class="pigment-dot" style="background:${p.swatch}"></span><span>${p.name}</span>`;
      btn.addEventListener('click', () => {
        pRow.querySelectorAll('.pigment-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        engine.paintPigment = p;
        if (engine.paintMode === 'erase') setPaintMode('brush');
        CA.Audio.playChime(idx, 0.045);
      });
      pRow.appendChild(btn);
    });
  }

  function selectGlaze(glazeIdKey, fromUser = false) {
    const g = GLAZES.find((x) => x.id === glazeIdKey) || GLAZES[0];
    state.glazeKey = g.id;
    if (engine) engine.glazeId = g.idx;
    $('glazeGrid').querySelectorAll('.glaze-card').forEach((el) => {
      el.classList.toggle('active', el.dataset.glaze === g.id);
    });
    if (fromUser) {
      invalidateFiring();
      CA.Audio.playChime(Math.max(0, g.idx), 0.045);
    }
    updateCurveCanvasPreview();
    if (state.unwrapOpen) refreshUnwrapCanvas();
    refreshAutoName();
    updateTelemetry();
  }

  function setPaintMode(mode) {
    engine.paintMode = mode;
    document.querySelectorAll('[data-paint-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.paintMode === mode);
    });
    if ($('stampScaleRow')) $('stampScaleRow').classList.toggle('hidden', mode !== 'stamp');
    if (mode === 'band') {
      engine.glazeSpinning = true;
      $('btnToggleSpinGlaze').textContent = '暂停转盘';
      showToast('旋盘弦纹：按住瓷身不动即可自动绘出水平环线');
    }
  }

  function refreshAutoName() {
    if (state.userEditedName) return;
    const shapeName = vessel.classifyShapeName();
    const autoName = suggestVesselName({
      glazeKey: state.glazeKey,
      shapeName,
      telemetry: state.telemetry,
      motifsUsed: painter.motifsUsed,
      firingResult: state.firingResult,
    });
    $('vesselNameInput').value = autoName;
  }

  function setTheme(theme) {
    state.theme = theme;
    document.body.classList.toggle('theme-paper', theme === 'paper');
    document.body.classList.toggle('theme-ink', theme === 'ink');
    $('themeLabel').textContent = theme === 'paper' ? '夜展' : '素纸';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'paper' ? '#f3efe6' : '#131518');
    if (engine) {
      const nextLight = theme === 'paper' ? 'morning' : 'museum';
      engine.lightKey = nextLight;
      $('lightingGrid').querySelectorAll('[data-light]').forEach((b) => {
        b.classList.toggle('active', b.dataset.light === nextLight);
      });
    }
    updateCurveCanvasPreview();
  }

  // === MOBILE RESPONSIVE SHEET, QUICK THUMB CONTROLS & COLLAPSIBLE SPECIAL DRAWERS ===
  function isCompactViewport() {
    return window.innerWidth <= 900;
  }

  function setMobileTab(tab) {
    document.body.classList.remove('mob-tab-tools', 'mob-tab-info', 'mob-tab-collapse');
    document.body.classList.add(`mob-tab-${tab}`);
    document.querySelectorAll('#mobileSheetTabs [data-mob-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mobTab === tab);
    });
    if (tab === 'collapse') {
      if ($('sheetSnapBadge')) $('sheetSnapBadge').textContent = '已收起 ▴';
    } else {
      const curH = document.documentElement.style.getPropertyValue('--mob-panel-h');
      if (!curH || parseFloat(curH) < 16) {
        document.documentElement.style.setProperty('--mob-panel-h', '33dvh');
      }
      const hNum = parseFloat(document.documentElement.style.getPropertyValue('--mob-panel-h')) || 33;
      if ($('sheetSnapBadge')) $('sheetSnapBadge').textContent = hNum >= 46 ? '展开 ▾' : '半屏 ▴▾';
    }
    if (tab === 'info') {
      const dot = $('mobInfoDot');
      if (dot) dot.classList.add('hidden');
    }
    if (engine) setTimeout(() => { engine.resize(); renderSculptGuideOverlay(null); }, 40);
  }

  function syncFastFireUI() {
    const firing = !!(engine && engine.firingActive);
    const fast = !!(engine && engine.firingSpeed > 1.2);
    if ($('btnFastFire')) {
      $('btnFastFire').classList.toggle('hidden', !firing);
      $('btnFastFire').classList.toggle('active', fast);
      $('btnFastFire').querySelector('span').textContent = fast ? '⏩ 快进中 2.6×' : '⏩ 2.6× 快进';
    }
    if ($('btnFastFirePanel')) {
      $('btnFastFirePanel').classList.toggle('hidden', !firing);
      $('btnFastFirePanel').classList.toggle('active', fast);
      $('btnFastFirePanel').textContent = fast ? '⏩ 2.6× 中' : '⏩ 快进';
    }
  }

  function syncOrbitLockUI() {
    const locked = !!(engine && engine.touchOrbitLock);
    const show = (!engine || engine.viewMode === 'workshop') && (state.stage === 'sculpt' || state.stage === 'glaze');
    const actionLabel = state.stage === 'glaze' ? '🖌 彩绘' : '🖌 塑形';
    const text = locked ? '🖐 旋转' : actionLabel;
    if ($('orbitToggleLabel')) $('orbitToggleLabel').textContent = text;
    if ($('btnOrbitToggle')) {
      $('btnOrbitToggle').classList.toggle('hidden', !show);
      $('btnOrbitToggle').classList.toggle('orbit-locked', locked);
    }
    if ($('btnRotate90')) $('btnRotate90').classList.toggle('hidden', !show);
  }

  function setEasyMode(on, showMsg = true) {
    state.easyMode = !!on;
    vessel.easyMode = state.easyMode;
    try { localStorage.setItem('celadon_easy_mode', state.easyMode ? '1' : '0'); } catch (_) {}
    const btn = $('btnEasyMode');
    if (btn) {
      btn.classList.toggle('easy-on', state.easyMode);
      const sp = btn.querySelector('span');
      if (sp) sp.textContent = state.easyMode ? '轻松 ✓' : '拟真';
    }
    if (!engine || !engine.firingActive) {
      state.manualFire = !state.easyMode;
      if (engine) engine.manualFire = state.manualFire;
      if ($('fireModeGroup')) {
        $('fireModeGroup').querySelectorAll('[data-fire-mode]').forEach((b) => {
          b.classList.toggle('active', b.dataset.fireMode === (state.manualFire ? 'manual' : 'auto'));
        });
      }
      if ($('autoTempGroup')) $('autoTempGroup').classList.toggle('hidden', state.manualFire);
      if ($('btnBellows')) $('btnBellows').classList.toggle('hidden', !state.manualFire);
      if (state.stage === 'fire' && $('soakAccText')) {
        $('soakAccText').textContent = state.manualFire ? '点火后按空格控火' : '辅助曲线模式';
      }
    }
    syncMobileQuickBar();
    if (showMsg) {
      showToast(state.easyMode
        ? '已开启「轻松匠人」：自动润泥防塌坯、顺滑轮廓、辅助烧窑'
        : '已切至「拟真物理」：干泥塌坯预警 + 手控烧成曲线', 3200);
    }
  }

  const BASE_YAW = 0.36;

  function syncTurntableUI(yawRad = null) {
    const bar = $('turntableBar');
    if (!bar) return;
    const show = (!engine || engine.viewMode === 'workshop') && (state.stage === 'sculpt' || state.stage === 'glaze') && !state.unwrapOpen;
    bar.classList.toggle('hidden', !show);
    if (!show || !engine) return;
    const raw = (yawRad !== null ? yawRad : engine.targetYaw) - BASE_YAW;
    let deg = Math.round((raw * 180) / Math.PI) % 360;
    if (deg > 180) deg -= 360;
    if (deg < -180) deg += 360;
    const sl = $('turntableSlider');
    if (sl && document.activeElement !== sl) sl.value = String(deg);
    if ($('btnResetTurntable')) $('btnResetTurntable').textContent = `${deg >= 0 ? '+' : ''}${deg}°`;
  }

  function renderSculptGuideOverlay(fb = null) {
    const cv = $('sculptGuideCanvas');
    const wrap = $('viewportWrap');
    if (!cv || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const g = cv.getContext('2d');
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const activeStage = (!engine || engine.viewMode === 'workshop') && state.stage === 'sculpt' && !vessel.collapsed;
    if (!activeStage) { g.restore(); return; }

    const drawPill = (text, cx, cy, accent = '#4a9286') => {
      g.font = '600 11.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const tw = g.measureText(text).width;
      const pw = tw + 18, ph = 24;
      const px = Math.max(6, Math.min(w - pw - 6, cx - pw * 0.5));
      const py = Math.max(6, Math.min(h - ph - 6, cy - ph * 0.5));
      g.fillStyle = 'rgba(24, 22, 19, 0.80)';
      g.strokeStyle = accent;
      g.lineWidth = 1.2;
      g.beginPath();
      if (g.roundRect) g.roundRect(px, py, pw, ph, 12);
      else g.rect(px, py, pw, ph);
      g.fill();
      g.stroke();
      g.fillStyle = '#f7f2e8';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, px + pw * 0.5, py + ph * 0.5 + 0.5);
    };

    if (!fb) {
      // Gentle first-pull directional cues on untouched initial clay cylinder
      if (vessel.undoStack.length === 0 && !(engine && engine.touchOrbitLock)) {
        const cx = w * 0.5, cy = h * 0.48;
        const spread = Math.min(w * 0.28, 118);
        g.strokeStyle = 'rgba(196, 144, 62, 0.62)';
        g.lineWidth = 1.5;
        g.setLineDash([4, 3]);
        g.beginPath();
        g.moveTo(cx - spread * 0.55, cy); g.lineTo(cx - spread, cy);
        g.moveTo(cx + spread * 0.55, cy); g.lineTo(cx + spread, cy);
        g.moveTo(cx, cy - spread * 0.65); g.lineTo(cx, cy - spread * 0.98);
        g.stroke();
        g.setLineDash([]);
        drawPill('← 外拉扩腹', cx - spread - 12, cy, 'rgba(196, 144, 62, 0.85)');
        drawPill('内推收口 →', cx + spread + 12, cy, 'rgba(196, 144, 62, 0.85)');
        drawPill('↑ 上提拔高', cx, cy - spread - 12, 'rgba(74, 146, 134, 0.9)');
      }
      g.restore();
      return;
    }

    const lx = fb.x - rect.left, ly = fb.y - rect.top;
    const sx = fb.startX - rect.left, sy = fb.startY - rect.top;
    const ringR = 18 + fb.pressure * 14;
    const isExpand = fb.dRadialMm >= 0;
    const accent = fb.tool === 'smooth' ? '#7ac7b8' : (isExpand ? '#e0a84b' : '#5bb5a2');

    // Outer force pressure arc + touch target ring
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(lx, ly, ringR, 0, Math.PI * 2); g.stroke();

    g.strokeStyle = accent;
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(lx, ly, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, fb.pressure));
    g.stroke();

    // Vector arrow from drag anchor to current finger
    const vx = lx - sx, vy = ly - sy, vLen = Math.hypot(vx, vy);
    if (vLen > 8) {
      const ux = vx / vLen, uy = vy / vLen;
      g.strokeStyle = accent;
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(lx, ly); g.stroke();
      g.fillStyle = accent;
      g.beginPath();
      g.moveTo(lx, ly);
      g.lineTo(lx - ux * 9 - uy * 5, ly - uy * 9 + ux * 5);
      g.lineTo(lx - ux * 9 + uy * 5, ly - uy * 9 - ux * 5);
      g.closePath();
      g.fill();
    }

    let label = '拖动塑形';
    if (fb.tool === 'smooth') {
      label = `✦ 修光定心 · ${Math.round(fb.pressure * 100)}%`;
    } else if (fb.tool === 'pinch') {
      label = `→← 细束收口 ${fb.dRadialMm.toFixed(1)}mm`;
    } else if (fb.tool === 'flare') {
      label = `↔ 扩腹撇口 +${Math.abs(fb.dRadialMm).toFixed(1)}mm`;
    } else {
      const ar = Math.abs(fb.dRadialMm), ah = Math.abs(fb.dHeightMm);
      if (ar < 0.8 && ah < 0.8) label = '← 外拉扩腹 · 内推收窄 →';
      else if (ah > ar * 1.25) label = fb.dHeightMm >= 0 ? `↑ 提拉拔高 +${fb.dHeightMm.toFixed(1)}mm` : `↓ 敛口压矮 ${fb.dHeightMm.toFixed(1)}mm`;
      else label = fb.dRadialMm >= 0 ? `↔ 外拉扩腹 +${fb.dRadialMm.toFixed(1)}mm` : `→← 内推收口 ${fb.dRadialMm.toFixed(1)}mm`;
    }
    drawPill(label, lx, ly - ringR - 22, accent);
    g.restore();
  }

  function syncMobileQuickBar() {
    const inWorkshop = !engine || engine.viewMode === 'workshop';
    const showSculptQuick = inWorkshop && state.stage === 'sculpt';
    const showUndoQuick = inWorkshop && (state.stage === 'sculpt' || state.stage === 'glaze');
    const showFireBellows = inWorkshop && state.stage === 'fire' && !!(engine && engine.firingActive) && state.manualFire;
    if ($('btnMobWater')) $('btnMobWater').classList.toggle('hidden', !showSculptQuick || state.easyMode);
    if ($('btnMobUndo')) {
      $('btnMobUndo').classList.toggle('hidden', !showUndoQuick);
      $('btnMobUndo').textContent = state.stage === 'glaze' ? '撤销一笔' : '撤销';
    }
    if ($('btnMobBellows')) $('btnMobBellows').classList.toggle('hidden', !showFireBellows);
    syncOrbitLockUI();
    syncTurntableUI();
    syncFastFireUI();
    renderSculptGuideOverlay(null);
  }

  function syncSpecialDrawerToggle(showToggle, startCollapsedOnMobile = false) {
    const btn = $('btnToggleSpecialDrawer');
    if (!btn) return;
    btn.classList.toggle('hidden', !showToggle);
    if (!showToggle) {
      document.body.classList.remove('mob-drawer-collapsed');
      return;
    }
    if (startCollapsedOnMobile && isCompactViewport()) {
      document.body.classList.add('mob-drawer-collapsed');
    } else {
      document.body.classList.remove('mob-drawer-collapsed');
    }
    const isCollapsed = document.body.classList.contains('mob-drawer-collapsed');
    if ($('specialDrawerToggleText')) $('specialDrawerToggleText').textContent = isCollapsed ? '展开面板' : '收起面板';
  }

  function updateCurveCanvasPreview() {
    const gc = GLAZE_CURVES[state.glazeKey] || GLAZE_CURVES.white;
    $('glazeCurveAdvice').textContent = `${gc.name}建议：${gc.desc}`;
    drawFiringCurve(
      $('kilnCurveCanvas'),
      engine && engine.firingActive ? engine.kilnSession : null,
      state.glazeKey,
      { targetTemp: state.kilnTargetTemp }
    );
  }

  // === 2D UV UNROLL PAINTING STUDIO ===
  function refreshUnwrapCanvas() {
    if (!state.unwrapOpen) return;
    painter.renderUnwrapPreview($('unwrapCanvas'), state.glazeKey);
  }

  function toggleUnwrapStudio(forceState = null) {
    state.unwrapOpen = forceState !== null ? !!forceState : !state.unwrapOpen;
    $('unwrapPanel').classList.toggle('hidden', !state.unwrapOpen);
    document.body.classList.toggle('unwrap-open', state.unwrapOpen);
    syncTurntableUI();
    if (state.unwrapOpen) {
      refreshUnwrapCanvas();
      showToast('二维曲面展开画室已开启：在画布上落笔将实时同步至 3D 瓷身', 2600);
    }
  }

  function bindUnwrapCanvasEvents() {
    const uc = $('unwrapCanvas');
    let drawing = false;
    let lastUV = null;
    let lastT = 0;

    const clientToUV = (e) => {
      const r = uc.getBoundingClientRect();
      return {
        u: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
        v: Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)),
      };
    };

    const paintFromUV = (uv, isStart) => {
      const now = performance.now();
      const dtMs = isStart ? 18 : Math.max(8, Math.min(60, now - lastT));
      lastT = now;
      const opts = {
        pigment: engine.paintPigment,
        radiusPx: engine.paintMode === 'stamp' ? Math.round(24 * (engine.paintStampScale || 1.0)) : engine.paintSize,
        symmetry: engine.paintSym,
        erase: engine.paintMode === 'erase',
        moisture: engine.paintMoisture,
        density: engine.paintDensity,
        dtMs,
      };
      if (engine.paintMode === 'stamp') {
        if (isStart) painter.stampMotif(engine.paintStamp, uv.u, uv.v, opts);
      } else if (!isStart && lastUV) {
        painter.stroke(lastUV.u, lastUV.v, uv.u, uv.v, opts);
      } else {
        painter.dab(uv.u, uv.v, opts);
      }
      if (state.hasFired) invalidateFiring();
      refreshUnwrapCanvas();
      state.telemetry = painter.computeTelemetry();
      refreshAutoName();
      updateTelemetry();
    };

    uc.addEventListener('pointerdown', (e) => {
      CA.Audio.ensure();
      uc.setPointerCapture(e.pointerId);
      painter.pushUndo();
      drawing = true;
      const uv = clientToUV(e);
      lastUV = uv;
      paintFromUV(uv, true);
    });
    uc.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const uv = clientToUV(e);
      if (engine.paintMode !== 'stamp') paintFromUV(uv, false);
      lastUV = uv;
    });
    const endDraw = () => { drawing = false; lastUV = null; };
    uc.addEventListener('pointerup', endDraw);
    uc.addEventListener('pointercancel', endDraw);
  }

  // === SPECIAL MODE UI CLEANUP ===
  function exitAllSpecialModesUI(restoreWorkshop = true) {
    document.body.classList.remove('showroom-active', 'special-mode-active', 'mob-drawer-collapsed');
    $('showroomBar').classList.add('hidden');
    $('museumDrawer').classList.add('hidden');
    $('teaRoomDock').classList.add('hidden');
    $('teaRoomBar').classList.add('hidden');
    $('sherdLabDock').classList.add('hidden');
    $('sherdLabBar').classList.add('hidden');
    $('kilnLabDock').classList.add('hidden');
    $('kilnLabBar').classList.add('hidden');
    $('fpsTouchPad').classList.add('hidden');
    $('btnShowroomFps').classList.remove('active');
    $('btnShowroomFps').textContent = '第一人称漫步 (WASD)';
    syncSpecialDrawerToggle(false);

    if (restoreWorkshop) {
      if (engine && engine.viewMode !== 'workshop') engine.exitSpecialModes(true);
      $('singleHudBottom').classList.remove('hidden');
      $('stageHint').textContent = STAGE_HINTS[state.stage];
      $('acousticBadge').classList.toggle('hidden', state.stage !== 'gallery');
      syncCutawayButton();
      syncMobileQuickBar();
      if (engine) setTimeout(() => engine.resize(), 30);
    }
  }

  // === SPECIAL MODE A: CHINESE TEA ROOM POURING SANDBOX («茶室试壶») ===
  function updateTeaRoomUI(sim) {
    if (!sim) return;
    const eng = sim.eng;
    $('teaStatusNote').textContent = sim.statusNote;
    $('teaEngBadge').textContent = `${eng.passed ? '器用合格' : '器用失格'} · ${eng.teapotScore}分`;
    $('teaInPotVal').textContent = `${Math.round(sim.teaMl)} / ${sim.capacityMl} mL`;
    $('teaInCupVal').textContent = `${Math.round(sim.cupMl)} / ${sim.cupCapacityMl} mL`;
    $('teaFlowVal').textContent = `${Math.round(sim.flowRateMlS)} mL/s`;
    $('teaSpillVal').textContent = `${Math.round(sim.spilledMl)} mL`;

    $('tbCap').textContent = eng.breakdown.capacityScore;
    $('tbPour').textContent = eng.breakdown.pourScore;
    $('tbCut').textContent = eng.breakdown.cutoffScore;
    $('tbStab').textContent = eng.breakdown.stabilityScore;
    $('tbSeal').textContent = eng.breakdown.sealScore;

    const fb = $('teaFaultBox');
    if (eng.faults.length) {
      fb.classList.remove('hidden');
      fb.innerHTML = eng.faults.map((f) => `<div>• ${f}</div>`).join('');
    } else {
      fb.classList.add('hidden');
      fb.innerHTML = '';
    }
    $('btnTeaLid').textContent = sim.lidOpen ? '盖合壶盖' : '揭开壶盖';
  }

  function enterTeaRoomUI() {
    if (vessel.attachment !== 'teapot') {
      vessel.pushUndo();
      vessel.attachment = 'teapot';
      syncAttachmentUI();
      engine.rebuildVesselMesh(true);
      showToast('已自动加装执壶流柄并步入中式茶室试水', 2800);
    }
    exitAllSpecialModesUI(false);
    toggleUnwrapStudio(false);

    const cupVessel = new VesselModel();
    cupVessel.loadPreset('teabowl', false);
    const sim = new CA.Teapot.TeapotPourSim(vessel);
    state.teaSim = sim;

    engine.enterTeaRoom(sim, cupVessel, 1);
    document.body.classList.add('special-mode-active');
    $('singleHudBottom').classList.add('hidden');
    $('acousticBadge').classList.add('hidden');
    $('teaRoomDock').classList.remove('hidden');
    $('teaRoomBar').classList.remove('hidden');
    $('teaTiltSlider').value = 0;
    $('teaTiltVal').textContent = '0°';
    $('stageHint').textContent = '中式茶室试壶 · 拖动「倾壶角度」向茶盏倒茶，检验出水、断水、盖密合与重心';
    syncCutawayButton();
    syncSpecialDrawerToggle(true, false);
    updateTeaRoomUI(sim);
    setTimeout(() => engine.resize(), 30);
    CA.Audio.playChime(3, 0.06);
  }

  // === SPECIAL MODE B: 《碎玉重生》 TRUE 3D SHERD EXCAVATION WORKBENCH ===
  function setSherdStage(st) {
    sherdWb.stage = st;
    $('sherdStageTabs').querySelectorAll('[data-sh-stage]').forEach((b) => {
      b.classList.toggle('active', b.dataset.shStage === st);
    });
    $('sherdStageGuide').innerHTML = SHERD_GUIDES[st] || '';
    $('sherdCleanBox').classList.toggle('hidden', st !== 'clean');
    $('sherdInspectBox').classList.toggle('hidden', st !== 'inspect');
    $('sherdAssembleBox').classList.toggle('hidden', st !== 'assemble');
    $('sherdFillBox').classList.toggle('hidden', st !== 'fill');
    $('sherdReportBox').classList.toggle('hidden', st !== 'report');
    if (st !== 'report') sherdWb.showBeforeCompare = false;
    renderSherdLabUI();
  }

  function renderSherdLabUI() {
    if (!sherdWb.active) return;
    const p = sherdWb.getProgress();
    $('sherdTitle').textContent = sherdWb.title;
    $('sherdScoreBadge').textContent = `${p.score} 分`;
    $('sherdCleanPct').textContent = `${p.cleanPct}% (${p.cleaned}/${p.totalExcavated})`;
    $('sherdBarProgress').textContent = `清理 ${p.cleanPct}% · 鉴别 ${p.sortPct}% (剔除异窑 ${p.decoysRejected}/${p.decoyCount}) · 拼合 ${p.assembledCount}/${p.genuineCount} · 原胎留存 ${p.originalRetentionPct}%`;

    const list = $('sherdChipList');
    list.innerHTML = '';
    sherdWb.sherds.forEach((sh, i) => {
      if (sh.isMissing) return;
      const btn = document.createElement('button');
      const isOk = (sherdWb.stage === 'clean' && sh.mud <= 0.12)
        || (sherdWb.stage === 'inspect' && ((sh.isDecoy && sh.decision === 'reject') || (!sh.isDecoy && sh.decision === 'keep')))
        || (sherdWb.stage === 'assemble' && sh.assembled);
      btn.className = 'sherd-chip'
        + (i === sherdWb.selectedIdx ? ' active' : '')
        + (isOk ? ' ok' : '')
        + (sh.decision === 'reject' ? ' rejected' : '');
      const tag = sh.isBase ? '基座' : sh.assembled ? '已合' : sh.decision === 'reject' ? '已剔' : sh.mud > 0.12 ? `覆土${Math.round(sh.mud * 100)}%` : '净胎';
      btn.textContent = `${sh.label.split('（')[0]} · ${tag}`;
      btn.addEventListener('click', () => {
        sherdWb.selectedIdx = i;
        renderSherdLabUI();
      });
      list.appendChild(btn);
    });

    const sel = sherdWb.sherds[sherdWb.selectedIdx];
    if (sherdWb.stage === 'inspect' && sel) {
      const gName = (GLAZES.find((g) => g.id === sel.glazeKey) || GLAZES[0]).name;
      const baseWall = sherdWb.sherds[0] ? sherdWb.sherds[0].avgWallMm : 7.0;
      const targetGlazeName = (GLAZES.find((g) => g.id === sherdWb.glazeKey) || GLAZES[0]).name;
      $('sherdClueCard').innerHTML = `
        <div>残片编号：<strong>${sel.label}</strong></div>
        <div>覆土状态：<strong>${sel.mud <= 0.15 ? '已清净' : '仍覆泥土(宜先清理)'}</strong></div>
        <div>实测壁厚：<strong>${sel.avgWallMm} mm</strong> (基座 ${baseWall}mm)</div>
        <div>釉色特征：<strong>${sel.mud <= 0.45 ? gName : '泥土遮蔽'}</strong> (目标 ${targetGlazeName})</div>
        <div>断面边数：<strong>${sel.fractureEdgeCount} 处素胎断面</strong></div>
        <div>当前判定：<strong>${sel.decision === 'keep' ? '本器残片' : sel.decision === 'reject' ? '已剔除异窑' : '待鉴别'}</strong></div>
      `;
      $('btnKeepSherd').disabled = sel.isBase;
      $('btnRejectSherd').disabled = sel.isBase;
    }

    if (sherdWb.stage === 'assemble' && sel && !sel.isBase && !sel.isDecoy && !sel.isMissing) {
      const al = sherdWb.checkAlignment(sherdWb.selectedIdx);
      $('shYawSlider').value = sel.asmYawDeg;
      $('shYawVal').textContent = `${sel.asmYawDeg}°`;
      $('shDySlider').value = sel.asmDy;
      $('shDyVal').textContent = Number(sel.asmDy).toFixed(2);
      $('shDrSlider').value = sel.asmDr;
      $('shDrVal').textContent = Number(sel.asmDr).toFixed(2);
      $('sherdAlignStatus').textContent = sel.assembled
        ? (sel.misaligned ? '已错位粘合' : '已严丝合缝咬合')
        : (al.withinSnap ? '已入吸附容差！可点击咬合' : `偏差 ${al.yawErr}° / 距 ${al.rErr}`);
      $('sherdAlignStatus').style.color = al.withinSnap || (sel.assembled && !sel.misaligned) ? 'var(--celadon)' : 'var(--cinnabar)';
      $('btnSnapSherd').disabled = sel.assembled;
      $('btnForceGlueSherd').disabled = sel.assembled;
    }

    if (sherdWb.stage === 'fill') {
      $('sherdFillModes').querySelectorAll('[data-fill-mode]').forEach((b) => {
        b.classList.toggle('active', b.dataset.fillMode === sherdWb.fillMode);
      });
    }

    if (sherdWb.stage === 'report') {
      const rep = sherdWb.buildReport();
      $('sherdReportStats').innerHTML = `
        <div>出土总数：<strong>${rep.excavatedCount} 块</strong></div>
        <div>异窑剔除：<strong>${rep.decoyRejected} 块</strong></div>
        <div>原胎留存率：<strong>${rep.originalRetentionPct}%</strong></div>
        <div>后补材料比：<strong>${rep.fillRatioPct}%</strong></div>
        <div>补缺工艺：<strong>${rep.fillLabel}</strong></div>
        <div>考古评分：<strong>${rep.score} 分</strong></div>
      `;
      if (!$('sherdNoteInput').value.trim()) $('sherdNoteInput').value = rep.note;
      $('btnSherdCompare').textContent = sherdWb.showBeforeCompare ? '切回修复后 3D' : '对比出土前碎态';
    }
  }

  function enterSherdLabUI(sourceMode = 'qinghua') {
    exitAllSpecialModesUI(false);
    toggleUnwrapStudio(false);

    let srcV = vessel;
    let srcP = painter;
    let gKey = state.glazeKey === 'none' ? 'white' : state.glazeKey;
    let title = `${$('vesselNameInput').value.trim() || '传世古瓷'}（出土残件）`;

    if (sourceMode === 'qinghua') {
      srcV = new VesselModel();
      srcV.loadPreset('shangping', false);
      srcP = new GlazePainter();
      srcP.stampMotif('lotus', 0.25, 0.45, { pigment: PIGMENTS[0], radiusPx: 25, symmetry: 4, erase: false });
      srcP.stampMotif('meander', 0.25, 0.85, { pigment: PIGMENTS[0], radiusPx: 14, symmetry: 6, erase: false });
      gKey = 'white';
      title = '明清青花缠枝莲赏瓶（出土残件）';
    } else if (sourceMode === 'ru') {
      srcV = new VesselModel();
      srcV.loadPreset('teabowl', false);
      srcP = new GlazePainter();
      gKey = 'celadon';
      title = '北宋汝窑天青莲瓣盏（出土残件）';
    } else if (sourceMode === 'current' && chronicle.active) {
      title = `《${$('vesselNameInput').value.trim() || '传世古瓷'}》· 第${chronicle.year}年出土残件`;
    }

    sherdWb.initFromVessel({ vessel: srcV, painter: srcP, glazeKey: gKey, title, seed: 0.518 });
    engine.enterSherdLab(sherdWb);

    document.body.classList.add('special-mode-active');
    $('singleHudBottom').classList.add('hidden');
    $('acousticBadge').classList.add('hidden');
    $('sherdLabDock').classList.remove('hidden');
    $('sherdLabBar').classList.remove('hidden');
    $('stageHint').textContent = '《碎玉重生》三维考古台 · 拖动软刷清土 · 剔除异窑干扰片 · 3D 拼合断面并补缺归档';
    syncCutawayButton();
    syncSpecialDrawerToggle(true, false);
    setSherdStage('clean');
    setTimeout(() => engine.resize(), 30);
    CA.Audio.playSealChord();
  }

  // === SPECIAL MODE C: 「窑火实验室」 4-WAY COMPARATIVE FIRING ===
  function renderKilnLabUI() {
    const rowsWrap = $('kilnLabRows');
    rowsWrap.innerHTML = '';
    kilnLab.groups.forEach((g, i) => {
      const row = document.createElement('div');
      row.className = 'kl-row' + (i === kilnLab.selectedIdx ? ' active' : '');
      row.innerHTML = `
        <span class="kl-key" data-kl-pick="${i}">${g.key}组</span>
        <input type="number" min="1140" max="1350" step="10" value="${g.targetTemp}" data-kl-temp="${i}" title="窑温 °C" />
        <select data-kl-atmo="${i}">
          <option value="reduction" ${g.atmosphere === 'reduction' ? 'selected' : ''}>还原</option>
          <option value="oxidation" ${g.atmosphere === 'oxidation' ? 'selected' : ''}>氧化</option>
        </select>
        <select data-kl-cool="${i}">
          <option value="slow" ${g.cooling === 'slow' ? 'selected' : ''}>缓冷</option>
          <option value="quench" ${g.cooling === 'quench' ? 'selected' : ''}>急冷</option>
        </select>
        <input type="text" value="${g.seed}" data-kl-seed="${i}" title="确定性种子" />
      `;
      row.querySelector('[data-kl-pick]').addEventListener('click', () => {
        kilnLab.selectedIdx = i;
        renderKilnLabUI();
      });
      row.querySelector('[data-kl-temp]').addEventListener('change', (e) => {
        kilnLab.updateGroup(i, { targetTemp: parseInt(e.target.value, 10) || 1280 });
      });
      row.querySelector('[data-kl-atmo]').addEventListener('change', (e) => {
        kilnLab.updateGroup(i, { atmosphere: e.target.value });
      });
      row.querySelector('[data-kl-cool]').addEventListener('change', (e) => {
        kilnLab.updateGroup(i, { cooling: e.target.value });
      });
      row.querySelector('[data-kl-seed]').addEventListener('change', (e) => {
        const num = parseFloat(e.target.value);
        if (Number.isFinite(num)) kilnLab.updateGroup(i, { seed: Math.max(0.0001, Math.min(0.9999, num)) });
      });
      rowsWrap.appendChild(row);
    });

    const tbl = $('kilnLabTable');
    tbl.innerHTML = '';
    kilnLab.results.forEach((en, i) => {
      const r = en.result;
      const line = document.createElement('div');
      line.className = 'kl-stat-row' + (i === kilnLab.selectedIdx ? ' active' : '');
      line.innerHTML = `
        <span><strong>${en.group.key}</strong> · ${r.targetTemp}°C ${r.atmosphere === 'reduction' ? '还原' : '氧化'}/${r.cooling === 'quench' ? '急冷' : '缓冷'}</span>
        <span class="mono">${r.fireQuality}分 · ${r.cracked ? '窑裂' : r.kilnTrait.split(' · ')[0]}</span>
      `;
      line.addEventListener('click', () => {
        kilnLab.selectedIdx = i;
        renderKilnLabUI();
      });
      tbl.appendChild(line);
    });

    const cur = kilnLab.results[kilnLab.selectedIdx];
    if (cur) {
      $('kilnLabPickText').textContent = `当前选中样本 ${cur.group.key}：${cur.result.kilnTrait}（火候 ${cur.result.fireQuality}分 · 冰裂 ${Math.round(cur.result.crackleDensity * 100)}% · 垂釉 ${Math.round(cur.result.flowAmount * 100)}% · 种子 ${cur.result.kilnSeed}）`;
    }
  }

  function enterKilnLabUI() {
    exitAllSpecialModesUI(false);
    toggleUnwrapStudio(false);
    if (state.glazeKey === 'none') selectGlaze('celadon', false);
    const gDef = GLAZES.find((g) => g.id === state.glazeKey) || GLAZES[1];
    state.telemetry = painter.computeTelemetry();
    kilnLab.resetDefaults(state.glazeThickness);
    kilnLab.runComparativeBatch({ vessel, glazeKey: state.glazeKey, hasGold: state.telemetry.goldCov >= 0.008 });
    engine.enterKilnLab(vessel, kilnLab, gDef.idx);

    document.body.classList.add('special-mode-active');
    $('singleHudBottom').classList.add('hidden');
    $('acousticBadge').classList.add('hidden');
    $('kilnLabDock').classList.remove('hidden');
    $('kilnLabBar').classList.remove('hidden');
    $('stageHint').textContent = '窑火实验室 · 相同泥坯 4 组烧成曲线同台对比 · 同参数+同种子 100% 复现窑变';
    syncCutawayButton();
    syncSpecialDrawerToggle(true, false);
    renderKilnLabUI();
    setTimeout(() => engine.resize(), 30);
    CA.Audio.playChime(4, 0.06);
  }

  // === 「百年窑记」 800-YEAR CHRONICLE SUB-DOCK ===
  function applyChronicleUpdate() {
    if (!chronicle.active) return;
    const info = chronicle.evaluateAtYear();
    engine.setAgePatina(info.patina);

    // Visually reflect historical crack / gold kintsugi after damageYear WITHOUT mutating originalFireQuality!
    if (state.firingResult && !state.firingResult.cracked) {
      if (info.hasHistoricalCrack) {
        if (!kintsugi.hasCrack) kintsugi.generateCrack(chronicle.seed);
        if (info.repairMode === 'gold_kintsugi') kintsugi.applyHistoricalGold(0);
        else if (info.repairMode === 'raw_lacquer') kintsugi.applyHistoricalGold(2);
        else { kintsugi.clear(); kintsugi.generateCrack(chronicle.seed); }
        engine.crackLevel = 1.0;
        engine._uploadKintsugiTextures();
      } else {
        engine.crackLevel = 0.0;
      }
    }

    $('chronicleYearSlider').value = info.year;
    $('chronicleEraLabel').textContent = `第 ${info.year} 年 · ${info.era}`;
    $('chronicleRetention').textContent = `原胎留存 ${info.retentionPct}%`;
    $('chronicleBioBox').textContent = info.biography;
    $('chronicleEventList').innerHTML = info.events.map((ev) => `<div>${ev}</div>`).join('');

    $('chronicleEraChips').querySelectorAll('[data-year]').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.year, 10) === info.year);
    });
    $('chUsageGroup').querySelectorAll('[data-ch-usage]').forEach((b) => {
      b.classList.toggle('active', b.dataset.chUsage === chronicle.choices.usage);
    });
    $('chCareGroup').querySelectorAll('[data-ch-care]').forEach((b) => {
      b.classList.toggle('active', b.dataset.chCare === chronicle.choices.care);
    });
    $('chDamageGroup').querySelectorAll('[data-ch-dmg]').forEach((b) => {
      b.classList.toggle('active', b.dataset.chDmg === chronicle.choices.damageAct);
    });
    refreshAutoPlaque();
  }

  function openChronicleDock() {
    if (!state.hasFired) {
      showToast('请先完成烧制出窑，再开启百年窑记岁月推演', 2800);
      return;
    }
    closeKintsugiWorkshop(false);
    const g = GLAZES.find((x) => x.id === state.glazeKey) || GLAZES[0];
    if (!chronicle.active) {
      chronicle.init({
        vesselTitle: $('vesselNameInput').value.trim() || '传世雅瓷',
        glazeName: g.name,
        minWallMm: vessel.getSpecsCm().minWallMm,
        crackleBase: state.firingResult ? state.firingResult.crackleDensity : 0.3,
      });
    } else {
      chronicle.vesselTitle = $('vesselNameInput').value.trim() || chronicle.vesselTitle;
    }
    state.chronicleOpen = true;
    $('galleryNormalDock').classList.add('hidden');
    $('chronicleDock').classList.remove('hidden');
    if (isCompactViewport()) setMobileTab('tools');
    $('stageHint').textContent = '百年窑记 · 拖动 1–800 年岁月轴观釉面茶沁、酥光与土沁演化，可送回考古台碎玉重生';
    applyChronicleUpdate();
  }

  function closeChronicleDock(restoreHint = true) {
    state.chronicleOpen = false;
    $('chronicleDock').classList.add('hidden');
    if (!engine || !engine.kintsugiMode) $('galleryNormalDock').classList.remove('hidden');
    if (restoreHint && state.stage === 'gallery') {
      $('stageHint').textContent = STAGE_HINTS.gallery;
    }
  }

  // === INTERACTIVE 4-STAGE MANUAL KINTSUGI UI (P0 FIX #1: NO SKIPPING STAGES!) ===
  function setKintsugiStage(ksStage) {
    kintsugi.stage = ksStage;
    $('kintsugiStageTabs').querySelectorAll('[data-ks-stage]').forEach((b) => {
      b.classList.toggle('active', b.dataset.ksStage === ksStage);
    });
    $('kintsugiStepGuide').innerHTML = KINTSUGI_GUIDES[ksStage] || '';
    $('kintsugiMetalSection').classList.toggle('hidden', ksStage !== 'powder' && ksStage !== 'polish');
    $('kintsugiBrushSection').classList.toggle('hidden', ksStage === 'find');
    $('stageHint').textContent = ksStage === 'find'
      ? '手工金缮 · 壹寻裂：轻点瓷身 3 处赤红脉冲裂口节点（不可跳过）'
      : `手工金缮 · ${ksStage === 'lacquer' ? '贰填漆' : ksStage === 'powder' ? '叁敷金' : '肆打磨'}：沿裂隙拖动修缮 · 右键或空白处旋转`;
    updateKintsugiTelemetryUI(kintsugi.evaluateCraft());
  }

  function updateKintsugiTelemetryUI(ev) {
    if (!ev) return;
    $('ksNodesVal').textContent = `${ev.nodesFound} / ${ev.totalNodes}`;
    $('ksLacVal').textContent = `${ev.lacPct}%`;
    $('ksLacBar').style.width = `${ev.lacPct}%`;
    $('ksMetVal').textContent = `${ev.metPct}%`;
    $('ksMetBar').style.width = `${ev.metPct}%`;
    $('ksPrecVal').textContent = `${ev.precisionPct}%`;
    $('ksPrecBar').style.width = `${ev.precisionPct}%`;
    $('ksPolVal').textContent = `${ev.polPct}%`;
    $('ksPolBar').style.width = `${ev.polPct}%`;
    $('ksLiveScore').textContent = `${ev.kintsugiScore} 分`;

    const warn = $('ksMissingWarn');
    if (ev.stagesComplete) {
      warn.textContent = '四道工序皆已完备！可点击「完成定评」结算满额工艺评分';
      warn.className = 'micro-note';
    } else {
      warn.textContent = `尚缺工序（评分上限 58）：${ev.missingStages.join('、')}`;
      warn.className = 'micro-note warn-text';
    }

    const tabs = $('kintsugiStageTabs');
    tabs.querySelector('[data-ks-stage="find"]').classList.toggle('done', ev.stageFlags.findDone);
    tabs.querySelector('[data-ks-stage="lacquer"]').classList.toggle('done', ev.stageFlags.lacDone);
    tabs.querySelector('[data-ks-stage="powder"]').classList.toggle('done', ev.stageFlags.powderDone);
    tabs.querySelector('[data-ks-stage="polish"]').classList.toggle('done', ev.stageFlags.polishDone);
  }

  function openKintsugiWorkshop() {
    if (!state.firingResult || !state.firingResult.cracked || !kintsugi.hasCrack) return;
    closeChronicleDock(false);
    $('galleryNormalDock').classList.add('hidden');
    $('kintsugiWorkshopDock').classList.remove('hidden');
    if (isCompactViewport()) setMobileTab('tools');
    engine.setKintsugiMode(true);
    $('toggleAutoRotate').checked = false;
    syncCutawayButton();

    const ev = kintsugi.evaluateCraft();
    const startStage = ev && ev.nodesFound >= ev.totalNodes ? 'lacquer' : 'find';
    setKintsugiStage(startStage);
  }

  function closeKintsugiWorkshop(restoreHint = true) {
    $('kintsugiWorkshopDock').classList.add('hidden');
    if (!state.chronicleOpen) $('galleryNormalDock').classList.remove('hidden');
    if (engine) engine.setKintsugiMode(false);
    syncCutawayButton();
    if (restoreHint && state.stage === 'gallery') {
      $('stageHint').textContent = STAGE_HINTS.gallery;
    }
  }

  function finishKintsugiAppraisal() {
    if (!state.firingResult || !kintsugi.hasCrack) return;
    const ev = kintsugi.evaluateCraft();
    const res = state.firingResult;

    // P0 FIX #1 + Credibility #1: NEVER mutate originalFireQuality; strictly require all 4 stages!
    res.kintsugiScore = ev.kintsugiScore;
    res.kintsugiMetal = ev.metalType;
    res.kintsugiEval = ev;
    if (ev.stagesComplete) {
      res.kintsugiRepaired = true;
      res.kilnTrait = `原窑裂脉 · ${ev.metalName}四步手艺金缮`;
    } else {
      res.kintsugiRepaired = false;
      res.kilnTrait = `原窑裂脉 · 工序未竟（缺${ev.missingStages.join('、')}）`;
    }

    state.restoredAppraisal = null;

    let xpMsg = '';
    if (ev.stagesComplete && ev.kintsugiScore >= 60) {
      const fid = res.fireId || 'legacy_fire';
      if (!state.rewardedFireIds.has(fid)) {
        state.rewardedFireIds.add(fid);
        state.xp += 60;
        const unlocked = unlockTrait('kintsugi');
        persistProfile();
        xpMsg = unlocked
          ? ' · 收录图鉴「手艺金缮」(+105 匠历)'
          : ' · 获颁金缮匠历 +60';
      } else {
        xpMsg = '（该窑次金缮匠历已结算，不重复发放）';
      }
    } else if (!ev.stagesComplete) {
      xpMsg = `（跳过必要工序：${ev.missingStages.join('、')}，不发放满额奖励）`;
    }

    closeKintsugiWorkshop(true);
    state.userEditedName = false;
    refreshAutoName();
    refreshAutoPlaque();
    evaluateAndRenderAppraisal();
    updateTelemetry();
    CA.Audio.playSealChord();
    showToast(`手工金缮定评：${ev.kintsugiScore} 分（原火 ${res.originalFireQuality} 分保留）${xpMsg}`, 4600);
  }

  // === PRIVATE 3D MUSEUM UI (with First-Person WASD + Chronicle + Curation Meta) ===
  function renderMuseumDrawer(idx) {
    const en = engine.showroomEntries[idx];
    if (!en) { $('museumDrawer').classList.add('hidden'); return; }
    state.selectedMuseumIdx = idx;
    const it = en.item;
    const fr = it.firingResult || {};
    const ap = it.appraisalSnapshot || {};
    const sp = en.vessel.getSpecsCm();
    const attDef = ATTACHMENTS.find((a) => a.id === en.vessel.attachment) || ATTACHMENTS[0];
    const origFire = fr.originalFireQuality ?? fr.fireQuality ?? ap.fireScore ?? '—';

    // P0 FIX #5: Honest dynamic Kintsugi record in Museum history!
    let ksHistory = '未裂无缮';
    if (fr.cracked) {
      if (fr.kintsugiRepaired && fr.kintsugiScore != null) ksHistory = `已金缮 (${fr.kintsugiScore} 分)`;
      else if (fr.kintsugiScore != null) ksHistory = `工序未竟 (${fr.kintsugiScore} 分)`;
      else ksHistory = '窑裂待修（未完成）';
    }

    $('mdTitle').textContent = it.title || '馆藏雅瓷';
    $('mdSub').textContent = `${it.glazeName} · ${it.kilnTrait || '正烧圆满'}`;
    $('mdSeal').textContent = `${(it.sealText || '天工雅器').replace('\n', '')} · ${it.score}分`;
    $('mdHistory').innerHTML = `
      <div>器型形制：<strong>${attDef.name}</strong></div>
      <div>尺寸规格：<strong>高${sp.heightCm.toFixed(1)} · 径${sp.maxDiaCm.toFixed(1)}cm</strong></div>
      <div>窑温气氛：<strong>${fr.targetTemp || 1280}°C ${fr.atmosphere === 'oxidation' ? '氧化' : '还原'}</strong></div>
      <div>原窑火候：<strong>${origFire} 分</strong></div>
      <div>金缮履历：<strong>${ksHistory}</strong></div>
      <div>器声基频：<strong>${en.hz} Hz</strong></div>
    `;

    const bioEl = $('mdChronicleBio');
    if (it.chronicleState && it.chronicleState.active) {
      const tmp = new CA.Chronicle.ChronicleEngine();
      const info = tmp.importState(it.chronicleState);
      bioEl.textContent = info.biography;
      bioEl.classList.remove('hidden');
    } else {
      bioEl.classList.add('hidden');
    }

    $('museumPlaqueInput').value = it.plaque || `手工制作于 ${it.date || '天工瓷坊'}，${it.kilnTrait || '正烧成器'}。`;
    $('curateTitleInput').value = state.exhibitionMeta.title || '';
    $('curateNameInput').value = state.exhibitionMeta.curator || state.customSeal;
    $('curatePrefaceInput').value = state.exhibitionMeta.preface || '';
    $('museumDrawer').classList.remove('hidden');
  }

  async function enterShowroomUI() {
    await refreshShelfFromDB();
    if (!state.shelf.length) {
      showToast('私人瓷博馆尚空，请先完成烧制并点击「收入瓷博馆」收藏至少 1 件瓷器', 3200);
      return;
    }
    $('shelfModal').classList.add('hidden');
    exitAllSpecialModesUI(false);
    toggleUnwrapStudio(false);
    const ok = await engine.enterShowroom(state.shelf);
    if (!ok) return;
    document.body.classList.add('showroom-active');
    $('singleHudBottom').classList.add('hidden');
    $('acousticBadge').classList.add('hidden');
    $('showroomBar').classList.remove('hidden');
    $('stageHint').textContent = '私人三维瓷博馆 · 拖动漫游 · 点「第一人称漫步」可用 WASD 走入展厅 · 支持 2.8× 釉面放大镜';
    $('showroomPickText').textContent = `已陈列 ${Math.min(6, state.shelf.length)} 件三维藏品 · 轻点展品叩声并阅览百年档案`;
    renderMuseumDrawer(0);
    syncCutawayButton();
    syncSpecialDrawerToggle(true, true);
    setTimeout(() => engine.resize(), 30);
    CA.Audio.playSealChord();
  }

  function setStage(stage) {
    if (engine.firingActive) return;
    if (engine.viewMode !== 'workshop') exitAllSpecialModesUI(true);

    if (stage === 'gallery' && !state.hasFired) {
      showToast('器物尚未封窑烧成，请先在「烧成实验」完成烧制再开窑鉴赏', 3200);
      if (state.stage !== 'fire') setStage('fire');
      return;
    }
    if (vessel.collapsed && stage !== 'sculpt') {
      showToast('泥坯已塌坯，请先撤销至稳态或收泥重拉', 2800);
      return;
    }

    state.stage = stage;
    engine.setStage(stage);
    engine.touchOrbitLock = false;
    closeKintsugiWorkshop(false);
    closeChronicleDock(false);
    if (stage !== 'glaze') toggleUnwrapStudio(false);

    const curIdx = STAGES.indexOf(stage);
    document.querySelectorAll('.step-btn').forEach((b) => {
      const idx = STAGES.indexOf(b.dataset.stage);
      b.classList.toggle('active', idx === curIdx);
      b.classList.toggle('done', idx < curIdx);
    });
    updateStepperLocks();

    document.querySelectorAll('.stage-panel').forEach((p) => {
      p.classList.toggle('hidden', p.dataset.panel !== stage);
    });

    $('stageHint').textContent = STAGE_HINTS[stage];
    $('btnPrevStage').classList.toggle('hidden', curIdx === 0);
    const nextBtn = $('btnNextStage');
    nextBtn.classList.toggle('btn-fire', stage === 'fire');
    nextBtn.classList.toggle('btn-primary', stage !== 'fire');
    nextBtn.textContent = stage === 'sculpt' ? '前往笔墨施釉'
      : stage === 'glaze' ? '前往烧成实验'
      : stage === 'fire' ? '封窑点火'
      : '新开一窑';
    $('acousticBadge').classList.toggle('hidden', stage !== 'gallery');
    syncCutawayButton();

    if (stage === 'fire') {
      $('kilnTempDisplay').textContent = '26 °C';
      $('kilnPhaseText').textContent = state.glazeKey === 'none' ? '提示：当前尚未施釉（素胎）' : '素坯就绪 · 可封窑点火';
      $('soakAccText').textContent = state.manualFire ? '点火后按空格控火' : '辅助曲线模式';
      $('btnStartFiring').disabled = false;
      $('btnStartFiring').textContent = '封窑点火';
      $('btnBellows').disabled = true;
      $('btnBellows').classList.remove('pressing');
      $('btnBellows').classList.toggle('hidden', !state.manualFire);
      $('autoTempGroup').classList.toggle('hidden', state.manualFire);
      updateCurveCanvasPreview();
    }

    if (stage === 'gallery') {
      refreshAutoName();
      refreshAutoPlaque();
      evaluateAndRenderAppraisal();
      $('appraisalCard').classList.remove('hidden');
      $('acousticHz').textContent = `${vessel.computeAcousticFreq()} Hz`;
      if (isCompactViewport()) {
        const dot = $('mobInfoDot');
        if (dot) dot.classList.remove('hidden');
        if (!engine.kintsugiMode && !state.chronicleOpen) setMobileTab('info');
      }
    } else {
      $('appraisalCard').classList.add('hidden');
    }

    syncMobileQuickBar();
    updateTelemetry();
  }

  function setMode(mode) {
    if (engine && engine.viewMode !== 'workshop') exitAllSpecialModesUI(true);
    state.mode = mode;
    $('btnModeArchive').classList.toggle('active', mode === 'archive');
    $('btnModeCommission').classList.toggle('active', mode === 'commission');
    $('btnModeDaily').classList.toggle('active', mode === 'daily');
    $('btnModeFree').classList.toggle('active', mode === 'free');

    const isDecree = mode === 'archive' || mode === 'commission' || mode === 'daily';
    $('commissionCard').classList.toggle('hidden', !isDecree);
    $('freeCard').classList.toggle('hidden', mode !== 'free');
    $('presetSection').classList.toggle('hidden', mode !== 'free');
    $('archiveClueBox').classList.toggle('hidden', mode !== 'archive');
    $('missionDesc').classList.toggle('hidden', mode === 'archive');
    $('levelDots').classList.toggle('hidden', mode === 'daily' || mode === 'free');
    $('missionNavRow').classList.toggle('hidden', mode === 'daily' || mode === 'free');

    $('commissionTagLabel').textContent = mode === 'archive' ? '失传古瓷档案'
      : mode === 'daily' ? '今日特旨' : '御窑诏书';
    $('toggleGhostLabel').textContent = mode === 'archive' ? '显示三维残片虚影' : '显示目标器型金线';
    $('btnPrevMission').textContent = mode === 'archive' ? '上一章节' : '上一委托';
    $('btnNextMission').textContent = mode === 'archive' ? '下一章节' : '下一委托';

    engine.showGhost = isDecree && $('toggleGhost').checked;
    syncMagneticSnap();

    if (mode === 'free') {
      if (state.glazeKey === 'none') selectGlaze('white', false);
      updateTelemetry();
      return;
    }
    if (mode === 'archive') { loadArchiveChapter(state.archiveIdx); return; }
    if (mode === 'daily') {
      state.dailyCommission = generateDailyCommission();
      loadDecreeObject(state.dailyCommission);
      return;
    }
    loadCommission(state.missionIdx);
  }

  function loadDecreeObject(m) {
    $('missionTitle').textContent = m.isArchive ? `${m.chapter} · ${m.title.replace('（残档）', '')}` : m.title;
    $('missionDesc').textContent = m.desc || '';
    if (m.isArchive) {
      $('archiveExcerpt').textContent = m.excerpt;
      $('archiveRecipe').textContent = m.recipeClue;
      $('archiveSherdNote').textContent = m.sherdNote;
    }
    $('toggleGhostRow').classList.toggle('hidden', !!m.isKintsugiChapter);

    if (m.isKintsugiChapter) {
      vessel.loadPreset('shangping', false);
      vessel.attachment = 'none';
      vessel.resetPartParams();
      vessel.clearUndo();
      painter.clear();
      painter.stampMotif('lotus', 0.25, 0.44, { pigment: PIGMENTS[0], radiusPx: 26, symmetry: 4, erase: false });
      painter.stampMotif('meander', 0.25, 0.86, { pigment: PIGMENTS[0], radiusPx: 14, symmetry: 6, erase: false });
      state.telemetry = painter.computeTelemetry();
      selectGlaze('white', false);
      state.userEditedName = true;
      state.userEditedPlaque = false;
      $('vesselNameInput').value = '传世残损青花赏瓶';
      $('collapseOverlay').classList.add('hidden');

      kintsugi.generateCrack(0.37123);
      chronicle.active = false;
      engine.setAgePatina(null);
      state.hasFired = true;
      state.restoredAppraisal = null;
      state.firingResult = {
        fireId: 'heirloom_arc5_ch5',
        manualFire: false,
        targetTemp: 1280, peakTemp: 1285, avgSoakTemp: 1278,
        atmosphere: 'reduction', reductionPct: 100, cooling: 'slow',
        glazeKey: 'white', glazeThickness: 0.9, hasGold: false, soakPrecisionPct: 92,
        vitrification: 1.0, atmoShift: -0.78, flowAmount: 0.08, crackleDensity: 0.22,
        kilnSeed: 0.37123, kilnWarp: 0,
        cracked: true, crackSeed: 0.37123,
        kintsugiRepaired: false, kintsugiScore: null, kintsugiMetal: 0, kintsugiEval: null,
        traitId: 'kintsugi_raw', kilnTrait: '馆藏震损 · 待施四步手工金缮',
        fireQuality: 91, originalFireQuality: 91,
      };

      syncAttachmentUI();
      engine.rebuildVesselMesh(true);
      engine.applyFiringResult(state.firingResult);
      engine.frameVessel();
      setStage('gallery');
      openKintsugiWorkshop();
      renderLevelDots();
      updateTelemetry();
      showToast('第五章「破镜重圆」：请依次完成寻裂(3/3)→填漆→敷金→打磨四道工序！', 4200);
      return;
    }

    vessel.loadPreset('cylinder', false);
    vessel.attachment = 'none';
    vessel.resetPartParams();
    vessel.clearUndo();
    painter.clear();
    state.telemetry = painter.computeTelemetry();
    state.userEditedName = false;
    state.userEditedPlaque = false;
    $('plaqueInput').value = '';
    invalidateFiring();
    selectGlaze('none', false);
    syncAttachmentUI();
    refreshGhostForDecree(m);
    $('collapseOverlay').classList.add('hidden');

    engine.rebuildVesselMesh(true);
    engine.frameVessel();
    setStage('sculpt');
    renderLevelDots();
    updateTelemetry();
    showToast(`开启${m.isArchive ? m.chapter : m.isDaily ? '今日特旨' : '御窑委托'}：${m.title}`);
  }

  function loadArchiveChapter(idx) {
    state.archiveIdx = ((idx % LOST_ARCHIVES.length) + LOST_ARCHIVES.length) % LOST_ARCHIVES.length;
    loadDecreeObject(LOST_ARCHIVES[state.archiveIdx]);
  }

  function loadCommission(idx) {
    state.missionIdx = ((idx % COMMISSIONS.length) + COMMISSIONS.length) % COMMISSIONS.length;
    loadDecreeObject(COMMISSIONS[state.missionIdx]);
  }

  function renderLevelDots() {
    const wrap = $('levelDots');
    wrap.innerHTML = '';
    const list = state.mode === 'archive' ? LOST_ARCHIVES : COMMISSIONS;
    const activeIdx = state.mode === 'archive' ? state.archiveIdx : state.missionIdx;
    const clearedSet = state.mode === 'archive' ? state.clearedArchives : state.clearedMissions;

    list.forEach((m, i) => {
      const d = document.createElement('button');
      d.className = 'level-dot' + (i === activeIdx ? ' active' : '') + (clearedSet.has(m.id) ? ' cleared' : '');
      d.title = m.isArchive ? `${m.chapter} · ${m.title}` : m.title;
      d.addEventListener('click', () => {
        if (state.mode === 'archive') loadArchiveChapter(i);
        else loadCommission(i);
      });
      wrap.appendChild(d);
    });
  }

  // P0 FIX #1 (Kintsugi No-Skip) + P0 FIX #4 (Structural Qinghua Composition Check)
  function checkDecorRule(rule, tel, res) {
    if (!rule || rule.type === 'any_or_plain') {
      return { passed: true, score: Math.min(100, 82 + Math.round(Math.min(1, tel.totalCov / 0.06) * 18)), text: '已达标' };
    }
    if (rule.type === 'kintsugi') {
      const ks = res && res.kintsugiScore != null ? res.kintsugiScore : 0;
      const stagesOk = !!(res && res.kintsugiEval && res.kintsugiEval.stagesComplete);
      const passed = stagesOk && ks >= (rule.minScore || 75);
      const missStr = res && res.kintsugiEval && res.kintsugiEval.missingStages && res.kintsugiEval.missingStages.length
        ? `（缺${res.kintsugiEval.missingStages.join('/')}）` : '';
      return {
        passed,
        score: ks,
        text: ks > 0 ? `金缮 ${ks} 分${passed ? '（四步已合）' : missStr || '（需≥75）'}` : '待完成四步手工金缮',
        reason: !stagesOk && ks > 0 ? `金缮跳过了必要工序${missStr}` : null,
      };
    }
    if (rule.type === 'gold') {
      const ratio = Math.min(1, tel.goldCov / rule.minCov);
      const passed = tel.goldCov >= rule.minCov * 0.72;
      return { passed, score: Math.round(ratio * 100), text: passed ? `已描金 (${Math.round(ratio * 100)}%)` : '缺 24K 描金' };
    }
    if (rule.type === 'cobalt') {
      if (tel.cobaltCov < rule.minCov * 0.65) {
        const pct = Math.round(Math.min(1, tel.cobaltCov / rule.minCov) * 100);
        return { passed: false, score: Math.round(pct * 0.45), text: `缺青花纹饰 (${pct}%)` };
      }
      if (tel.isSolidBlob || (tel.structureScore || 0) < 48) {
        const isSingle = !tel.isSolidBlob && tel.isSingleSided;
        return {
          passed: false,
          score: Math.min(36, tel.structureScore || 28),
          text: isSingle ? `青花偏于单侧未成构图 (${tel.structureScore}分)` : `青花块面过实无构图 (${tel.structureScore || 28}分)`,
          reason: isSingle
            ? `青花纹饰仅偏于单侧（仅覆 ${tel.quadCoverage || 1}/4 象限），周向构图未成呼应`
            : '青花呈现大面积实心色块涂抹，缺乏笔锋轮廓与周向构图层次，难合青花官窑法度',
        };
      }
      const covPct = Math.min(1, tel.cobaltCov / rule.minCov);
      const sc = Math.round(covPct * 42 + (tel.structureScore || 65) * 0.58);
      return { passed: sc >= 62, score: sc, text: `青花构图 (${sc}分)` };
    }
    return { passed: true, score: 85, text: '已达标' };
  }

  function checkFireRule(rule, res) {
    if (!res) return { passed: false, score: 0, text: '未入窑' };
    let score = res.originalFireQuality ?? res.fireQuality ?? 0;
    const notes = [];
    if (res.targetTemp < rule.minTemp) { score -= 22; notes.push('窑温偏低'); }
    else if (res.targetTemp > rule.maxTemp) { score -= 12; notes.push('窑温偏高'); }
    if (rule.atmo !== 'any' && res.atmosphere !== rule.atmo) {
      score -= 16;
      notes.push(rule.atmo === 'reduction' ? '宜用还原焰' : '宜用氧化焰');
    }
    if (rule.cool !== 'any' && res.cooling !== rule.cool) {
      score -= 10;
      notes.push(rule.cool === 'quench' ? '宜急冷开片' : '宜缓冷养釉');
    }
    score = Math.max(28, Math.min(100, Math.round(score)));
    const passed = score >= 70;
    return { passed, score, text: passed ? `${res.targetTemp}°C 合度` : (notes[0] || '火候欠佳') };
  }

  function updateClayPhysicsHUD() {
    const mPct = Math.round(vessel.moisture * 100);
    const specs = vessel.getSpecsCm();
    const com = vessel.computeCenterOfMass(0);
    const stabPct = Math.min(Math.round(Math.max(0, 1 - vessel.stress) * 100), com.stabilityScore);

    $('moistureVal').textContent = `${mPct}%`;
    $('moistureBar').style.width = `${mPct}%`;
    $('stabilityVal').textContent = `${stabPct}%`;
    const sBar = $('stabilityBar');
    sBar.style.width = `${stabPct}%`;
    sBar.className = 'meter-fill ' + (stabPct > 65 ? 'ok' : stabPct > 35 ? 'warn' : 'danger');
    $('specWall').textContent = specs.minWallMm.toFixed(1);
    $('specVol').textContent = specs.capacityMl;

    let hint = `薄壁 ${specs.minWallMm.toFixed(1)}mm · 泥体 ${specs.clayVolCm3}cm³ · 重心偏 ${com.lateralOffsetCm}cm`;
    if (vessel.collapsed) hint += ' · 已塌坯';
    else if (com.isTipping) hint += ' · 偏心倾覆风险！';
    else if (stabPct <= 35) hint += ' · 偏心危急！';
    $('stabilityHint').textContent = hint;
  }

  function updateTelemetry() {
    const specs = vessel.getSpecsCm();
    $('specHeight').textContent = specs.heightCm.toFixed(1);
    $('specWidth').textContent = specs.maxDiaCm.toFixed(1);
    updateClayPhysicsHUD();
    syncPartParamsUI();

    if ($('compositionHint')) {
      $('compositionHint').textContent = `纹饰构图：${state.telemetry.compositionNote || '尚无彩绘'}`;
      $('compositionHint').className = 'micro-note' + (state.telemetry.isSolidBlob ? ' warn-text' : '');
    }

    const m = getActiveDecree();
    if (m) {
      const match = vessel.computeCommissionMatch(m.preset);
      if (engine) engine.commissionMatch = match;
      $('reqShapePct').textContent = `${match}%`;
      $('reqShapeBar').style.width = `${match}%`;

      const reqAtt = m.requiredAttachment || 'none';
      const attDef = ATTACHMENTS.find((a) => a.id === reqAtt) || ATTACHMENTS[0];
      const attOk = vessel.attachment === reqAtt;
      const aEl = $('reqAttachStatus');
      aEl.textContent = attOk ? `${attDef.name}（已合）` : `需拼接「${attDef.name}」`;
      aEl.className = 'req-val ' + (attOk ? 'pass' : 'fail');

      const glazeOk = state.glazeKey === m.requiredGlaze;
      const gEl = $('reqGlazeStatus');
      gEl.textContent = glazeOk ? `${m.requiredGlazeName}（已合）` : `需选「${m.requiredGlazeName}」`;
      gEl.className = 'req-val ' + (glazeOk ? 'pass' : (state.glazeKey === 'none' ? '' : 'fail'));

      const dec = checkDecorRule(m.decorRule, state.telemetry, state.firingResult);
      const dEl = $('reqDecorStatus');
      dEl.textContent = dec.text;
      dEl.className = 'req-val ' + (dec.passed ? 'pass' : 'fail');

      const fr = checkFireRule(m.fireRule, state.firingResult);
      const fEl = $('reqFireStatus');
      fEl.textContent = state.hasFired ? fr.text : m.fireRule.label;
      fEl.className = 'req-val ' + (state.hasFired ? (fr.passed ? 'pass' : 'fail') : '');
      if ($('advSculptDetails') && reqAtt !== 'none') $('advSculptDetails').open = true;
    }

    // Dynamic Next-Step Guidance CTA
    const nextBtn = $('btnNextStage');
    if (nextBtn && (!engine || engine.viewMode === 'workshop')) {
      let ready = false;
      if (state.stage === 'sculpt') {
        const match = m ? vessel.computeCommissionMatch(m.preset) : 0;
        const reqAtt = m ? (m.requiredAttachment || 'none') : 'none';
        ready = m ? (match >= 72 && vessel.attachment === reqAtt) : (vessel.undoStack.length > 0);
        nextBtn.textContent = m && match >= 72 ? `器型 ${match}% · 去施釉 ❯` : '前往笔墨施釉';
      } else if (state.stage === 'glaze') {
        ready = state.glazeKey !== 'none';
        nextBtn.textContent = ready ? '已施釉 · 去烧窑 ❯' : '前往烧成实验';
      } else if (state.stage === 'fire') {
        ready = !state.hasFired && !(engine && engine.firingActive);
        nextBtn.textContent = '封窑点火';
      }
      nextBtn.classList.toggle('cta-ready', ready);
    }
  }

  function renderAppraisalUI(ap, res) {
    state.lastAppraisal = ap;

    $('appraisalScore').innerHTML = `${ap.total} <small>/ 100</small>`;
    $('appraisalSeal').innerHTML = ap.sealText.replace('\n', '<br/>');
    $('kilnTraitBadge').textContent = res
      ? `${res.targetTemp}°C ${res.atmosphere === 'reduction' ? '还原焰' : '氧化焰'} · ${res.kilnTrait}`
      : '尚未烧成';

    const origNote = res
      ? `原窑烧成：${res.originalFireQuality ?? res.fireQuality}分` +
        (res.manualFire ? `（甜区稳控 ${res.soakPrecisionPct ?? 0}%）` : '（确定性/辅助曲线）') +
        (res.kilnSeed != null ? ` · 种子 ${res.kilnSeed}` : '')
      : '';
    $('origFireNote').textContent = origNote;

    const showKintsugi = !!(res && res.cracked);
    $('kintsugiBanner').classList.toggle('hidden', !showKintsugi);
    if (showKintsugi) {
      $('btnOpenKintsugi').textContent = res.kintsugiScore != null
        ? `继续完善手工金缮（当前 ${res.kintsugiScore} 分）`
        : '进入四步手工金缮工坊';
    }

    $('scoreShape').textContent = ap.shapeScore;
    $('scoreSmooth').textContent = ap.wallScore;
    $('scoreGlaze').textContent = ap.glazeScore;
    $('scoreFire').textContent = ap.fireScore;

    const hasKs = ap.kintsugiScore != null;
    const hasTp = ap.teapotScore != null;
    $('scoreKintsugiWrap').classList.toggle('hidden', !hasKs);
    $('scoreTeapotWrap').classList.toggle('hidden', !hasTp);
    const bd = $('appraisalBreakdown');
    bd.classList.toggle('has-extra', (hasKs && !hasTp) || (!hasKs && hasTp));
    bd.classList.toggle('has-both', hasKs && hasTp);
    if (hasKs) $('scoreKintsugi').textContent = ap.kintsugiScore;
    if (hasTp) $('scoreTeapot').textContent = ap.teapotScore;

    $('appraisalComment').textContent = ap.comment;
    renderCollectorOfferUI(ap, res);
  }

  // === v6.0 BIANJING LITERATI COLLECTOR VALUATION & ART MARKET («汴京雅集 · 藏家品题») ===
  function evaluateCollectorOffer(ap, res) {
    const g = GLAZES.find((x) => x.id === state.glazeKey) || GLAZES[0];
    const hasKs = ap.kintsugiScore != null && ap.kintsugiScore >= 60;
    const isTea = vessel.attachment === 'teapot' || vessel.classifyShapeName().includes('盏');
    const isQinghua = state.telemetry.cobaltCov > 0.025 || state.telemetry.goldCov > 0.015;

    let name = '博古斋主 · 赵明诚';
    if (hasKs) name = '西湖金缮名家 · 沈石田';
    else if (isTea) name = '江南茶寮 · 陆羽后人';
    else if (isQinghua) name = '景德御窑司 · 唐督陶';

    const scoreBase = Math.max(42, ap.total || 68);
    let taels = Math.round(Math.pow((scoreBase - 35) / 10, 2.25) * 7.5 + 14);
    if (res && res.traitId) taels += 36;
    if (hasKs && ap.kintsugiScore >= 80) taels += 58;
    if (ap.teapotScore != null && ap.teapotScore >= 82) taels += 52;
    if (chronicle.active && chronicle.year >= 100) taels = Math.round(taels * (1 + Math.min(0.85, chronicle.year / 900)));
    if (scoreBase < 65) taels = Math.max(12, Math.round(taels * 0.48));

    const bonusXp = Math.max(25, Math.min(165, Math.round(taels * 0.36 + scoreBase * 0.35)));
    const traitPhrase = res && res.kilnTrait ? `兼得「${res.kilnTrait}」窑火妙相` : `施「${g.name}」温润生光`;

    let quote = '';
    if (scoreBase >= 90) {
      quote = `「此器骨肉停匀，${traitPhrase}，置诸书斋晴窗之下，如对宋明古贤，愿奉纹银 ${taels} 两求藏！」`;
    } else if (scoreBase >= 78) {
      quote = `「法度端凝，${traitPhrase}，雅集诸友皆称上品，可定润格纹银 ${taels} 两。」`;
    } else if (scoreBase >= 65) {
      quote = `「胎釉朴雅自具手泽，${traitPhrase}，宜入茶席清供，估值纹银 ${taels} 两。」`;
    } else {
      quote = `「窑火未臻纯熟，然手工痕迹率真，聊奉润笔纹银 ${taels} 两以资再炼。」`;
    }

    return { name, taels, bonusXp, quote };
  }

  function renderCollectorOfferUI(ap, res) {
    if (!$('collectorMarketBox')) return;
    const offer = evaluateCollectorOffer(ap, res);
    state.lastCollectorOffer = offer;
    if ($('collectorNameTag')) $('collectorNameTag').textContent = `汴京雅集 · ${offer.name}`;
    if ($('collectorValuation')) $('collectorValuation').textContent = `润格 ${offer.taels} 两`;
    if ($('collectorQuote')) $('collectorQuote').textContent = offer.quote;

    const fireId = res && res.fireId ? res.fireId : null;
    const sold = !!(fireId && state.soldFireIds.has(fireId));
    const btn = $('btnSellCollector');
    if (btn) {
      btn.disabled = !res || sold;
      btn.textContent = sold ? `已雅集结缘 (+${offer.bonusXp} 匠历)` : `雅集结缘 (+${offer.bonusXp} 匠历)`;
    }
  }

  function evaluateAndRenderAppraisal() {
    const res = state.firingResult;
    if (state.restoredAppraisal) {
      renderAppraisalUI(state.restoredAppraisal, res);
      return;
    }

    const wallScore = vessel.computeSmoothnessScore();
    let shapeScore = 0;
    let glazeScore = 0;
    let fireScore = res ? (res.originalFireQuality ?? res.fireQuality ?? 0) : 0;
    const kintsugiScore = (res && res.kintsugiScore != null) ? res.kintsugiScore : null;
    const tpEval = CA.Teapot.evaluateTeapotEngineering(vessel);
    const teapotScore = tpEval.isTeapot ? tpEval.teapotScore : null;
    const issues = [];
    let hardFail = false;

    const m = getActiveDecree();
    if (m) {
      shapeScore = vessel.computeCommissionMatch(m.preset);
      const reqAtt = m.requiredAttachment || 'none';
      const attOk = vessel.attachment === reqAtt;
      const glazeMatch = state.glazeKey === m.requiredGlaze;
      const decorCheck = checkDecorRule(m.decorRule, state.telemetry, res);
      const fireCheck = checkFireRule(m.fireRule, res);
      fireScore = fireCheck.score;

      if (!attOk) {
        const attName = (ATTACHMENTS.find((a) => a.id === reqAtt) || ATTACHMENTS[0]).name;
        hardFail = true;
        issues.push(`未按考证拼接「${attName}」`);
      }

      if (m.isKintsugiChapter) {
        glazeScore = 95;
        if (!decorCheck.passed) {
          hardFail = true;
          issues.push(decorCheck.reason || '手工金缮四道工序未完备或评分不足 75 分');
        }
      } else if (state.glazeKey === 'none') {
        glazeScore = 15;
        hardFail = true;
        issues.push('器胎未施釉料，仅成素烧白坯');
      } else if (!glazeMatch) {
        glazeScore = Math.round(32 + decorCheck.score * 0.25);
        hardFail = true;
        issues.push(`底釉与所求「${m.requiredGlazeName}」不符`);
      } else if (!decorCheck.passed) {
        glazeScore = Math.round(22 + decorCheck.score * 0.45);
        hardFail = true;
        issues.push(decorCheck.reason || (m.decorRule.type === 'gold'
          ? '器身未见 24K 描金纹饰，与诏书不符'
          : '器身未见合格青花纹饰，难合复原考证'));
      } else {
        glazeScore = Math.round(58 + decorCheck.score * 0.42);
      }

      if (shapeScore < 65) issues.push('三维器型表面与目标轮廓仍有偏差');
      if (!m.isKintsugiChapter && !fireCheck.passed) {
        issues.push(`烧成火候欠妥（${fireCheck.text}）`);
        if (fireScore < 55 || (res && res.targetTemp < 1210)) hardFail = true;
      }
    } else {
      let mean = 0, variance = 0;
      for (let i = 0; i < vessel.n; i++) mean += vessel.radii[i];
      mean /= vessel.n;
      for (let i = 0; i < vessel.n; i++) variance += Math.pow(vessel.radii[i] - mean, 2);
      const sd = Math.sqrt(variance / vessel.n);
      const asymBonus = vessel.hasAsymmetry() ? 4 : 0;
      const attBonus = vessel.attachment !== 'none' ? 4 : 0;
      shapeScore = Math.min(100, Math.round(70 + Math.min(1, sd / 0.16) * 24 + asymBonus + attBonus));
      glazeScore = state.glazeKey === 'none'
        ? 48
        : Math.min(100, Math.round(66 + Math.min(1, state.telemetry.totalCov / 0.08) * 34));
      if (state.glazeKey === 'none') issues.push('保留素胎本色，呈古朴陶器质感');
      if (res && res.targetTemp < 1210) issues.push('高火段不足，呈哑光欠火生釉');
    }

    // Functional Teapot Engineering Gate (prevents faulty teapots from ever being crowned 御赏传世!)
    let teapotHardFail = false;
    if (tpEval.isTeapot && (!tpEval.passed || tpEval.hasCriticalFault)) {
      hardFail = true;
      teapotHardFail = true;
      issues.push(...tpEval.faults.slice(0, 3));
    }

    let total;
    if (m && m.isKintsugiChapter) {
      total = Math.round(shapeScore * 0.15 + fireScore * 0.15 + (kintsugiScore ?? 0) * 0.70);
    } else if (tpEval.isTeapot) {
      total = Math.round(shapeScore * 0.25 + wallScore * 0.12 + glazeScore * 0.20 + fireScore * 0.18 + tpEval.teapotScore * 0.25);
    } else {
      total = Math.round(shapeScore * 0.34 + wallScore * 0.16 + glazeScore * 0.26 + fireScore * 0.24);
    }
    if (teapotHardFail) total = Math.min(total, 54);
    else if (hardFail) total = Math.min(total, 64);

    let sealText = '未合\n考证';
    let comment = '';
    if (teapotHardFail) {
      sealText = '器用\n失格';
      comment = `此执壶器用功能存在致命缺陷：${tpEval.faults.join('；')}。难以实用，绝不可列为传世名器。`;
    } else if (hardFail) {
      sealText = m && m.isArchive ? '复原\n未竟' : '未合\n诏书';
      comment = issues.join('；') + '。原始烧制记录已保留，可返坊完善工序再行检验。';
    } else if (kintsugiScore != null && kintsugiScore >= 75 && res && res.kintsugiEval && res.kintsugiEval.stagesComplete) {
      sealText = '手艺\n金缮';
      comment = `保留原窑 ${fireScore} 分烧制史，完整历经寻裂、填漆、敷${res.kintsugiEval.metalName}、打磨四道工序，独立获评金缮工艺 ${kintsugiScore} 分。`;
    } else if (total >= 90) {
      sealText = m && m.isArchive ? '名瓷\n重生' : '御赏\n传世';
      comment = `器型与胎壁皆具法度，${res ? res.kilnTrait : '釉面莹润'}${tpEval.isTeapot ? `，且${tpEval.summary}` : ''}，堪入私人瓷博馆珍藏。`;
    } else if (total >= 78) {
      sealText = '官窑\n上品';
      comment = issues.length
        ? `整体已有官窑气象，惟${issues.join('，')}，再作微调更臻圆满。`
        : `线条流转妥帖，${res ? res.kilnTrait : '胎釉相宜'}，颇见古雅气韵。`;
    } else if (total >= 64) {
      sealText = '匠心\n雅器';
      comment = issues.length ? `初成佳器，若能改进「${issues[0]}」可望上品。` : '器物朴拙自然，自具窑火生趣。';
    } else {
      sealText = '初试\n窑火';
      comment = issues.length ? `本次烧成存在明显不足：${issues.join('；')}。` : '泥性与烧成曲线尚待磨合，再试一窑必有所得。';
    }

    if (m && !hardFail && total >= 74) {
      if (m.isArchive && !state.clearedArchives.has(m.id)) {
        state.clearedArchives.add(m.id); state.xp += 120; persistProfile(); renderLevelDots();
      } else if (m.isDaily && !state.dailyClearedDates.has(m.dateKey)) {
        state.dailyClearedDates.add(m.dateKey); state.xp += 160; persistProfile();
      } else if (!m.isArchive && !m.isDaily && !state.clearedMissions.has(m.id)) {
        state.clearedMissions.add(m.id); state.xp += 80; persistProfile(); renderLevelDots();
      }
    }

    const ap = {
      total, shapeScore, wallScore, glazeScore, fireScore, kintsugiScore, teapotScore,
      sealText, comment,
      mode: state.mode,
      decreeTitle: m ? m.title : '自由窑坊',
    };
    renderAppraisalUI(ap, res);
  }

  function triggerFiringSequence() {
    if (engine.firingActive) return;
    state.telemetry = painter.computeTelemetry();
    state.restoredAppraisal = null;
    setStage('fire');
    $('btnStartFiring').disabled = true;
    $('btnStartFiring').textContent = '烧成曲线运行中…';
    $('btnNextStage').disabled = true;
    $('btnBellows').disabled = !state.manualFire;

    const rawSeed = parseFloat($('kilnSeedInput').value);
    const seedCfg = Number.isFinite(rawSeed) ? rawSeed : undefined;

    engine.manualFire = state.manualFire;
    engine.firingSpeed = 1.0;
    engine.startKilnFiring(
      {
        targetTemp: state.kilnTargetTemp,
        atmosphere: state.kilnAtmo,
        cooling: state.kilnCool,
        glazeKey: state.glazeKey,
        glazeThickness: state.glazeThickness,
        hasGold: state.telemetry.goldCov >= 0.008,
        seed: seedCfg,
      },
      (tick, session) => {
        syncMobileQuickBar();
        $('kilnTempDisplay').textContent = `${tick.tempC} °C`;
        $('kilnPhaseText').textContent = tick.phase;
        $('soakAccText').textContent = session.manual
          ? (tick.t < 0.22 ? '升温阶段 · 准备控火' : `正火甜区稳控 ${tick.soakAcc}%`)
          : `辅助稳控 ${tick.soakAcc}%`;
        drawFiringCurve($('kilnCurveCanvas'), session, state.glazeKey);
      },
      (result) => {
        state.hasFired = true;
        engine.firingSpeed = 1.0;
        syncFastFireUI();
        state.firingResult = result;
        state.totalFired += 1;
        state.xp += 20;
        const newlyUnlocked = unlockTrait(result.traitId);
        persistProfile();

        $('kilnSeedInput').value = String(result.kilnSeed);
        $('btnNextStage').disabled = false;
        $('btnBellows').disabled = true;
        $('btnBellows').classList.remove('pressing');
        setStage('gallery');

        if (result.cracked) {
          showToast('热震引发窑裂！原始火候已留档，可点击右侧「进入手工金缮工坊」亲手修缮', 4400);
        } else if (newlyUnlocked) {
          CA.Audio.playSealChord();
          showToast(`收录新窑变图鉴：「${newlyUnlocked.title}」(+45 匠历)`, 3800);
        } else {
          CA.Audio.playSealChord();
          showToast(`开窑成器 · 原火 ${result.originalFireQuality}分 · 种子 ${result.kilnSeed}`, 3600);
        }
      }
    );
  }

  async function refreshShelfFromDB() {
    state.shelf = await CA.Storage.listAll();
    renderShelfModal();
  }

  async function restoreVesselRecord(item, targetStage) {
    if (engine.viewMode !== 'workshop') exitAllSpecialModesUI(true);
    vessel.deserialize(item.vesselData);
    await painter.importState(item.paintState);
    if (item.kintsugiState) await kintsugi.importState(item.kintsugiState);
    else kintsugi.clear();

    state.telemetry = painter.computeTelemetry();
    state.glazeKey = item.glazeKey || 'white';
    state.glazeThickness = item.glazeThickness ?? 0.85;
    $('glazeThickness').value = state.glazeThickness;
    engine.glazeThick = state.glazeThickness;
    selectGlaze(state.glazeKey, false);
    syncAttachmentUI();

    state.userEditedName = true;
    state.userEditedPlaque = true;
    $('vesselNameInput').value = item.title || '旧藏雅瓷';
    $('plaqueInput').value = item.plaque || '';

    state.mode = 'free';
    $('btnModeFree').classList.add('active');
    $('btnModeArchive').classList.remove('active');
    $('btnModeCommission').classList.remove('active');
    $('btnModeDaily').classList.remove('active');
    $('freeCard').classList.remove('hidden');
    $('commissionCard').classList.add('hidden');
    $('presetSection').classList.remove('hidden');
    engine.showGhost = false;

    engine.rebuildVesselMesh(true);
    engine.frameVessel();

    if (item.firingResult) {
      state.hasFired = true;
      state.firingResult = JSON.parse(JSON.stringify(item.firingResult));
      engine.applyFiringResult(state.firingResult);
      if (item.kintsugiState) {
        await kintsugi.importState(item.kintsugiState);
        engine._uploadKintsugiTextures();
      }
    }

    // Restore persisted 800-Year Chronicle state losslessly!
    if (item.chronicleState && item.chronicleState.active) {
      const chInfo = chronicle.importState(item.chronicleState);
      if (chInfo) {
        engine.setAgePatina(chInfo.patina);
        if (state.firingResult && !state.firingResult.cracked && chInfo.hasHistoricalCrack) {
          if (!kintsugi.hasCrack) kintsugi.generateCrack(chronicle.seed);
          if (chInfo.repairMode === 'gold_kintsugi') kintsugi.applyHistoricalGold(0);
          else if (chInfo.repairMode === 'raw_lacquer') kintsugi.applyHistoricalGold(2);
          engine.crackLevel = 1.0;
          engine._uploadKintsugiTextures();
        }
      }
    } else {
      chronicle.active = false;
      chronicle.year = 1;
      engine.setAgePatina(null);
    }

    $('shelfModal').classList.add('hidden');

    if (targetStage === 'gallery' && state.hasFired) {
      state.restoredAppraisal = item.appraisalSnapshot ? { ...item.appraisalSnapshot } : null;
      setStage('gallery');
      const ageStr = chronicle.active ? ` · 已恢复第 ${chronicle.year} 年岁月包浆` : '';
      showToast(`已将「${item.title}」请回三维展台（原始品鉴 ${item.score} 分${ageStr}）`);
    } else {
      invalidateFiring();
      setStage('glaze');
      showToast(`已将「${item.title}」请回工坊，可继续塑形、拼接、补绘并重新烧窑`);
    }
  }

  function renderShelfModal() {
    $('shelfCount').textContent = state.shelf.length;
    $('btnOpenShowroom').disabled = state.shelf.length === 0;
    const grid = $('shelfGrid');
    if (!state.shelf.length) {
      grid.innerHTML = `<div class="shelf-empty">瓷博馆尚空。烧制完成后点击「收入瓷博馆」，即可完整保存三维模型、执壶参数、笔墨彩釉、手艺金缮与百年窑记推演档案。</div>`;
      return;
    }
    grid.innerHTML = '';
    state.shelf.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'shelf-item';
      const ageBadge = item.chronicleState && item.chronicleState.active ? ` · ${item.chronicleState.year}年` : '';
      const ksBadge = item.firingResult && item.firingResult.kintsugiScore != null ? ` · 金缮${item.firingResult.kintsugiScore}` : '';
      card.innerHTML = `
        <img class="shelf-thumb" src="${item.thumb}" alt="${item.title}" />
        <div class="shelf-meta">
          <div class="shelf-title">${item.title}</div>
          <div class="shelf-sub">
            <span>${item.glazeName} · ${item.score}分${ksBadge}${ageBadge}</span>
            <span>${item.heightCm} cm</span>
          </div>
          <div class="shelf-sub">
            <span>${item.kilnTrait || '正烧成器'}</span>
            <span>${item.date}</span>
          </div>
          <div class="shelf-actions">
            <button class="btn-primary" data-act="view">请上展台</button>
            <button class="btn-secondary" data-act="edit">回坊再修</button>
            <button class="btn-secondary" data-act="del" style="flex:0.55">删</button>
          </div>
        </div>
      `;
      card.querySelector('[data-act="view"]').addEventListener('click', () => restoreVesselRecord(item, 'gallery'));
      card.querySelector('[data-act="edit"]').addEventListener('click', () => restoreVesselRecord(item, 'glaze'));
      card.querySelector('[data-act="del"]').addEventListener('click', async () => {
        await CA.Storage.deleteItem(item.id);
        await refreshShelfFromDB();
      });
      grid.appendChild(card);
    });
  }

  function setAtmoChoice(atmo) {
    state.kilnAtmo = atmo;
    $('atmoGroup').querySelectorAll('[data-atmo]').forEach((b) => {
      b.classList.toggle('active', b.dataset.atmo === atmo);
    });
    if (engine && engine.firingActive) {
      engine.setKilnAtmo(atmo);
      showToast(atmo === 'reduction' ? '风门已切为「闭风还原焰」' : '风门已切为「通风氧化焰」', 1400);
    }
  }

  function setCoolChoice(cool) {
    state.kilnCool = cool;
    $('coolGroup').querySelectorAll('[data-cool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cool === cool);
    });
    if (engine && engine.firingActive) {
      engine.setKilnCooling(cool);
      showToast(cool === 'quench' ? '冷却闸门已切为「急冷开片」' : '冷却闸门已切为「缓冷养釉」', 1400);
    }
  }

  function bindUI() {
    document.querySelectorAll('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => { CA.Audio.ensure(); setStage(btn.dataset.stage); });
    });

    $('btnModeArchive').addEventListener('click', () => setMode('archive'));
    $('btnModeCommission').addEventListener('click', () => setMode('commission'));
    $('btnModeDaily').addEventListener('click', () => setMode('daily'));
    $('btnModeFree').addEventListener('click', () => setMode('free'));
    $('btnTheme').addEventListener('click', () => setTheme(state.theme === 'paper' ? 'ink' : 'paper'));

    // 1-Minute Onboarding Guide Modal
    $('btnOnboarding').addEventListener('click', () => $('onboardingModal').classList.remove('hidden'));
    const closeOnboard = () => {
      $('onboardingModal').classList.add('hidden');
      try { if ($('chkSkipOnboarding').checked) localStorage.setItem('celadon_v5_onboard_seen', '1'); } catch (_) {}
    };
    $('btnCloseOnboarding').addEventListener('click', closeOnboard);
    $('btnStartCraft').addEventListener('click', closeOnboard);
    $('onboardingModal').addEventListener('click', (e) => { if (e.target === $('onboardingModal')) closeOnboard(); });

    // 2.8× Optical Loupe & Cutaway
    $('btnCutaway').addEventListener('click', () => {
      engine.setCutaway(!engine.cutaway);
      syncCutawayButton();
      showToast(engine.cutaway ? '已开启纵剖面：可直视动态坯壁与执壶中空流道' : '已还原完整器身', 2200);
    });
    $('btnLoupe').addEventListener('click', () => {
      engine.setLoupe(!engine.loupeEnabled);
      $('btnLoupe').classList.toggle('active', engine.loupeEnabled);
      showToast(engine.loupeEnabled ? '已开启 2.8× 釉面光学放大镜：移动鼠标近观釉泡与金缮' : '已关闭放大镜', 2000);
    });

    // 《碎玉重生》 Topbar Launcher & Workbench Controls
    $('btnOpenSherdLab').addEventListener('click', () => enterSherdLabUI('qinghua'));
    $('btnSherdNewQinghua').addEventListener('click', () => enterSherdLabUI('qinghua'));
    $('btnSherdNewRu').addEventListener('click', () => enterSherdLabUI('ru'));
    $('btnSherdFromCurrent').addEventListener('click', () => enterSherdLabUI('current'));
    $('btnExitSherdLab').addEventListener('click', () => exitAllSpecialModesUI(true));
    $('sherdStageTabs').querySelectorAll('[data-sh-stage]').forEach((b) => {
      b.addEventListener('click', () => setSherdStage(b.dataset.shStage));
    });
    $('btnScrubSelected').addEventListener('click', () => {
      if (sherdWb.selectedIdx >= 0) {
        sherdWb.scrubAllCleanStep(sherdWb.selectedIdx);
        CA.Audio.playBrushTick(0.5);
        renderSherdLabUI();
      }
    });
    $('btnScrubAll').addEventListener('click', () => {
      sherdWb.sherds.forEach((s, i) => { if (!s.isMissing) sherdWb.scrubShard(i, 1.0); });
      CA.Audio.playChime(4, 0.06);
      renderSherdLabUI();
      showToast('全部出土残片已完成软刷清土，请进入「贰·鉴别」排查异窑干扰片');
    });
    $('btnKeepSherd').addEventListener('click', () => {
      const r = sherdWb.classifyShard(sherdWb.selectedIdx, 'keep');
      if (r) {
        CA.Audio.playChime(r.correct ? 5 : 1, 0.06);
        showToast(r.correct ? '鉴别准确：确属本器残片' : '鉴别有误：注意比对此片壁厚与釉色！');
        renderSherdLabUI();
      }
    });
    $('btnRejectSherd').addEventListener('click', () => {
      const r = sherdWb.classifyShard(sherdWb.selectedIdx, 'reject');
      if (r) {
        CA.Audio.playChime(r.correct ? 5 : 1, 0.06);
        showToast(r.correct ? '鉴别准确：已成功剔除异窑干扰片！' : '误剔本器残片：此片釉色与胎壁与基座吻合！');
        renderSherdLabUI();
      }
    });
    const syncAsmSliders = () => {
      if (sherdWb.selectedIdx < 0) return;
      sherdWb.setAssemblyTransform(
        sherdWb.selectedIdx,
        parseFloat($('shYawSlider').value),
        parseFloat($('shDySlider').value),
        parseFloat($('shDrSlider').value)
      );
      renderSherdLabUI();
    };
    $('shYawSlider').addEventListener('input', syncAsmSliders);
    $('shDySlider').addEventListener('input', syncAsmSliders);
    $('shDrSlider').addEventListener('input', syncAsmSliders);
    $('btnSnapSherd').addEventListener('click', () => {
      const r = sherdWb.commitAssembly(sherdWb.selectedIdx, false);
      if (!r) return;
      if (r.snapped) {
        CA.Audio.playSealChord();
        showToast(`严丝合缝！「${r.sherd.label}」已吸附咬合归位`);
      } else {
        showToast(`尚未进入吸附容差（当前偏差 ${r.al.yawErr}° / 距 ${r.al.rErr}），请微调三轴滑块`);
      }
      renderSherdLabUI();
    });
    $('btnForceGlueSherd').addEventListener('click', () => {
      const r = sherdWb.commitAssembly(sherdWb.selectedIdx, true);
      if (r) {
        CA.Audio.playCollapseThud();
        showToast(r.misaligned ? '已强行错位粘合（将产生明显错缝并扣减考古评分）' : '已吸附归位');
        renderSherdLabUI();
      }
    });
    $('sherdFillModes').querySelectorAll('[data-fill-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        sherdWb.fillMode = b.dataset.fillMode;
        CA.Audio.playChime(3, 0.05);
        renderSherdLabUI();
      });
    });
    $('btnSherdCompare').addEventListener('click', () => {
      sherdWb.showBeforeCompare = !sherdWb.showBeforeCompare;
      renderSherdLabUI();
    });
    $('sherdNoteInput').addEventListener('input', (e) => {
      sherdWb.archaeologistNote = e.target.value;
    });
    $('btnSherdArchive').addEventListener('click', async () => {
      const rep = sherdWb.buildReport();
      const srcV = sherdWb.sourceVessel || vessel;
      const srcP = sherdWb.sourcePainter || painter;
      const g = GLAZES.find((x) => x.id === sherdWb.glazeKey) || GLAZES[0];
      const sp = srcV.getSpecsCm();
      await CA.Storage.saveItem({
        title: sherdWb.title.replace('（出土残件）', '·考古复原'),
        glazeKey: sherdWb.glazeKey,
        glazeName: g.name,
        glazeThickness: 0.90,
        score: rep.score,
        sealText: rep.score >= 85 ? '碎玉\n重生' : '考古\n归档',
        heightCm: sp.heightCm.toFixed(1),
        kilnTrait: `原胎留存 ${rep.originalRetentionPct}% · ${rep.fillLabel}`,
        plaque: rep.note,
        date: rep.date,
        thumb: engine.captureThumbnail(),
        vesselData: srcV.serialize(),
        paintState: srcP.exportState(),
        kintsugiState: null,
        chronicleState: null,
        firingResult: {
          fireId: `sherd_${Date.now()}`, targetTemp: 1280, atmosphere: 'reduction', cooling: 'slow',
          glazeKey: sherdWb.glazeKey, vitrification: 0.96, atmoShift: -0.65, flowAmount: 0.12,
          crackleDensity: sherdWb.glazeKey === 'celadon' ? 0.55 : 0.1, kilnSeed: 0.518, kilnWarp: 0,
          cracked: false, kilnTrait: `考古复原 · ${rep.fillLabel}`, fireQuality: rep.score, originalFireQuality: rep.score,
        },
        appraisalSnapshot: {
          total: rep.score, shapeScore: rep.assemblePct, wallScore: rep.cleanPct, glazeScore: rep.originalRetentionPct,
          fireScore: rep.score, kintsugiScore: null, sealText: rep.score >= 85 ? '碎玉\n重生' : '考古\n归档', comment: rep.note,
        },
      });
      await refreshShelfFromDB();
      CA.Audio.playSealChord();
      showToast(`已将考古复原器物及修复报告收入私人瓷博馆（评分 ${rep.score} 分）`, 3600);
    });

    // Chinese Tea Room Controls
    $('btnQuickTeaRoom').addEventListener('click', enterTeaRoomUI);
    $('btnOpenTeaRoom').addEventListener('click', enterTeaRoomUI);
    $('btnExitTeaRoom').addEventListener('click', () => exitAllSpecialModesUI(true));
    $('teaTiltSlider').addEventListener('input', (e) => {
      const deg = parseInt(e.target.value, 10);
      $('teaTiltVal').textContent = `${deg}°`;
      if (state.teaSim) state.teaSim.setTilt(deg);
    });
    $('btnTeaLid').addEventListener('click', () => {
      if (state.teaSim) { state.teaSim.toggleLid(); updateTeaRoomUI(state.teaSim); CA.Audio.playChime(2, 0.05); }
    });
    $('btnTeaRefill').addEventListener('click', () => {
      if (state.teaSim) { state.teaSim.refillTea(); updateTeaRoomUI(state.teaSim); CA.Audio.playWaterSplash(); }
    });
    $('btnTeaEmpty').addEventListener('click', () => {
      if (state.teaSim) { state.teaSim.emptyCup(); updateTeaRoomUI(state.teaSim); }
    });

    // 「窑火实验室」 4-Way Controls
    $('btnOpenKilnLab').addEventListener('click', enterKilnLabUI);
    $('btnExitKilnLab').addEventListener('click', () => exitAllSpecialModesUI(true));
    $('btnRunKilnLab').addEventListener('click', () => {
      kilnLab.runComparativeBatch({ vessel, glazeKey: state.glazeKey, hasGold: state.telemetry.goldCov >= 0.008 });
      const gDef = GLAZES.find((g) => g.id === state.glazeKey) || GLAZES[1];
      engine.refreshKilnLab(gDef.idx);
      renderKilnLabUI();
      CA.Audio.playSealChord();
      showToast('已完成同坯四窑确定性试烧对比！');
    });
    $('btnLabExportRecipe').addEventListener('click', () => {
      const cur = kilnLab.results[kilnLab.selectedIdx];
      if (!cur) return;
      const rec = CA.KilnCurve.exportRecipe(cur.result, `${cur.group.label}`);
      downloadBlob(new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' }), `窑火配方-${cur.group.key}组.json`);
      showToast(`已导出确定性私房配方（种子 ${cur.result.kilnSeed}）`);
    });
    $('btnLabAdopt').addEventListener('click', () => {
      const cur = kilnLab.results[kilnLab.selectedIdx];
      if (!cur) return;
      exitAllSpecialModesUI(true);
      state.hasFired = true;
      state.firingResult = JSON.parse(JSON.stringify(cur.result));
      state.restoredAppraisal = null;
      state.kilnTargetTemp = cur.group.targetTemp;
      state.kilnAtmo = cur.group.atmosphere;
      state.kilnCool = cur.group.cooling;
      $('kilnSeedInput').value = String(cur.result.kilnSeed);
      if (cur.result.kilnWarp > 0.002) {
        vessel.kilnWarp = cur.result.kilnWarp;
        vessel.kilnWarpSeed = cur.result.kilnSeed;
        engine.rebuildVesselMesh(true);
      }
      engine.applyFiringResult(state.firingResult);
      setStage('gallery');
      CA.Audio.playSealChord();
      showToast(`已采用样本 ${cur.group.key} 直接出窑（${cur.result.kilnTrait}）`);
    });

    // 「百年窑记」 Chronicle Controls
    $('btnOpenChronicle').addEventListener('click', openChronicleDock);
    $('btnExitChronicle').addEventListener('click', () => closeChronicleDock(true));
    $('chronicleYearSlider').addEventListener('input', (e) => {
      chronicle.setYear(parseInt(e.target.value, 10));
      applyChronicleUpdate();
    });
    $('chronicleEraChips').querySelectorAll('[data-year]').forEach((b) => {
      b.addEventListener('click', () => {
        chronicle.setYear(parseInt(b.dataset.year, 10));
        applyChronicleUpdate();
        CA.Audio.playChime(3, 0.05);
      });
    });
    $('chUsageGroup').querySelectorAll('[data-ch-usage]').forEach((b) => {
      b.addEventListener('click', () => { chronicle.setChoice('usage', b.dataset.chUsage); applyChronicleUpdate(); });
    });
    $('chCareGroup').querySelectorAll('[data-ch-care]').forEach((b) => {
      b.addEventListener('click', () => { chronicle.setChoice('care', b.dataset.chCare); applyChronicleUpdate(); });
    });
    $('chDamageGroup').querySelectorAll('[data-ch-dmg]').forEach((b) => {
      b.addEventListener('click', () => { chronicle.setChoice('damageAct', b.dataset.chDmg); applyChronicleUpdate(); });
    });
    $('btnChronicleToSherds').addEventListener('click', () => {
      if (chronicle.year < 360) {
        chronicle.setYear(800);
        applyChronicleUpdate();
      }
      enterSherdLabUI('current');
      showToast(`此器历经 ${chronicle.year} 年风雨已破土出土，请亲手完成《碎玉重生》！`, 3800);
    });

    // Compendium Modal
    $('btnCompendium').addEventListener('click', () => { renderCompendiumModal(); $('compendiumModal').classList.remove('hidden'); });
    $('btnCloseCompendium').addEventListener('click', () => $('compendiumModal').classList.add('hidden'));
    $('compendiumModal').addEventListener('click', (e) => { if (e.target === $('compendiumModal')) $('compendiumModal').classList.add('hidden'); });

    // Private 3D Museum Controls
    $('btnOpenShowroom').addEventListener('click', enterShowroomUI);
    $('btnExitShowroom').addEventListener('click', () => exitAllSpecialModesUI(true));
    $('btnShowroomChime').addEventListener('click', () => engine.playShowroomChimeScale());
    $('btnMuseumOverview').addEventListener('click', () => {
      engine.resetShowroomOverview();
      $('fpsTouchPad').classList.add('hidden');
      $('btnShowroomFps').classList.remove('active');
      $('btnShowroomFps').textContent = '第一人称漫步 (WASD)';
    });
    $('btnCloseMuseumDrawer').addEventListener('click', () => $('museumDrawer').classList.add('hidden'));
    $('btnShowroomFps').addEventListener('click', () => {
      const next = !engine.fpsMode;
      engine.setFpsMode(next);
      $('btnShowroomFps').classList.toggle('active', next);
      $('btnShowroomFps').textContent = next ? '退出第一人称' : '第一人称漫步 (WASD)';
      $('fpsTouchPad').classList.toggle('hidden', !next);
      showToast(next ? '已切换第一人称漫步：电脑用 WASD、手机用左下方向键行走，拖动画面环顾' : '已切回自由环绕视角', 2800);
    });
    // Mobile / Touch First-Person Museum Virtual Walk D-Pad
    document.querySelectorAll('#fpsTouchPad [data-fps-dir]').forEach((btn) => {
      const dir = btn.dataset.fpsDir;
      const startMove = (e) => { e.preventDefault(); engine.setTouchMove(dir, true); };
      const stopMove = () => engine.setTouchMove(dir, false);
      btn.addEventListener('pointerdown', startMove);
      btn.addEventListener('pointerup', stopMove);
      btn.addEventListener('pointerleave', stopMove);
      btn.addEventListener('pointercancel', stopMove);
    });
    $('btnToggleCurateBox').addEventListener('click', () => $('museumCurateBox').classList.toggle('hidden'));
    $('btnSaveCurateMeta').addEventListener('click', () => {
      state.exhibitionMeta = {
        title: $('curateTitleInput').value.trim() || `${state.customSeal} · 私人三维瓷博馆`,
        curator: $('curateNameInput').value.trim() || state.customSeal,
        preface: $('curatePrefaceInput').value.trim() || '手拉湿泥、窑火炼釉、岁月包浆，一器一世界。',
      };
      persistProfile();
      $('museumCurateBox').classList.add('hidden');
      showToast('已保存展馆策展标题、策展人与前言（将写入导出的独立 .HTML 展馆）');
    });

    const museumLights = ['museum', 'palace', 'morning', 'kiln'];
    $('btnShowroomLight').addEventListener('click', () => {
      state.museumLightIdx = (state.museumLightIdx + 1) % museumLights.length;
      const lk = museumLights[state.museumLightIdx];
      engine.lightKey = lk;
      const names = { museum: '墨玉夜展', palace: '故宫暖阳', morning: '素纸天光', kiln: '窑火余晖' };
      showToast(`展厅光影已切换为：${names[lk]}`, 1800);
    });

    $('btnSaveMuseumPlaque').addEventListener('click', async () => {
      const en = engine.showroomEntries[state.selectedMuseumIdx];
      if (!en) return;
      en.item.plaque = $('museumPlaqueInput').value.trim();
      await CA.Storage.saveItem(en.item);
      await refreshShelfFromDB();
      CA.Audio.playChime(4, 0.06);
      showToast(`已保存「${en.item.title}」展柜铭牌评注`);
    });

    $('btnRecordTour').addEventListener('click', () => {
      if (engine.recording) return;
      $('btnRecordTour').disabled = true;
      $('btnRecordTour').textContent = '录制巡展…';
      engine.recordMuseumTourVideo(
        6800,
        (p) => { $('btnRecordTour').textContent = `巡展 ${Math.round(p * 100)}%`; },
        (blob) => {
          $('btnRecordTour').disabled = false;
          $('btnRecordTour').textContent = '巡展录像';
          downloadBlob(blob, '私人三维瓷博馆-自动巡展.webm');
          CA.Audio.playSealChord();
          showToast('私人瓷博馆巡展视频已导出！');
        },
        (err) => { $('btnRecordTour').disabled = false; $('btnRecordTour').textContent = '巡展录像'; showToast(err, 3200); }
      );
    });

    $('btnExportMuseumHtml').addEventListener('click', async () => {
      $('btnExportMuseumHtml').disabled = true;
      $('btnExportMuseumHtml').textContent = '打包独立展馆…';
      try {
        const html = await CA.MuseumExport.buildStandaloneExhibitionHTML({
          vessels: state.shelf,
          curatorSeal: state.exhibitionMeta.curator || state.customSeal,
          theme: engine.lightKey === 'morning' ? 'paper' : 'ink',
          title: state.exhibitionMeta.title || `${state.customSeal} · 私人三维瓷博馆`,
          preface: state.exhibitionMeta.preface || '',
        });
        downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${state.customSeal}-私人三维瓷博馆.html`);
        CA.Audio.playSealChord();
        showToast('独立离线三维展馆 (.HTML) 已导出（含 WASD 漫步、2.8× 放大镜与真窑变贴图）！', 3800);
      } catch (err) {
        showToast('展馆导出失败：' + err.message, 3200);
      } finally {
        $('btnExportMuseumHtml').disabled = false;
        $('btnExportMuseumHtml').textContent = '导出独立展馆 (.HTML)';
      }
    });

    $('btnSound').addEventListener('click', () => {
      const next = !CA.Audio.isMuted();
      CA.Audio.setMuted(next);
      $('iconSoundOn').classList.toggle('hidden', next);
      $('iconSoundOff').classList.toggle('hidden', !next);
      showToast(next ? '已静音' : '已开启音效');
    });

    // Stage 1: Sculpt + Asymmetric + Parametric Teapot Parts
    document.querySelectorAll('[data-sculpt-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-sculpt-tool]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        engine.sculptTool = btn.dataset.sculptTool;
        if (engine.sculptTool === 'local_push') showToast('局部捏塑：已停盘，拖动泥坯手捏异形（体积/重心/契合度实时联动）', 2600);
        else if (engine.sculptTool === 'relief') showToast('阳刻浮雕：已停盘，沿器身堆塑立体浮雕纹路', 2400);
      });
    });

    $('btnClearAsym').addEventListener('click', () => {
      if (!vessel.hasAsymmetry()) { showToast('当前器身暂无局部非对称变形'); return; }
      vessel.pushUndo();
      vessel.clearAsymmetry();
      invalidateFiring();
      engine.rebuildVesselMesh();
      showToast('已抚平局部捏塑与阳刻浮雕');
    });

    $('attachmentChips').querySelectorAll('[data-attach]').forEach((btn) => {
      btn.addEventListener('click', () => {
        CA.Audio.ensure();
        const att = btn.dataset.attach;
        if (vessel.attachment === att) return;
        vessel.pushUndo();
        vessel.attachment = att;
        syncAttachmentUI();
        invalidateFiring();
        const m = getActiveDecree();
        if (m) refreshGhostForDecree(m);
        engine.rebuildVesselMesh();
        engine.frameVessel();
        refreshAutoName();
        CA.Audio.playChime(3, 0.06);
        const attDef = ATTACHMENTS.find((a) => a.id === att);
        showToast(`已拼接部件：${attDef ? attDef.name : att}`);
      });
    });

    const bindPartSlider = (id, key, fmt) => {
      $(id).addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        vessel.setPartParam(key, val);
        $(id + 'Val').textContent = fmt(val);
        invalidateFiring();
        engine.rebuildVesselMesh();
      });
    };
    bindPartSlider('ppSpoutAngle', 'spoutAngle', (v) => `${v}°`);
    bindPartSlider('ppSpoutBore', 'spoutBoreMm', (v) => `${v} mm`);
    bindPartSlider('ppSpoutLen', 'spoutLength', (v) => v.toFixed(2));
    bindPartSlider('ppLidFit', 'lidFitScale', (v) => `${Math.round(v * 100)}%`);
    bindPartSlider('ppHandleGap', 'handleAttachOffset', (v) => `${(v * 10).toFixed(1)} cm`);
    bindPartSlider('ppFootShift', 'footShiftX', (v) => `${(v * 10).toFixed(1)} cm`);

    $('btnResetParts').addEventListener('click', () => {
      vessel.resetPartParams();
      syncPartParamsUI();
      invalidateFiring();
      engine.rebuildVesselMesh();
      showToast('执壶流嘴、盖口、柄足参数已归正法度');
    });

    $('btnInspectSpoutCut').addEventListener('click', () => {
      engine.setCutaway(!engine.cutaway);
      engine.targetYaw = 0.0;
      engine.wheelAngle = 0.0;
      syncCutawayButton();
      showToast(engine.cutaway ? '纵剖面已对准中空壶嘴流道，可直视内腔连通结构' : '已关闭纵剖面');
    });

    $('btnAddWater').addEventListener('click', () => {
      CA.Audio.ensure();
      vessel.addWater();
      engine.spawnWaterSplash();
      CA.Audio.playWaterSplash();
      updateClayPhysicsHUD();
      showToast('已蘸水润泥，泥胎湿度回升、偏心缓和', 1800);
    });

    $('sculptBrushSize').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      engine.sculptBrushSigma = v;
      $('sculptBrushSizeVal').textContent = v < 0.14 ? '细' : v > 0.24 ? '宽' : '中';
    });
    $('sculptStrength').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      engine.sculptStrength = v;
      $('sculptStrengthVal').textContent = `${Math.round(v * 100)}%`;
    });
    $('wheelSpeed').addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      engine.wheelRpm = v;
      $('wheelSpeedVal').textContent = `${v} RPM`;
    });

    $('presetChips').querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.mode !== 'free') return;
        CA.Audio.ensure();
        const key = btn.dataset.preset;
        vessel.loadPreset(key, true);
        if (key === 'censer') vessel.attachment = 'tripod';
        else if (key === 'teapot_body') vessel.attachment = 'teapot';
        else vessel.attachment = 'none';
        vessel.resetPartParams();
        syncAttachmentUI();
        $('collapseOverlay').classList.add('hidden');
        invalidateFiring();
        engine.rebuildVesselMesh();
        engine.frameVessel();
        refreshAutoName();
        CA.Audio.playChime(2, 0.055);
        showToast(`已载入起手坯型：${PRESETS[key].name}`);
      });
    });

    const doUndo = () => {
      if (vessel.undo()) {
        syncAttachmentUI();
        $('collapseOverlay').classList.add('hidden');
        invalidateFiring();
        engine.rebuildVesselMesh();
        renderSculptGuideOverlay(null);
        showToast('已撤销上一步塑形');
      } else {
        showToast('已无更早的塑形记录');
      }
    };

    const doPaintUndo = () => {
      if (painter.undo()) {
        state.telemetry = painter.computeTelemetry();
        invalidateFiring();
        if (state.unwrapOpen) refreshUnwrapCanvas();
        refreshAutoName();
        updateTelemetry();
        showToast('已撤销上一笔彩绘');
      } else {
        showToast('已无更早的彩绘笔触');
      }
    };

    const doStageUndo = () => {
      if (state.stage === 'glaze') doPaintUndo();
      else doUndo();
    };

    const doResetClay = () => {
      vessel.loadPreset('cylinder', true);
      vessel.attachment = 'none';
      vessel.resetPartParams();
      syncAttachmentUI();
      $('collapseOverlay').classList.add('hidden');
      invalidateFiring();
      engine.rebuildVesselMesh();
      engine.frameVessel();
      showToast('已收泥重拉');
    };

    $('btnUndoSculpt').addEventListener('click', doUndo);
    $('btnResetClay').addEventListener('click', doResetClay);
    $('btnCollapseUndo').addEventListener('click', doUndo);
    $('btnCollapseReset').addEventListener('click', doResetClay);

    // Stage 2: Glaze, Calligraphic Ink Controls & 2D UV Unroll Studio
    $('btnToggleUnwrap').addEventListener('click', () => toggleUnwrapStudio());
    $('btnCloseUnwrap').addEventListener('click', () => toggleUnwrapStudio(false));
    bindUnwrapCanvasEvents();

    $('glazeThickness').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      state.glazeThickness = v;
      engine.glazeThick = v;
      $('glazeThicknessVal').textContent = v < 0.65 ? '薄釉' : v > 1.05 ? '厚釉' : '标准';
      invalidateFiring();
    });
    document.querySelectorAll('[data-paint-mode]').forEach((btn) => {
      btn.addEventListener('click', () => setPaintMode(btn.dataset.paintMode));
    });
    $('stampPicker').querySelectorAll('[data-stamp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('stampPicker').querySelectorAll('[data-stamp]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        engine.paintStamp = btn.dataset.stamp;
        if (engine.paintMode !== 'stamp') setPaintMode('stamp');
        CA.Audio.playChime(3, 0.045);
      });
    });
    if ($('stampScale')) {
      $('stampScale').addEventListener('input', (e) => {
        const v = parseFloat(e.target.value) || 1.0;
        engine.paintStampScale = v;
        if ($('stampScaleVal')) $('stampScaleVal').textContent = `${v.toFixed(2)}×`;
      });
    }
    $('paintSize').addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      engine.paintSize = v;
      $('paintSizeVal').textContent = `${v} px`;
    });
    $('paintMoisture').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      engine.paintMoisture = v;
      $('paintMoistureVal').textContent = `${Math.round(v * 100)}%`;
    });
    $('paintDensity').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      engine.paintDensity = v;
      $('paintDensityVal').textContent = `${Math.round(v * 100)}%`;
    });
    $('symGroup').querySelectorAll('[data-sym]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('symGroup').querySelectorAll('[data-sym]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        engine.paintSym = parseInt(btn.dataset.sym, 10);
      });
    });
    $('btnToggleSpinGlaze').addEventListener('click', () => {
      engine.glazeSpinning = !engine.glazeSpinning;
      $('btnToggleSpinGlaze').textContent = engine.glazeSpinning ? '暂停转盘' : '恢复旋转';
    });
    if ($('btnUndoPaint')) $('btnUndoPaint').addEventListener('click', doPaintUndo);
    $('btnClearPaint').addEventListener('click', () => {
      if (painter.canUndo() || state.telemetry.paintCov > 0 || state.telemetry.goldCov > 0 || painter.motifsUsed.size > 0) {
        painter.pushUndo();
      }
      painter.clear(false);
      state.telemetry = painter.computeTelemetry();
      invalidateFiring();
      if (state.unwrapOpen) refreshUnwrapCanvas();
      refreshAutoName();
      updateTelemetry();
      showToast('已洗净全部彩绘（可点「撤销一笔」恢复）');
    });

    // Stage 3: Technical Firing Curve & Recipe Import
    $('kilnTargetTemp').addEventListener('input', (e) => {
      state.kilnTargetTemp = parseInt(e.target.value, 10);
      $('kilnTargetTempVal').textContent = `${state.kilnTargetTemp} °C`;
      updateCurveCanvasPreview();
    });
    $('atmoGroup').querySelectorAll('[data-atmo]').forEach((btn) => btn.addEventListener('click', () => setAtmoChoice(btn.dataset.atmo)));
    $('coolGroup').querySelectorAll('[data-cool]').forEach((btn) => btn.addEventListener('click', () => setCoolChoice(btn.dataset.cool)));

    $('fireModeGroup').querySelectorAll('[data-fire-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (engine.firingActive) return;
        $('fireModeGroup').querySelectorAll('[data-fire-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.manualFire = btn.dataset.fireMode === 'manual';
        engine.manualFire = state.manualFire;
        $('autoTempGroup').classList.toggle('hidden', state.manualFire);
        $('btnBellows').classList.toggle('hidden', !state.manualFire);
        updateCurveCanvasPreview();
      });
    });

    $('btnImportRecipe').addEventListener('click', () => $('recipeFileInput').click());
    $('recipeFileInput').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const obj = JSON.parse(String(reader.result));
          if (!CA.KilnCurve.validateRecipe(obj)) { showToast('配方格式无效（需 celadon-kiln-recipe.v5）', 3000); return; }
          selectGlaze(obj.glazeKey, false);
          state.glazeThickness = obj.glazeThickness ?? 0.85;
          $('glazeThickness').value = state.glazeThickness;
          engine.glazeThick = state.glazeThickness;
          state.kilnTargetTemp = Math.round(obj.targetTemp);
          $('kilnTargetTemp').value = state.kilnTargetTemp;
          $('kilnTargetTempVal').textContent = `${state.kilnTargetTemp} °C`;
          setAtmoChoice(obj.atmosphere);
          setCoolChoice(obj.cooling);
          $('kilnSeedInput').value = String(obj.seed);

          // Reproduce exact bit-identical result immediately!
          const res = CA.KilnCurve.simulateDeterministic({
            targetTemp: obj.targetTemp,
            atmosphere: obj.atmosphere,
            cooling: obj.cooling,
            glazeKey: obj.glazeKey,
            glazeThickness: state.glazeThickness,
            minWallMm: vessel.getSpecsCm().minWallMm,
            hasGold: state.telemetry.goldCov >= 0.008,
            manualFire: !!obj.manualFire,
            bellowsLog: obj.bellowsLog || [],
            seed: obj.seed,
          });
          state.hasFired = true;
          state.firingResult = res;
          state.restoredAppraisal = null;
          engine.applyFiringResult(res);
          setStage('gallery');
          CA.Audio.playSealChord();
          showToast(`已导入私房配方「${obj.name}」并 100% 复现窑变（${res.kilnTrait}）！`, 4000);
        } catch (err) {
          showToast('配方读取失败：' + err.message, 3000);
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(f);
    });

    const bBtn = $('btnBellows');
    const pressBellows = () => { if (bBtn.disabled) return; bBtn.classList.add('pressing'); engine.setBellows(true); };
    const releaseBellows = () => { bBtn.classList.remove('pressing'); engine.setBellows(false); };
    bBtn.addEventListener('pointerdown', pressBellows);
    bBtn.addEventListener('pointerup', releaseBellows);
    bBtn.addEventListener('pointerleave', releaseBellows);
    bBtn.addEventListener('pointercancel', releaseBellows);
    $('btnStartFiring').addEventListener('click', triggerFiringSequence);

    // Stage 4: Manual Kintsugi Controls
    $('btnOpenKintsugi').addEventListener('click', openKintsugiWorkshop);
    $('btnExitKintsugi').addEventListener('click', () => closeKintsugiWorkshop(true));
    $('btnFocusCrack').addEventListener('click', () => engine.focusOnCrack());
    $('btnFinishKintsugi').addEventListener('click', finishKintsugiAppraisal);
    $('kintsugiStageTabs').querySelectorAll('[data-ks-stage]').forEach((btn) => {
      btn.addEventListener('click', () => setKintsugiStage(btn.dataset.ksStage));
    });
    $('kintsugiMetalRow').querySelectorAll('[data-metal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('kintsugiMetalRow').querySelectorAll('[data-metal]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        kintsugi.metalType = parseInt(btn.dataset.metal, 10);
        updateKintsugiTelemetryUI(kintsugi.evaluateCraft());
        CA.Audio.playChime(kintsugi.metalType + 2, 0.05);
      });
    });
    $('kintsugiBrushSize').addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      kintsugi.brushSize = v;
      $('kintsugiBrushVal').textContent = `${v} px`;
    });

    // Stage 4: Gallery & Asset Exports (.GLB Metric+KilnBaked, .OBJ, .PNG, .JSON Recipe, .celadon.json Project)
    $('lightingGrid').querySelectorAll('[data-light]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('lightingGrid').querySelectorAll('[data-light]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        engine.lightKey = btn.dataset.light;
      });
    });
    $('toggleAutoRotate').addEventListener('change', (e) => { engine.galleryAutoRotate = e.target.checked; });
    $('btnTapRing').addEventListener('click', () => engine.triggerPorcelainTap());

    $('vesselNameInput').addEventListener('input', () => { state.userEditedName = true; });
    $('plaqueInput').addEventListener('input', () => { state.userEditedPlaque = true; });
    $('customSealInput').value = state.customSeal;
    $('customSealInput').addEventListener('input', (e) => {
      state.customSeal = e.target.value.trim() || '天工瓷坊';
      persistProfile();
    });

    // P0 FIX #2 (True SI Metric Scale) + P0 FIX #6 (True Kiln-Transmuted + 800-Year Patina Baked Texture!)
    $('btnExportGlb').addEventListener('click', () => {
      const title = $('vesselNameInput').value.trim() || 'Celadon_Vessel';
      const agingPatina = chronicle.active ? chronicle.evaluateAtYear().patina : null;
      const baked = kintsugi.bakePorcelainPng(state.glazeKey, painter, state.firingResult, agingPatina);
      const glbBlob = vessel.exportGLB(title, baked.bytes, {
        metallic: state.telemetry.goldCov > 0.02 ? 0.25 : 0.06,
        roughness: state.glazeKey === 'none' ? 0.72 : (agingPatina ? Math.min(0.45, 0.14 + agingPatina.glossWear * 0.25) : 0.14),
      });
      downloadBlob(glbBlob, `${title}.glb`);
      CA.Audio.playSealChord();
      const sp = vessel.getSpecsCm();
      showToast(`已导出米制真窑变 .GLB（实高 ${(sp.heightCm / 100).toFixed(3)} m · ${(glbBlob.size / 1024).toFixed(0)} KB）`, 3600);
    });

    $('btnExportObj').addEventListener('click', () => {
      const title = $('vesselNameInput').value.trim() || 'Celadon_Vessel';
      downloadBlob(new Blob([vessel.exportOBJ(title)], { type: 'text/plain;charset=utf-8' }), `${title}.obj`);
      CA.Audio.playChime(4, 0.06);
      showToast(`已导出米制三维网格：${title}.obj`);
    });

    $('btnExportRecipe').addEventListener('click', () => {
      if (!state.firingResult) { showToast('尚未烧成，暂无窑火配方'); return; }
      const title = $('vesselNameInput').value.trim() || '私房窑火方';
      const rec = CA.KilnCurve.exportRecipe(state.firingResult, title);
      downloadBlob(new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' }), `${title}-窑火配方.json`);
      CA.Audio.playChime(5, 0.06);
      showToast(`已导出确定性私房配方（种子 ${rec.seed}），导入即可 100% 复现`);
    });

    // Full Editable Project File Exchange (.celadon.json)
    $('btnExportProject').addEventListener('click', () => {
      const title = $('vesselNameInput').value.trim() || 'Celadon_Project';
      const g = GLAZES.find((x) => x.id === state.glazeKey) || GLAZES[0];
      const pkg = {
        format: 'celadon-project.v5',
        title,
        glazeKey: state.glazeKey,
        glazeName: g.name,
        glazeThickness: state.glazeThickness,
        plaque: $('plaqueInput').value.trim() || buildHonestPlaque(),
        customSeal: state.customSeal,
        vesselData: vessel.serialize(),
        paintState: painter.exportState(),
        kintsugiState: kintsugi.exportState(),
        chronicleState: chronicle.exportState(),
        firingResult: state.firingResult ? JSON.parse(JSON.stringify(state.firingResult)) : null,
        appraisalSnapshot: state.lastAppraisal ? { ...state.lastAppraisal } : null,
      };
      downloadBlob(new Blob([JSON.stringify(pkg)], { type: 'application/json' }), `${title}.celadon.json`);
      CA.Audio.playChime(5, 0.06);
      showToast(`已导出完整可编辑工程：${title}.celadon.json`);
    });

    $('btnImportProject').addEventListener('click', () => $('projectFileInput').click());
    $('projectFileInput').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const pkg = JSON.parse(String(reader.result));
          if (!pkg || pkg.format !== 'celadon-project.v5' || !pkg.vesselData) {
            showToast('工程文件格式不符（需 .celadon.json v5）', 3000);
            return;
          }
          await restoreVesselRecord(pkg, pkg.firingResult ? 'gallery' : 'glaze');
          showToast(`已导入完整可编辑工程：「${pkg.title}」`, 3200);
        } catch (err) {
          showToast('工程导入失败：' + err.message, 3200);
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(f);
    });

    $('btnExportPoster').addEventListener('click', () => {
      const title = $('vesselNameInput').value.trim() || '素雅瓷瓶';
      const g = GLAZES.find((x) => x.id === state.glazeKey) || GLAZES[0];
      const ap = state.lastAppraisal || { total: 80, sealText: '天工\n雅器' };
      const res = state.firingResult;
      const kilnNote = res ? `${res.targetTemp}°C ${res.atmosphere === 'reduction' ? '还原焰' : '氧化焰'} · ${res.kilnTrait}` : '素坯记录';
      const offer = state.lastCollectorOffer || evaluateCollectorOffer(ap, res);
      const url = engine.generateMuseumPoster({
        title, glazeName: g.name, specs: vessel.getSpecsCm(),
        score: ap.total, sealText: ap.sealText, kilnNote,
        kintsugiScore: ap.kintsugiScore, customSeal: state.customSeal,
        collectorName: offer.name, collectorQuote: offer.quote, valuationTaels: offer.taels,
      });
      downloadDataUrl(url, `${title}-图录.png`);
      CA.Audio.playChime(5, 0.06);
      showToast(`已生成博物馆藏品图录：${title}-图录.png`);
    });

    $('btnRecordVideo').addEventListener('click', () => {
      if (engine.recording) return;
      const title = $('vesselNameInput').value.trim() || 'Celadon_Vessel';
      $('recordStatus').classList.remove('hidden');
      $('btnRecordVideo').disabled = true;
      engine.recordTurntableVideo(
        5600,
        (p) => { $('recordStatusText').textContent = `正在录制环拍影像… ${Math.round(p * 100)}%`; },
        (blob) => {
          $('recordStatus').classList.add('hidden');
          $('btnRecordVideo').disabled = false;
          downloadBlob(blob, `${title}-环拍.webm`);
          CA.Audio.playSealChord();
          showToast(`环拍影像已导出：${title}-环拍.webm`);
        },
        (err) => { $('recordStatus').classList.add('hidden'); $('btnRecordVideo').disabled = false; showToast(err, 3600); }
      );
    });

    // Save FULL 3D Vessel + PartParams + Kintsugi + 800-Year Chronicle + Honest Plaque + Immutable Appraisal Snapshot!
    $('btnSaveShelf').addEventListener('click', async () => {
      const title = $('vesselNameInput').value.trim() || '素雅瓷瓶';
      const g = GLAZES.find((x) => x.id === state.glazeKey) || GLAZES[0];
      const ap = state.lastAppraisal || { total: 80, shapeScore: 80, wallScore: 80, glazeScore: 80, fireScore: 80, kintsugiScore: null, teapotScore: null, sealText: '天工\n雅器', comment: '' };
      const specs = vessel.getSpecsCm();
      const plaque = $('plaqueInput').value.trim() || buildHonestPlaque();

      await CA.Storage.saveItem({
        title,
        glazeKey: state.glazeKey,
        glazeName: g.name,
        glazeThickness: state.glazeThickness,
        score: ap.total,
        sealText: ap.sealText,
        heightCm: specs.heightCm.toFixed(1),
        kilnTrait: state.firingResult ? state.firingResult.kilnTrait : '素坯',
        plaque,
        date: new Date().toLocaleDateString('zh-CN'),
        thumb: engine.captureThumbnail(),
        vesselData: vessel.serialize(),
        paintState: painter.exportState(),
        kintsugiState: kintsugi.exportState(),
        chronicleState: chronicle.exportState(),
        firingResult: state.firingResult ? JSON.parse(JSON.stringify(state.firingResult)) : null,
        appraisalSnapshot: { ...ap },
      });
      await refreshShelfFromDB();
      CA.Audio.playSealChord();
      const ageTip = chronicle.active ? `（含第 ${chronicle.year} 年百年窑记档案）` : '';
      showToast(`已将「${title}」${ageTip}收入私人瓷博馆`);
    });

    $('btnNewPiece').addEventListener('click', () => {
      if (state.mode === 'archive') loadArchiveChapter(state.archiveIdx + 1);
      else if (state.mode === 'commission') loadCommission(state.missionIdx + 1);
      else if (state.mode === 'daily') loadDecreeObject(state.dailyCommission);
      else {
        vessel.loadPreset('cylinder', false);
        vessel.attachment = 'none';
        vessel.resetPartParams();
        syncAttachmentUI();
        painter.clear();
        state.telemetry = painter.computeTelemetry();
        state.userEditedName = false;
        state.userEditedPlaque = false;
        $('plaqueInput').value = '';
        invalidateFiring();
        engine.rebuildVesselMesh(true);
        engine.frameVessel();
        setStage('sculpt');
        showToast('已备好新泥团');
      }
    });

    $('btnPrevStage').addEventListener('click', () => {
      const i = STAGES.indexOf(state.stage);
      if (i > 0) setStage(STAGES[i - 1]);
    });
    $('btnNextStage').addEventListener('click', () => {
      CA.Audio.ensure();
      if (state.stage === 'sculpt') setStage('glaze');
      else if (state.stage === 'glaze') setStage('fire');
      else if (state.stage === 'fire') triggerFiringSequence();
      else $('btnNewPiece').click();
    });

    $('toggleGhost').addEventListener('change', (e) => {
      engine.showGhost = (state.mode === 'archive' || state.mode === 'commission' || state.mode === 'daily') && e.target.checked;
      syncMagneticSnap();
    });
    if ($('chkMagneticSnap')) {
      $('chkMagneticSnap').addEventListener('change', () => {
        syncMagneticSnap();
        showToast($('chkMagneticSnap').checked ? '已开启「金线轻吸附」：拉坯接近目标轮廓时自动柔顺贴合' : '已关闭金线吸附，进入纯徒手塑形', 2200);
      });
    }
    const toggleFastFire = () => {
      if (!engine || !engine.firingActive) return;
      engine.firingSpeed = engine.firingSpeed > 1.2 ? 1.0 : 2.6;
      syncFastFireUI();
      showToast(engine.firingSpeed > 1.2 ? '窑火已切至 2.6× 加速快进' : '窑火已恢复 1.0× 常速观火', 1600);
    };
    if ($('btnFastFire')) $('btnFastFire').addEventListener('click', toggleFastFire);
    if ($('btnFastFirePanel')) $('btnFastFirePanel').addEventListener('click', toggleFastFire);

    // Topbar Curatorial Utility Box (雅集匣) Popover
    if ($('btnMoreMenu') && $('moreMenuPopover')) {
      const closeMore = () => {
        $('moreMenuPopover').classList.add('hidden');
        $('btnMoreMenu').classList.remove('open');
        $('btnMoreMenu').setAttribute('aria-expanded', 'false');
      };
      $('btnMoreMenu').addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = $('moreMenuPopover').classList.contains('hidden');
        $('moreMenuPopover').classList.toggle('hidden', !willOpen);
        $('btnMoreMenu').classList.toggle('open', willOpen);
        $('btnMoreMenu').setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });
      ['btnOpenSherdLab', 'btnCompendium', 'btnOnboarding', 'btnInstallPwa'].forEach((id) => {
        if ($(id)) $(id).addEventListener('click', closeMore);
      });
      document.addEventListener('pointerdown', (e) => {
        if (!$('moreMenuPopover').classList.contains('hidden') && !$('moreMenuWrap').contains(e.target)) {
          closeMore();
        }
      });
    }

    // Bianjing Collector Market Actions
    if ($('btnSellCollector')) {
      $('btnSellCollector').addEventListener('click', () => {
        const res = state.firingResult;
        if (!res) return;
        const fid = res.fireId || `fire_${Date.now()}`;
        res.fireId = fid;
        if (state.soldFireIds.has(fid)) return;
        const offer = state.lastCollectorOffer || evaluateCollectorOffer(state.lastAppraisal || { total: 80 }, res);
        state.soldFireIds.add(fid);
        const prevRank = getCraftsmanRank(state.xp).name;
        state.xp += offer.bonusXp;
        persistProfile();
        const newRank = getCraftsmanRank(state.xp).name;
        renderCollectorOfferUI(state.lastAppraisal || { total: 80 }, res);
        CA.Audio.playSealChord();
        const promo = newRank !== prevRank ? ` · 晋升「${newRank}」！` : '';
        showToast(`已与「${offer.name}」雅集结缘（润格 ${offer.taels} 两），获 +${offer.bonusXp} 匠历${promo}`, 3600);
      });
    }
    if ($('btnQuickSaveMuseum')) {
      $('btnQuickSaveMuseum').addEventListener('click', () => $('btnSaveShelf').click());
    }

    // Draggable 3-Snap Mobile Bottom Sheet Handle
    if ($('sheetDragHandle')) {
      const handle = $('sheetDragHandle');
      let dragStartY = 0, startVh = 33, dragging = false, moved = false;
      const snaps = [0, 33, 56];
      handle.addEventListener('pointerdown', (e) => {
        dragging = true; moved = false;
        dragStartY = e.clientY;
        const isCollapsed = document.body.classList.contains('mob-tab-collapse');
        const curProp = parseFloat(document.documentElement.style.getPropertyValue('--mob-panel-h'));
        startVh = isCollapsed ? 0 : (Number.isFinite(curProp) ? curProp : 33);
        try { handle.setPointerCapture(e.pointerId); } catch (_) {}
      });
      handle.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dy = dragStartY - e.clientY;
        if (Math.abs(dy) > 5) moved = true;
        if (!moved) return;
        const dVh = (dy / Math.max(320, window.innerHeight)) * 100;
        const nextVh = Math.max(0, Math.min(62, startVh + dVh));
        if (nextVh < 10) {
          document.body.classList.remove('mob-tab-tools', 'mob-tab-info');
          document.body.classList.add('mob-tab-collapse');
          if ($('sheetSnapBadge')) $('sheetSnapBadge').textContent = '已收起 ▴';
        } else {
          if (document.body.classList.contains('mob-tab-collapse')) {
            document.body.classList.remove('mob-tab-collapse');
            const activeTab = document.querySelector('#mobileSheetTabs .mob-tab.active')?.dataset.mobTab;
            document.body.classList.add(activeTab === 'info' ? 'mob-tab-info' : 'mob-tab-tools');
          }
          document.documentElement.style.setProperty('--mob-panel-h', `${nextVh.toFixed(1)}dvh`);
          if ($('sheetSnapBadge')) $('sheetSnapBadge').textContent = `${Math.round(nextVh)}%`;
        }
        if (engine) engine.resize();
      });
      const finishDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        if (!moved) {
          // Tap cycles: 33dvh -> 56dvh -> collapsed(0) -> 33dvh
          const isCollapsed = document.body.classList.contains('mob-tab-collapse');
          const cur = isCollapsed ? 0 : (parseFloat(document.documentElement.style.getPropertyValue('--mob-panel-h')) || 33);
          if (isCollapsed) {
            document.documentElement.style.setProperty('--mob-panel-h', '33dvh');
            setMobileTab('tools');
          } else if (cur < 45) {
            document.documentElement.style.setProperty('--mob-panel-h', '56dvh');
            if ($('sheetSnapBadge')) $('sheetSnapBadge').textContent = '展开 ▾';
            if (engine) setTimeout(() => { engine.resize(); renderSculptGuideOverlay(null); }, 30);
          } else {
            setMobileTab('collapse');
          }
          return;
        }
        const isCollapsed = document.body.classList.contains('mob-tab-collapse');
        const cur = isCollapsed ? 0 : (parseFloat(document.documentElement.style.getPropertyValue('--mob-panel-h')) || 33);
        let best = snaps[0];
        for (const s of snaps) if (Math.abs(s - cur) < Math.abs(best - cur)) best = s;
        if (best === 0) {
          setMobileTab('collapse');
        } else {
          document.documentElement.style.setProperty('--mob-panel-h', `${best}dvh`);
          if ($('sheetSnapBadge')) $('sheetSnapBadge').textContent = best >= 46 ? '展开 ▾' : '半屏 ▴▾';
          document.querySelectorAll('#mobileSheetTabs [data-mob-tab]').forEach((b) => {
            if (b.dataset.mobTab === 'collapse') b.classList.remove('active');
          });
          if (!document.querySelector('#mobileSheetTabs .mob-tab.active')) {
            document.querySelector('#mobileSheetTabs [data-mob-tab="tools"]')?.classList.add('active');
          }
          if (engine) setTimeout(() => { engine.resize(); renderSculptGuideOverlay(null); }, 30);
        }
      };
      handle.addEventListener('pointerup', finishDrag);
      handle.addEventListener('pointercancel', finishDrag);
    }
    $('btnPrevMission').addEventListener('click', () => {
      if (state.mode === 'archive') loadArchiveChapter(state.archiveIdx - 1);
      else loadCommission(state.missionIdx - 1);
    });
    $('btnNextMission').addEventListener('click', () => {
      if (state.mode === 'archive') loadArchiveChapter(state.archiveIdx + 1);
      else loadCommission(state.missionIdx + 1);
    });

    // Mobile Bottom Sheet Tabs, Collapsible Special Drawer & Quick Thumb Buttons
    document.querySelectorAll('#mobileSheetTabs [data-mob-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setMobileTab(btn.dataset.mobTab));
    });
    $('btnToggleSpecialDrawer').addEventListener('click', () => {
      document.body.classList.toggle('mob-drawer-collapsed');
      const isCollapsed = document.body.classList.contains('mob-drawer-collapsed');
      if ($('specialDrawerToggleText')) $('specialDrawerToggleText').textContent = isCollapsed ? '展开面板' : '收起面板';
    });
    $('btnMobWater').addEventListener('click', () => $('btnAddWater').click());
    $('btnMobUndo').addEventListener('click', doStageUndo);
    const toggleOrbitLock = () => {
      if (!engine) return;
      engine.touchOrbitLock = !engine.touchOrbitLock;
      syncOrbitLockUI();
      renderSculptGuideOverlay(null);
      showToast(engine.touchOrbitLock ? '已锁定为「仅旋转视角」，单指放心转动查看器身' : '已切回「塑形/彩绘操作」', 1800);
    };
    const rotate90 = () => {
      if (!engine) return;
      engine.targetYaw += Math.PI * 0.5;
      syncTurntableUI(engine.targetYaw);
      engine.haptic(8);
    };
    if ($('turntableSlider')) {
      $('turntableSlider').addEventListener('input', (e) => {
        if (!engine) return;
        const deg = parseFloat(e.target.value) || 0;
        engine.targetYaw = BASE_YAW + (deg * Math.PI) / 180;
        if ($('btnResetTurntable')) $('btnResetTurntable').textContent = `${deg >= 0 ? '+' : ''}${Math.round(deg)}°`;
      });
    }
    if ($('btnResetTurntable')) {
      $('btnResetTurntable').addEventListener('click', () => {
        if (!engine) return;
        engine.targetYaw = BASE_YAW;
        syncTurntableUI(BASE_YAW);
        engine.haptic(6);
      });
    }
    window.addEventListener('resize', () => renderSculptGuideOverlay(null));
    if ($('btnOrbitToggle')) $('btnOrbitToggle').addEventListener('click', toggleOrbitLock);
    if ($('btnMobOrbitToggle')) $('btnMobOrbitToggle').addEventListener('click', toggleOrbitLock);
    if ($('btnRotate90')) $('btnRotate90').addEventListener('click', rotate90);
    if ($('btnMobRotate90')) $('btnMobRotate90').addEventListener('click', rotate90);
    if ($('btnEasyMode')) $('btnEasyMode').addEventListener('click', () => setEasyMode(!state.easyMode, true));
    const mobBellows = $('btnMobBellows');
    const mobPressB = (e) => { e.preventDefault(); mobBellows.classList.add('pressing'); engine.setBellows(true); engine.haptic(10); };
    const mobRelB = () => { mobBellows.classList.remove('pressing'); engine.setBellows(false); };
    mobBellows.addEventListener('pointerdown', mobPressB);
    mobBellows.addEventListener('pointerup', mobRelB);
    mobBellows.addEventListener('pointerleave', mobRelB);
    mobBellows.addEventListener('pointercancel', mobRelB);

    // PWA Install Prompt & Offline Service Worker Registration
    let deferredInstallPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if ($('btnInstallPwa')) $('btnInstallPwa').classList.remove('hidden');
    });
    if ($('btnInstallPwa')) {
      $('btnInstallPwa').addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        try { await deferredInstallPrompt.userChoice; } catch (_) {}
        deferredInstallPrompt = null;
        $('btnInstallPwa').classList.add('hidden');
      });
    }
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    $('btnShelf').addEventListener('click', async () => { await refreshShelfFromDB(); $('shelfModal').classList.remove('hidden'); });
    $('btnCloseShelf').addEventListener('click', () => $('shelfModal').classList.add('hidden'));
    $('shelfModal').addEventListener('click', (e) => { if (e.target === $('shelfModal')) $('shelfModal').classList.add('hidden'); });

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && (state.stage === 'sculpt' || state.stage === 'glaze') && engine.viewMode === 'workshop') {
        e.preventDefault(); doStageUndo();
      } else if (e.code === 'Space' && state.stage === 'sculpt' && engine.viewMode === 'workshop') {
        e.preventDefault(); $('btnAddWater').click();
      } else if (e.code === 'Space' && state.stage === 'fire' && engine.firingActive && state.manualFire) {
        e.preventDefault(); pressBellows();
      } else if (e.key.toLowerCase() === 'a' && state.stage === 'fire') {
        e.preventDefault(); setAtmoChoice(state.kilnAtmo === 'reduction' ? 'oxidation' : 'reduction');
      } else if (e.key.toLowerCase() === 'c' && state.stage === 'fire') {
        e.preventDefault(); setCoolChoice(state.kilnCool === 'slow' ? 'quench' : 'slow');
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' && state.stage === 'fire') releaseBellows();
    });
  }

  function init() {
    let paintThrottle = 0;
    try {
      engine = new AtelierEngine($('glCanvas'), vessel, painter, kintsugi, {
        onVesselChanged: () => {
          if (state.hasFired) invalidateFiring();
          updateTelemetry();
        },
        onSculptGesture: (fb) => renderSculptGuideOverlay(fb),
        onOrbitChanged: (yaw) => syncTurntableUI(yaw),
        onPaintChanged: () => {
          if (state.hasFired) invalidateFiring();
          if (state.unwrapOpen) refreshUnwrapCanvas();
          const now = performance.now();
          if (now - paintThrottle > 220) {
            paintThrottle = now;
            state.telemetry = painter.computeTelemetry();
            refreshAutoName();
            updateTelemetry();
          }
        },
        onCollapse: () => {
          $('collapseOverlay').classList.remove('hidden');
          updateClayPhysicsHUD();
          showToast('坯体失稳塌坯！可撤销至稳态或收泥重拉', 3500);
        },
        onAcousticTap: (hz) => {
          $('acousticHz').textContent = `${hz} Hz`;
          showToast(`3D 几何推演共振基频约 ${hz} Hz`, 2200);
        },
        onShowroomPick: (item, hz, idx) => {
          $('showroomPickText').textContent = `当前叩响：「${item.title}」(${item.glazeName} · 推演音高 ${hz} Hz)`;
          renderMuseumDrawer(idx);
        },
        onTeaRoomTick: (sim) => updateTeaRoomUI(sim),
        onSherdChanged: () => renderSherdLabUI(),
        onKilnLabPick: () => renderKilnLabUI(),
        onKintsugiInspect: (res) => {
          updateKintsugiTelemetryUI(kintsugi.evaluateCraft());
          if (res.allFound) {
            showToast('勘裂完成（3/3）！已自动切入「贰·填漆」，请沿裂隙细描生漆', 3200);
            setKintsugiStage('lacquer');
          } else {
            showToast(`已定位「${res.node.label}」(${res.foundCount}/${res.total})`, 1600);
          }
        },
        onKintsugiChanged: (ev) => updateKintsugiTelemetryUI(ev),
      });
    } catch (err) {
      document.body.innerHTML = `<div style="padding:40px;font-family:sans-serif"><h2>WebGL2 初始化失败</h2><p>${err.message}</p></div>`;
      return;
    }

    // Clean inspection API for automated verification & Codex Round 5 acceptance tests
    window.__CA_DEBUG__ = {
      vessel, painter, kintsugi, chronicle, kilnLab, sherdWb, engine, state,
      getTeapotEval: () => CA.Teapot.evaluateTeapotEngineering(vessel),
      getAppraisal: () => state.lastAppraisal,
      getGpuStats: () => ({ ...engine.gpuStats }),
      setStage, setMode, setEasyMode, enterTeaRoomUI, enterSherdLabUI, enterKilnLabUI, enterShowroomUI, exitAllSpecialModesUI,
      openChronicleDock, applyChronicleUpdate, finishKintsugiAppraisal, evaluateAndRenderAppraisal,
    };

    populateGlazeControls();
    bindUI();
    updateRankHUD();
    setTheme('paper');
    setEasyMode(state.easyMode, false);
    refreshShelfFromDB();
    setMode('commission');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
