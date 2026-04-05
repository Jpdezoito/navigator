const STORAGE_KEY = "meunavegador:autocomplete-history";

export function createAddressAutocompleteStorage(storageKey = STORAGE_KEY) {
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
      // Ignore storage failures.
    }
  }

  return {
    load,
    save
  };
}
