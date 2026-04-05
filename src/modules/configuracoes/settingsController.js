const SEARCH_ENGINES = {
  duckduckgo: "https://duckduckgo.com/?q=",
  google: "https://www.google.com/search?q=",
  bing: "https://www.bing.com/search?q=",
  yahoo: "https://search.yahoo.com/search?p="
};

function normalizeUrl(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return "https://example.com";
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return `https://${trimmed}`;
}

export function createSettingsController({
  settingsStore,
  historyStore,
  favoritesStore,
  tabsStore,
  elements,
  onHistoryCleared,
  onFavoritesCleared,
  onSettingsChanged
}) {
  function getElements() {
    if (
      !elements.settingsPanel ||
      !elements.settingsToggleButton ||
      !elements.mobileSettingsToggleButton ||
      !elements.settingsCloseButton ||
      !elements.settingsHomepageInput ||
      !elements.settingsSearchEngineSelect ||
      !elements.settingsThemeSelect ||
      !elements.themeQuickToggleButton ||
      !elements.settingsDownloadsFolderInput ||
      !elements.settingsAntivirusPathInput ||
      !elements.settingsProtectionModeSelect ||
      !elements.settingsBrowseFolderButton ||
      !elements.settingsClearHistoryButton ||
      !elements.settingsClearFavoritesButton ||
      !elements.settingsBlockPopupsCheckbox ||
      !elements.settingsAskBeforeClosingTabsCheckbox ||
      !elements.settingsRestoreSessionCheckbox
    ) {
      throw new Error("Elementos de configuracoes nao encontrados.");
    }

    return elements;
  }

  function updateThemeUi(theme) {
    const { settingsThemeSelect, themeQuickToggleButton } = getElements();
    settingsThemeSelect.value = theme;
    themeQuickToggleButton.textContent = `Tema: ${theme === "light" ? "Claro" : "Escuro"}`;
  }

  function applyTheme(theme) {
    const nextTheme = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nextTheme);
  }

  async function ensureDownloadsFolder(settings) {
    const api = window.browserApi?.downloads;
    if (!api?.setDefaultDirectory) {
      return;
    }

    await api.setDefaultDirectory(settings.downloadsFolder || "");
  }

  function renderForm() {
    const {
      settingsHomepageInput,
      settingsSearchEngineSelect,
      settingsThemeSelect,
      themeQuickToggleButton,
      settingsDownloadsFolderInput,
      settingsAntivirusPathInput,
      settingsProtectionModeSelect,
      settingsBlockPopupsCheckbox,
      settingsAskBeforeClosingTabsCheckbox,
      settingsRestoreSessionCheckbox
    } = getElements();

    const settings = settingsStore.getAll();

    settingsHomepageInput.value = settings.homepage;
    settingsSearchEngineSelect.value = settings.searchEngine;
    settingsThemeSelect.value = settings.theme;
    settingsDownloadsFolderInput.value = settings.downloadsFolder || "";
    settingsAntivirusPathInput.value = settings.antivirusPath || "";
    settingsProtectionModeSelect.value = settings.securityProtectionMode || "confirm";
    settingsBlockPopupsCheckbox.checked = Boolean(settings.blockPopups);
    settingsAskBeforeClosingTabsCheckbox.checked = Boolean(settings.askBeforeClosingTabs);
    settingsRestoreSessionCheckbox.checked = Boolean(settings.restoreLastSession);

    applyTheme(settings.theme);
    updateThemeUi(settings.theme);
  }

  function saveForm() {
    const {
      settingsHomepageInput,
      settingsSearchEngineSelect,
      settingsThemeSelect,
      settingsDownloadsFolderInput,
      settingsAntivirusPathInput,
      settingsProtectionModeSelect,
      settingsBlockPopupsCheckbox,
      settingsAskBeforeClosingTabsCheckbox,
      settingsRestoreSessionCheckbox
    } = getElements();

    const nextSettings = settingsStore.update({
      homepage: normalizeUrl(settingsHomepageInput.value),
      searchEngine: SEARCH_ENGINES[settingsSearchEngineSelect.value]
        ? settingsSearchEngineSelect.value
        : "duckduckgo",
      theme: settingsThemeSelect.value === "light" ? "light" : "dark",
      downloadsFolder: settingsDownloadsFolderInput.value.trim(),
      antivirusPath: settingsAntivirusPathInput.value.trim(),
      securityProtectionMode: ["alert", "confirm", "block"].includes(settingsProtectionModeSelect.value)
        ? settingsProtectionModeSelect.value
        : "confirm",
      blockPopups: settingsBlockPopupsCheckbox.checked,
      askBeforeClosingTabs: settingsAskBeforeClosingTabsCheckbox.checked,
      restoreLastSession: settingsRestoreSessionCheckbox.checked
    });

    tabsStore.setHomeUrlForAll(nextSettings.homepage);
    applyTheme(nextSettings.theme);
    updateThemeUi(nextSettings.theme);
    ensureDownloadsFolder(nextSettings);
    onSettingsChanged?.(nextSettings);
  }

  function toggleThemeQuickly() {
    const current = settingsStore.getAll().theme;
    const nextTheme = current === "light" ? "dark" : "light";

    const nextSettings = settingsStore.update({
      theme: nextTheme
    });

    applyTheme(nextTheme);
    updateThemeUi(nextTheme);
    onSettingsChanged?.(nextSettings);
  }

  function ensureBrowserProtectionFlag() {
    const settings = settingsStore.getAll();
    if (typeof settings.browserProtectionEnabled === "boolean") {
      return;
    }

    settingsStore.update({
      browserProtectionEnabled: true
    });
  }

  function togglePanel(forceState) {
    const { settingsPanel } = getElements();
    const nextState = typeof forceState === "boolean" ? forceState : !settingsPanel.classList.contains("open");
    settingsPanel.classList.toggle("open", nextState);
  }

  function clearHistory() {
    historyStore.clear();
    onHistoryCleared?.();
  }

  function clearFavorites() {
    favoritesStore.clear();
    onFavoritesCleared?.();
  }

  async function browseFolder() {
    const api = window.browserApi?.downloads;
    if (!api?.selectFolder) {
      return;
    }

    const selected = await api.selectFolder();
    if (!selected) {
      return;
    }

    const { settingsDownloadsFolderInput } = getElements();
    settingsDownloadsFolderInput.value = selected;
    saveForm();
  }

  function bindEvents() {
    const {
      settingsToggleButton,
      mobileSettingsToggleButton,
      settingsCloseButton,
      settingsHomepageInput,
      settingsSearchEngineSelect,
      settingsThemeSelect,
      themeQuickToggleButton,
      settingsDownloadsFolderInput,
      settingsAntivirusPathInput,
      settingsProtectionModeSelect,
      settingsBrowseFolderButton,
      settingsClearHistoryButton,
      settingsClearFavoritesButton,
      settingsBlockPopupsCheckbox,
      settingsAskBeforeClosingTabsCheckbox,
      settingsRestoreSessionCheckbox
    } = getElements();

    settingsToggleButton.addEventListener("click", () => togglePanel());
    mobileSettingsToggleButton.addEventListener("click", () => togglePanel());
    settingsCloseButton.addEventListener("click", () => togglePanel(false));

    settingsHomepageInput.addEventListener("blur", saveForm);
    settingsSearchEngineSelect.addEventListener("change", saveForm);
    settingsThemeSelect.addEventListener("change", saveForm);
    settingsDownloadsFolderInput.addEventListener("blur", saveForm);
    settingsAntivirusPathInput.addEventListener("blur", saveForm);
    settingsProtectionModeSelect.addEventListener("change", saveForm);
    settingsBlockPopupsCheckbox.addEventListener("change", saveForm);
    settingsAskBeforeClosingTabsCheckbox.addEventListener("change", saveForm);
    settingsRestoreSessionCheckbox.addEventListener("change", saveForm);
    themeQuickToggleButton.addEventListener("click", toggleThemeQuickly);

    settingsBrowseFolderButton.addEventListener("click", browseFolder);
    settingsClearHistoryButton.addEventListener("click", clearHistory);
    settingsClearFavoritesButton.addEventListener("click", clearFavorites);
  }

  async function init() {
    ensureBrowserProtectionFlag();
    renderForm();
    bindEvents();
    await ensureDownloadsFolder(settingsStore.getAll());
  }

  function getSearchEngineBaseUrl() {
    const settings = settingsStore.getAll();
    return SEARCH_ENGINES[settings.searchEngine] ?? SEARCH_ENGINES.duckduckgo;
  }

  function getHomepage() {
    const settings = settingsStore.getAll();
    return normalizeUrl(settings.homepage);
  }

  return {
    init,
    getSearchEngineBaseUrl,
    getHomepage,
    renderForm
  };
}
