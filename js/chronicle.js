// 「百年窑记」 — 800-Year Procedural Ceramic Life, Interactive Era Decisions & Shader Patina Evolution v5.0
// All historical timelines are explicitly marked as procedural fictional simulations!
window.CA = window.CA || {};

CA.Chronicle = (() => {
  const { clamp, smoothstep } = CA.Math;

  function seededRand(seed) {
    let s = Math.floor(Math.abs(seed || 0.618) * 2147483647) % 2147483647;
    if (s <= 0) s = 445566;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  const MILESTONES = [
    {
      year: 1, era: '初出窑门',
      choiceKey: 'usage',
      prompt: '此器初成，当如何安放？',
      options: [
        { id: 'daily_tea', label: '供入茶席日用（茶韵渐生、温润包浆）' },
        { id: 'imperial_vault', label: '收入秘阁供赏（久保新釉镜光）' },
      ],
    },
    { year: 15, era: '茶烟入骨', choiceKey: null },
    {
      year: 65, era: '沧海易主',
      choiceKey: 'care',
      prompt: '历经两代藏家，釉面初见岁痕，如何处置？',
      options: [
        { id: 'keep_patina', label: '保留岁月自然包浆与开片茶沁' },
        { id: 'gentle_polish', label: '素绢拭釉轻度保养（减缓失光）' },
      ],
    },
    {
      year: 146, era: '劫火微损',
      choiceKey: 'damageAct',
      prompt: '迁藏途中不慎震损微裂，后世藏家当如何待之？',
      options: [
        { id: 'gold_kintsugi', label: '施以 24K 金缮护脉，化残为传世孤品' },
        { id: 'raw_lacquer', label: '以生漆素缮固胎，存朴拙侘寂本色' },
        { id: 'leave_cracked', label: '封存原貌裂痕，留待后世考古复原' },
      ],
    },
    { year: 360, era: '战乱窖藏', choiceKey: null },
    { year: 800, era: '破土重光', choiceKey: null },
  ];

  class ChronicleEngine {
    constructor() {
      this.active = false;
      this.seed = 0.618;
      this.year = 1;
      this.vesselTitle = '天青雅瓷';
      this.glazeName = '汝窑天青';
      this.minWallMm = 6.5;
      this.crackleBase = 0.35;
      this.choices = {
        usage: 'daily_tea',
        care: 'keep_patina',
        damageAct: 'gold_kintsugi',
      };
      this.ownersCount = 7;
      this.movesCount = 3;
      this.damageYear = 146;
      this.excavatedYear = 800;
    }

    init({ vesselTitle, glazeName, minWallMm = 6.5, crackleBase = 0.3, seed = null }) {
      this.seed = Number.isFinite(seed) ? Number(seed.toFixed(5)) : Number((0.15 + Math.random() * 0.78).toFixed(5));
      const rng = seededRand(this.seed);
      this.active = true;
      this.year = 1;
      this.vesselTitle = vesselTitle || '天青雅瓷';
      this.glazeName = glazeName || '名窑釉';
      this.minWallMm = minWallMm;
      this.crackleBase = crackleBase;
      this.choices = { usage: 'daily_tea', care: 'keep_patina', damageAct: 'gold_kintsugi' };
      this.ownersCount = 5 + Math.floor(rng() * 6);
      this.movesCount = 2 + Math.floor(rng() * 4);
      this.damageYear = 118 + Math.floor(rng() * 58);
      return this.evaluateAtYear(this.year);
    }

    setYear(y) {
      this.year = clamp(Math.round(y), 1, 800);
      return this.evaluateAtYear(this.year);
    }

    setChoice(key, val) {
      if (key in this.choices) this.choices[key] = val;
      return this.evaluateAtYear(this.year);
    }

    evaluateAtYear(y = this.year) {
      const isDaily = this.choices.usage === 'daily_tea';
      const keepPatina = this.choices.care === 'keep_patina';
      const thinFactor = clamp(6.5 / Math.max(3.5, this.minWallMm), 0.85, 1.35);

      // Continuous real-time 3D shader patina curve over 800 virtual years!
      const teaStain = clamp(
        smoothstep(3, 140, y) * (isDaily ? 0.78 : 0.24) * (keepPatina ? 1.0 : 0.62),
        0, 0.92
      );
      const glossWear = clamp(
        smoothstep(12, 420, y) * (isDaily ? 0.56 : 0.28) * (keepPatina ? 1.0 : 0.65) +
        smoothstep(340, 760, y) * 0.22,
        0, 0.78
      );
      const crackleStain = clamp(
        smoothstep(8, 180, y) * (0.35 + this.crackleBase * 0.45) * (isDaily ? 1.15 : 0.68),
        0, 0.95
      );
      const earthPatina = clamp(
        smoothstep(320, 740, y) * 0.68 * (keepPatina ? 1.0 : 0.75),
        0, 0.82
      );

      const hasHistoricalCrack = y >= this.damageYear;
      const repairMode = !hasHistoricalCrack ? 'none' : this.choices.damageAct;
      const retentionPct = y < this.damageYear ? 100
        : Math.round(clamp(96 - smoothstep(this.damageYear, 800, y) * (4.5 * thinFactor) - (repairMode === 'leave_cracked' ? 5 : 0), 82, 98));

      let activeEra = MILESTONES[0];
      for (const m of MILESTONES) if (y >= m.year) activeEra = m;

      const events = [
        `第 1 年：初烧成器，施「${this.glazeName}」，${isDaily ? '入文人茶席日用，日受茶烟滋养' : '深藏秘阁锦匣，釉面如镜'}。`,
      ];
      if (y >= 15) {
        events.push(`第 15 年：${isDaily ? '经十余载茶汤浸润，开片渐生金丝茶沁，口沿温润生光。' : '传世渐稳，釉下初始开片沉静舒展。'}`);
      }
      if (y >= 65) {
        events.push(`第 65 年：沧海易主，${keepPatina ? '藏家珍视自然包浆，原貌留存岁痕。' : '藏家以素绢定期拭护，釉光依旧清朗。'}`);
      }
      if (y >= this.damageYear) {
        const actText = repairMode === 'gold_kintsugi'
          ? '巧匠以大漆敷 24K 赤金修缮，残缺化作传世金脉。'
          : repairMode === 'raw_lacquer'
          ? '以素生漆固缝存真，独见古朴侘寂之韵。'
          : '未作补缀，原样封存裂脉以待后世考古研究。';
        events.push(`第 ${this.damageYear} 年：迁藏途中意外震裂，${actText}`);
      }
      if (y >= 360) {
        events.push('第 360 年：避乱入土窖藏数百年，胎足渐染温润土沁，高光转为博物馆级「酥光 / 蛤蜊光」。');
      }
      if (y >= 800) {
        events.push(`第 800 年：现代考古破土重光并重新鉴定。历经 ${this.ownersCount} 代藏主、${this.movesCount} 次迁藏，原始胎体留存率 ${retentionPct}%。`);
      }

      const biography =
        `《${this.vesselTitle}》（虚构百年推演档案）\n` +
        `初烧于第一年春，${this.glazeName}莹润。历经 ${this.ownersCount} 代藏主、${this.movesCount} 次迁藏。` +
        (y >= this.damageYear ? `于第 ${this.damageYear} 年微损${repairMode === 'gold_kintsugi' ? '并施 24K 金缮' : repairMode === 'raw_lacquer' ? '并以素漆固胎' : '而保留原貌'}。` : '') +
        `推演至第 ${y} 年，原始胎体留存率 ${retentionPct}%。`;

      return {
        year: y,
        era: activeEra.era,
        patina: { teaStain, glossWear, crackleStain, earthPatina },
        hasHistoricalCrack,
        repairMode,
        retentionPct,
        ownersCount: this.ownersCount,
        movesCount: this.movesCount,
        damageYear: this.damageYear,
        events,
        biography,
        disclaimer: '注：以上历史演变与年表均为程序化虚构推演，用以表现陶瓷随时间流转的材质之美。',
      };
    }

    exportState() {
      if (!this.active) return null;
      return {
        active: true,
        seed: this.seed,
        year: this.year,
        vesselTitle: this.vesselTitle,
        glazeName: this.glazeName,
        minWallMm: this.minWallMm,
        crackleBase: this.crackleBase,
        choices: { ...this.choices },
        ownersCount: this.ownersCount,
        movesCount: this.movesCount,
        damageYear: this.damageYear,
      };
    }

    importState(data) {
      if (!data || !data.active) {
        this.active = false;
        this.year = 1;
        return null;
      }
      this.active = true;
      this.seed = data.seed ?? 0.618;
      this.year = clamp(data.year ?? 1, 1, 800);
      this.vesselTitle = data.vesselTitle || '传世雅瓷';
      this.glazeName = data.glazeName || '名窑釉';
      this.minWallMm = data.minWallMm ?? 6.5;
      this.crackleBase = data.crackleBase ?? 0.3;
      this.choices = { usage: 'daily_tea', care: 'keep_patina', damageAct: 'gold_kintsugi', ...(data.choices || {}) };
      this.ownersCount = data.ownersCount ?? 7;
      this.movesCount = data.movesCount ?? 3;
      this.damageYear = data.damageYear ?? 146;
      return this.evaluateAtYear(this.year);
    }
  }

  return { MILESTONES, ChronicleEngine };
})();
