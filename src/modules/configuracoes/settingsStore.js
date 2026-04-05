import { createSettingsStorage } from "./settingsStorage.js";

const DEFAULT_SETTINGS = {
  homepage: "https://example.com",
  searchEngine: "duckduckgo",
  theme: "dark",
  downloadsFolder: "",
  antivirusPath: "",
  securityProtectionMode: "confirm",
  browserProtectionEnabled: true,
  antivirusLastValidation: null,
  blockPopups: true,
  askBeforeClosingTabs: true,
  restoreLastSession: false
};

const LEGACY_ANTIVIRUS_PATH = "C:\\Users\\José Paulo Siqueira\\Desktop\\antvirus\\SentinelaPC";

export function createSettingsStore({ storage = createSettingsStorage() } = {}) {
  const settings = {
    ...DEFAULT_SETTINGS,
    ...storage.load()
  };

  if (settings.antivirusPath === LEGACY_ANTIVIRUS_PATH) {
    settings.antivirusPath = "";
    settings.antivirusLastValidation = null;
  }

  function persist() {
    storage.save(settings);
  }

  return {
    getAll() {
      return { ...settings };
    },
    update(partialSettings) {
      Object.assign(settings, partialSettings);
      persist();
      return { ...settings };
    },
    reset() {
      Object.keys(settings).forEach((key) => {
        delete settings[key];
      });

      Object.assign(settings, DEFAULT_SETTINGS);
      persist();
      return { ...settings };
    }
  };
}
