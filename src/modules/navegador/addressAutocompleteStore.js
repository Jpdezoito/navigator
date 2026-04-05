import { createAddressAutocompleteStorage } from "./addressAutocompleteStorage.js";

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function isValidUrl(value) {
  return /^https?:\/\//i.test(String(value || "")) || /^about:/i.test(String(value || ""));
}

function toAutocompleteEntry(entry) {
  return {
    url: String(entry.url || "").trim(),
    title: String(entry.title || entry.url || "").trim(),
    lastUsedAt: entry.lastUsedAt || new Date().toISOString(),
    hitCount: Number(entry.hitCount || 1)
  };
}

export function createAddressAutocompleteStore({ storage = createAddressAutocompleteStorage(), maxEntries = 500 } = {}) {
  const entries = storage
    .load()
    .map((entry) => toAutocompleteEntry(entry))
    .filter((entry) => isValidUrl(entry.url));

  function persist() {
    storage.save(entries);
  }

  function sortedEntries() {
    return [...entries].sort((a, b) => {
      const byHits = b.hitCount - a.hitCount;
      if (byHits !== 0) {
        return byHits;
      }

      return String(b.lastUsedAt).localeCompare(String(a.lastUsedAt));
    });
  }

  function save_visited_url(url, title) {
    const normalizedUrl = normalize(url);
    if (!normalizedUrl || !isValidUrl(normalizedUrl)) {
      return null;
    }

    const index = entries.findIndex((entry) => normalize(entry.url) === normalizedUrl);
    if (index >= 0) {
      const current = entries[index];
      entries[index] = {
        ...current,
        title: String(title || current.title || current.url),
        lastUsedAt: new Date().toISOString(),
        hitCount: Number(current.hitCount || 0) + 1
      };
      persist();
      return entries[index];
    }

    entries.push(
      toAutocompleteEntry({
        url: normalizedUrl,
        title: title || normalizedUrl,
        lastUsedAt: new Date().toISOString(),
        hitCount: 1
      })
    );

    if (entries.length > maxEntries) {
      const ordered = sortedEntries();
      ordered.splice(maxEntries);
      entries.splice(0, entries.length, ...ordered);
    }

    persist();
    return entries[entries.length - 1];
  }

  function queryEntries(term, limit = 10) {
    const needle = normalize(term);
    if (!needle) {
      return sortedEntries().slice(0, limit);
    }

    return sortedEntries()
      .filter((entry) => normalize(entry.url).includes(needle) || normalize(entry.title).includes(needle))
      .slice(0, limit);
  }

  function load_saved_history() {
    return sortedEntries();
  }

  function clear_history() {
    entries.splice(0, entries.length);
    persist();
  }

  return {
    saveVisitedUrl: save_visited_url,
    queryEntries,
    loadSavedHistory: load_saved_history,
    clearHistory: clear_history,
    save_visited_url,
    load_saved_history,
    clear_history
  };
}
