function buildOptionalNotConfiguredStatus(pathValue = "") {
  return {
    level: "optional",
    message: "Integracao opcional nao configurada",
    reason: "Defina um caminho apenas se quiser usar um antivirus externo.",
    configuredPath: pathValue,
    connected: false
  };
}

function buildPendingValidationStatus(pathValue = "") {
  return {
    level: "optional",
    message: "Antivirus nao validado",
    reason: "Caminho salvo. Clique em Validar integracao para testar a conexao.",
    configuredPath: pathValue,
    connected: false
  };
}

function normalizeStatus(status, pathValue = "") {
  if (!status) {
    return buildOptionalNotConfiguredStatus(pathValue);
  }

  const configuredPath = String(status.configuredPath || pathValue || "").trim();
  const rawMessage = String(status.message || "").toLowerCase();
  const rawReason = String(status.reason || "").toLowerCase();
  const connected = Boolean(status.connected);

  if (!configuredPath) {
    return buildOptionalNotConfiguredStatus("");
  }

  if (connected) {
    return {
      ...status,
      level: "success",
      message: "Antivirus conectado com sucesso",
      reason: status.reason || "Integracao validada e pronta para uso.",
      connected: true,
      configuredPath
    };
  }

  const isInvalidPath =
    rawMessage.includes("caminho") ||
    rawReason.includes("caminho") ||
    rawReason.includes("not found") ||
    rawReason.includes("nao encontrado") ||
    rawReason.includes("invalido");

  if (isInvalidPath) {
    return {
      ...status,
      level: "warning",
      message: "Nao foi possivel localizar o antivirus no caminho informado",
      reason: status.reason || "Confira pasta, executavel e permissoes.",
      connected: false,
      configuredPath
    };
  }

  const isUnavailable =
    rawMessage.includes("indispon") ||
    rawReason.includes("indispon") ||
    rawReason.includes("backend") ||
    rawReason.includes("offline");

  if (isUnavailable) {
    return {
      ...status,
      level: "warning",
      message: "Antivirus nao encontrado",
      reason: status.reason || "A integracao externa e opcional e pode ser configurada depois.",
      connected: false,
      configuredPath
    };
  }

  return {
    ...status,
    level: "error",
    message: "Erro temporario de validacao da integracao",
    reason: status.reason || "Tente novamente em alguns instantes.",
    connected: false,
    configuredPath
  };
}

