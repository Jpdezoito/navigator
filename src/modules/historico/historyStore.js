import { createId } from "../utilitarios/id.js";
import { createHistoryStorage } from "./historyStorage.js";

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function toEntry(input) {
  return {
    id: input.id ?? createId("hist"),
    title: input.title || input.url,
    url: input.url,
    visitedAt: input.visitedAt ?? new Date().toISOString()
  };
}

export function createHistoryStore({ storage = createHistoryStorage(), maxEntries = 1000 } = {}) {
  const entries = storage.load().map((entry) => toEntry(entry));

  function persist() {
    storage.save(entries);
  }

  function sortedEntries() {
    return [...entries].sort((a, b) => b.visitedAt.localeCompare(a.visitedAt));
  }

  return {
    getAll() {
      return sortedEntries();
    },
    getById(id) {
      return entries.find((entry) => entry.id === id) ?? null;
    },
    search(term) {
      const needle = normalize(term);
      if (!needle) {
        return sortedEntries();
      }

      return sortedEntries().filter((entry) => {
        return normalize(entry.title).includes(needle) || normalize(entry.url).includes(needle);
      });
    },
    add(entry) {
      if (!entry?.url) {
        return null;
      }

      const lastEntry = entries[entries.length - 1];
      if (lastEntry && normalize(lastEntry.url) === normalize(entry.url)) {
        const updatedEntry = {
          ...lastEntry,
          title: entry.title || lastEntry.title,
          visitedAt: new Date().toISOString()
        };

        entries[entries.length - 1] = updatedEntry;
        persist();
        return updatedEntry;
      }

      const nextEntry = toEntry(entry);
      entries.push(nextEntry);

      if (entries.length > maxEntries) {
        entries.sort((a, b) => b.visitedAt.localeCompare(a.visitedAt));
        entries.splice(maxEntries);
      }

      persist();
      return nextEntry;
    },
    clear() {
      entries.splice(0, entries.length);
      persist();
    }
  };
}
