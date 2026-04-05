const STORAGE_KEY = "meunavegador:settings";

export function createSettingsStorage(storageKey = STORAGE_KEY) {
  function load() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        return {};
      }

      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function save(settings) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings));
    } catch {
      // Ignore local storage issues for now.
    }
  }

  return {
    load,
    save
  };
}
