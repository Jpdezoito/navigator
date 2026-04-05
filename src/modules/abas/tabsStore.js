import { createId } from "../utilitarios/id.js";

const FALLBACK_HOMEPAGE = "https://example.com";

function normalizeHomepageUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return FALLBACK_HOMEPAGE;
  }

  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      return FALLBACK_HOMEPAGE;
    }

    return FALLBACK_HOMEPAGE;
  }

  try {
    return new URL(`https://${raw}`).toString();
  } catch {
    return FALLBACK_HOMEPAGE;
  }
}

function createTabData(options = {}) {
  const initialUrl = options.url ?? "about:blank";
  const homeUrl = normalizeHomepageUrl(options.homeUrl);

  return {
    id: createId("tab"),
    title: options.title ?? "Nova aba",
    url: initialUrl,
    homeUrl,
    history: options.history ?? [initialUrl],
    historyIndex: options.historyIndex ?? 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function deriveTitleFromUrl(url) {
  if (!url || url === "about:blank") {
    return "Nova aba";
  }

  try {
    return new URL(url).hostname || url;
  } catch {
    return url;
  }
}

export function createTabsStore(options = {}) {
  const defaultHomeUrl = normalizeHomepageUrl(options.defaultHomeUrl);
  const tabs = [
    createTabData({
      title: "Inicio",
      url: defaultHomeUrl,
      homeUrl: defaultHomeUrl
    })
  ];
  let activeTabId = tabs[0].id;

  function getIndexById(tabId) {
    return tabs.findIndex((tab) => tab.id === tabId);
  }

  function touch(tab) {
    return {
      ...tab,
      updatedAt: new Date().toISOString()
    };
  }

  function getTabById(tabId) {
    const index = getIndexById(tabId);
    if (index === -1) {
      return null;
    }

    return tabs[index];
  }

  function toViewModel(tab) {
    const canGoBack = tab.historyIndex > 0;
    const canGoForward = tab.historyIndex < tab.history.length - 1;

    return {
      ...tab,
      canGoBack,
      canGoForward,
      active: tab.id === activeTabId
    };
  }

  function ensureActiveTab() {
    if (tabs.length === 0) {
      const fallback = createTabData();
      tabs.push(fallback);
      activeTabId = fallback.id;
      return;
    }

    const activeExists = tabs.some((tab) => tab.id === activeTabId);
    if (!activeExists) {
      activeTabId = tabs[0].id;
    }
  }

  return {
    getAll() {
      return tabs.map((tab) => toViewModel(tab));
    },
    getActive() {
      ensureActiveTab();
      const activeTab = tabs.find((tab) => tab.id === activeTabId);
      return activeTab ? toViewModel(activeTab) : null;
    },
    add(options = {}) {
      const tab = createTabData(options);
      tabs.push(tab);
      activeTabId = tab.id;
      return toViewModel(tab);
    },
    setActive(tabId) {
      const index = getIndexById(tabId);
      if (index === -1) {
        return null;
      }

      activeTabId = tabs[index].id;
      return toViewModel(tabs[index]);
    },
    close(tabId) {
      const index = getIndexById(tabId);
      if (index === -1) {
        return null;
      }

      const [removed] = tabs.splice(index, 1);

      if (removed.id === activeTabId && tabs.length > 0) {
        const nextActiveIndex = Math.max(0, index - 1);
        activeTabId = tabs[nextActiveIndex].id;
      }

      ensureActiveTab();
      return toViewModel(removed);
    },
    update(tabId, patch = {}) {
      const index = getIndexById(tabId);
      if (index === -1) {
        return null;
      }

      tabs[index] = {
        ...tabs[index],
        ...patch,
        updatedAt: new Date().toISOString()
      };

      return toViewModel(tabs[index]);
    },
    updateActive(patch = {}) {
      ensureActiveTab();
      return this.update(activeTabId, patch);
    },
    navigate(tabId, url, options = {}) {
      const index = getIndexById(tabId);
      if (index === -1) {
        return null;
      }

      const currentTab = tabs[index];
      const previousHistory = currentTab.history.slice(0, currentTab.historyIndex + 1);
      const shouldPushHistory = options.force !== true && previousHistory[previousHistory.length - 1] === url;

      const nextHistory = shouldPushHistory ? previousHistory : [...previousHistory, url];
      const nextIndex = shouldPushHistory ? previousHistory.length - 1 : nextHistory.length - 1;

      tabs[index] = touch({
        ...currentTab,
        title: options.title ?? currentTab.title,
        url,
        history: nextHistory,
        historyIndex: nextIndex
      });

      return toViewModel(tabs[index]);
    },
    navigateActive(url, options = {}) {
      ensureActiveTab();
      return this.navigate(activeTabId, url, options);
    },
    goBack(tabId) {
      const tab = getTabById(tabId);
      if (!tab || tab.historyIndex <= 0) {
        return null;
      }

      const nextHistoryIndex = tab.historyIndex - 1;
      const previousUrl = tab.history[nextHistoryIndex];

      return this.update(tabId, {
        title: deriveTitleFromUrl(previousUrl),
        url: previousUrl,
        historyIndex: nextHistoryIndex
      });
    },
    goBackActive() {
      ensureActiveTab();
      return this.goBack(activeTabId);
    },
    goForward(tabId) {
      const tab = getTabById(tabId);
      if (!tab || tab.historyIndex >= tab.history.length - 1) {
        return null;
      }

      const nextHistoryIndex = tab.historyIndex + 1;
      const nextUrl = tab.history[nextHistoryIndex];

      return this.update(tabId, {
        title: deriveTitleFromUrl(nextUrl),
        url: nextUrl,
        historyIndex: nextHistoryIndex
      });
    },
    goForwardActive() {
      ensureActiveTab();
      return this.goForward(activeTabId);
    },
    reloadActive() {
      ensureActiveTab();
      const activeTab = getTabById(activeTabId);
      if (!activeTab) {
        return null;
      }

      return toViewModel(touch(activeTab));
    },
    goHomeActive() {
      ensureActiveTab();
      const activeTab = getTabById(activeTabId);
      if (!activeTab) {
        return null;
      }

      return this.navigate(activeTab.id, activeTab.homeUrl, {
        title: "Inicio"
      });
    },
    setHomeUrlForAll(homeUrl) {
      const normalizedHome = normalizeHomepageUrl(homeUrl);
      tabs.forEach((tab, index) => {
        tabs[index] = touch({
          ...tab,
          homeUrl: normalizedHome
        });
      });

      return this.getAll();
    },
    getDefaultHomeUrl() {
      const activeTab = this.getActive();
      return activeTab?.homeUrl || defaultHomeUrl;
    },
    getCount() {
      return tabs.length;
    }
  };
}
