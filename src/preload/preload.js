import { contextBridge, ipcRenderer } from "electron";

console.info("[antivirus][preload] Preload carregado.");

contextBridge.exposeInMainWorld("browserApi", {
  version: "0.1.0",
  antivirus: {
    getStatus() {
      return ipcRenderer.invoke("antivirus:get-status");
    },
    getApiStatus() {
      return ipcRenderer.invoke("antivirus:get-api-status");
    },
    setPath(directoryPath) {
      return ipcRenderer.invoke("antivirus:set-path", directoryPath);
    },
    revalidate() {
      return ipcRenderer.invoke("antivirus:revalidate");
    },
    onStatusUpdated(listener) {
      const handler = (_event, payload) => listener(payload);
      ipcRenderer.on("antivirus:status-updated", handler);

      return () => {
        ipcRenderer.removeListener("antivirus:status-updated", handler);
      };
    }
  },
  downloads: {
    getItems() {
      return ipcRenderer.invoke("downloads:get-items");
    },
    getDefaultDirectory() {
      return ipcRenderer.invoke("downloads:get-default-directory");
    },
    setDefaultDirectory(directoryPath) {
      return ipcRenderer.invoke("downloads:set-default-directory", directoryPath);
    },
    selectFolder() {
      return ipcRenderer.invoke("downloads:select-folder");
    },
    removeItem(id) {
      return ipcRenderer.invoke("downloads:remove-item", id);
    },
    openFolder(id) {
      return ipcRenderer.invoke("downloads:open-folder", id);
    },
    onUpdated(listener) {
      const handler = (_event, payload) => listener(payload);
      ipcRenderer.on("downloads:updated", handler);

      return () => {
        ipcRenderer.removeListener("downloads:updated", handler);
      };
    }
  }
});

console.info("[antivirus][preload] API browserApi exposta no main world.");
