const STORAGE_KEY = "meunavegador:downloads";

export function createDownloadsStorage(storageKey = STORAGE_KEY) {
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

  function save(items) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Ignore persistence failures for now.
    }
  }

  return {
    load,
    save
  };
}
