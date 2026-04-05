import { createTabsStore } from "../abas/tabsStore.js";
import { createHistoryStore } from "../historico/historyStore.js";
import { createFavoritesStore } from "../favoritos/favoritesStore.js";
import { createDownloadsStore } from "../downloads/downloadsStore.js";
import { createSettingsStore } from "../configuracoes/settingsStore.js";
import { createAddressAutocompleteStore } from "./addressAutocompleteStore.js";

export function createBrowserCore() {
  const settings = createSettingsStore();
  const settingsSnapshot = settings.getAll();

  const tabs = createTabsStore({
    defaultHomeUrl: settingsSnapshot.homepage
  });
  const history = createHistoryStore();
  const favorites = createFavoritesStore();
  const downloads = createDownloadsStore();
  const autocomplete = createAddressAutocompleteStore();

  return {
    tabs,
    history,
    favorites,
    downloads,
    autocomplete,
    settings
  };
}
