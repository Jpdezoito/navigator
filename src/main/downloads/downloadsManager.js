import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import path from "node:path";
import { canOpenDownloadedFile, recordDownloadStart, scanDownloadedFile } from "../security/antivirusManager.js";

const downloadsById = new Map();
const observedSessions = new WeakSet();
let defaultDownloadsDirectory = app.getPath("downloads");

function createId() {
  return `dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeState(state) {
  if (state === "progressing") {
    return "downloading";
  }

  if (state === "interrupted") {
    return "interrupted";
  }

  return state;
}

function toProgress(totalBytes, receivedBytes) {
  if (!totalBytes || totalBytes <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((receivedBytes / totalBytes) * 100));
}

function getItemsSorted() {
  return [...downloadsById.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

function broadcastUpdate(item) {
  BrowserWindow.getAllWindows().forEach((window) => {
    if (!window.isDestroyed()) {
      window.webContents.send("downloads:updated", item);
    }
  });
}

function updateAndBroadcast(id, patch) {
  const current = downloadsById.get(id);
  if (!current) {
    return;
  }

  const next = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString()
  };

  downloadsById.set(id, next);
  broadcastUpdate(next);
}

function registerDownloadListenersForSession(session) {
  if (observedSessions.has(session)) {
    return;
  }

  observedSessions.add(session);

  session.on("will-download", (event, item) => {
    const id = createId();
    const destinationFolder = defaultDownloadsDirectory || app.getPath("downloads");
    const savePath = path.join(destinationFolder, item.getFilename());

    item.setSavePath(savePath);

    const initial = {
      id,
      fileName: item.getFilename(),
      url: item.getURL(),
      status: "downloading",
      progress: 0,
      totalBytes: item.getTotalBytes(),
      receivedBytes: item.getReceivedBytes(),
      destinationFolder,
      savePath,
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    downloadsById.set(id, initial);
    broadcastUpdate(initial);
    recordDownloadStart(initial).catch((error) => {
      console.error("[downloads][security] Falha ao registrar inicio do download", error);
    });

    item.on("updated", (_evt, state) => {
      const totalBytes = item.getTotalBytes();
      const receivedBytes = item.getReceivedBytes();

      updateAndBroadcast(id, {
        status: normalizeState(state),
        totalBytes,
        receivedBytes,
        progress: toProgress(totalBytes, receivedBytes)
      });
    });

    item.once("done", (_evt, state) => {
      const totalBytes = item.getTotalBytes();
      const receivedBytes = item.getReceivedBytes();
      const finalSavePath = item.getSavePath() || savePath;

      updateAndBroadcast(id, {
        status: normalizeState(state),
        totalBytes,
        receivedBytes,
        progress: state === "completed" ? 100 : toProgress(totalBytes, receivedBytes),
        completedAt: new Date().toISOString(),
        savePath: finalSavePath
      });

      if (state !== "completed") {
        return;
      }

      scanDownloadedFile(finalSavePath)
        .then((scanResult) => {
          updateAndBroadcast(id, {
            securityScan: scanResult,
            scannedAt: new Date().toISOString()
          });
        })
        .catch((error) => {
          updateAndBroadcast(id, {
            securityScan: {
              status: "error",
              message: "Erro ao escanear download",
              reason: error instanceof Error ? error.message : "Falha desconhecida"
            },
            scannedAt: new Date().toISOString()
          });
        });
    });
  });
}

function registerSessionsFromWebContents() {
  app.on("web-contents-created", (_event, contents) => {
    registerDownloadListenersForSession(contents.session);
  });
}

function registerIpcHandlers() {
  ipcMain.handle("downloads:get-items", () => {
    return getItemsSorted();
  });

  ipcMain.handle("downloads:get-default-directory", () => {
    return defaultDownloadsDirectory;
  });

  ipcMain.handle("downloads:set-default-directory", (_event, directoryPath) => {
    if (!directoryPath) {
      defaultDownloadsDirectory = app.getPath("downloads");
      return defaultDownloadsDirectory;
    }

    defaultDownloadsDirectory = directoryPath;
    return defaultDownloadsDirectory;
  });

  ipcMain.handle("downloads:select-folder", async () => {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const result = await dialog.showOpenDialog(focusedWindow ?? undefined, {
      title: "Selecionar pasta de downloads",
      properties: ["openDirectory", "createDirectory"],
      defaultPath: defaultDownloadsDirectory
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const [selectedDirectory] = result.filePaths;
    defaultDownloadsDirectory = selectedDirectory;
    return selectedDirectory;
  });

  ipcMain.handle("downloads:remove-item", (_event, id) => {
    if (!downloadsById.has(id)) {
      return false;
    }

    downloadsById.delete(id);
    return true;
  });

  ipcMain.handle("downloads:open-folder", (_event, id) => {
    const item = downloadsById.get(id);
    if (!item) {
      return false;
    }

    const openDecision = canOpenDownloadedFile(item);
    if (!openDecision.allowed) {
      console.warn("[downloads][security] Abertura bloqueada para arquivo suspeito", {
        id,
        reason: openDecision.reason
      });
      return false;
    }

    const targetPath = item.savePath || path.join(item.destinationFolder, item.fileName);
    shell.showItemInFolder(targetPath);
    return true;
  });
}

export function initializeDownloadsManager() {
  registerSessionsFromWebContents();
  registerIpcHandlers();
}
