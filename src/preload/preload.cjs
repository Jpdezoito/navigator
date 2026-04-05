const { contextBridge, ipcRenderer } = require("electron");

const TEMP_DEBUG_LOGS = true;

function debugLog(message, payload) {
  if (!TEMP_DEBUG_LOGS) {
    return;
  }

  if (payload === undefined) {
    console.info(`[antivirus][preload] ${message}`);
    return;
  }

  console.info(`[antivirus][preload] ${message}`, payload);
}

console.info("[antivirus][preload] Preload carregado.");

// Etapa 1: definir API segura de antivirus no preload (renderer sem acesso direto ao Node.js).
const antivirusAPI = {
  ping() {
    debugLog("invoke antivirus:ping");
    return ipcRenderer.invoke("antivirus:ping");
  },
  getStatus() {
    return ipcRenderer.invoke("antivirus:get-status");
  },
  getVersion() {
    return ipcRenderer.invoke("antivirus:get-version");
  },
  validateFile(filePath) {
    debugLog("invoke antivirus:validate-file", { filePath });
    return ipcRenderer.invoke("antivirus:validate-file", filePath);
  },
  scanDownload(filePath) {
    debugLog("invoke antivirus:scan-download", { filePath });
    return ipcRenderer.invoke("antivirus:scan-download", filePath);
  },
  checkUrl(url, options = {}) {
    const payload = {
      source: "renderer",
      ...options
    };
    debugLog("invoke antivirus:check-url", { url, options: payload });
    return ipcRenderer.invoke("antivirus:check-url", url, payload);
  },
  setPath(directoryPath) {
    debugLog("invoke antivirus:set-path", { directoryPath });
    return ipcRenderer.invoke("antivirus:set-path", directoryPath);
  },
  revalidate() {
    return ipcRenderer.invoke("antivirus:revalidate");
  },
  getApiStatus() {
    return ipcRenderer.invoke("antivirus:get-api-status");
  },
  getProtectionMode() {
    return ipcRenderer.invoke("antivirus:get-protection-mode");
  },
  setProtectionMode(mode) {
    return ipcRenderer.invoke("antivirus:set-protection-mode", mode);
  },
  getBrowserProtectionEnabled() {
    return ipcRenderer.invoke("antivirus:get-browser-protection-enabled");
  },
  setBrowserProtectionEnabled(enabled) {
    return ipcRenderer.invoke("antivirus:set-browser-protection-enabled", enabled);
  },
  syncConfig(config) {
    return ipcRenderer.invoke("antivirus:sync-config", config);
  },
  getSecurityEvents(limit = 40) {
    return ipcRenderer.invoke("antivirus:get-security-events", limit);
  },
  onSecurityEvent(listener) {
    const handler = (_event, payload) => listener(payload);
    ipcRenderer.on("security:event", handler);

    return () => {
      ipcRenderer.removeListener("security:event", handler);
    };
  },
  onStatusUpdated(listener) {
    debugLog("listener antivirus:status-updated registrado");
    const handler = (_event, payload) => listener(payload);
    ipcRenderer.on("antivirus:status-updated", handler);

    return () => {
      ipcRenderer.removeListener("antivirus:status-updated", handler);
    };
  }
};

// Etapa 2: expor API dedicada em window.antivirusAPI.
contextBridge.exposeInMainWorld("antivirusAPI", antivirusAPI);

// Etapa 3: manter API existente browserApi para compatibilidade com modulos atuais.
contextBridge.exposeInMainWorld("browserApi", {
  version: "0.1.0",
  antivirus: antivirusAPI,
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

contextBridge.exposeInMainWorld("windowControls", {
  minimize() {
    return ipcRenderer.invoke("window:minimize");
  },
  toggleMaximize() {
    return ipcRenderer.invoke("window:toggle-maximize");
  },
  close() {
    return ipcRenderer.invoke("window:close");
  },
  getState() {
    return ipcRenderer.invoke("window:get-state");
  },
  onStateChanged(listener) {
    const handler = (_event, payload) => listener(payload);
    ipcRenderer.on("window:state-changed", handler);

    return () => {
      ipcRenderer.removeListener("window:state-changed", handler);
    };
  }
});

console.info("[antivirus][preload] API antivirusAPI, browserApi e windowControls expostas no main world.");
