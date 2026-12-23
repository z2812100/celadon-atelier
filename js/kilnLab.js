// 「窑火实验室」 — Same-Clay 4-Way Comparative Firing & Reproducible Private Recipe Manager v5.0
// Runs deterministic simulations on 4 copies of the exact same unfired clay vessel side-by-side!
window.CA = window.CA || {};

CA.KilnLab = (() => {
  const DEFAULT_GROUPS = [
    { key: 'A', label: '样本 A · 低温还原缓冷', targetTemp: 1240, atmosphere: 'reduction', cooling: 'slow',   glazeThickness: 0.85, seed: 0.42100 },
    { key: 'B', label: '样本 B · 正烧还原缓冷', targetTemp: 1280, atmosphere: 'reduction', cooling: 'slow',   glazeThickness: 0.85, seed: 0.42100 },
    { key: 'C', label: '样本 C · 正烧氧化急冷', targetTemp: 1280, atmosphere: 'oxidation', cooling: 'quench', glazeThickness: 0.85, seed: 0.42100 },
    { key: 'D', label: '样本 D · 极温还原急冷', targetTemp: 1330, atmosphere: 'reduction', cooling: 'quench', glazeThickness: 1.10, seed: 0.42100 },
  ];

  class KilnLabManager {
    constructor() {
      this.active = false;
      this.groups = DEFAULT_GROUPS.map((g) => ({ ...g }));
      this.results = [];
      this.selectedIdx = 1; // Default focus on Sample B
    }

    resetDefaults(baseThickness = 0.85) {
      this.groups = DEFAULT_GROUPS.map((g, i) => ({
        ...g,
        glazeThickness: i === 3 ? Math.min(1.35, Number((baseThickness + 0.25).toFixed(2))) : baseThickness,
      }));
      this.results = [];
    }

    updateGroup(idx, patch) {
      if (!this.groups[idx]) return;
      Object.assign(this.groups[idx], patch);
    }

    runComparativeBatch({ vessel, glazeKey, hasGold = false }) {
      const minWallMm = vessel.getSpecsCm().minWallMm;
      this.results = this.groups.map((g) => {
        const res = CA.KilnCurve.simulateDeterministic({
          fireId: `lab_${g.key}_${Date.now()}`,
          targetTemp: Number(g.targetTemp),
          atmosphere: g.atmosphere,
          cooling: g.cooling,
          glazeKey: glazeKey === 'none' ? 'celadon' : glazeKey,
          glazeThickness: Number(g.glazeThickness),
          minWallMm,
          hasGold,
          manualFire: false,
          seed: Number(g.seed),
        });
        return { group: { ...g }, result: res };
      });
      return this.results;
    }
  }

  return { DEFAULT_GROUPS, KilnLabManager };
})();
