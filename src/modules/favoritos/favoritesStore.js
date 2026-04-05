import { createId } from "../utilitarios/id.js";
import { createFavoritesStorage } from "./favoritesStorage.js";

function normalizeUrl(url) {
  return String(url || "").trim().toLowerCase();
}

function toFavoriteItem(input) {
  return {
    id: input.id ?? createId("fav"),
    title: input.title || input.url,
    url: input.url,
    addedAt: input.addedAt ?? new Date().toISOString()
  };
}

export function createFavoritesStore({ storage = createFavoritesStorage() } = {}) {
  const items = storage.load().map((item) => toFavoriteItem(item));

  function persist() {
    storage.save(items);
  }

  return {
    getAll() {
      return [...items].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    },
    getById(id) {
      return items.find((item) => item.id === id) ?? null;
    },
    isFavorite(url) {
      const target = normalizeUrl(url);
      return items.some((item) => normalizeUrl(item.url) === target);
    },
    add(item) {
      if (!item?.url) {
        return null;
      }

      const existing = items.find((entry) => normalizeUrl(entry.url) === normalizeUrl(item.url));
      if (existing) {
        return existing;
      }

      const nextItem = toFavoriteItem(item);
      items.push(nextItem);
      persist();
      return nextItem;
    },
    removeById(id) {
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) {
        return null;
      }

      const [removed] = items.splice(index, 1);
      persist();
      return removed;
    },
    clear() {
      items.splice(0, items.length);
      persist();
    }
  };
}
