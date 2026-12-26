// Procedural 3D Ceramic Geometry v4.0 — Analytical Volume Conservation, Asymmetric Local Pinch & Carved Relief,
// Multi-Part Ceramic Attachments (Teapot Spout/Handle/Lid, Song Guan Twin Ears, Archaic Ring Handles, Tripod Censer),
// 5-Chapter Lost Porcelain Archives, Partial Sherd Ghost Mesh & Zero-Dependency Binary glTF 2.0 (.GLB) Exporter
window.CA = window.CA || {};

CA.Geometry = (() => {
  const { clamp, lerp, smoothstep } = CA.Math;

  const PROFILE_COUNT = 64;
  const RADIAL_SEGS = 76;
  const ASYM_U = 32;
  const ASYM_V = 20;

  function sphereArc(t, t0, t1, peak) {
    if (t <= t0 || t >= t1) return 0;
    const u = ((t - t0) / (t1 - t0)) * 2 - 1;
    return peak * Math.pow(Math.max(0, 1 - u * u), 0.78);
  }

  const PRESETS = {
    cylinder: {
      name: '初坯泥柱', shortName: '直筒瓶', height: 1.98,
      fn: (t) => 0.56 + 0.02 * Math.sin(t * Math.PI),
    },
    teabowl: {
      name: '宋韵莲瓣茶盏', shortName: '茶盏', height: 1.28,
      fn: (t) => {
        if (t < 0.08) return lerp(0.34, 0.37, t / 0.08);
        const u = (t - 0.08) / 0.92;
        const bowl = 0.37 + 0.62 * Math.pow(Math.sin(u * Math.PI * 0.5), 0.85);
        const lipTuck = -0.025 * smoothstep(0.86, 1.0, u);
        return clamp(bowl + lipTuck, 0.22, 1.15);
      },
    },
    teapot_body: {
      name: '明式圆腹执壶', shortName: '执壶', height: 1.62,
      fn: (t) => {
        if (t < 0.07) return lerp(0.56, 0.58, t / 0.07);
        const belly = sphereArc(t, 0.05, 0.88, 0.42);
        const shoulderTuck = -0.14 * smoothstep(0.76, 0.96, t);
        const lipCollar = 0.03 * smoothstep(0.92, 1.0, t);
        return clamp(0.56 + belly + shoulderTuck + lipCollar, 0.36, 1.08);
      },
    },
    censer: {
      name: '宋式三足香炉', shortName: '香炉', height: 1.32,
      fn: (t) => {
        if (t < 0.08) return lerp(0.46, 0.58, t / 0.08);
        const belly = sphereArc(t, 0.05, 0.76, 0.44);
        const neck = -0.14 * Math.exp(-Math.pow((t - 0.80) / 0.12, 2));
        const rim = 0.14 * smoothstep(0.84, 1.0, t);
        return clamp(0.56 + belly + neck + rim, 0.34, 1.12);
      },
    },
    yuhuchun: {
      name: '玉壶春瓶', shortName: '玉壶春瓶', height: 2.62,
      fn: (t) => {
        if (t < 0.06) return lerp(0.41, 0.43, t / 0.06);
        const belly = 0.54 * Math.exp(-Math.pow((t - 0.28) / 0.20, 2));
        const neckPinch = -0.14 * Math.exp(-Math.pow((t - 0.67) / 0.16, 2));
        const flare = 0.36 * Math.pow(smoothstep(0.68, 1.0, t), 1.85);
        return clamp(0.36 + belly + neckPinch + flare, 0.22, 1.15);
      },
    },
    meiping: {
      name: '官窑梅瓶', shortName: '梅瓶', height: 2.74,
      fn: (t) => {
        if (t < 0.05) return lerp(0.44, 0.43, t / 0.05);
        const rise = lerp(0.43, 0.72, smoothstep(0.05, 0.66, t));
        const shoulderDome = 0.22 * Math.exp(-Math.pow((t - 0.71) / 0.14, 2));
        const neckCut = -0.58 * Math.pow(smoothstep(0.73, 0.92, t), 1.45);
        const collarLip = 0.065 * smoothstep(0.92, 1.0, t);
        return clamp(rise + shoulderDome + neckCut + collarLip, 0.23, 1.15);
      },
    },
    gourd: {
      name: '双节葫芦瓶', shortName: '葫芦瓶', height: 2.68,
      fn: (t) => {
        if (t < 0.05) return lerp(0.42, 0.45, t / 0.05);
        const lower = sphereArc(t, 0.04, 0.53, 0.56);
        const upper = sphereArc(t, 0.52, 0.90, 0.37);
        const waistBridge = 0.07 * Math.exp(-Math.pow((t - 0.52) / 0.06, 2));
        const neck = 0.05 * smoothstep(0.88, 1.0, t);
        return clamp(0.28 + lower + upper + waistBridge + neck, 0.21, 1.15);
      },
    },
    shangping: {
      name: '御制赏瓶', shortName: '赏瓶', height: 2.78,
      fn: (t) => {
        if (t < 0.06) return lerp(0.45, 0.46, t / 0.06);
        const sphereBelly = sphereArc(t, 0.05, 0.55, 0.56);
        const fillet = 0.08 * Math.exp(-Math.pow((t - 0.53) / 0.08, 2));
        const neckBase = lerp(0.42, 0.31, smoothstep(0.06, 0.56, t));
        const trumpet = 0.36 * Math.pow(smoothstep(0.74, 1.0, t), 1.9);
        return clamp(neckBase + sphereBelly + fillet + trumpet, 0.25, 1.15);
      },
    },
  };

  const ATTACHMENTS = [
    { id: 'none',       name: '素器无附', sub: '纯拉坯主体' },
    { id: 'teapot',     name: '执壶流柄', sub: '弯流 · 执柄 · 盖钮' },
    { id: 'guan_ears',  name: '官窑贯耳', sub: '对称双筒穿带耳' },
    { id: 'beast_ears', name: '古韵双耳', sub: '对称螭龙回环耳' },
    { id: 'tripod',     name: '三足立耳', sub: '鼎式三足 · 冲天双耳' },
  ];

  // Royal Commissions (Classic 5)
  const COMMISSIONS = [
    {
      id: 'teabowl', title: '壹 · 宋韵天青茶盏',
      desc: '须手拉敞口弧腹茶盏，自选「汝窑天青釉」，以还原焰正烧并急冷开片，器身素雅或略点清韵皆宜。',
      preset: 'teabowl', requiredGlaze: 'celadon', requiredGlazeName: '汝窑天青', requiredAttachment: 'none',
      decorRule: { type: 'any_or_plain', minCov: 0.0, label: '素雅天青（可免彩绘）' },
      fireRule: { minTemp: 1240, maxTemp: 1310, atmo: 'reduction', cool: 'quench', label: '还原焰 1250–1300°C · 急冷开片' },
    },
    {
      id: 'yuhuchun', title: '贰 · 青花玉壶春瓶',
      desc: '须手拉垂腹细颈玉壶春瓶，施「景德镇甜白釉」，以青花料绘莲纹或弦纹装饰，正烧玻化。',
      preset: 'yuhuchun', requiredGlaze: 'white', requiredGlazeName: '景德镇甜白', requiredAttachment: 'none',
      decorRule: { type: 'cobalt', minCov: 0.035, label: '青花釉下纹饰' },
      fireRule: { minTemp: 1250, maxTemp: 1310, atmo: 'reduction', cool: 'slow', label: '还原焰 1260–1300°C · 缓冷养釉' },
    },
    {
      id: 'meiping', title: '叁 · 霁蓝描金梅瓶',
      desc: '须手拉丰肩小口梅瓶，施「官窑霁蓝釉」，且须真正以「24K 金」描金点缀纹饰，方堪入御库。',
      preset: 'meiping', requiredGlaze: 'cobalt', requiredGlazeName: '官窑霁蓝', requiredAttachment: 'none',
      decorRule: { type: 'gold', minCov: 0.022, label: '须施 24K 描金纹饰' },
      fireRule: { minTemp: 1230, maxTemp: 1300, atmo: 'oxidation', cool: 'slow', label: '氧化焰 1240–1290°C · 护金光泽' },
    },
    {
      id: 'gourd', title: '肆 · 钧窑窑变葫芦瓶',
      desc: '须精准束腰拉出双节葫芦，施「钧窑窑变釉」，以高温还原焰催发流霞窑变。',
      preset: 'gourd', requiredGlaze: 'jun', requiredGlazeName: '钧窑窑变', requiredAttachment: 'none',
      decorRule: { type: 'any_or_plain', minCov: 0.0, label: '窑变天成（可素面或点金）' },
      fireRule: { minTemp: 1280, maxTemp: 1340, atmo: 'reduction', cool: 'any', label: '高温还原焰 ≥1280°C 催发窑变' },
    },
    {
      id: 'shangping', title: '伍 · 御制青花赏瓶',
      desc: '须手拉浑圆球腹、修长撇口赏瓶，施「景德镇甜白釉」，配青花莲纹或海水纹饰，正烧成器。',
      preset: 'shangping', requiredGlaze: 'white', requiredGlazeName: '景德镇甜白', requiredAttachment: 'none',
      decorRule: { type: 'cobalt', minCov: 0.045, label: '青花对称纹饰' },
      fireRule: { minTemp: 1250, maxTemp: 1310, atmo: 'reduction', cool: 'slow', label: '还原焰 1260–1300°C · 缓冷养釉' },
    },
    {
      id: 'ge_guan', title: '陆 · 哥窑金丝铁线贯耳瓶',
      desc: '须手拉丰肩梅瓶，拼接「官窑贯耳」，施「哥窑米黄釉」并急冷催发金丝铁线双色冰裂纹。',
      preset: 'meiping', requiredGlaze: 'ge', requiredGlazeName: '哥窑米黄', requiredAttachment: 'guan_ears',
      decorRule: { type: 'any_or_plain', minCov: 0.0, label: '素肌观片（无需彩绘）' },
      fireRule: { minTemp: 1245, maxTemp: 1305, atmo: 'any', cool: 'quench', label: '1250–1300°C · 急冷金丝铁线' },
    },
    {
      id: 'tenmoku_bowl', title: '柒 · 曜变天目建盏',
      desc: '须手拉束口深腹茶盏，施「曜变天目黑釉」，以高温强还原焰烧出星斑虹彩，缓冷养釉。',
      preset: 'teabowl', requiredGlaze: 'tenmoku', requiredGlazeName: '曜变天目', requiredAttachment: 'none',
      decorRule: { type: 'any_or_plain', minCov: 0.0, label: '曜变星斑（免绘）' },
      fireRule: { minTemp: 1275, maxTemp: 1335, atmo: 'reduction', cool: 'slow', label: '高温还原焰 ≥1280°C · 缓冷养斑' },
    },
  ];

  // === v4.0 Signature Original Campaign: 5-Chapter Lost Porcelain Archaeological Archives ===
  const LOST_ARCHIVES = [
    {
      id: 'arc_ru', chapter: '第一章 · 雨过天青', title: '北宋宝丰汝窑天青盏（残档）',
      isArchive: true,
      excerpt: '《宣和窑录》残卷：「……雨过天青云破处，胎薄如纸，圈足微外撇，出窑闻蝉翼脆响，蟹爪细纹满布。」',
      recipeClue: '残方：玛瑙入釉 · 高火闭风还原（1250–1300°C）· 开窑急冷催片',
      sherdNote: '三维残片仅存底部圈足与口沿两段，腹壁弧度须依宋盏气韵自主推演补全。',
      sherdBands: [[0.0, 0.26], [0.78, 1.0]],
      preset: 'teabowl', requiredGlaze: 'celadon', requiredGlazeName: '汝窑天青',
      requiredAttachment: 'none', requiredAttachmentName: '素器无附',
      decorRule: { type: 'any_or_plain', minCov: 0.0, label: '素雅天青（可微捏莲瓣）' },
      fireRule: { minTemp: 1250, maxTemp: 1300, atmo: 'reduction', cool: 'quench', label: '还原焰 1250–1300°C · 急冷开片' },
    },
    {
      id: 'arc_guan', chapter: '第二章 · 月下孤影', title: '南宋官窑贯耳梅瓶（残档）',
      isArchive: true,
      excerpt: '《坦斋笔衡》抄本：「……肩丰而胫敛，口小如竹节，颈侧双附贯耳以穿锦绶，釉色米黄生金丝铁线。」',
      recipeClue: '残方：哥窑米黄釉 · 拼接「官窑贯耳」· 1250–1300°C 急冷开片',
      sherdNote: '出土残片仅见丰肩与足底，颈部双贯耳需在多部件工坊亲手拼接。',
      sherdBands: [[0.0, 0.22], [0.60, 0.82]],
      preset: 'meiping', requiredGlaze: 'ge', requiredGlazeName: '哥窑米黄',
      requiredAttachment: 'guan_ears', requiredAttachmentName: '官窑贯耳',
      decorRule: { type: 'any_or_plain', minCov: 0.0, label: '米黄冰裂（素面观片）' },
      fireRule: { minTemp: 1245, maxTemp: 1305, atmo: 'any', cool: 'quench', label: '1250–1300°C · 急冷金丝铁线' },
    },
    {
      id: 'arc_silk', chapter: '第三章 · 海上丝路', title: '明永乐青花缠枝莲执壶（残档）',
      isArchive: true,
      excerpt: '沉船货单残页：「……景德镇甜白执壶一件，玉壶春腹，一侧安曲流，一侧接长柄，苏麻离青绘缠枝莲纹。」',
      recipeClue: '残方：甜白底釉 + 拼接「执壶流柄」+ 青花绘纹 · 还原焰正烧缓冷',
      sherdNote: '沉船仅打捞出垂腹青花残片与流口断片，须补全壶身并加装流柄盖钮。',
      sherdBands: [[0.06, 0.36], [0.76, 0.96]],
      preset: 'yuhuchun', requiredGlaze: 'white', requiredGlazeName: '景德镇甜白',
      requiredAttachment: 'teapot', requiredAttachmentName: '执壶流柄',
      decorRule: { type: 'cobalt', minCov: 0.038, label: '青花釉下莲纹或缠枝纹' },
      fireRule: { minTemp: 1250, maxTemp: 1310, atmo: 'reduction', cool: 'slow', label: '还原焰 1260–1300°C · 缓冷养釉' },
    },
    {
      id: 'arc_jun', chapter: '第四章 · 万彩入窑', title: '北宋钧窑玫瑰紫三足香炉（残档）',
      isArchive: true,
      excerpt: '《禹州窑志》残卷：「……鼎式圆腹，下承三足，口起冲天双耳。入窑一色，极温重还原，出窑化玫瑰紫霞。」',
      recipeClue: '残方：钧窑窑变釉 + 拼接「三足立耳」· 极温强还原（≥1290°C）',
      sherdNote: '炉腹下半与三足残痕尚存，须塑圆鼓炉腹并加装三足立耳，控火催发流霞窑变。',
      sherdBands: [[0.10, 0.42], [0.78, 1.0]],
      preset: 'censer', requiredGlaze: 'jun', requiredGlazeName: '钧窑窑变',
      requiredAttachment: 'tripod', requiredAttachmentName: '三足立耳',
      decorRule: { type: 'any_or_plain', minCov: 0.0, label: '窑变天成（无需彩绘）' },
      fireRule: { minTemp: 1290, maxTemp: 1340, atmo: 'reduction', cool: 'any', label: '高温还原焰 ≥1290°C 催发流霞' },
    },
    {
      id: 'arc_kintsugi', chapter: '第五章 · 破镜重圆', title: '传世残损青花冰裂赏瓶（金缮专档）',
      isArchive: true,
      isKintsugiChapter: true,
      excerpt: '旧藏入库签条：「……清初青花莲纹赏瓶，昔年窖藏震损，釉面纵裂数脉。今请巧匠循古法勘裂、填漆、敷金、推光，使残缺重生。」',
      recipeClue: '残方：无须重烧 · 亲手完成四步「手工金缮」（寻裂→填漆→敷金→打磨），工艺分 ≥ 75',
      sherdNote: '本关直接调出馆藏受损原器，保留原始火候记录，凭手工金缮造诣独立品鉴。',
      sherdBands: [],
      preset: 'shangping', requiredGlaze: 'white', requiredGlazeName: '景德镇甜白',
      requiredAttachment: 'none', requiredAttachmentName: '素器无附',
      decorRule: { type: 'kintsugi', minScore: 75, label: '手工金缮工艺分 ≥ 75' },
      fireRule: { minTemp: 1200, maxTemp: 1340, atmo: 'any', cool: 'any', label: '原器已烧成（保留原始火候史）' },
    },
  ];

  const COMPENDIUM_TRAITS = [
    { id: 'zhengshao',  title: '正烧圆满 · 胎釉莹润',   rarity: '常品', recipe: '任意名窑釉 · 1250–1300°C 缓冷正烧' },
    { id: 'tianqing',   title: '雨过天青 · 冰裂蝉翼',   rarity: '名窑', recipe: '汝窑天青 · 1250–1300°C 还原焰 · 急冷开片' },
    { id: 'jinsi',      title: '金丝铁线 · 冰裂开片',   rarity: '名窑', recipe: '宋哥窑米黄 · ≥1240°C · 急冷开片' },
    { id: 'jilan_gold', title: '霁蓝莹澈 · 描金流光',   rarity: '名窑', recipe: '官窑霁蓝 · 施 24K 描金 · 氧化焰' },
    { id: 'jilan_pure', title: '霁蓝莹澈 · 宝石净釉',   rarity: '典藏', recipe: '官窑霁蓝 · 素面无金 · 氧化焰' },
    { id: 'meiguizi',   title: '玫瑰紫韵 · 窑变上品',   rarity: '珍品', recipe: '钧窑窑变 · ≥1280°C 还原焰' },
    { id: 'liuxia',     title: '窑变流霞 · 出窑万彩',   rarity: '珍品', recipe: '钧窑窑变 · 稳控 ≥1290°C 强还原曲线' },
    { id: 'yaobian',    title: '曜变星晕 · 窑变稀有',   rarity: '绝世', recipe: '建窑曜变黑 · 稳控 ≥1295°C 强还原曲线' },
    { id: 'chuiyou',    title: '高温垂釉 · 釉厚如堆脂', rarity: '奇趣', recipe: '厚釉（>1.0）· ≥1310°C 高温垂珠' },
    { id: 'qianhuo',    title: '欠火生釉 · 釉面微哑',   rarity: '窑录', recipe: '高火段不足（<1210°C）欠火试窑记录' },
    { id: 'sutai',      title: '素烧白胎 · 返璞归真',   rarity: '窑录', recipe: '未施底釉（素坯原胎）入窑烧成' },
    { id: 'kintsugi',   title: '残缺之美 · 手艺金缮',   rarity: '孤品', recipe: '高温窑裂或破镜重圆章，亲手完成四步金缮修复' },
  ];

  const CRAFTSMAN_RANKS = [
    { minXp: 0,    name: '泥坊学徒', nextXp: 150 },
    { minXp: 150,  name: '拉坯窑工', nextXp: 360 },
    { minXp: 360,  name: '御窑画师', nextXp: 650 },
    { minXp: 650,  name: '督陶监造', nextXp: 1050 },
    { minXp: 1050, name: '一代陶艺宗师', nextXp: null },
  ];

  function getCraftsmanRank(xp = 0) {
    let cur = CRAFTSMAN_RANKS[0];
    for (const r of CRAFTSMAN_RANKS) if (xp >= r.minXp) cur = r;
    return cur;
  }

  function generateDailyCommission(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    const dateKey = `${y}-${m}-${d}`;
    let h = 2166136261;
    for (let i = 0; i < dateKey.length; i++) { h ^= dateKey.charCodeAt(i); h = Math.imul(h, 16777619); }
    const rng = (mod, salt) => Math.abs((h ^ (salt * 2654435761)) | 0) % mod;

    const shapeKeys = ['teabowl', 'yuhuchun', 'meiping', 'gourd', 'shangping', 'censer'];
    const combos = [
      { glaze: 'celadon', glazeName: '汝窑天青', att: 'none', decor: { type: 'any_or_plain', minCov: 0, label: '素雅天青或淡雅点缀' }, fire: { minTemp: 1250, maxTemp: 1310, atmo: 'reduction', cool: 'quench', label: '还原焰 1250–1310°C · 急冷开片' } },
      { glaze: 'white',   glazeName: '景德镇甜白', att: 'teapot', decor: { type: 'cobalt', minCov: 0.04, label: '青花釉下纹饰' }, fire: { minTemp: 1250, maxTemp: 1310, atmo: 'reduction', cool: 'slow', label: '还原焰 1250–1310°C · 缓冷养釉' } },
      { glaze: 'cobalt',  glazeName: '官窑霁蓝', att: 'guan_ears', decor: { type: 'gold', minCov: 0.022, label: '须施 24K 描金纹饰' }, fire: { minTemp: 1230, maxTemp: 1300, atmo: 'oxidation', cool: 'slow', label: '氧化焰 1230–1300°C · 护金光泽' } },
      { glaze: 'ge',      glazeName: '哥窑米黄', att: 'none', decor: { type: 'any_or_plain', minCov: 0, label: '素面观片或描金点缀' }, fire: { minTemp: 1250, maxTemp: 1310, atmo: 'any', cool: 'quench', label: '1250–1310°C · 急冷金丝铁线' } },
      { glaze: 'jun',     glazeName: '钧窑窑变', att: 'tripod', decor: { type: 'any_or_plain', minCov: 0, label: '窑变天成（免绘或点金）' }, fire: { minTemp: 1280, maxTemp: 1340, atmo: 'reduction', cool: 'any', label: '高温还原焰 ≥1280°C 催发流霞' } },
      { glaze: 'tenmoku', glazeName: '曜变天目', att: 'none', decor: { type: 'gold', minCov: 0.018, label: '乌金描金星芒纹饰' }, fire: { minTemp: 1290, maxTemp: 1340, atmo: 'reduction', cool: 'slow', label: '高温还原焰 ≥1290°C · 缓冷星晕' } },
    ];

    const preset = shapeKeys[rng(shapeKeys.length, 3)];
    const combo = combos[rng(combos.length, 7)];
    const pName = PRESETS[preset].shortName;
    const attDef = ATTACHMENTS.find((a) => a.id === combo.att) || ATTACHMENTS[0];
    return {
      id: `daily_${dateKey}`, isDaily: true, dateKey,
      title: `今日特旨 · ${combo.glazeName}${attDef.id !== 'none' ? attDef.name.slice(0, 2) : ''}${pName}`,
      desc: `（${y}年${m}月${d}日特诏）须手拉「${PRESETS[preset].name}」，配件选「${attDef.name}」，施「${combo.glazeName}」，按「${combo.decor.label}」修绘，并以「${combo.fire.label}」烧成。`,
      preset, requiredGlaze: combo.glaze, requiredGlazeName: combo.glazeName,
      requiredAttachment: combo.att, requiredAttachmentName: attDef.name,
      decorRule: combo.decor, fireRule: combo.fire,
    };
  }

  // Helper: Append swept tubular 3D geometry (for Teapot Spout/Handle, Guan Ears, Beast Handles, Tripod Legs!)
  function appendSweptTube(vList, iList, spinePts, radiiPts, radialSegs = 14, closeEnds = true, uvOffset = [0.02, 0.5], footFlag = 0.0) {
    const M = spinePts.length;
    if (M < 2) return;
    const baseVert = vList.length / 11;
    let prevUp = [0, 1, 0];

    for (let i = 0; i < M; i++) {
      const p = spinePts[i];
      const pPrev = spinePts[Math.max(0, i - 1)];
      const pNext = spinePts[Math.min(M - 1, i + 1)];
      let tx = pNext[0] - pPrev[0], ty = pNext[1] - pPrev[1], tz = pNext[2] - pPrev[2];
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen; ty /= tLen; tz /= tLen;

      // Choose stable reference perpendicular vector
      if (Math.abs(tx * prevUp[0] + ty * prevUp[1] + tz * prevUp[2]) > 0.92) {
        prevUp = Math.abs(ty) < 0.8 ? [0, 1, 0] : [1, 0, 0];
      }
      // B = normalize(T x prevUp)
      let bx = ty * prevUp[2] - tz * prevUp[1];
      let by = tz * prevUp[0] - tx * prevUp[2];
      let bz = tx * prevUp[1] - ty * prevUp[0];
      const bLen = Math.hypot(bx, by, bz) || 1;
      bx /= bLen; by /= bLen; bz /= bLen;
      // N = B x T
      const nx = by * tz - bz * ty;
      const ny = bz * tx - bx * tz;
      const nz = bx * ty - by * tx;
      prevUp = [nx, ny, nz];

      const rad = radiiPts[i];
      const vCoord = clamp(lerp(0.18, 0.88, i / (M - 1)), 0.05, 0.95);
      for (let j = 0; j <= radialSegs; j++) {
        const th = (j / radialSegs) * Math.PI * 2;
        const c = Math.cos(th), s = Math.sin(th);
        const dirX = bx * c + nx * s;
        const dirY = by * c + ny * s;
        const dirZ = bz * c + nz * s;
        vList.push(
          p[0] + dirX * rad, p[1] + dirY * rad, p[2] + dirZ * rad,
          dirX, dirY, dirZ,
          uvOffset[0], vCoord,
          0.0, 0.0, footFlag
        );
      }
    }

    const stride = radialSegs + 1;
    for (let i = 0; i < M - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = baseVert + i * stride + j;
        const b = baseVert + (i + 1) * stride + j;
        const c = baseVert + (i + 1) * stride + j + 1;
        const d = baseVert + i * stride + j + 1;
        iList.push(a, b, c, a, c, d);
      }
    }

    if (closeEnds) {
      for (const endIdx of [0, M - 1]) {
        const p = spinePts[endIdx];
        const centerVert = vList.length / 11;
        const nSign = endIdx === 0 ? -1 : 1;
        const pOther = spinePts[endIdx === 0 ? 1 : M - 2];
        let nx = (p[0] - pOther[0]) * nSign, ny = (p[1] - pOther[1]) * nSign, nz = (p[2] - pOther[2]) * nSign;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        vList.push(p[0], p[1], p[2], nx / nLen, ny / nLen, nz / nLen, uvOffset[0], uvOffset[1], 0.0, 0.0, footFlag);
        const ringBase = baseVert + endIdx * stride;
        for (let j = 0; j < radialSegs; j++) {
          if (endIdx === 0) iList.push(centerVert, ringBase + j + 1, ringBase + j);
          else iList.push(centerVert, ringBase + j, ringBase + j + 1);
        }
      }
    }
  }

  // Helper: Append small revolved cap / lid / knob centered on Y axis
  function appendMiniLathe(vList, iList, profPts, segs = 36) {
    const P = profPts.length;
    const baseVert = vList.length / 11;
    const pnr = new Float32Array(P), pny = new Float32Array(P);
    for (let i = 0; i < P; i++) {
      const prev = profPts[Math.max(0, i - 1)], next = profPts[Math.min(P - 1, i + 1)];
      const dr = next.r - prev.r, dy = next.y - prev.y, len = Math.hypot(dr, dy) || 1;
      pnr[i] = (i === 0 || i === P - 1) ? 0 : dy / len;
      pny[i] = i === 0 ? -1 : i === P - 1 ? 1 : -dr / len;
    }
    for (let i = 0; i < P; i++) {
      const pt = profPts[i];
      for (let j = 0; j <= segs; j++) {
        const u = j / segs, th = u * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        vList.push(pt.r * c, pt.y, pt.r * s, pnr[i] * c, pny[i], pnr[i] * s, u, pt.v ?? 0.92, 0.0, 0.0, 0.0);
      }
    }
    const stride = segs + 1;
    for (let i = 0; i < P - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const a = baseVert + i * stride + j;
        const b = baseVert + (i + 1) * stride + j;
        const c = baseVert + (i + 1) * stride + j + 1;
        const d = baseVert + i * stride + j + 1;
        iList.push(a, b, c, a, c, d);
      }
    }
  }

  const WORLD_TO_METERS = 0.10; // 1 world unit = 10 cm = 0.10 m (exact glTF 2.0 metric standard!)

  const DEFAULT_PART_PARAMS = {
    spoutAngle: 28,          // deg (-35 downward .. +55 upward)
    spoutLength: 0.72,       // world units (0.35 .. 1.25)
    spoutBoreMm: 9,          // mm inner bore diameter (4 .. 16 mm)
    spoutCurve: 0.55,        // S-curve bend (0 .. 1)
    handleReach: 0.62,       // world units (0.35 .. 1.15)
    handleThick: 0.056,      // world units (0.032 .. 0.092)
    handleAttachOffset: 0.0, // 0 = welded flush; > 0.04 = detached/floating!
    lidFitScale: 0.99,       // 0.65 (undersized/leaks) .. 1.15 (oversized)
    lidLipDepth: 0.045,      // 0.01 .. 0.12
    knobHeight: 0.14,        // 0.05 .. 0.24
    footShiftX: 0.0,         // -0.26 .. +0.26 eccentric foot shift
    footSpread: 1.0,         // 0.55 .. 1.18 base/tripod spread
  };

  // True Hollow Double-Walled Swept Tube (Outer Wall + Rounded Pouring Tip Lip + Open Inner Fluid Bore!)
  function appendHollowTube(vList, iList, spinePts, outerRadii, innerRadii, radialSegs = 16, uvOffset = [0.02, 0.5]) {
    const M = spinePts.length;
    if (M < 2) return;
    const frames = [];
    let prevUp = [0, 1, 0];
    for (let i = 0; i < M; i++) {
      const pPrev = spinePts[Math.max(0, i - 1)];
      const pNext = spinePts[Math.min(M - 1, i + 1)];
      let tx = pNext[0] - pPrev[0], ty = pNext[1] - pPrev[1], tz = pNext[2] - pPrev[2];
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen; ty /= tLen; tz /= tLen;
      if (Math.abs(tx * prevUp[0] + ty * prevUp[1] + tz * prevUp[2]) > 0.92) {
        prevUp = Math.abs(ty) < 0.8 ? [0, 1, 0] : [1, 0, 0];
      }
      let bx = ty * prevUp[2] - tz * prevUp[1];
      let by = tz * prevUp[0] - tx * prevUp[2];
      let bz = tx * prevUp[1] - ty * prevUp[0];
      const bLen = Math.hypot(bx, by, bz) || 1;
      bx /= bLen; by /= bLen; bz /= bLen;
      const nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx;
      prevUp = [nx, ny, nz];
      frames.push({ p: spinePts[i], t: [tx, ty, tz], b: [bx, by, bz], n: [nx, ny, nz] });
    }

    const stride = radialSegs + 1;
    // 1. Outer spout wall (outward normals)
    const outBase = vList.length / 11;
    for (let i = 0; i < M; i++) {
      const f = frames[i];
      const rad = outerRadii[i];
      const vCoord = clamp(lerp(0.24, 0.86, i / (M - 1)), 0.05, 0.95);
      for (let j = 0; j <= radialSegs; j++) {
        const th = (j / radialSegs) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        const dx = f.b[0] * c + f.n[0] * s, dy = f.b[1] * c + f.n[1] * s, dz = f.b[2] * c + f.n[2] * s;
        vList.push(f.p[0] + dx * rad, f.p[1] + dy * rad, f.p[2] + dz * rad, dx, dy, dz, uvOffset[0], vCoord, 0.0, 0.0, 0.0);
      }
    }
    for (let i = 0; i < M - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = outBase + i * stride + j, b = outBase + (i + 1) * stride + j;
        const c = outBase + (i + 1) * stride + j + 1, d = outBase + i * stride + j + 1;
        iList.push(a, b, c, a, c, d);
      }
    }

    // 2. Inner hollow spout bore (inward normals, isInner = 1.0 so cutaway shows the true fluid passage!)
    const inBase = vList.length / 11;
    for (let i = 0; i < M; i++) {
      const f = frames[i];
      const rad = Math.max(0.014, innerRadii[i]);
      const depth = 1.0 - i / (M - 1);
      for (let j = 0; j <= radialSegs; j++) {
        const th = (j / radialSegs) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        const dx = f.b[0] * c + f.n[0] * s, dy = f.b[1] * c + f.n[1] * s, dz = f.b[2] * c + f.n[2] * s;
        vList.push(f.p[0] + dx * rad, f.p[1] + dy * rad, f.p[2] + dz * rad, -dx, -dy, -dz, uvOffset[0], 0.5, 1.0, depth, 0.0);
      }
    }
    for (let i = 0; i < M - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = inBase + i * stride + j, b = inBase + (i + 1) * stride + j;
        const c = inBase + (i + 1) * stride + j + 1, d = inBase + i * stride + j + 1;
        iList.push(a, c, b, a, d, c);
      }
    }

    // 3. Annular pouring tip rim connecting outer wall to open inner bore at end i = M - 1
    const tipF = frames[M - 1];
    const rOutTip = outerRadii[M - 1], rInTip = Math.max(0.014, innerRadii[M - 1]);
    const rimBase = vList.length / 11;
    for (let ring = 0; ring < 2; ring++) {
      const rad = ring === 0 ? rOutTip : rInTip;
      for (let j = 0; j <= radialSegs; j++) {
        const th = (j / radialSegs) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        const dx = tipF.b[0] * c + tipF.n[0] * s, dy = tipF.b[1] * c + tipF.n[1] * s, dz = tipF.b[2] * c + tipF.n[2] * s;
        vList.push(tipF.p[0] + dx * rad, tipF.p[1] + dy * rad, tipF.p[2] + dz * rad, tipF.t[0], tipF.t[1], tipF.t[2], uvOffset[0], 0.9, ring * 0.4, 0.0, 0.0);
      }
    }
    for (let j = 0; j < radialSegs; j++) {
      const a = rimBase + j, b = rimBase + stride + j, c = rimBase + stride + j + 1, d = rimBase + j + 1;
      iList.push(a, b, c, a, c, d);
    }
  }

  function evalCubicBezier(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    const a = mt * mt * mt, b = 3 * mt * mt * t, c = 3 * mt * t * t, d = t * t * t;
    return [
      a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
      a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
      a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
    ];
  }

  class VesselModel {
    constructor() {
      this.n = PROFILE_COUNT;
      this.radii = new Float32Array(this.n);
      this.thickness = new Float32Array(this.n);
      this.asym = new Float32Array(ASYM_U * ASYM_V);
      this.attachment = 'none';
      this.partParams = { ...DEFAULT_PART_PARAMS };
      this.kilnWarp = 0.0;
      this.kilnWarpSeed = 0.42;
      this.height = 1.98;
      this.smoothness = 0.22;
      this.moisture = 0.92;
      this.stress = 0.0;
      this.wobbleAmp = 0.0;
      this.collapsed = false;
      this.easyMode = true;
      this.magneticSnap = true;
      this.snapPresetKey = null;
      this.undoStack = [];
      this.targetVolume = 0;
      this.loadPreset('cylinder', false);
    }

    clearUndo() { this.undoStack = []; }

    getBaseYOffset() {
      return this.attachment === 'tripod' ? 0.34 : 0.0;
    }

    setAttachment(attId, recordUndo = true) {
      const valid = ATTACHMENTS.some((a) => a.id === attId) ? attId : 'none';
      if (valid === this.attachment) return;
      if (recordUndo) this.pushUndo();
      this.attachment = valid;
    }

    resetPartParams() {
      this.partParams = { ...DEFAULT_PART_PARAMS };
    }

    setPartParam(key, value) {
      if (!(key in DEFAULT_PART_PARAMS)) return;
      const num = Number(value);
      if (!Number.isFinite(num)) return;
      const bounds = {
        spoutAngle: [-35, 55],
        spoutLength: [0.35, 1.28],
        spoutBoreMm: [4, 16],
        spoutCurve: [0, 1],
        handleReach: [0.35, 1.15],
        handleThick: [0.032, 0.092],
        handleAttachOffset: [0, 0.18],
        lidFitScale: [0.65, 1.18],
        lidLipDepth: [0.01, 0.12],
        knobHeight: [0.05, 0.24],
        footShiftX: [-0.28, 0.28],
        footSpread: [0.55, 1.18],
      };
      const b = bounds[key];
      this.partParams[key] = b ? clamp(num, b[0], b[1]) : num;
    }

    clearAsymmetry() {
      this.asym.fill(0);
    }

    hasAsymmetry() {
      let maxA = 0;
      for (let i = 0; i < this.asym.length; i++) {
        const v = Math.abs(this.asym[i]);
        if (v > maxA) maxA = v;
      }
      return maxA > 0.012;
    }

    sampleAsym(u, v) {
      const uu = ((u % 1) + 1) % 1;
      const vv = clamp(v, 0, 1);
      const fu = uu * ASYM_U;
      const fv = vv * (ASYM_V - 1);
      const u0 = Math.floor(fu) % ASYM_U;
      const u1 = (u0 + 1) % ASYM_U;
      const v0 = Math.floor(fv);
      const v1 = Math.min(ASYM_V - 1, v0 + 1);
      const du = fu - Math.floor(fu);
      const dv = fv - v0;

      const a00 = this.asym[v0 * ASYM_U + u0];
      const a10 = this.asym[v0 * ASYM_U + u1];
      const a01 = this.asym[v1 * ASYM_U + u0];
      const a11 = this.asym[v1 * ASYM_U + u1];
      let val = lerp(lerp(a00, a10, du), lerp(a01, a11, du), dv);

      // Subtle high-temperature thin-wall physical firing warp!
      if (this.kilnWarp > 0.001) {
        const th = uu * Math.PI * 2;
        val += Math.sin(th * 2 + this.kilnWarpSeed * 9.0 + vv * 2.5) * this.kilnWarp * smoothstep(0.18, 0.95, vv);
      }
      return val;
    }

    // Local non-axisymmetric pinching / lotus lobing / carved clay relief!
    applyAsymmetricSculpt(tool, uCenter, vCenter, delta, sigmaU = 0.09, sigmaV = 0.13, strength = 0.65) {
      if (this.collapsed) return;
      const isRelief = tool === 'relief';
      const su = isRelief ? Math.max(0.032, sigmaU * 0.55) : Math.max(0.055, sigmaU);
      const sv = isRelief ? Math.max(0.045, sigmaV * 0.58) : Math.max(0.075, sigmaV);
      const invU2 = 1 / (2 * su * su);
      const invV2 = 1 / (2 * sv * sv);
      const amt = isRelief ? Math.abs(delta || 0.015) * strength * 1.15 : delta * strength * 1.25;

      for (let iv = 1; iv < ASYM_V; iv++) {
        const v = iv / (ASYM_V - 1);
        const dv = v - vCenter;
        const wv = Math.exp(-dv * dv * invV2);
        if (wv < 0.01) continue;
        // Anchor very bottom foot ring cleanly
        const footMask = smoothstep(0.04, 0.14, v);
        for (let iu = 0; iu < ASYM_U; iu++) {
          const u = iu / ASYM_U;
          let du = Math.abs(u - uCenter);
          if (du > 0.5) du = 1 - du;
          const wu = Math.exp(-du * du * invU2);
          if (wu < 0.01) continue;
          const idx = iv * ASYM_U + iu;
          const next = this.asym[idx] + amt * wu * wv * footMask;
          this.asym[idx] = clamp(next, -0.20, 0.24);
        }
      }
      this.moisture = clamp(this.moisture - 0.003, 0.05, 1.0);
    }

    computeClayVolume() {
      const n = this.n;
      const dy = this.height / (n - 1);
      const floorY = 0.10;
      // Full 3D asymmetric clay volume integration (P0 Fix #3: local bulge updates volume!)
      let vol = 0;
      const uSamples = 16;
      const dTheta = (Math.PI * 2) / uSamples;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const y = i * dy;
        const rBase = this.radii[i];
        const weight = (i === 0 || i === n - 1) ? 0.5 : 1.0;
        if (y <= floorY) {
          vol += Math.PI * rBase * rBase * dy * weight;
        } else {
          const aMask = smoothstep(0.04, 0.14, t);
          for (let iu = 0; iu < uSamples; iu++) {
            const u = iu / uSamples;
            const rOut = Math.max(0.06, rBase + this.sampleAsym(u, t) * aMask);
            const wall = this.sampleLocalThickness(u, t);
            const rIn = Math.max(0.04, rOut - wall);
            vol += 0.5 * (rOut * rOut - rIn * rIn) * dTheta * dy * weight;
          }
        }
      }
      if (this.attachment === 'teapot') vol += 0.095;
      else if (this.attachment === 'tripod') vol += 0.085;
      else if (this.attachment !== 'none') vol += 0.055;
      return vol;
    }

    sampleSurfaceRadius(u, vNorm) {
      const baseR = this.sampleRadius(vNorm);
      const aMask = smoothstep(0.04, 0.14, vNorm);
      return Math.max(0.05, baseR + this.sampleAsym(u, vNorm) * aMask);
    }

    // Local clay wall thins genuinely where pushed outward asymmetrically!
    sampleLocalThickness(u, vNorm) {
      const baseR = this.sampleRadius(vNorm);
      const baseT = this.sampleThickness(vNorm);
      const aOff = this.sampleAsym(u, vNorm) * smoothstep(0.04, 0.14, vNorm);
      if (Math.abs(aOff) < 1e-4) return Math.min(baseT, baseR * 0.46);
      const surfR = Math.max(0.08, baseR + aOff);
      const stretchedT = baseT * Math.pow(baseR / surfR, 0.85);
      return clamp(stretchedT, 0.020, Math.min(0.24, surfR * 0.46));
    }

    // True numerical interior cavity volume in milliliters (1 world unit = 10 cm => 1 unit^3 = 1000 mL)
    computeInnerCapacityMl() {
      const n = this.n;
      const dy = this.height / (n - 1);
      const floorY = 0.10;
      const uSamples = 16;
      const dTheta = (Math.PI * 2) / uSamples;
      let volUnits = 0;
      for (let i = 0; i < n; i++) {
        const y = i * dy;
        if (y < floorY) continue;
        const t = i / (n - 1);
        const w = (i === n - 1) ? 0.5 : 1.0;
        for (let iu = 0; iu < uSamples; iu++) {
          const u = iu / uSamples;
          const rOut = this.sampleSurfaceRadius(u, t);
          const wall = this.sampleLocalThickness(u, t);
          const rIn = Math.max(0.04, rOut - wall);
          volUnits += 0.5 * rIn * rIn * dTheta * dy * w;
        }
      }
      return Math.round(volUnits * 1000);
    }

    // True 3D Center of Mass (including asymmetric shell, spout/handle/lid attachments & optional tea mass!)
    computeCenterOfMass(teaMl = 0) {
      const n = this.n;
      const dy = this.height / (n - 1);
      const yOff = this.getBaseYOffset();
      const uSamples = 16;
      const dTheta = (Math.PI * 2) / uSamples;
      const clayDensity = 2.15; // g/cm^3 fired porcelain
      let mass = 0, mx = 0, my = 0, mz = 0;

      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const y = yOff + i * dy;
        for (let iu = 0; iu < uSamples; iu++) {
          const u = iu / uSamples;
          const th = u * Math.PI * 2;
          const rOut = this.sampleSurfaceRadius(u, t);
          const wall = this.sampleLocalThickness(u, t);
          const rIn = Math.max(0.04, rOut - wall);
          const dVol = (i * dy <= 0.10 ? 0.5 * rOut * rOut : 0.5 * (rOut * rOut - rIn * rIn)) * dTheta * dy;
          const dm = dVol * clayDensity;
          const rMid = 0.5 * (rOut + rIn);
          mass += dm;
          mx += dm * rMid * Math.cos(th);
          my += dm * y;
          mz += dm * rMid * Math.sin(th);
        }
      }

      const pp = this.partParams;
      if (this.attachment === 'teapot') {
        const spG = this.getTeapotGeometry();
        const spMass = 0.11 * clayDensity * clamp(pp.spoutLength / 0.72, 0.5, 1.8);
        const spMidX = 0.5 * (spG.basePos[0] + spG.tipPos[0]);
        const spMidY = 0.5 * (spG.basePos[1] + spG.tipPos[1]);
        mass += spMass; mx += spMass * spMidX; my += spMass * spMidY;

        const hdMass = 0.095 * clayDensity * clamp(pp.handleReach / 0.62, 0.5, 1.8) * clamp(pp.handleThick / 0.056, 0.6, 1.7);
        const hdMidX = -(this.sampleRadius(0.55) + pp.handleReach * 0.65 + pp.handleAttachOffset);
        const hdMidY = yOff + this.height * 0.52;
        mass += hdMass; mx += hdMass * hdMidX; my += hdMass * hdMidY;
      }

      if (teaMl > 0) {
        const waterMass = teaMl / 1000; // in world-volume mass units (1 g/cm^3)
        mass += waterMass;
        my += waterMass * (yOff + this.height * 0.42);
      }

      const cx = mass > 0 ? mx / mass : 0;
      const cy = mass > 0 ? my / mass : this.height * 0.5;
      const cz = mass > 0 ? mz / mass : 0;

      const footShift = pp.footShiftX || 0;
      const supportR = (this.attachment === 'tripod'
        ? Math.max(0.32, this.sampleRadius(0.14) * 0.72 + 0.14)
        : Math.max(0.14, this.radii[0] - 0.02)) * clamp(pp.footSpread ?? 1.0, 0.55, 1.2);
      const latOffset = Math.hypot(cx - footShift, cz);
      const marginRatio = latOffset / Math.max(0.08, supportR);
      const stabilityScore = Math.round(clamp(100 - Math.max(0, marginRatio - 0.08) * 115, 10, 100));

      return {
        cx, cy, cz,
        massG: Math.round(mass * 1000),
        lateralOffsetCm: Number((latOffset * 10).toFixed(2)),
        supportRadiusCm: Number((supportR * 10).toFixed(2)),
        marginRatio: Number(marginRatio.toFixed(3)),
        stabilityScore,
        isTipping: marginRatio >= 0.72,
      };
    }

    getTeapotGeometry() {
      const H = this.height;
      const yOff = this.getBaseYOffset();
      const pp = this.partParams || DEFAULT_PART_PARAMS;
      const rBase = this.sampleRadius(0.34);
      const rInBase = Math.max(0.06, rBase - this.sampleThickness(0.34));
      const angRad = (pp.spoutAngle * Math.PI) / 180;
      const len = clamp(pp.spoutLength, 0.35, 1.28);
      const boreR = clamp(pp.spoutBoreMm, 4, 16) / 200; // mm diameter -> world radius (100mm = 1 unit)
      const curve = clamp(pp.spoutCurve, 0, 1);

      // Start slightly inside inner wall so hollow spout connects cleanly into interior chamber!
      const p0 = [rInBase * 0.88, yOff + H * 0.34, 0];
      const tipX = rBase + Math.cos(angRad) * len;
      const tipY = clamp(yOff + H * 0.34 + Math.sin(angRad) * len + 0.18 * (pp.spoutAngle >= 0 ? 1 : 0), yOff + 0.08, yOff + H + 0.42);
      const p3 = [tipX, tipY, 0];

      // Graceful S-curve control points
      const p1 = [
        lerp(p0[0], p3[0], 0.48) + 0.18 * curve,
        lerp(p0[1], p3[1], 0.18) - 0.08 * curve * (pp.spoutAngle >= 0 ? 1 : -1),
        0,
      ];
      const p2 = [
        lerp(p0[0], p3[0], 0.68) - 0.10 * curve,
        lerp(p0[1], p3[1], 0.86) + 0.10 * curve * (pp.spoutAngle >= 0 ? 1 : -1),
        0,
      ];

      // Tangent direction at spout tip
      const preTip = evalCubicBezier(p0, p1, p2, p3, 0.92);
      let edx = p3[0] - preTip[0], edy = p3[1] - preTip[1], edz = p3[2] - preTip[2];
      const eLen = Math.hypot(edx, edy, edz) || 1;
      edx /= eLen; edy /= eLen; edz /= eLen;

      const rimR = this.radii[this.n - 1];
      const innerRimR = Math.max(0.14, rimR - this.thickness[this.n - 1]);
      const lidR = Math.max(0.10, (rimR - this.thickness[this.n - 1] * 0.5) * clamp(pp.lidFitScale, 0.60, 1.18));
      const lidGapMm = Number(((innerRimR - lidR) * 100).toFixed(1)); // positive = undersized gap; negative = sits on rim

      return {
        p0, p1, p2, p3,
        basePos: p0,
        tipPos: p3,
        exitDir: [edx, edy, edz],
        exitAngleDeg: Math.round((Math.atan2(edy, edx) * 180) / Math.PI),
        boreR,
        boreMm: pp.spoutBoreMm,
        rimR,
        innerRimR,
        lidR,
        lidGapMm,
        handleGapCm: Number((Math.max(0, pp.handleAttachOffset) * 10).toFixed(1)),
      };
    }

    _enforceVolumeConservation() {
      if (!this.targetVolume || this.targetVolume <= 0) return;
      const n = this.n;
      const dy = this.height / (n - 1);
      const floorY = 0.10;
      let baseVol = 0, wallVol = 0;
      for (let i = 0; i < n; i++) {
        const y = i * dy;
        const r = this.radii[i];
        const w = (i === 0 || i === n - 1) ? 0.5 : 1.0;
        if (y <= floorY) baseVol += Math.PI * r * r * dy * w;
        else {
          const t = Math.min(this.thickness[i], r * 0.85);
          wallVol += Math.PI * t * (2 * r - t) * dy * w;
        }
      }
      const targetWallVol = Math.max(0.08, this.targetVolume - baseVol);
      if (wallVol <= 1e-6) return;
      const k = targetWallVol / wallVol;
      for (let i = 0; i < n; i++) {
        const r = this.radii[i];
        const oldT = Math.min(this.thickness[i], r * 0.85);
        const area = oldT * (2 * r - oldT) * k;
        const disc = Math.max(0, r * r - area);
        const exactT = r - Math.sqrt(disc);
        this.thickness[i] = clamp(exactT, 0.024, Math.min(0.24, r * 0.82));
      }
    }

    snapshot() {
      return {
        radii: new Float32Array(this.radii),
        thickness: new Float32Array(this.thickness),
        asym: new Float32Array(this.asym),
        attachment: this.attachment,
        partParams: { ...this.partParams },
        height: this.height,
        smoothness: this.smoothness,
        moisture: this.moisture,
        stress: this.stress,
        wobbleAmp: this.wobbleAmp,
        collapsed: this.collapsed,
      };
    }

    pushUndo() {
      this.undoStack.push(this.snapshot());
      if (this.undoStack.length > 28) this.undoStack.shift();
    }

    undo() {
      if (!this.undoStack.length) return false;
      const snap = this.undoStack.pop();
      this.radii.set(snap.radii);
      this.thickness.set(snap.thickness);
      if (snap.asym) this.asym.set(snap.asym);
      this.attachment = snap.attachment || 'none';
      this.partParams = snap.partParams ? { ...DEFAULT_PART_PARAMS, ...snap.partParams } : { ...DEFAULT_PART_PARAMS };
      this.height = snap.height;
      this.smoothness = snap.smoothness;
      this.moisture = snap.moisture;
      this.stress = Math.min(snap.stress, 0.72);
      this.wobbleAmp = Math.min(snap.wobbleAmp, 0.02);
      this.collapsed = false;
      return true;
    }

    serialize() {
      return {
        radii: Array.from(this.radii, (v) => Number(v.toFixed(4))),
        thickness: Array.from(this.thickness, (v) => Number(v.toFixed(4))),
        asym: this.hasAsymmetry() ? Array.from(this.asym, (v) => Number(v.toFixed(3))) : null,
        attachment: this.attachment,
        partParams: { ...this.partParams },
        kilnWarp: Number(this.kilnWarp.toFixed(4)),
        kilnWarpSeed: Number(this.kilnWarpSeed.toFixed(4)),
        height: Number(this.height.toFixed(4)),
        smoothness: Number(this.smoothness.toFixed(3)),
      };
    }

    deserialize(data) {
      if (!data || !Array.isArray(data.radii)) return;
      for (let i = 0; i < this.n; i++) {
        this.radii[i] = clamp(data.radii[i] ?? 0.56, 0.19, 1.24);
        this.thickness[i] = clamp(data.thickness?.[i] ?? 0.075, 0.024, 0.24);
      }
      this.asym.fill(0);
      if (Array.isArray(data.asym) && data.asym.length === this.asym.length) {
        for (let i = 0; i < this.asym.length; i++) this.asym[i] = clamp(data.asym[i] || 0, -0.20, 0.24);
      }
      this.attachment = data.attachment || 'none';
      this.partParams = data.partParams ? { ...DEFAULT_PART_PARAMS, ...data.partParams } : { ...DEFAULT_PART_PARAMS };
      this.kilnWarp = data.kilnWarp || 0.0;
      this.kilnWarpSeed = data.kilnWarpSeed || 0.42;
      this.height = clamp(data.height ?? 2.2, 1.0, 3.15);
      this.smoothness = clamp(data.smoothness ?? 0.78, 0, 1);
      this.moisture = 0.85;
      this.stress = 0;
      this.wobbleAmp = 0;
      this.collapsed = false;
      this.targetVolume = this.computeClayVolume();
    }

    loadPreset(key, recordUndo = true) {
      const p = PRESETS[key] || PRESETS.cylinder;
      if (recordUndo) this.pushUndo();
      this.height = p.height;
      for (let i = 0; i < this.n; i++) {
        const t = i / (this.n - 1);
        this.radii[i] = clamp(p.fn(t), 0.20, 1.20);
        this.thickness[i] = key === 'cylinder'
          ? lerp(0.165, 0.138, t)
          : lerp(0.105, 0.062, smoothstep(0, 1, t));
      }
      this.asym.fill(0);
      this.kilnWarp = 0.0;
      if (key === 'cylinder') {
        this.attachment = 'none';
        this.partParams = { ...DEFAULT_PART_PARAMS };
      }
      this.smoothness = key === 'cylinder' ? 0.22 : 0.80;
      this.moisture = 0.94;
      this.stress = 0.0;
      this.wobbleAmp = 0.0;
      this.collapsed = false;
      this.targetVolume = this.computeClayVolume();
    }

    addWater() {
      this.moisture = 1.0;
      this.stress = Math.max(0, this.stress - 0.14);
      this.wobbleAmp *= 0.72;
    }

    sampleRadius(vNorm) {
      const idx = clamp(vNorm, 0, 1) * (this.n - 1);
      const i0 = Math.floor(idx), i1 = Math.min(this.n - 1, i0 + 1);
      return lerp(this.radii[i0], this.radii[i1], idx - i0);
    }

    sampleThickness(vNorm) {
      const idx = clamp(vNorm, 0, 1) * (this.n - 1);
      const i0 = Math.floor(idx), i1 = Math.min(this.n - 1, i0 + 1);
      return lerp(this.thickness[i0], this.thickness[i1], idx - i0);
    }

    getMaxRadius() {
      let m = 0.2;
      for (let i = 0; i < this.n; i++) if (this.radii[i] > m) m = this.radii[i];
      return m;
    }

    getMinThickness() {
      let m = 0.25;
      for (let i = 4; i < this.n; i++) {
        if (this.thickness[i] < m) m = this.thickness[i];
      }
      if (this.hasAsymmetry()) {
        for (let iv = 2; iv < ASYM_V; iv++) {
          const v = iv / (ASYM_V - 1);
          for (let iu = 0; iu < ASYM_U; iu += 2) {
            const lt = this.sampleLocalThickness(iu / ASYM_U, v);
            if (lt < m) m = lt;
          }
        }
      }
      return m;
    }

    getSpecsCm() {
      const com = this.computeCenterOfMass(0);
      return {
        heightCm: (this.height + this.getBaseYOffset()) * 10,
        maxDiaCm: this.getMaxRadius() * 20,
        rimDiaCm: this.radii[this.n - 1] * 20,
        minWallMm: this.getMinThickness() * 100,
        capacityMl: this.computeInnerCapacityMl(),
        clayVolCm3: Math.round(this.computeClayVolume() * 1000),
        comOffsetCm: com.lateralOffsetCm,
        stabilityScore: com.stabilityScore,
      };
    }

    computeAcousticFreq() {
      const capLiters = Math.max(0.35, this.computeInnerCapacityMl() / 1000);
      const openness = clamp(this.radii[this.n - 1] / Math.max(0.25, this.getMaxRadius()), 0.3, 1.3);
      const thinBonus = clamp(0.08 / Math.max(0.032, this.getMinThickness()), 0.85, 1.26);
      const attShift = this.attachment === 'teapot' ? 0.91 : this.attachment === 'tripod' ? 0.88 : 1.0;
      let asymEnergy = 0;
      for (let i = 0; i < this.asym.length; i++) asymEnergy += this.asym[i] * this.asym[i];
      const asymRms = Math.sqrt(asymEnergy / this.asym.length);
      const asymShift = clamp(1.0 - asymRms * 0.85, 0.82, 1.0);
      const baseHz = (830 / Math.pow(capLiters, 0.34)) * (0.78 + 0.28 * (1.2 - openness)) * thinBonus * attShift * asymShift;
      return clamp(Math.round(baseHz), 240, 1260);
    }

    applySculpt(tool, vCenter, deltaRadial, deltaHeight, brushSigma, strength, wheelRpm = 58) {
      if (this.collapsed) return { collapsedNow: false };
      const n = this.n;
      const sigma = Math.max(0.055, brushSigma);
      const inv2 = 1 / (2 * sigma * sigma);
      const oldH = this.height;

      this.moisture = clamp(this.moisture - (tool === 'smooth' ? 0.0025 : 0.0055), this.easyMode ? 0.62 : 0.05, 1.0);

      if (tool === 'smooth') {
        const copyR = new Float32Array(this.radii);
        const copyT = new Float32Array(this.thickness);
        for (let i = 1; i < n - 1; i++) {
          const t = i / (n - 1);
          const w = Math.exp(-Math.pow(t - vCenter, 2) * inv2) * clamp(strength * 0.42, 0.08, 0.52);
          this.radii[i] = lerp(copyR[i], 0.25 * copyR[i - 1] + 0.5 * copyR[i] + 0.25 * copyR[i + 1], w);
          this.thickness[i] = lerp(copyT[i], 0.25 * copyT[i - 1] + 0.5 * copyT[i] + 0.25 * copyT[i + 1], w * 0.7);
        }
        // Gently relaxes local asymmetry if smoothing over that band
        for (let iv = 0; iv < ASYM_V; iv++) {
          const v = iv / (ASYM_V - 1);
          const w = Math.exp(-Math.pow(v - vCenter, 2) * inv2) * 0.18;
          if (w > 0.01) {
            for (let iu = 0; iu < ASYM_U; iu++) this.asym[iv * ASYM_U + iu] *= (1 - w);
          }
        }
        this.smoothness = clamp(this.smoothness + 0.018, 0, 1);
        const speedFactor = wheelRpm <= 75 ? 1.0 : 0.3;
        this.stress = Math.max(0, this.stress - 0.032 * speedFactor);
        this.wobbleAmp = Math.max(0, this.wobbleAmp - 0.004 * speedFactor);
        this._enforceVolumeConservation();
        return { collapsedNow: false };
      }

      let netRadialChange = 0;
      const rpmGain = clamp(wheelRpm / 58, 0.45, 1.65);

      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const w = Math.exp(-Math.pow(t - vCenter, 2) * inv2);
        const baseAnchor = i < 3 ? 0.28 + 0.24 * i : 1.0;
        let dr = 0;
        if (tool === 'shape') dr = deltaRadial * w * baseAnchor * strength * Math.min(1.25, rpmGain);
        else if (tool === 'pinch') dr = -Math.abs(deltaRadial || 0.016) * 1.05 * w * baseAnchor * strength;
        else if (tool === 'flare') dr = Math.abs(deltaRadial || 0.016) * 1.05 * w * baseAnchor * strength;

        const oldR = this.radii[i];
        const newR = clamp(oldR + dr, 0.20, 1.22);
        const actualDr = newR - oldR;
        this.radii[i] = newR;
        netRadialChange += actualDr;

        if (Math.abs(actualDr) > 1e-5) {
          const ratio = oldR / Math.max(0.18, newR);
          this.thickness[i] = clamp(this.thickness[i] * Math.pow(ratio, 0.62), 0.026, 0.21);
        }
      }

      const volumeDeltaH = -netRadialChange * 0.028;
      const userDeltaH = tool === 'shape' ? deltaHeight * (vCenter > 0.55 ? 1.05 : 0.58) * strength : 0;
      this.height = clamp(this.height + userDeltaH + volumeDeltaH, 1.02, 3.12);

      if (Math.abs(this.height - oldH) > 1e-4) {
        const hRatio = oldH / this.height;
        for (let i = 2; i < n; i++) {
          this.thickness[i] = clamp(this.thickness[i] * Math.pow(hRatio, 0.55), 0.026, 0.21);
        }
      }

      const tmp = new Float32Array(this.radii);
      const smoothGain = this.easyMode ? 0.24 : 0.12;
      const snapDef = (this.magneticSnap && this.snapPresetKey && PRESETS[this.snapPresetKey]) ? PRESETS[this.snapPresetKey] : null;
      for (let i = 1; i < n - 1; i++) {
        const t = i / (n - 1);
        const brushW = Math.exp(-Math.pow(t - vCenter, 2) * inv2);
        const w = brushW * smoothGain;
        let rVal = lerp(tmp[i], 0.25 * tmp[i - 1] + 0.5 * tmp[i] + 0.25 * tmp[i + 1], w);
        if (snapDef && brushW > 0.16) {
          const targetR = snapDef.fn(t);
          const diff = Math.abs(rVal - targetR);
          if (diff < 0.095) {
            const pull = (1 - diff / 0.095) * 0.22 * brushW;
            rVal = lerp(rVal, targetR, pull);
          }
        }
        this.radii[i] = rVal;
      }
      if (snapDef && Math.abs(this.height - snapDef.height) < 0.18) {
        this.height = lerp(this.height, snapDef.height, 0.14);
      }

      this._enforceVolumeConservation();

      const minT = this.getMinThickness();
      let maxSlope = 0;
      const dy = this.height / (n - 1);
      for (let i = 4; i < n - 2; i++) {
        const sl = Math.abs(this.radii[i + 1] - this.radii[i - 1]) / (2 * dy);
        if (sl > maxSlope) maxSlope = sl;
      }

      const thinRisk = smoothstep(0.056, 0.028, minT);
      const dryRisk = smoothstep(0.32, 0.08, this.moisture);
      const speedRisk = smoothstep(76, 112, wheelRpm) * (0.35 + 0.65 * thinRisk);
      const slopeRisk = smoothstep(1.9, 3.2, maxSlope);

      const addedStress = (thinRisk * 0.055 + dryRisk * 0.038 + speedRisk * 0.052 + slopeRisk * 0.04) * clamp(strength, 0.4, 1.3);
      if (this.easyMode) {
        if (addedStress > 0.012) this.stress = clamp(this.stress + addedStress * 0.45, 0, 0.72);
        else this.stress = Math.max(0, this.stress - 0.012);
        this.wobbleAmp = smoothstep(0.32, 0.98, this.stress) * 0.022;
        return { collapsedNow: false };
      }
      if (addedStress > 0.008) this.stress = clamp(this.stress + addedStress, 0, 1.05);
      else this.stress = Math.max(0, this.stress - 0.006);

      this.wobbleAmp = smoothstep(0.28, 0.98, this.stress) * 0.065;

      if (this.stress >= 1.0) {
        this.collapsed = true;
        this.height = Math.max(0.95, this.height * 0.72);
        for (let i = Math.floor(n * 0.42); i < n; i++) {
          const u = (i - n * 0.42) / (n * 0.58);
          this.radii[i] = clamp(this.radii[i] + Math.sin(u * Math.PI * 2.5) * 0.14 + u * 0.18, 0.22, 1.24);
        }
        return { collapsedNow: true };
      }

      return { collapsedNow: false };
    }

    computeSmoothnessScore() {
      let rough = 0;
      for (let i = 1; i < this.n - 1; i++) rough += Math.abs(this.radii[i - 1] - 2 * this.radii[i] + this.radii[i + 1]);
      const wallPenalty = this.getMinThickness() < 0.042 ? 8 : 0;
      const wobblePenalty = Math.round(this.stress * 14);
      return Math.round(clamp(99 - Math.max(0, rough - 0.15) * 78 - wallPenalty - wobblePenalty, 52, 99));
    }

    // === v5.0 P0 FIX #3: Full 3D Surface RMS Error (Asymmetric Bulges Genuinely Reduce Match!) ===
    computeCommissionMatch(presetKey) {
      const target = PRESETS[presetKey];
      if (!target) return 0;
      let err = 0;
      let maxAsymDev = 0;
      const uSamples = 16;
      for (let i = 0; i < this.n; i++) {
        const t = i / (this.n - 1);
        const tr = target.fn(t);
        const aMask = smoothstep(0.04, 0.14, t);
        for (let iu = 0; iu < uSamples; iu++) {
          const aOff = this.sampleAsym(iu / uSamples, t) * aMask;
          if (Math.abs(aOff) > maxAsymDev) maxAsymDev = Math.abs(aOff);
          const diff = (this.radii[i] + aOff) - tr;
          err += diff * diff;
        }
      }
      const rmsR = Math.sqrt(err / (this.n * uSamples));
      const hErr = Math.abs(this.height - target.height) / target.height;
      // Include peak local bulge penalty so a single 2.4 cm localized bump cannot hide inside global RMS!
      const bulgePen = maxAsymDev * 0.42;
      return Math.round(clamp(100 * Math.exp(-(rmsR * 2.55 + hErr * 1.15 + bulgePen) * 1.9), 0, 100));
    }

    classifyShapeName() {
      if (this.attachment === 'teapot') return '执壶';
      if (this.attachment === 'tripod') return '三足香炉';
      let baseName = '瓷瓶';
      let bestKey = 'yuhuchun', bestScore = -1;
      for (const key of ['teabowl', 'censer', 'yuhuchun', 'meiping', 'gourd', 'shangping']) {
        const s = this.computeCommissionMatch(key);
        if (s > bestScore) { bestScore = s; bestKey = key; }
      }
      if (bestScore >= 68) baseName = PRESETS[bestKey].shortName;
      else {
        const sp = this.getSpecsCm();
        if (sp.heightCm < 15.5 && sp.rimDiaCm > sp.heightCm * 0.9) baseName = '茶盏';
        else if (sp.rimDiaCm > sp.maxDiaCm * 0.85) baseName = '敞口瓶';
        else if (sp.rimDiaCm < sp.maxDiaCm * 0.48) baseName = '敛口瓶';
        else baseName = '素雅瓷瓶';
      }
      if (this.attachment === 'guan_ears') return '贯耳' + baseName;
      if (this.attachment === 'beast_ears') return '双耳' + baseName;
      if (this.hasAsymmetry()) return '手捏' + baseName;
      return baseName;
    }

    // Build full 3D mesh with Asymmetric Deformations, Real Dynamic Wall Thickness & Parametric Hollow Attachments!
    buildMeshData(opts = {}) {
      const includeLid = opts.includeLid !== false;
      const profile = [];
      const n = this.n;
      const H = this.height;
      const yOff = this.getBaseYOffset();
      const r0 = this.radii[0] * clamp((this.partParams && this.partParams.footSpread) || 1.0, 0.65, 1.18);
      const footShift = (this.partParams && this.partParams.footShiftX) || 0.0;

      // 0. Carved Foot Ring
      profile.push({ r: 0.0, y: yOff, v: 0.0, isInner: 0.0, depth: 0.0, foot: 1.0, asymScale: 0.0, footShiftW: 1.0 });
      profile.push({ r: Math.max(0.12, r0 - 0.065), y: yOff, v: 0.0, isInner: 0.0, depth: 0.0, foot: 1.0, asymScale: 0.0, footShiftW: 1.0 });
      profile.push({ r: Math.max(0.14, r0 - 0.022), y: yOff + 0.014, v: 0.005, isInner: 0.0, depth: 0.0, foot: 1.0, asymScale: 0.0, footShiftW: 1.0 });

      // 1. Outer Wall
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        profile.push({
          r: i < 2 ? lerp(r0, this.radii[i], i / 2) : this.radii[i], y: yOff + t * H, v: t,
          isInner: 0.0, depth: 0.0,
          foot: (yOff === 0 && t < 0.026) ? 1.0 - t / 0.026 : 0.0,
          asymScale: smoothstep(0.04, 0.14, t),
          footShiftW: 1.0 - smoothstep(0.0, 0.12, t),
        });
      }

      // 2. Rounded Lip
      const topR = this.radii[n - 1];
      const lipThick = Math.min(this.thickness[n - 1], topR * 0.42);
      const lipHalf = lipThick * 0.5;
      const lipCenterR = topR - lipHalf;
      const lipSteps = 6;
      for (let k = 1; k < lipSteps; k++) {
        const ang = (k / lipSteps) * Math.PI;
        profile.push({
          r: lipCenterR + Math.cos(ang) * lipHalf,
          y: yOff + H + Math.sin(ang) * (lipHalf * 0.85),
          v: 0.996,
          isInner: smoothstep(0.45, 0.95, k / lipSteps),
          depth: 0.0, foot: 0.0, asymScale: 1.0, footShiftW: 0.0,
        });
      }

      // 3. Inner Wall
      const innerSteps = 28;
      const floorY = 0.10;
      for (let k = 0; k <= innerSteps; k++) {
        const u = k / innerSteps;
        const t = lerp(1.0, floorY / H, u);
        const outerR = this.sampleRadius(t);
        const wallT = Math.min(this.sampleThickness(t), outerR * 0.46);
        profile.push({
          r: Math.max(0.055, outerR - wallT),
          y: yOff + t * H,
          v: clamp(t, 0.02, 0.99),
          isInner: 1.0, depth: u, foot: 0.0,
          asymScale: smoothstep(0.08, 0.20, t) * 0.85, footShiftW: 0.0,
        });
      }

      // 4. Inner Floor
      const floorEdgeR = profile[profile.length - 1].r;
      profile.push({ r: floorEdgeR * 0.55, y: yOff + floorY - 0.014, v: 0.05, isInner: 1.0, depth: 1.0, foot: 0.0, asymScale: 0.0, footShiftW: 0.0 });
      profile.push({ r: 0.0, y: yOff + floorY - 0.02, v: 0.02, isInner: 1.0, depth: 1.0, foot: 0.0, asymScale: 0.0, footShiftW: 0.0 });

      const P = profile.length;
      const S = RADIAL_SEGS;
      const stride = S + 1;
      const useAsym = this.hasAsymmetry() || this.kilnWarp > 0.001;

      const posX = new Float32Array(P * stride);
      const posY = new Float32Array(P * stride);
      const posZ = new Float32Array(P * stride);

      for (let i = 0; i < P; i++) {
        const pt = profile[i];
        const fx = footShift * (pt.footShiftW || 0);
        for (let j = 0; j <= S; j++) {
          const u = j / S;
          const th = u * Math.PI * 2;
          const aOff = (useAsym && pt.asymScale > 0.001) ? this.sampleAsym(u, pt.v) * pt.asymScale : 0;
          const rad = pt.r === 0 ? 0 : Math.max(0.05, pt.r + aOff);
          const idx = i * stride + j;
          posX[idx] = rad * Math.cos(th) + fx;
          posY[idx] = pt.y;
          posZ[idx] = rad * Math.sin(th);
        }
      }

      const vList = [];
      const iList = [];

      for (let i = 0; i < P; i++) {
        const pt = profile[i];
        const iPrev = Math.max(0, i - 1), iNext = Math.min(P - 1, i + 1);
        for (let j = 0; j <= S; j++) {
          const idx = i * stride + j;
          let nx = 0, ny = 1, nz = 0;
          if (i === 0) { nx = 0; ny = -1; nz = 0; }
          else if (i === P - 1) { nx = 0; ny = 1; nz = 0; }
          else {
            const jPrev = j === 0 ? S - 1 : j - 1;
            const jNext = j === S ? 1 : j + 1;
            // Tangent along profile (meridional)
            const tvx = posX[iNext * stride + j] - posX[iPrev * stride + j];
            const tvy = posY[iNext * stride + j] - posY[iPrev * stride + j];
            const tvz = posZ[iNext * stride + j] - posZ[iPrev * stride + j];
            // Tangent along circumference (u)
            const tux = posX[i * stride + jNext] - posX[i * stride + jPrev];
            const tuy = posY[i * stride + jNext] - posY[i * stride + jPrev];
            const tuz = posZ[i * stride + jNext] - posZ[i * stride + jPrev];
            // Outward normal = Tv x Tu (Wait: let's verify sign: at theta=0, x=r, z=0: Tv=(0,+1,0), Tu=(0,0,+1) => Tv x Tu = (+1, 0, 0) = outward +X! Exact!)
            nx = tvy * tuz - tvz * tuy;
            ny = tvz * tux - tvx * tuz;
            nz = tvx * tuy - tvy * tux;
            const nLen = Math.hypot(nx, ny, nz) || 1;
            nx /= nLen; ny /= nLen; nz /= nLen;
          }
          vList.push(posX[idx], posY[idx], posZ[idx], nx, ny, nz, j / S, pt.v, pt.isInner, pt.depth, pt.foot);
        }
      }

      for (let i = 0; i < P - 1; i++) {
        for (let j = 0; j < S; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + j + 1;
          const d = i * stride + j + 1;
          iList.push(a, b, c, a, c, d);
        }
      }

      // === Multi-Part Ceramic Attachments merged into unified 3D mesh ===
      this._appendAttachments(vList, iList, yOff, includeLid);

      const vertices = new Float32Array(vList);
      const indices = new Uint32Array(iList);
      return { vertices, indices, indexCount: indices.length };
    }

    // Separate movable 3D Teapot Lid Mesh (for Tea Room interactive lid lift / slip physics!)
    buildLidMeshData() {
      const vList = [], iList = [];
      const H = this.height;
      const yOff = this.getBaseYOffset();
      const pp = this.partParams || DEFAULT_PART_PARAMS;
      const tg = this.getTeapotGeometry();
      const lidR = tg.lidR;
      const lipD = clamp(pp.lidLipDepth ?? 0.045, 0.01, 0.14);
      const kh = clamp(pp.knobHeight ?? 0.14, 0.05, 0.28);
      const lidProf = [
        { r: 0.0, y: yOff + H - lipD, v: 0.95 },
        { r: lidR * 0.84, y: yOff + H - lipD, v: 0.95 },
        { r: lidR * 0.86, y: yOff + H - 0.005, v: 0.96 },
        { r: lidR * 1.02, y: yOff + H + 0.028, v: 0.97 },
        { r: lidR * 0.74, y: yOff + H + 0.10, v: 0.97 },
        { r: lidR * 0.34, y: yOff + H + 0.145, v: 0.98 },
        { r: 0.042, y: yOff + H + 0.155, v: 0.98 },
        { r: 0.082, y: yOff + H + 0.155 + kh * 0.48, v: 0.99 },
        { r: 0.050, y: yOff + H + 0.155 + kh * 0.82, v: 0.99 },
        { r: 0.0, y: yOff + H + 0.155 + kh, v: 0.99 },
      ];
      appendMiniLathe(vList, iList, lidProf, 36);
      const vertices = new Float32Array(vList);
      const indices = new Uint32Array(iList);
      return { vertices, indices, indexCount: indices.length };
    }

    _appendAttachments(vList, iList, yOff, includeLid = true) {
      const H = this.height;
      const att = this.attachment;
      const pp = this.partParams || DEFAULT_PART_PARAMS;
      if (att === 'none') return;

      if (att === 'teapot') {
        const tg = this.getTeapotGeometry();
        // 1. TRUE HOLLOW DOUBLE-WALLED POURING SPOUT (Open channel into interior cavity!)
        const spPts = [], spOuter = [], spInner = [];
        const steps = 18;
        const baseOutR = Math.max(tg.boreR + 0.042, 0.135);
        const tipOutR = tg.boreR + 0.022;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          spPts.push(evalCubicBezier(tg.p0, tg.p1, tg.p2, tg.p3, t));
          spOuter.push(lerp(baseOutR, tipOutR, Math.pow(t, 0.72)));
          spInner.push(lerp(Math.max(tg.boreR * 1.45, 0.068), tg.boreR, Math.pow(t, 0.72)));
        }
        appendHollowTube(vList, iList, spPts, spOuter, spInner, 16, [0.02, 0.55]);

        // 2. Parametric Arched C-Curve Ergonomic Handle on -X side (supports floating fault test!)
        const rHTop = this.sampleRadius(0.76);
        const rHBot = this.sampleRadius(0.28);
        const gap = Math.max(0, pp.handleAttachOffset || 0);
        const reach = clamp(pp.handleReach ?? 0.62, 0.32, 1.20);
        const thick = clamp(pp.handleThick ?? 0.056, 0.030, 0.095);
        const h0 = [-(rHTop * 0.90 + gap), yOff + H * 0.76, 0];
        const h1 = [-(rHTop + reach + gap), yOff + H * 0.84, 0];
        const h2 = [-(Math.max(rHTop, rHBot) + reach * 1.04 + gap), yOff + H * 0.38, 0];
        const h3 = [-(rHBot * 0.88 + gap), yOff + H * 0.28, 0];
        const hdPts = [], hdRad = [];
        for (let i = 0; i <= 20; i++) {
          const t = i / 20;
          hdPts.push(evalCubicBezier(h0, h1, h2, h3, t));
          hdRad.push(thick + 0.015 * Math.sin(t * Math.PI));
        }
        appendSweptTube(vList, iList, hdPts, hdRad, 14, true, [0.52, 0.55], 0.0);

        // 3. Fitted Parametric Domed Lid & Lotus-Bud Finial (omitted when Tea Room animates lid separately)
        if (includeLid) {
          const lidMesh = this.buildLidMeshData();
          const vBase = vList.length / 11;
          for (let i = 0; i < lidMesh.vertices.length; i++) vList.push(lidMesh.vertices[i]);
          for (let i = 0; i < lidMesh.indices.length; i++) iList.push(lidMesh.indices[i] + vBase);
        }
      } else if (att === 'guan_ears') {
        // Song Guan-ware Symmetric Tubular Twin Neck Lugs (贯耳) at +X and -X
        const vLo = 0.64, vHi = 0.88;
        const rNeck = Math.max(this.sampleRadius(0.76), this.sampleRadius(0.84));
        const earOffset = rNeck + 0.125;
        for (const side of [-1, 1]) {
          const pts = [];
          const rads = [];
          for (let i = 0; i <= 10; i++) {
            const t = i / 10;
            pts.push([side * earOffset, yOff + H * lerp(vLo, vHi, t), 0]);
            rads.push(0.082 + 0.012 * Math.cos(t * Math.PI * 2));
          }
          appendSweptTube(vList, iList, pts, rads, 14, true, [side > 0 ? 0.02 : 0.52, 0.78], 0.0);
          // Connecting clay strut bridge into the neck
          const strutPts = [
            [side * (rNeck * 0.82), yOff + H * 0.76, 0],
            [side * earOffset, yOff + H * 0.76, 0],
          ];
          appendSweptTube(vList, iList, strutPts, [0.068, 0.068], 10, true, [0.02, 0.76], 0.0);
        }
      } else if (att === 'beast_ears') {
        // Archaic Symmetric Twin S-Scroll Handles (双耳)
        for (const side of [-1, 1]) {
          const rTop = this.sampleRadius(0.80);
          const rBot = this.sampleRadius(0.50);
          const p0 = [side * rTop * 0.90, yOff + H * 0.80, 0];
          const p1 = [side * (rTop + 0.38), yOff + H * 0.88, 0];
          const p2 = [side * (Math.max(rTop, rBot) + 0.40), yOff + H * 0.58, 0];
          const p3 = [side * rBot * 0.90, yOff + H * 0.50, 0];
          const pts = [], rads = [];
          for (let i = 0; i <= 16; i++) {
            const t = i / 16;
            pts.push(evalCubicBezier(p0, p1, p2, p3, t));
            rads.push(0.052 + 0.022 * Math.exp(-Math.pow((t - 0.25) / 0.16, 2)));
          }
          appendSweptTube(vList, iList, pts, rads, 12, true, [side > 0 ? 0.02 : 0.52, 0.65], 0.0);
        }
      } else if (att === 'tripod') {
        // Three Graceful Tapered Cabriole Censer Legs (三足) lifting body by yOff = 0.34
        const rFoot = Math.max(0.32, this.sampleRadius(0.14) * 0.72);
        for (let k = 0; k < 3; k++) {
          const ang = (k / 3) * Math.PI * 2 + Math.PI / 6;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const l0 = [ca * rFoot, yOff + 0.14, sa * rFoot];
          const l1 = [ca * (rFoot + 0.12), yOff * 0.65, sa * (rFoot + 0.12)];
          const l2 = [ca * (rFoot + 0.18), yOff * 0.25, sa * (rFoot + 0.18)];
          const l3 = [ca * (rFoot + 0.14), 0.0, sa * (rFoot + 0.14)];
          const pts = [], rads = [];
          for (let i = 0; i <= 12; i++) {
            const t = i / 12;
            pts.push(evalCubicBezier(l0, l1, l2, l3, t));
            rads.push(lerp(0.115, 0.058, Math.pow(t, 0.85)));
          }
          appendSweptTube(vList, iList, pts, rads, 12, true, [k / 3, 0.10], 0.0);
        }
        // Twin Upright Censer Rim Ears (冲天立耳) on +X and -X rim
        const rimR = Math.max(0.30, this.radii[this.n - 1] - 0.04);
        for (const side of [-1, 1]) {
          const e0 = [side * rimR, yOff + H - 0.03, -0.14];
          const e1 = [side * (rimR + 0.06), yOff + H + 0.36, -0.12];
          const e2 = [side * (rimR + 0.06), yOff + H + 0.36, 0.12];
          const e3 = [side * rimR, yOff + H - 0.03, 0.14];
          const pts = [], rads = [];
          for (let i = 0; i <= 14; i++) {
            pts.push(evalCubicBezier(e0, e1, e2, e3, i / 14));
            rads.push(0.046);
          }
          appendSweptTube(vList, iList, pts, rads, 10, true, [side > 0 ? 0.02 : 0.52, 0.94], 0.0);
        }
      }
    }

    exportOBJ(title = 'Celadon_Vessel') {
      const { vertices, indices } = this.buildMeshData();
      const sp = this.getSpecsCm();
      const lines = [
        `# 天工瓷坊 Celadon Atelier v4.0 — 3D Ceramic Export`,
        `# Name: ${title} | Attachment: ${this.attachment}`,
        `# Height: ${sp.heightCm.toFixed(1)} cm | Max Diameter: ${sp.maxDiaCm.toFixed(1)} cm | Min Wall: ${sp.minWallMm.toFixed(1)} mm`,
        `o CeramicVessel`,
      ];
      const count = vertices.length / 11;
      for (let i = 0; i < count; i++) {
        const o = i * 11;
        // Exact SI meters (1 world unit = 10 cm = 0.10 m)
        lines.push(`v ${(vertices[o] * WORLD_TO_METERS).toFixed(5)} ${(vertices[o + 1] * WORLD_TO_METERS).toFixed(5)} ${(vertices[o + 2] * WORLD_TO_METERS).toFixed(5)}`);
      }
      for (let i = 0; i < count; i++) {
        const o = i * 11;
        lines.push(`vt ${vertices[o + 6].toFixed(5)} ${vertices[o + 7].toFixed(5)}`);
      }
      for (let i = 0; i < count; i++) {
        const o = i * 11;
        lines.push(`vn ${vertices[o + 3].toFixed(5)} ${vertices[o + 4].toFixed(5)} ${vertices[o + 5].toFixed(5)}`);
      }
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i] + 1, b = indices[i + 1] + 1, c = indices[i + 2] + 1;
        lines.push(`f ${a}/${a}/${a} ${b}/${b}/${b} ${c}/${c}/${c}`);
      }
      return lines.join('\n');
    }

    // === v5.0 P0 FIX #2: Exact SI Metric glTF 2.0 (.GLB) Exporter (1 world unit = 0.10 m => 27.8cm = 0.278m!) ===
    exportGLB(title, bakedPngUint8, pbr = {}) {
      const { vertices, indices } = this.buildMeshData();
      const vCount = vertices.length / 11;
      const positions = new Float32Array(vCount * 3);
      const normals = new Float32Array(vCount * 3);
      const uvs = new Float32Array(vCount * 2);

      let minX = 1e9, minY = 1e9, minZ = 1e9, maxX = -1e9, maxY = -1e9, maxZ = -1e9;
      for (let i = 0; i < vCount; i++) {
        const o = i * 11;
        // Convert world units (1 unit = 10 cm) to exact glTF 2.0 meters!
        const x = vertices[o] * WORLD_TO_METERS;
        const y = vertices[o + 1] * WORLD_TO_METERS;
        const z = vertices[o + 2] * WORLD_TO_METERS;
        positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
        if (x < minX) minX = x; if (y < minY) minY = y; if (z < minZ) minZ = z;
        if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (z > maxZ) maxZ = z;
        normals[i * 3] = vertices[o + 3]; normals[i * 3 + 1] = vertices[o + 4]; normals[i * 3 + 2] = vertices[o + 5];
        uvs[i * 2] = vertices[o + 6];
        uvs[i * 2 + 1] = 1.0 - vertices[o + 7];
      }

      const align4 = (n) => (n + 3) & ~3;
      const posBytes = new Uint8Array(positions.buffer);
      const normBytes = new Uint8Array(normals.buffer);
      const uvBytes = new Uint8Array(uvs.buffer);
      const idxBytes = new Uint8Array(indices.buffer);
      const imgBytes = bakedPngUint8 || null;

      let offset = 0;
      const views = [];
      const addView = (bytes, target) => {
        const viewIdx = views.length;
        const off = offset;
        views.push({ buffer: 0, byteOffset: off, byteLength: bytes.byteLength, ...(target ? { target } : {}) });
        offset = align4(offset + bytes.byteLength);
        return { viewIdx, off };
      };

      const vPos = addView(posBytes, 34962);
      const vNorm = addView(normBytes, 34962);
      const vUv = addView(uvBytes, 34962);
      const vIdx = addView(idxBytes, 34963);
      const vImg = imgBytes ? addView(imgBytes, 0) : null;

      const binLen = offset;
      const binBuf = new Uint8Array(binLen);
      binBuf.set(posBytes, vPos.off);
      binBuf.set(normBytes, vNorm.off);
      binBuf.set(uvBytes, vUv.off);
      binBuf.set(idxBytes, vIdx.off);
      if (imgBytes && vImg) binBuf.set(imgBytes, vImg.off);

      const gltf = {
        asset: { version: '2.0', generator: 'Celadon Atelier v4.0' },
        scene: 0,
        scenes: [{ name: title || 'CeladonVessel', nodes: [0] }],
        nodes: [{ name: title || 'CeramicVessel', mesh: 0 }],
        meshes: [{
          name: title || 'CeramicVessel',
          primitives: [{
            attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 },
            indices: 3,
            material: 0,
          }],
        }],
        materials: [{
          name: 'PorcelainGlaze',
          doubleSided: true,
          pbrMetallicRoughness: {
            baseColorFactor: [1, 1, 1, 1],
            metallicFactor: pbr.metallic ?? 0.08,
            roughnessFactor: pbr.roughness ?? 0.16,
            ...(vImg ? { baseColorTexture: { index: 0 } } : {}),
          },
        }],
        buffers: [{ byteLength: binLen }],
        bufferViews: views,
        accessors: [
          { bufferView: vPos.viewIdx, componentType: 5126, count: vCount, type: 'VEC3', min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
          { bufferView: vNorm.viewIdx, componentType: 5126, count: vCount, type: 'VEC3' },
          { bufferView: vUv.viewIdx, componentType: 5126, count: vCount, type: 'VEC2' },
          { bufferView: vIdx.viewIdx, componentType: 5125, count: indices.length, type: 'SCALAR' },
        ],
      };

      if (vImg) {
        gltf.textures = [{ sampler: 0, source: 0 }];
        gltf.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 33071 }];
        gltf.images = [{ bufferView: vImg.viewIdx, mimeType: 'image/png' }];
      }

      const jsonStr = JSON.stringify(gltf);
      const jsonEnc = new TextEncoder().encode(jsonStr);
      const jsonPadLen = align4(jsonEnc.byteLength);
      const totalLen = 12 + 8 + jsonPadLen + 8 + binLen;

      const out = new ArrayBuffer(totalLen);
      const dv = new DataView(out);
      const u8 = new Uint8Array(out);

      // GLB 12-byte Header
      dv.setUint32(0, 0x46546C67, true); // 'glTF'
      dv.setUint32(4, 2, true);
      dv.setUint32(8, totalLen, true);

      // Chunk 0: JSON
      dv.setUint32(12, jsonPadLen, true);
      dv.setUint32(16, 0x4E4F534A, true); // 'JSON'
      u8.set(jsonEnc, 20);
      for (let i = jsonEnc.byteLength; i < jsonPadLen; i++) u8[20 + i] = 0x20;

      // Chunk 1: BIN
      const binChunkOff = 20 + jsonPadLen;
      dv.setUint32(binChunkOff, binLen, true);
      dv.setUint32(binChunkOff + 4, 0x004E4942, true); // 'BIN\0'
      u8.set(binBuf, binChunkOff + 8);

      return new Blob([out], { type: 'model/gltf-binary' });
    }
  }

  function buildGhostMesh(presetKey, sherdBands = null, yOffset = 0.0) {
    const p = PRESETS[presetKey] || PRESETS.yuhuchun;
    const n = 56, S = 56;
    const vertices = new Float32Array(n * (S + 1) * 6);
    const rs = new Float32Array(n), ys = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      rs[i] = p.fn(t) + 0.009;
      ys[i] = yOffset + t * p.height;
    }
    let vi = 0, stride = S + 1;
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      const dr = rs[i1] - rs[i0], dy = ys[i1] - ys[i0], len = Math.hypot(dr, dy) || 1;
      const nr = dy / len, ny = -dr / len;
      for (let j = 0; j <= S; j++) {
        const th = (j / S) * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
        vertices[vi++] = rs[i] * ct; vertices[vi++] = ys[i]; vertices[vi++] = rs[i] * st;
        vertices[vi++] = nr * ct; vertices[vi++] = ny; vertices[vi++] = nr * st;
      }
    }
    const indList = [];
    for (let i = 0; i < n - 1; i++) {
      const tMid = (i + 0.5) / (n - 1);
      for (let j = 0; j < S; j++) {
        if (Array.isArray(sherdBands) && sherdBands.length) {
          // Organic notched archaeological sherd edge
          const u = j / S;
          const jag = 0.032 * Math.sin(u * Math.PI * 6 + 0.7) + 0.018 * Math.cos(u * Math.PI * 14);
          let inside = false;
          for (const [b0, b1] of sherdBands) {
            if (tMid >= b0 - jag && tMid <= b1 + jag) { inside = true; break; }
          }
          // Also leave an angular broken gap on one side of upper sherd for genuine fragment feel!
          if (tMid > 0.5 && u > 0.56 && u < 0.88) inside = false;
          if (!inside) continue;
        }
        const a = i * stride + j, b = (i + 1) * stride + j, c = (i + 1) * stride + j + 1, d = i * stride + j + 1;
        indList.push(a, b, c, a, c, d);
      }
    }
    const indices = new Uint32Array(indList);
    return { vertices, indices, indexCount: indices.length };
  }

  function buildStageMesh() {
    const prof = [
      { r: 0.0, y: 0.0, mat: 0.0 },
      { r: 1.56, y: 0.0, mat: 0.0 },
      { r: 1.62, y: -0.025, mat: 1.0 },
      { r: 1.64, y: -0.14, mat: 1.0 },
      { r: 1.56, y: -0.18, mat: 2.0 },
      { r: 1.44, y: -0.22, mat: 2.0 },
      { r: 1.48, y: -0.68, mat: 2.0 },
      { r: 1.72, y: -0.74, mat: 1.0 },
      { r: 1.72, y: -0.90, mat: 2.0 },
    ];
    const P = prof.length, S = 72;
    const vertices = new Float32Array(P * (S + 1) * 9);
    const indices = new Uint32Array((P - 1) * S * 6);
    let vi = 0, ii = 0, stride = S + 1;
    for (let i = 0; i < P; i++) {
      const prev = prof[Math.max(0, i - 1)], next = prof[Math.min(P - 1, i + 1)];
      const dr = next.r - prev.r, dy = next.y - prev.y, len = Math.hypot(dr, dy) || 1;
      const nr = i <= 1 ? 0 : -dy / len;
      const ny = i <= 1 ? 1 : dr / len;
      for (let j = 0; j <= S; j++) {
        const th = (j / S) * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
        vertices[vi++] = prof[i].r * ct; vertices[vi++] = prof[i].y; vertices[vi++] = prof[i].r * st;
        vertices[vi++] = nr * ct; vertices[vi++] = ny; vertices[vi++] = nr * st;
        vertices[vi++] = prof[i].r; vertices[vi++] = th; vertices[vi++] = prof[i].mat;
      }
    }
    for (let i = 0; i < P - 1; i++) {
      for (let j = 0; j < S; j++) {
        const a = i * stride + j, b = (i + 1) * stride + j, c = (i + 1) * stride + j + 1, d = i * stride + j + 1;
        indices[ii++] = a; indices[ii++] = c; indices[ii++] = b;
        indices[ii++] = a; indices[ii++] = d; indices[ii++] = c;
      }
    }
    return { vertices, indices, indexCount: indices.length, topIndexCount: S * 6 };
  }

  function buildShowroomPlinthMesh() {
    const verts = [];
    const inds = [];
    function addBox(hx, hy0, hy1, hz, topMat, sideMat) {
      const faces = [
        { n: [0, 1, 0], mat: topMat, pts: [[-hx, hy1, hz], [hx, hy1, hz], [hx, hy1, -hz], [-hx, hy1, -hz]] },
        { n: [0, 0, 1], mat: sideMat, pts: [[-hx, hy0, hz], [hx, hy0, hz], [hx, hy1, hz], [-hx, hy1, hz]] },
        { n: [0, 0, -1], mat: sideMat, pts: [[hx, hy0, -hz], [-hx, hy0, -hz], [-hx, hy1, -hz], [hx, hy1, -hz]] },
        { n: [1, 0, 0], mat: sideMat, pts: [[hx, hy0, hz], [hx, hy0, -hz], [hx, hy1, -hz], [hx, hy1, hz]] },
        { n: [-1, 0, 0], mat: sideMat, pts: [[-hx, hy0, -hz], [-hx, hy0, hz], [-hx, hy1, hz], [-hx, hy1, -hz]] },
      ];
      for (const f of faces) {
        const base = verts.length / 9;
        for (const p of f.pts) {
          verts.push(p[0], p[1], p[2], f.n[0], f.n[1], f.n[2], Math.hypot(p[0], p[2]), Math.atan2(p[2], p[0]), f.mat);
        }
        inds.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    addBox(5.95, -0.04, 0.0, 1.48, 0.0, 1.0);
    addBox(6.02, -0.14, -0.04, 1.54, 1.0, 1.0);
    addBox(5.82, -0.92, -0.14, 1.34, 2.0, 2.0);
    return { vertices: new Float32Array(verts), indices: new Uint32Array(inds), indexCount: inds.length, topIndexCount: 6 };
  }

  return {
    WORLD_TO_METERS,
    DEFAULT_PART_PARAMS,
    PRESETS,
    ATTACHMENTS,
    COMMISSIONS,
    LOST_ARCHIVES,
    COMPENDIUM_TRAITS,
    CRAFTSMAN_RANKS,
    getCraftsmanRank,
    generateDailyCommission,
    VesselModel,
    buildGhostMesh,
    buildStageMesh,
    buildShowroomPlinthMesh,
  };
})();
