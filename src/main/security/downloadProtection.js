import path from "node:path";
import { promises as fs } from "node:fs";
import { createSecurityEvent } from "./securityEvents.js";

const SUSPICIOUS_EXTENSIONS = new Set([
  ".exe",
  ".msi",
  ".bat",
  ".cmd",
  ".ps1",
  ".vbs",
  ".js",
  ".scr",
  ".com",
  ".dll"
]);

function normalizeProtectionMode(mode) {
  const value = String(mode || "alert").toLowerCase();
  if (value === "block" || value === "confirm" || value === "alert") {
    return value;
  }

  return "alert";
}

function mapBackendFailure(result) {
  const code = result?.code || "UNKNOWN";
  if (code === "BACKEND_DEPENDENCY_MISSING") {
    return {
      status: "offline",
      level: "warning",
      message: "Antivírus offline",
      reason: `Dependencia ausente: ${result?.data?.missingModule || "desconhecida"}`
    };
  }

  return {
    status: "offline",
    level: "warning",
    message: "Antivírus offline",
    reason: result?.message || code
  };
}

async function existsFile(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

export function createDownloadProtection({ antivirusService, emitEvent, getProtectionMode, isBrowserProtectionEnabled }) {
  async function onDownloadStarted(item) {
    const protectionEnabled = typeof isBrowserProtectionEnabled === "function" ? isBrowserProtectionEnabled() : true;
    if (!protectionEnabled) {
      return;
    }

    emitEvent(
      createSecurityEvent({
        type: "download-started",
        level: "info",
        message: "Download em análise",
        data: {
          id: item.id,
          fileName: item.fileName,
          url: item.url,
          savePath: item.savePath,
          totalBytes: item.totalBytes
        }
      })
    );
  }

  async function analyzeCompletedDownload(item) {
    const protectionEnabled = typeof isBrowserProtectionEnabled === "function" ? isBrowserProtectionEnabled() : true;
    if (!protectionEnabled) {
      return {
        status: "skipped",
        level: "info",
        message: "Proteção do navegador desativada",
        reason: "Escaneamento de download ignorado pelo usuário",
        blocked: false,
        mode: normalizeProtectionMode(getProtectionMode())
      };
    }

    const mode = normalizeProtectionMode(getProtectionMode());
    const savePath = item.savePath || "";
    const fileName = item.fileName || path.basename(savePath);
    const extension = path.extname(fileName).toLowerCase();
    const extensionIsSuspicious = SUSPICIOUS_EXTENSIONS.has(extension);

    if (!(await existsFile(savePath))) {
      const securityScan = {
        status: "error",
        message: "Arquivo inexistente",
        reason: "Download concluido sem arquivo disponivel",
        blocked: false,
        mode
      };

      emitEvent(
        createSecurityEvent({
          type: "download-missing-file",
          level: "warning",
          message: "Arquivo inexistente",
          data: {
            fileName,
            savePath
          }
        })
      );

      return securityScan;
    }

    emitEvent(
      createSecurityEvent({
        type: "download-scan-started",
        level: "info",
        message: "Download em análise",
        data: {
          fileName,
          savePath,
          mode
        }
      })
    );

    const backendResult = await antivirusService.scanDownload(savePath);
    if (!backendResult.success) {
      const failure = mapBackendFailure(backendResult);

      emitEvent(
        createSecurityEvent({
          type: "antivirus-offline",
          level: failure.level,
          message: failure.message,
          data: {
            fileName,
            reason: failure.reason,
            code: backendResult.code
          }
        })
      );

      return {
        ...failure,
        blocked: false,
        mode,
        backend: backendResult
      };
    }

    const verdict = String(backendResult.data?.response?.verdict || "clean").toLowerCase();
    const backendSuspicious = verdict === "infected" || verdict === "malicious" || verdict === "suspicious";
    const suspicious = extensionIsSuspicious || backendSuspicious;

    const shouldBlock = suspicious && mode === "block";
    const shouldConfirm = suspicious && mode === "confirm";

    const securityMessage = shouldBlock
      ? "Download bloqueado"
      : shouldConfirm
      ? "Arquivo suspeito"
      : suspicious
      ? "Arquivo suspeito"
      : "Arquivo verificado";

    const securityScan = {
      status: suspicious ? "suspicious" : "clean",
      message: securityMessage,
      reason: suspicious
        ? backendResult.data?.response?.reason || (extensionIsSuspicious ? `Extensao suspeita: ${extension}` : "Ameaca detectada")
        : backendResult.data?.response?.reason || "Nenhuma ameaca detectada",
      blocked: shouldBlock,
      requiresConfirmation: shouldConfirm,
      mode,
      verdict,
      extension,
      extensionIsSuspicious
    };

    emitEvent(
      createSecurityEvent({
        type: suspicious ? "download-suspicious" : "download-clean",
        level: suspicious ? "warning" : "success",
        message: suspicious ? securityMessage : "Download verificado",
        data: {
          fileName,
          savePath,
          mode,
          verdict,
          blocked: shouldBlock,
          requiresConfirmation: shouldConfirm
        }
      })
    );

    return securityScan;
  }

  function canOpenDownload(item) {
    const protectionEnabled = typeof isBrowserProtectionEnabled === "function" ? isBrowserProtectionEnabled() : true;
    if (!protectionEnabled) {
      return {
        allowed: true,
        reason: "Proteção do navegador desativada"
      };
    }

    const mode = normalizeProtectionMode(getProtectionMode());
    const securityScan = item?.securityScan;
    if (!securityScan) {
      return {
        allowed: true,
        reason: "Sem resultado de escaneamento"
      };
    }

    if (securityScan.blocked && mode === "block") {
      return {
        allowed: false,
        reason: securityScan.reason || "Download bloqueado pelo modo de protecao"
      };
    }

    return {
      allowed: true,
      reason: securityScan.reason || "Abertura permitida"
    };
  }

  return {
    onDownloadStarted,
    analyzeCompletedDownload,
    canOpenDownload
  };
}
