// IndexedDB Full 3D Ceramic Project Persistence v5.0 — Parametric Parts, Full 800-Year Chronicle,
// Deterministic Kiln Recipes, Archaeological Sherd Reports, Custom Museum Exhibition Metadata & Anti-Duplicate XP Ledger
window.CA = window.CA || {};

CA.Storage = (() => {
  const DB_NAME = 'celadon_atelier_db_v2';
  const STORE = 'vessels';
  let dbPromise = null;
  let memoryFallback = [];

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') return resolve(null);
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(STORE)) {
            db.createObjectStore(STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function listAll() {
    const db = await openDB();
    if (!db) return [...memoryFallback];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => {
          const arr = (req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(arr);
        };
        req.onerror = () => resolve([...memoryFallback]);
      } catch {
        resolve([...memoryFallback]);
      }
    });
  }

  async function saveItem(item) {
    const record = {
      ...item,
      id: item.id || `ca_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: item.createdAt || Date.now(),
    };
    const db = await openDB();
    if (!db) {
      const idx = memoryFallback.findIndex((x) => x.id === record.id);
      if (idx >= 0) memoryFallback[idx] = record;
      else memoryFallback.unshift(record);
      return record;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(record);
        tx.oncomplete = () => resolve(record);
        tx.onerror = () => { memoryFallback.unshift(record); resolve(record); };
      } catch {
        memoryFallback.unshift(record);
        resolve(record);
      }
    });
  }

  async function deleteItem(id) {
    memoryFallback = memoryFallback.filter((x) => x.id !== id);
    const db = await openDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const PROFILE_KEY = 'celadon_atelier_profile_v5';
  const LEGACY_KEYS = ['celadon_atelier_profile_v4', 'celadon_atelier_profile_v3'];

  function defaultProfile() {
    return {
      xp: 0,
      clearedMissions: [],
      clearedArchives: [],
      unlockedTraits: [],
      dailyClearedDates: [],
      rewardedFireIds: [],
      savedRecipes: [],
      exhibitionMeta: {
        title: '天工瓷坊 · 私人三维瓷博馆',
        curator: '天工瓷坊',
        preface: '泥胎经火成玉，岁月赋予包浆。本馆收录所有亲手拉坯、绘彩、烧制、金缮与历经百年的传世器物。',
      },
      customSeal: '天工瓷坊',
      totalFired: 0,
      museumLight: 'museum',
    };
  }

  function loadProfile() {
    try {
      let raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) {
        for (const k of LEGACY_KEYS) {
          raw = localStorage.getItem(k);
          if (raw) break;
        }
      }
      if (!raw) return defaultProfile();
      const parsed = JSON.parse(raw);
      return {
        ...defaultProfile(),
        ...parsed,
        exhibitionMeta: { ...defaultProfile().exhibitionMeta, ...(parsed.exhibitionMeta || {}) },
      };
    } catch {
      return defaultProfile();
    }
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage restrictions
    }
  }

  return { listAll, saveItem, deleteItem, loadProfile, saveProfile };
})();