export function createAntivirusController({ settingsStore, elements }) {
  const TEMP_DEBUG_LOGS = true;
  let unsubscribeStatus = null;
  let lastStatus = null;
  let validating = false;
  let validatingFile = false;

  function getElements() {
    if (
      !elements.settingsAntivirusPathInput ||
      !elements.settingsAntivirusStatusText ||
      !elements.settingsAntivirusValidateButton ||
      !elements.settingsAntivirusFileInput ||
      !elements.settingsAntivirusValidateFileButton ||
      !elements.settingsAntivirusFileStatusText
    ) {
      throw new Error("Elementos de antivirus nao encontrados.");
    }

    return elements;
  }

  function getApi() {
    return window.antivirusAPI || window.browserApi?.antivirus || null;
  }

  function debugLog(message, payload) {
    if (!TEMP_DEBUG_LOGS) {
      return;
    }

    if (payload === undefined) {
      console.info(`[antivirus][renderer] ${message}`);
      return;
    }

    console.info(`[antivirus][renderer] ${message}`, payload);
  }

  function readValidationCache() {
    return settingsStore.getAll().antivirusLastValidation || null;
  }

  function saveValidationCache(pathValue, status) {
    if (!pathValue || !status) {
      settingsStore.update({ antivirusLastValidation: null });
      return;
    }

    settingsStore.update({
      antivirusLastValidation: {
        path: pathValue,
        level: status.level,
        message: status.message,
        reason: status.reason || "",
        connected: Boolean(status.connected),
        modulePath: status.modulePath || "",
        checkedAt: status.checkedAt || new Date().toISOString()
      }
    });
  }

  function getCachedStatusForPath(pathValue) {
    const cache = readValidationCache();
    if (!cache) {
      return null;
    }

    if (String(cache.path || "").trim() !== String(pathValue || "").trim()) {
      return null;
    }

    return normalizeStatus(
      {
        configuredPath: cache.path,
        level: cache.level || "optional",
        message: cache.message || "Integracao opcional nao configurada",
        reason: cache.reason || "Status reaproveitado da ultima validacao.",
        connected: Boolean(cache.connected),
        modulePath: cache.modulePath || "",
        checkedAt: cache.checkedAt || null
      },
      pathValue
    );
  }

  function renderStatus(inputStatus) {
    const { settingsAntivirusStatusText, settingsAntivirusPathInput, settingsAntivirusValidateButton } = getElements();
    const status = normalizeStatus(inputStatus, settingsAntivirusPathInput.value.trim());
    lastStatus = status;

    settingsAntivirusStatusText.classList.remove("ok", "warning", "error", "validating", "optional");

    const reasonText = status.reason ? ` ${status.reason}` : "";
    settingsAntivirusStatusText.textContent = `${status.message}.${reasonText}`.trim();

    if (status.level === "success") {
      settingsAntivirusStatusText.classList.add("ok");
    } else if (status.level === "warning") {
      settingsAntivirusStatusText.classList.add("warning");
    } else if (status.level === "error") {
      settingsAntivirusStatusText.classList.add("error");
    } else {
      settingsAntivirusStatusText.classList.add("optional");
    }

    settingsAntivirusValidateButton.disabled = false;
    settingsAntivirusValidateButton.textContent = "Validar integracao";

    if (status.configuredPath && document.activeElement !== settingsAntivirusPathInput) {
      settingsAntivirusPathInput.value = status.configuredPath;
    }
  }

  function renderValidatingState() {
    const { settingsAntivirusStatusText, settingsAntivirusValidateButton } = getElements();
    settingsAntivirusStatusText.classList.remove("ok", "warning", "error", "optional");
    settingsAntivirusStatusText.classList.add("validating");
    settingsAntivirusStatusText.textContent = "Validando integracao...";
    settingsAntivirusValidateButton.disabled = true;
    settingsAntivirusValidateButton.textContent = "Validando...";
  }

  function renderFileValidationState() {
    const { settingsAntivirusFileStatusText, settingsAntivirusValidateFileButton } = getElements();
    settingsAntivirusFileStatusText.classList.remove("ok", "warning", "error", "validating", "optional");
    settingsAntivirusFileStatusText.classList.add("validating");
    settingsAntivirusFileStatusText.textContent = "Validando arquivo...";
    settingsAntivirusValidateFileButton.disabled = true;
    settingsAntivirusValidateFileButton.textContent = "Validando...";
  }

  function renderFileValidationResult(result) {
    const { settingsAntivirusFileStatusText, settingsAntivirusValidateFileButton } = getElements();
    settingsAntivirusFileStatusText.classList.remove("ok", "warning", "error", "validating", "optional");
    settingsAntivirusValidateFileButton.disabled = false;
    settingsAntivirusValidateFileButton.textContent = "Validar arquivo";

    if (!result?.success) {
      const reason = result?.data?.reason || result?.message || "Falha desconhecida";
      settingsAntivirusFileStatusText.classList.add("warning");
      settingsAntivirusFileStatusText.textContent = `Integracao opcional indisponivel no momento. ${String(reason)}`;
      return;
    }

    const verdict = String(result.data?.response?.verdict || "").toLowerCase();
    if (verdict === "infected" || verdict === "malicious" || verdict === "suspicious") {
      settingsAntivirusFileStatusText.classList.add("warning");
      settingsAntivirusFileStatusText.textContent = "Arquivo marcado como suspeito pelo antivirus.";
      return;
    }

    settingsAntivirusFileStatusText.classList.add("ok");
    settingsAntivirusFileStatusText.textContent = "Arquivo validado com sucesso pelo antivirus.";
  }

  async function probeApi(pathValue = "") {
    if (!window.browserApi && !window.antivirusAPI) {
      return buildOptionalNotConfiguredStatus(pathValue);
    }

    const api = getApi();
    if (!api || !api.setPath || !api.getStatus) {
      return buildOptionalNotConfiguredStatus(pathValue);
    }

    return null;
  }

  async function applyPath(pathValue) {
    debugLog("Iniciando validacao de caminho", { pathValue });

    if (!pathValue) {
      const optionalStatus = buildOptionalNotConfiguredStatus("");
      saveValidationCache("", optionalStatus);
      renderStatus(optionalStatus);
      return optionalStatus;
    }

    const probeStatus = await probeApi(pathValue);
    if (probeStatus) {
      saveValidationCache(pathValue, probeStatus);
      renderStatus(probeStatus);
      return probeStatus;
    }

    const api = getApi();

    try {
      if (api.syncConfig) {
        await api.syncConfig({
          path: pathValue,
          protectionMode: settingsStore.getAll().securityProtectionMode || "confirm"
        });
      }

      const rawStatus = await api.setPath(pathValue);
      const status = normalizeStatus(rawStatus, pathValue);

      saveValidationCache(pathValue, status);
      debugLog("Validacao de caminho concluida", {
        connected: status.connected,
        level: status.level,
        message: status.message
      });
      renderStatus(status);
      return status;
    } catch (error) {
      const fallback = normalizeStatus(
        {
          connected: false,
          level: "error",
          message: "Erro temporario de validacao da integracao",
          reason: error instanceof Error ? error.message : "Falha desconhecida",
          configuredPath: pathValue
        },
        pathValue
      );

      saveValidationCache(pathValue, fallback);
      renderStatus(fallback);
      return fallback;
    }
  }

  async function revalidate() {
    if (validating) {
      return;
    }

    const { settingsAntivirusPathInput } = getElements();
    const pathValue = settingsAntivirusPathInput.value.trim();
    settingsStore.update({ antivirusPath: pathValue });

    validating = true;
    renderValidatingState();
    await applyPath(pathValue);
    validating = false;
  }

  async function validateFileManually() {
    if (validatingFile) {
      return;
    }

    const { settingsAntivirusFileInput } = getElements();
    const filePath = settingsAntivirusFileInput.value.trim();
    const api = getApi();

    if (!api?.validateFile) {
      renderFileValidationResult({
        success: false,
        message: "Integracao opcional nao habilitada",
        data: {
          reason: "API de antivirus nao exposta"
        }
      });
      return;
    }

    validatingFile = true;
    renderFileValidationState();

    try {
      const result = await api.validateFile(filePath);
      renderFileValidationResult(result);
    } catch (error) {
      renderFileValidationResult({
        success: false,
        message: "Erro ao chamar funcao do antivirus",
        data: {
          reason: error instanceof Error ? error.message : "Falha desconhecida"
        }
      });
    } finally {
      validatingFile = false;
    }
  }

  function bindEvents() {
    const {
      settingsAntivirusValidateButton,
      settingsAntivirusPathInput,
      settingsAntivirusValidateFileButton
    } = getElements();

    settingsAntivirusValidateButton.addEventListener("click", () => {
      revalidate();
    });

    settingsAntivirusPathInput.addEventListener("blur", () => {
      const nextPath = settingsAntivirusPathInput.value.trim();
      const currentSettings = settingsStore.getAll();
      const cache = currentSettings.antivirusLastValidation || null;
      const shouldClearCache = Boolean(cache && String(cache.path || "") !== nextPath);

      settingsStore.update({
        antivirusPath: nextPath,
        antivirusLastValidation: shouldClearCache ? null : cache
      });

      if (!nextPath) {
        renderStatus(buildOptionalNotConfiguredStatus(""));
        return;
      }

      renderStatus(buildPendingValidationStatus(nextPath));
    });

    settingsAntivirusValidateFileButton.addEventListener("click", () => {
      validateFileManually();
    });
  }

  function bindStatusUpdates() {
    const api = getApi();
    if (!api?.onStatusUpdated) {
      return;
    }

    unsubscribeStatus = api.onStatusUpdated((status) => {
      renderStatus(status);
    });
  }

  async function init() {
    bindEvents();
    bindStatusUpdates();

    const configuredPath = settingsStore.getAll().antivirusPath || "";
    const protectionMode = settingsStore.getAll().securityProtectionMode || "confirm";
    const { settingsAntivirusPathInput, settingsAntivirusFileStatusText } = getElements();
    settingsAntivirusPathInput.value = configuredPath;

    const api = getApi();
    if (api?.syncConfig) {
      await api.syncConfig({
        path: configuredPath,
        protectionMode
      });
    }

    if (api?.setProtectionMode) {
      await api.setProtectionMode(protectionMode);
    }

    settingsAntivirusFileStatusText.classList.add("optional");
    settingsAntivirusFileStatusText.textContent = "Validacao manual opcional. Informe um arquivo e clique em Validar arquivo.";

    if (!configuredPath) {
      renderStatus(buildOptionalNotConfiguredStatus(""));
      return;
    }

    const cachedStatus = getCachedStatusForPath(configuredPath);
    if (cachedStatus) {
      renderStatus(cachedStatus);
      return;
    }

    renderStatus(buildPendingValidationStatus(configuredPath));
  }

  function syncWithSettings(settings) {
    const { settingsAntivirusPathInput } = getElements();
    const nextPath = settings?.antivirusPath ?? "";

    if (document.activeElement !== settingsAntivirusPathInput) {
      settingsAntivirusPathInput.value = nextPath;
    }

    if (!nextPath) {
      renderStatus(buildOptionalNotConfiguredStatus(""));
    } else if (lastStatus?.configuredPath !== nextPath) {
      renderStatus(buildPendingValidationStatus(nextPath));
    }

    const api = getApi();
    if (api?.syncConfig) {
      api.syncConfig({
        path: nextPath,
        protectionMode: settings?.securityProtectionMode || "confirm"
      });
    }

    if (api?.setProtectionMode) {
      api.setProtectionMode(settings?.securityProtectionMode || "confirm");
    }
  }

  function destroy() {
    unsubscribeStatus?.();
  }

  return {
    init,
    revalidate,
    syncWithSettings,
    destroy
  };
}
