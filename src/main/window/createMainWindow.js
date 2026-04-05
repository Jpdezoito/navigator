import { app, BrowserWindow } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSecurityEvent, emitSecurityEvent } from "../security/securityEvents.js";
import { analyzeUrlThreat } from "../security/antivirusManager.js";
import { registerWindowStateListeners } from "./windowControlsManager.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveWindowIconPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "assets", "icon.png");
  }

  return path.resolve(__dirname, "../../../build-assets/icon.png");
}

function logMainNavigationRisk(url, source) {
  analyzeUrlThreat(url, { source })
    .then((result) => {
      const riskLevel = result?.data?.riskLevel || "safe";
      const decision = result?.data?.decision || {};

      if (riskLevel === "safe") {
        return;
      }

      emitSecurityEvent(
        createSecurityEvent({
          type: "main-webcontents-risk-detected",
          level: riskLevel === "dangerous" ? "error" : "warning",
          message: "Risco detectado em evento de navegacao",
          data: {
            source,
            url,
            riskLevel,
            action: decision.action,
            blocked: decision.blocked,
            reason: result?.data?.reason,
            providers: result?.data?.providers
          }
        })
      );
    })
    .catch((error) => {
      console.error("[window][security] Falha ao analisar URL no main", {
        source,
        url,
        reason: error instanceof Error ? error.message : "Falha desconhecida"
      });
    });
}

function registerGuestWebContentsGuards(win) {
  win.webContents.on("did-attach-webview", (_event, guestWebContents) => {
    guestWebContents.setWindowOpenHandler(({ url }) => {
      logMainNavigationRisk(url, "guest-window-open");

      emitSecurityEvent(
        createSecurityEvent({
          type: "guest-open-denied",
          level: "warning",
          message: "Tentativa de abrir nova janela no webview foi interceptada",
          data: {
            url
          }
        })
      );

      return { action: "deny" };
    });

    guestWebContents.on("did-start-navigation", (_guestEvent, navigationUrl, _isInPlace, isMainFrame) => {
      if (!isMainFrame) {
        return;
      }

      logMainNavigationRisk(navigationUrl, "guest-did-start-navigation");
    });

    guestWebContents.on("did-redirect-navigation", (_guestEvent, navigationUrl, _isInPlace, isMainFrame) => {
      if (!isMainFrame) {
        return;
      }

      logMainNavigationRisk(navigationUrl, "guest-did-redirect-navigation");
    });
  });
}

export function createMainWindow() {
  const preloadPath = path.resolve(__dirname, "../../preload/preload.cjs");
  console.info(`[window] preload configurado em: ${preloadPath}`);

  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#0f1419",
    title: "Meu Navegador",
    icon: resolveWindowIconPath(),
    // Native bar resolved: frame false + custom top chrome rendered in HTML/CSS.
    frame: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true
    }
  });

  win.removeMenu();
  registerWindowStateListeners(win);

  win.webContents.on("preload-error", (_event, preloadPathValue, error) => {
    console.error("[window] preload nao carregado", { preloadPath: preloadPathValue, error });
  });

  win.webContents.on("render-process-gone", (_event, details) => {
    console.error("[window] renderer finalizado inesperadamente", details);
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    console.warn("[window][security] Tentativa de abrir nova janela interceptada", url);
    emitSecurityEvent(
      createSecurityEvent({
        type: "external-open-intercepted",
        level: "warning",
        message: "Tentativa de abrir link externo interceptada",
        data: {
          url
        }
      })
    );

    return {
      action: "deny"
    };
  });

  win.webContents.on("did-start-navigation", (_event, navigationUrl, _isInPlace, isMainFrame) => {
    if (!isMainFrame) {
      return;
    }

    logMainNavigationRisk(navigationUrl, "main-did-start-navigation");
  });

  win.webContents.on("will-navigate", (_event, navigationUrl) => {
    logMainNavigationRisk(navigationUrl, "main-will-navigate");
  });

  registerGuestWebContentsGuards(win);

  win.loadFile(path.resolve(__dirname, "../../renderer/index.html"));

  return win;
}
