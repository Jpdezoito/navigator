import { createBrowserCore } from "../modules/navegador/browserCore.js";
import { renderMainLayout } from "../modules/interface/layout.js";
import { createTabsController } from "../modules/abas/tabsController.js";
import { createNavigationService } from "../modules/navegador/navigationService.js";
import { createNavigationController } from "../modules/navegador/navigationController.js";
import { createAddressAutocompleteController } from "../modules/navegador/addressAutocompleteController.js";
import { createFavoritesController } from "../modules/favoritos/favoritesController.js";
import { createHistoryController } from "../modules/historico/historyController.js";
import { createDownloadsController } from "../modules/downloads/downloadsController.js";
import { createSettingsController } from "../modules/configuracoes/settingsController.js";
import { createAntivirusController } from "../modules/seguranca/antivirusController.js";
import { createSecurityEventsController } from "../modules/seguranca/securityEventsController.js";
import { createWindowControlsController } from "../modules/interface/windowControlsController.js";
import { createMobileBrowserController } from "../modules/mobile/mobileBrowserController.js";

const appRoot = document.getElementById("app");

if (!window.browserApi && !window.antivirusAPI) {
  console.error("[bootstrap][renderer] preload nao carregado: APIs nao existem no window.");
} else if (!window.antivirusAPI) {
  console.error("[bootstrap][renderer] API dedicada antivirusAPI nao exposta no preload.");
} else if (!window.browserApi?.antivirus) {
  console.warn("[bootstrap][renderer] browserApi.antivirus nao exposta; usando apenas antivirusAPI.");
} else {
  console.info("[bootstrap][renderer] APIs de antivirus encontradas no preload.");
}

if (!appRoot) {
  throw new Error("Elemento #app nao encontrado");
}

const browserCore = createBrowserCore();
const layoutElements = renderMainLayout(appRoot);

let navigationController;
let historyController;
let antivirusController;
let securityEventsController;
let windowControlsController;
let mobileBrowserController;
let addressAutocompleteController;

function registerVisit(tab) {
  if (tab) {
    historyController?.addVisit(tab);
    addressAutocompleteController?.save_visited_url(tab.url, tab.title);
  }
}

function syncAfterNavigation() {
  tabsController.renderTabs();
  navigationController.renderActiveTab();
}

const navigationService = createNavigationService({
  tabsStore: browserCore.tabs,
  settingsStore: browserCore.settings
});

browserCore.tabs.setHomeUrlForAll(navigationService.getHomepage());

const tabsController = createTabsController({
  tabsStore: browserCore.tabs,
  elements: layoutElements,
  getDefaultNewTabUrl: () => navigationService.getHomepage()
});

historyController = createHistoryController({
  historyStore: browserCore.history,
  navigationService,
  elements: layoutElements,
  onNavigate: ({ tab }) => {
    registerVisit(tab);
    syncAfterNavigation();
  }
});

navigationController = createNavigationController({
  tabsStore: browserCore.tabs,
  navigationService,
  elements: layoutElements,
  onVisit: ({ tab }) => {
    registerVisit(tab);
  }
});

addressAutocompleteController = createAddressAutocompleteController({
  elements: layoutElements,
  historyStore: browserCore.history,
  favoritesStore: browserCore.favorites,
  autocompleteStore: browserCore.autocomplete,
  navigationService,
  onNavigateInput: async (inputValue) => {
    layoutElements.addressInput.value = inputValue;
    await navigationController.load_mobile_url();
  }
});

const favoritesController = createFavoritesController({
  favoritesStore: browserCore.favorites,
  tabsStore: browserCore.tabs,
  navigationService,
  elements: layoutElements,
  onNavigate: ({ tab }) => {
    registerVisit(tab);
    syncAfterNavigation();
  }
});

const downloadsController = createDownloadsController({
  downloadsStore: browserCore.downloads,
  elements: layoutElements
});

const settingsController = createSettingsController({
  settingsStore: browserCore.settings,
  historyStore: browserCore.history,
  favoritesStore: browserCore.favorites,
  tabsStore: browserCore.tabs,
  elements: layoutElements,
  onHistoryCleared: () => {
    historyController.renderHistoryList();
  },
  onFavoritesCleared: () => {
    favoritesController.renderFavoritesList();
    favoritesController.syncFromActiveTab();
  },
  onSettingsChanged: () => {
    tabsController.renderTabs();
    const settings = browserCore.settings.getAll();
    antivirusController?.syncWithSettings(settings);
    securityEventsController?.syncWithSettings(settings);
  }
});

antivirusController = createAntivirusController({
  settingsStore: browserCore.settings,
  elements: layoutElements
});

securityEventsController = createSecurityEventsController({
  settingsStore: browserCore.settings,
  elements: layoutElements
});

windowControlsController = createWindowControlsController({
  elements: layoutElements
});

mobileBrowserController = createMobileBrowserController({
  elements: layoutElements,
  tabsStore: browserCore.tabs
});

tabsController.onChange(() => {
  navigationController.renderActiveTab();
  favoritesController.syncFromActiveTab();
  mobileBrowserController.update_mobile_browser_ui();
});

navigationController.onChange(() => {
  tabsController.renderTabs();
  favoritesController.syncFromActiveTab();
  mobileBrowserController.update_mobile_browser_ui();
});

addressAutocompleteController.init();
navigationController.init();
tabsController.init();
favoritesController.init();
historyController.init();
downloadsController.init();
settingsController.init();
antivirusController.init();
securityEventsController.init();
windowControlsController.init();
mobileBrowserController.build_mobile_browser_ui();

const initialActiveTab = browserCore.tabs.getActive();
if (initialActiveTab) {
  registerVisit(initialActiveTab);
}
