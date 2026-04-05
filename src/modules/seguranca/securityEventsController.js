export function createSecurityEventsController({ settingsStore, elements }) {
  let unsubscribeSecurityEvents = null;
  let protectionEnabled = true;
  let isTogglingProtection = false;

  function getElements() {
    if (!elements.protectionIndicator || !elements.protectionLastEvent) {
      throw new Error("Elementos de status de protecao nao encontrados.");
    }

    return elements;
  }

  function getApi() {
    return window.antivirusAPI || window.browserApi?.antivirus || null;
  }

  function applyProtectionClass(level) {
    const { protectionIndicator } = getElements();
    protectionIndicator.classList.remove("is-active", "is-warning", "is-error");

    if (level === "success") {
      protectionIndicator.classList.add("is-active");
      return;
    }

    if (level === "warning") {
      protectionIndicator.classList.add("is-warning");
      return;
    }

    protectionIndicator.classList.add("is-error");
  }

  function updateBrowserProtectionUi() {
    const { protectionIndicator, protectionLastEvent } = getElements();
    protectionIndicator.classList.toggle("is-off", !protectionEnabled);
    protectionIndicator.setAttribute("aria-pressed", String(protectionEnabled));
    protectionIndicator.textContent = protectionEnabled ? "Protecao: ativada" : "Protecao: desativada";

    if (!protectionEnabled) {
      applyProtectionClass("warning");
      protectionLastEvent.textContent = "Protecao do navegador desativada.";
      return;
    }

    applyProtectionClass("success");
    protectionLastEvent.textContent = "Protecao do navegador ativada.";
  }

  function enableBrowserProtection() {
    protectionEnabled = true;
    settingsStore.update({
      browserProtectionEnabled: true
    });
    updateBrowserProtectionUi();
  }

  function disableBrowserProtection() {
    protectionEnabled = false;
    settingsStore.update({
      browserProtectionEnabled: false
    });
    updateBrowserProtectionUi();
  }

  async function toggleBrowserProtection() {
    if (isTogglingProtection) {
      return;
    }

    const api = getApi();
    const nextEnabled = !protectionEnabled;
    isTogglingProtection = true;

    try {
      if (api?.setBrowserProtectionEnabled) {
        const remoteState = await api.setBrowserProtectionEnabled(nextEnabled);
        if (remoteState) {
          enableBrowserProtection();
        } else {
          disableBrowserProtection();
        }
      } else {
        if (nextEnabled) {
          enableBrowserProtection();
        } else {
          disableBrowserProtection();
        }
      }
    } catch (error) {
      const { protectionLastEvent } = getElements();
      protectionLastEvent.textContent = "Falha ao alternar protecao do navegador.";
      console.error("[security][renderer] Falha ao alternar protecao", error);
    } finally {
      isTogglingProtection = false;
    }
  }

  function enable_mobile_browser_protection() {
    enableBrowserProtection();
  }

  function disable_mobile_browser_protection() {
    disableBrowserProtection();
  }

  async function toggle_mobile_browser_protection() {
    await toggleBrowserProtection();
  }

  function update_mobile_browser_ui() {
    updateBrowserProtectionUi();
  }

  function updateUiFromEvent(event) {
    const { protectionIndicator, protectionLastEvent } = getElements();

    if (!protectionEnabled) {
      protectionIndicator.textContent = "Protecao: desativada";
      protectionLastEvent.textContent = event?.message || "Protecao do navegador desativada.";
      applyProtectionClass("warning");
      return;
    }

    if (!event) {
      protectionIndicator.textContent = "Protecao: ativada";
      protectionLastEvent.textContent = "Sem eventos recentes";
      applyProtectionClass("success");
      return;
    }

    const message = event.message || "Evento de seguranca";
    const level = event.level || "info";
    const riskLevel = event.data?.riskLevel;
    const eventType = event.type || "";

    if (eventType === "url-clean" || riskLevel === "safe") {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass("success");
    } else if (eventType === "url-dangerous" || riskLevel === "dangerous") {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass("error");
    } else if (eventType === "url-suspicious" || riskLevel === "suspicious") {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass("warning");
    } else if (message.includes("offline") || message.includes("indispon") || message.includes("nao encontrado")) {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass("success");
    } else if (message.includes("bloqueado")) {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass("error");
    } else if (message.includes("suspeita") || message.includes("suspeito")) {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass("error");
    } else if (message.includes("análise")) {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass("warning");
    } else if (message.includes("verificada") || message.includes("verificado")) {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass("success");
    } else {
      protectionIndicator.textContent = "Protecao: ativada";
      applyProtectionClass(level === "error" ? "error" : "success");
    }

    protectionLastEvent.textContent = message;
  }

  async function syncProtectionMode() {
    const api = getApi();
    if (!api?.setProtectionMode) {
      return;
    }

    const mode = settingsStore.getAll().securityProtectionMode || "confirm";
    await api.setProtectionMode(mode);
  }

  async function syncBrowserProtectionState() {
    const api = getApi();
    const savedState = settingsStore.getAll().browserProtectionEnabled;
    protectionEnabled = typeof savedState === "boolean" ? savedState : true;

    if (api?.setBrowserProtectionEnabled) {
      const remoteState = await api.setBrowserProtectionEnabled(protectionEnabled);
      protectionEnabled = Boolean(remoteState);
    }

    updateBrowserProtectionUi();
  }

  async function loadRecentEvents() {
    const api = getApi();
    if (!api?.getSecurityEvents) {
      updateUiFromEvent(null);
      return;
    }

    const events = await api.getSecurityEvents(1);
    updateUiFromEvent(events?.[0] || null);
  }

  function bindSecurityEvents() {
    const api = getApi();
    if (!api?.onSecurityEvent) {
      updateUiFromEvent(null);
      return;
    }

    unsubscribeSecurityEvents = api.onSecurityEvent((event) => {
      console.info("[security][renderer] evento recebido", event);
      updateUiFromEvent(event);
    });
  }

  async function init() {
    await syncProtectionMode();
    await syncBrowserProtectionState();
    bindProtectionToggle();
    bindSecurityEvents();
    await loadRecentEvents();
  }

  function bindProtectionToggle() {
    const { protectionIndicator } = getElements();
    protectionIndicator.addEventListener("click", () => {
      toggleBrowserProtection();
    });
  }

  async function syncWithSettings(settings) {
    const api = getApi();
    if (!api?.syncConfig) {
      return;
    }

    await api.syncConfig({
      path: settings?.antivirusPath || "",
      protectionMode: settings?.securityProtectionMode || "confirm",
      browserProtectionEnabled:
        typeof settings?.browserProtectionEnabled === "boolean" ? settings.browserProtectionEnabled : true
    });

    if (api.setProtectionMode) {
      await api.setProtectionMode(settings?.securityProtectionMode || "confirm");
    }

    if (api.setBrowserProtectionEnabled) {
      const enabled = typeof settings?.browserProtectionEnabled === "boolean" ? settings.browserProtectionEnabled : true;
      protectionEnabled = Boolean(await api.setBrowserProtectionEnabled(enabled));
      updateBrowserProtectionUi();
    }
  }

  function destroy() {
    unsubscribeSecurityEvents?.();
  }

  return {
    init,
    syncWithSettings,
    destroy,
    toggle_mobile_browser_protection,
    enable_mobile_browser_protection,
    disable_mobile_browser_protection,
    update_mobile_browser_ui
  };
}
