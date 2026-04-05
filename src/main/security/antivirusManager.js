import { BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import { createAntivirusService } from "./antivirusService.js";
import { createDownloadProtection } from "./downloadProtection.js";
import { createUrlProtection } from "./urlProtection.js";
import { createSecurityEvent, emitSecurityEvent, getRecentSecurityEvents } from "./securityEvents.js";

const TEMP_DEBUG_LOGS = true;

let antivirusBackendInitialized = false;
let antivirusBackendInitError = "";
let handlersRegistered = false;
const antivirusService = createAntivirusService();
let protectionMode = "confirm";
let browserProtectionEnabled = true;

const downloadProtection = createDownloadProtection({
  antivirusService,
  emitEvent: emitSecurityEvent,
  getProtectionMode: () => protectionMode,
  isBrowserProtectionEnabled: () => browserProtectionEnabled
});

const urlProtection = createUrlProtection({
  antivirusService,
  emitEvent: emitSecurityEvent,
  getProtectionMode: () => protectionMode,
  isBrowserProtectionEnabled: () => browserProtectionEnabled
});

let antivirusStatus = {
  configuredPath: "",
  pathExists: false,
  moduleFound: false,
  modulePath: "",
  connected: false,
  level: "warning",
  message: "Antivirus nao configurado.",
  reason: "",
  diagnostics: [],
  checkedAt: null
};

function debugLog(message, payload) {
  if (!TEMP_DEBUG_LOGS) {
    return;
  }

  if (payload === undefined) {
    console.info(`[antivirus][main] ${message}`);
    return;
  }

  console.info(`[antivirus][main] ${message}`, payload);
}

function sanitizeDirectoryPath(input) {
  const trimmed = String(input || "").trim();
  if (!trimmed) {
    return "";
  }

  const withoutQuotes = trimmed.replace(/^"|"$/g, "");
  return path.normalize(withoutQuotes);
}

function cloneStatus() {
  return {
    ...antivirusStatus
  };
}

function getApiStatus() {
  return {
    preloadExpected: true,
    backendInitialized: antivirusBackendInitialized,
    handlersRegistered,
    protectionMode,
    browserProtectionEnabled,
    error: antivirusBackendInitError,
    timestamp: new Date().toISOString()
  };
}

function normalizeBackendResponse(result, fallbackMessage = "Erro na integracao") {
  if (result.success) {
    return {
      level: "success",
      message: "Antivírus conectado",
      reason: result.message,
      connected: true,
      code: result.code,
      details: result.data
    };
  }

  const knownMessageMap = {
    INVALID_PATH: "Caminho inválido",
    INVALID_MAIN_FILE: "Caminho inválido",
    MAIN_NOT_FOUND: "Caminho inválido",
    BACKEND_UNREACHABLE: "Antivírus indisponível",
    BACKEND_EXECUTION_FAILED: "Antivírus indisponível",
    BACKEND_DEPENDENCY_MISSING: "Antivírus indisponível",
    INVALID_FILE_PATH: "Caminho inválido",
    FILE_NOT_FOUND: "Caminho inválido",
    INVALID_URL: "Caminho inválido"
  };

  const message = knownMessageMap[result.code] ?? fallbackMessage;
  return {
    level: message === "Caminho inválido" ? "warning" : "error",
    message,
    reason: result.message,
    connected: false,
    code: result.code,
    details: result.data
  };
}

function broadcastStatus() {
  const payload = cloneStatus();
  BrowserWindow.getAllWindows().forEach((window) => {
    if (!window.isDestroyed()) {
      window.webContents.send("antivirus:status-updated", payload);
    }
  });
}

function buildStatus(partial) {
  antivirusStatus = {
    ...antivirusStatus,
    ...partial,
    checkedAt: new Date().toISOString()
  };

  return cloneStatus();
}

async function validatePathDirectory(directoryPath) {
  // Etapa A: sincronizar caminho configurado e consolidar status para renderer.
  const normalized = sanitizeDirectoryPath(directoryPath);
  antivirusService.setConfiguredPath(normalized);

  const statusResult = await antivirusService.getStatus();
  const normalizedBackend = normalizeBackendResponse(statusResult, "Erro na integração");

  return buildStatus({
    configuredPath: normalized,
    pathExists: normalizedBackend.message !== "Caminho inválido" || Boolean(normalized),
    moduleFound: Boolean(statusResult.success && statusResult.data?.modulePath),
    modulePath: statusResult.data?.modulePath ?? "",
    connected: normalizedBackend.connected,
    level: normalizedBackend.level,
    message: normalizedBackend.message,
    reason: normalizedBackend.reason,
    diagnostics: statusResult.success
      ? [statusResult.data?.modulePath].filter(Boolean)
      : [statusResult.data?.reason, normalized].filter(Boolean)
  });
}

async function validateAntivirusTarget(targetPath) {
  return validatePathDirectory(targetPath);
}

function registerIpcHandlers() {
  if (handlersRegistered) {
    return;
  }

  // Etapa B: registrar handlers IPC que conectam renderer/preload ao servico de antivirus.

  ipcMain.handle("antivirus:get-status", () => {
    return cloneStatus();
  });

  ipcMain.handle("antivirus:get-security-events", (_event, limit) => {
    return getRecentSecurityEvents(limit);
  });

  ipcMain.handle("antivirus:get-protection-mode", () => {
    return protectionMode;
  });

  ipcMain.handle("antivirus:get-browser-protection-enabled", () => {
    return browserProtectionEnabled;
  });

  ipcMain.handle("antivirus:set-browser-protection-enabled", (_event, enabled) => {
    const nextEnabled = Boolean(enabled);
    const hasChanged = nextEnabled !== browserProtectionEnabled;
    browserProtectionEnabled = nextEnabled;

    if (hasChanged) {
      emitSecurityEvent(
        createSecurityEvent({
          type: "browser-protection-toggled",
          level: nextEnabled ? "success" : "warning",
          message: nextEnabled ? "Proteção do navegador ativada" : "Proteção do navegador desativada",
          data: {
            enabled: nextEnabled
          }
        })
      );
    }

    return browserProtectionEnabled;
  });

  ipcMain.handle("antivirus:set-protection-mode", (_event, mode) => {
    const normalizedMode = String(mode || "alert").toLowerCase();
    protectionMode = normalizedMode === "block" || normalizedMode === "confirm" ? normalizedMode : "alert";

    emitSecurityEvent(
      createSecurityEvent({
        type: "protection-mode-updated",
        level: "info",
        message: "Proteção ativa",
        data: {
          mode: protectionMode
        }
      })
    );

    return protectionMode;
  });

  ipcMain.handle("antivirus:sync-config", (_event, config) => {
    const pathValue = sanitizeDirectoryPath(config?.path || "");
    antivirusService.setConfiguredPath(pathValue);

    const modeValue = String(config?.protectionMode || "").toLowerCase();
    if (modeValue === "alert" || modeValue === "confirm" || modeValue === "block") {
      protectionMode = modeValue;
    }

    if (typeof config?.browserProtectionEnabled === "boolean") {
      browserProtectionEnabled = config.browserProtectionEnabled;
    }

    debugLog("Configuracao sincronizada do renderer", {
      path: pathValue,
      protectionMode,
      browserProtectionEnabled
    });

    return {
      ok: true,
      path: pathValue,
      protectionMode,
      browserProtectionEnabled
    };
  });

  ipcMain.handle("antivirus:ping", async () => {
    debugLog("IPC antivirus:ping recebido");
    const result = await antivirusService.ping();
    if (!result.success) {
      console.error("[antivirus][main] ping falhou", result);
    }
    return result;
  });

  ipcMain.handle("antivirus:get-version", async () => {
    debugLog("IPC antivirus:get-version recebido");
    const result = await antivirusService.getVersion();
    if (!result.success) {
      console.error("[antivirus][main] get-version falhou", result);
    }
    return result;
  });

  ipcMain.handle("antivirus:validate-file", async (_event, filePath) => {
    debugLog("IPC antivirus:validate-file recebido", { filePath });
    const result = await antivirusService.validateFile(filePath);
    if (!result.success) {
      console.error("[antivirus][main] validate-file falhou", result);
    }
    return result;
  });

  ipcMain.handle("antivirus:scan-download", async (_event, filePath) => {
    debugLog("IPC antivirus:scan-download recebido", { filePath });
    const result = await downloadProtection.analyzeCompletedDownload({
      id: "manual-scan",
      fileName: path.basename(String(filePath || "")),
      savePath: filePath
    });
    const wrappedResult = {
      success: result.status !== "offline" && result.status !== "error",
      code: result.status === "suspicious" ? "DOWNLOAD_SUSPICIOUS" : "DOWNLOAD_SCAN_DONE",
      message: result.message,
      data: {
        response: result
      }
    };
    if (!wrappedResult.success) {
      console.error("[antivirus][main] scan-download falhou", wrappedResult);
    }
    return wrappedResult;
  });

  ipcMain.handle("antivirus:check-url", async (_event, url, options = {}) => {
    debugLog("IPC antivirus:check-url recebido", { url, options });
    const result = await urlProtection.analyzeUrl(url, options);
    if (!result.success) {
      console.error("[antivirus][main] check-url falhou", result);
    }
    return result;
  });

  ipcMain.handle("antivirus:get-api-status", () => {
    return getApiStatus();
  });

  ipcMain.handle("antivirus:set-path", async (_event, directoryPath) => {
    debugLog("IPC antivirus:set-path recebido", { directoryPath });
    try {
      const status = await validateAntivirusTarget(directoryPath);
      broadcastStatus();
      return status;
    } catch (error) {
      console.error("[antivirus][main] Falha no handler antivirus:set-path", error);
      const status = buildStatus({
        configuredPath: sanitizeDirectoryPath(directoryPath),
        pathExists: false,
        moduleFound: false,
        modulePath: "",
        connected: false,
        level: "error",
        message: "Erro ao inicializar API",
        reason: error instanceof Error ? error.message : "Falha desconhecida no backend",
        diagnostics: []
      });
      broadcastStatus();
      return status;
    }
  });

  ipcMain.handle("antivirus:revalidate", async () => {
    debugLog("IPC antivirus:revalidate recebido", { configuredPath: antivirusStatus.configuredPath });
    try {
      const status = await validateAntivirusTarget(antivirusStatus.configuredPath);
      broadcastStatus();
      return status;
    } catch (error) {
      console.error("[antivirus][main] Falha no handler antivirus:revalidate", error);
      const status = buildStatus({
        configuredPath: antivirusStatus.configuredPath,
        pathExists: false,
        moduleFound: false,
        modulePath: "",
        connected: false,
        level: "error",
        message: "Erro ao inicializar API",
        reason: error instanceof Error ? error.message : "Falha desconhecida no backend",
        diagnostics: []
      });
      broadcastStatus();
      return status;
    }
  });

  handlersRegistered = true;
}

export function initializeAntivirusManager() {
  try {
    // Etapa C: inicializar ponte principal de seguranca no processo main.
    registerIpcHandlers();
    antivirusBackendInitialized = true;
    antivirusBackendInitError = "";
    console.info("[antivirus][main] Backend inicializado com sucesso.");
    emitSecurityEvent(
      createSecurityEvent({
        type: "protection-startup",
        level: "success",
        message: "Proteção ativa",
        data: {
          protectionMode
        }
      })
    );
  } catch (error) {
    antivirusBackendInitialized = false;
    antivirusBackendInitError = error instanceof Error ? error.message : "Falha desconhecida ao registrar handlers";
    console.error("[antivirus][main] Falha ao inicializar backend", error);
    throw error;
  }
}

export async function scanDownloadedFile(filePath) {
  return downloadProtection.analyzeCompletedDownload({
    id: "download-event",
    fileName: path.basename(String(filePath || "")),
    savePath: filePath
  });
}

export async function analyzeUrlThreat(url, options = {}) {
  return urlProtection.analyzeUrl(url, options);
}

export async function recordDownloadStart(item) {
  await downloadProtection.onDownloadStarted(item);
}

export function canOpenDownloadedFile(item) {
  return downloadProtection.canOpenDownload(item);
}
