import { createDownloadsStorage } from "./downloadsStorage.js";

function toDownloadItem(item) {
  return {
    id: item.id,
    fileName: item.fileName,
    url: item.url,
    status: item.status ?? "pending",
    progress: Number.isFinite(item.progress) ? item.progress : 0,
    totalBytes: item.totalBytes ?? 0,
    receivedBytes: item.receivedBytes ?? 0,
    destinationFolder: item.destinationFolder ?? "",
    savePath: item.savePath ?? "",
    securityScan: item.securityScan ?? null,
    scannedAt: item.scannedAt ?? null,
    startedAt: item.startedAt ?? new Date().toISOString(),
    updatedAt: item.updatedAt ?? new Date().toISOString(),
    completedAt: item.completedAt ?? null
  };
}

export function createDownloadsStore({ storage = createDownloadsStorage(), maxItems = 500 } = {}) {
  const items = storage.load().map((item) => toDownloadItem(item));

  function persist() {
    storage.save(items);
  }

  function sortByDateDesc() {
    return [...items].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  return {
    getAll() {
      return sortByDateDesc();
    },
    setAll(nextItems) {
      items.splice(0, items.length, ...nextItems.map((item) => toDownloadItem(item)).slice(0, maxItems));
      persist();
      return this.getAll();
    },
    upsert(download) {
      const nextItem = toDownloadItem(download);
      const index = items.findIndex((entry) => entry.id === nextItem.id);

      if (index === -1) {
        items.push(nextItem);
      } else {
        items[index] = {
          ...items[index],
          ...nextItem
        };
      }

      if (items.length > maxItems) {
        items.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
        items.splice(maxItems);
      }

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
    }
  };
}
