const STORAGE_KEY = "meunavegador:history";

export function createHistoryStorage(storageKey = STORAGE_KEY) {
  function load() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        return [];
      }

      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function save(entries) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(entries));
    } catch {
      // Ignore local storage failures for now.
    }
  }

  return {
    load,
    save
  };
}
