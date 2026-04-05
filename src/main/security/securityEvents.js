import { BrowserWindow } from "electron";

const MAX_EVENTS = 300;
const recentEvents = [];

function createEventId() {
  return `sec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createSecurityEvent({ type, level = "info", message, data = {} }) {
  return {
    id: createEventId(),
    type,
    level,
    message,
    data,
    createdAt: new Date().toISOString()
  };
}

export function emitSecurityEvent(event) {
  recentEvents.unshift(event);
  if (recentEvents.length > MAX_EVENTS) {
    recentEvents.splice(MAX_EVENTS);
  }

  console.info("[security][event]", event.type, {
    level: event.level,
    message: event.message,
    data: event.data
  });

  BrowserWindow.getAllWindows().forEach((window) => {
    if (!window.isDestroyed()) {
      window.webContents.send("security:event", event);
    }
  });
}

export function getRecentSecurityEvents(limit = 50) {
  const normalizedLimit = Number.isFinite(limit) ? Math.max(1, Math.min(200, limit)) : 50;
  return recentEvents.slice(0, normalizedLimit);
}
