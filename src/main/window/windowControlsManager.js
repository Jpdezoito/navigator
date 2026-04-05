import { BrowserWindow, ipcMain } from "electron";

let handlersRegistered = false;

function getWindowFromEvent(event) {
  return BrowserWindow.fromWebContents(event.sender) ?? BrowserWindow.getFocusedWindow();
}

function getStatePayload(window) {
  return {
    maximized: window?.isMaximized() ?? false,
    minimized: window?.isMinimized() ?? false,
    fullscreen: window?.isFullScreen() ?? false
  };
}

function broadcastWindowState(window) {
  if (!window || window.isDestroyed()) {
    return;
  }

  window.webContents.send("window:state-changed", getStatePayload(window));
}

export function registerWindowStateListeners(window) {
  if (!window || window.isDestroyed()) {
    return;
  }

  const emit = () => broadcastWindowState(window);
  window.on("maximize", emit);
  window.on("unmaximize", emit);
  window.on("enter-full-screen", emit);
  window.on("leave-full-screen", emit);
  window.on("restore", emit);
  window.once("ready-to-show", emit);
}

export function initializeWindowControlsIpc() {
  if (handlersRegistered) {
    return;
  }

  // Native bar resolved here: custom title bar uses frame=false and these safe IPC window controls.
  ipcMain.handle("window:minimize", (event) => {
    const window = getWindowFromEvent(event);
    window?.minimize();
    return getStatePayload(window);
  });

  ipcMain.handle("window:toggle-maximize", (event) => {
    const window = getWindowFromEvent(event);
    if (!window) {
      return getStatePayload(window);
    }

    if (window.isMaximized()) {
      window.unmaximize();
    } else {
      window.maximize();
    }

    return getStatePayload(window);
  });

  ipcMain.handle("window:close", (event) => {
    const window = getWindowFromEvent(event);
    window?.close();
    return true;
  });

  ipcMain.handle("window:get-state", (event) => {
    const window = getWindowFromEvent(event);
    return getStatePayload(window);
  });

  handlersRegistered = true;
}
