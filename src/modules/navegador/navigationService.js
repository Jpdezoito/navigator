function isLikelyUrl(value) {
  if (!value) {
    return false;
  }

  if (/^https?:\/\//i.test(value) || /^about:/i.test(value)) {
    return true;
  }

  if (value.includes(" ")) {
    return false;
  }

  if (/^localhost(?::\d+)?(\/.*)?$/i.test(value)) {
    return true;
  }

  if (/^(\d{1,3}\.){3}\d{1,3}(?::\d+)?(\/.*)?$/.test(value)) {
    return true;
  }

  return /\.[a-z]{2,}(?:[/:?#]|$)/i.test(value);
}

function normalizeUrl(value) {
  if (/^https?:\/\//i.test(value) || /^about:/i.test(value)) {
    return value;
  }

  return `https://${value}`;
}

function deriveTitleFromUrl(url) {
  if (url.startsWith("about:")) {
    return "Nova aba";
  }

  try {
    const hostname = new URL(url).hostname;
    return hostname || url;
  } catch {
    return url;
  }
}

export function createNavigationService({ tabsStore, settingsStore }) {
  const searchProviders = {
    duckduckgo: "https://duckduckgo.com/?q=",
    google: "https://www.google.com/search?q=",
    bing: "https://www.bing.com/search?q=",
    yahoo: "https://search.yahoo.com/search?p="
  };

  function getSearchEngineBaseUrl() {
    const engine = String(settingsStore?.getAll()?.searchEngine ?? "duckduckgo").toLowerCase();
    return searchProviders[engine] ?? searchProviders.duckduckgo;
  }

  function getHomepage() {
    const homepage = settingsStore?.getAll()?.homepage;
    if (!homepage) {
      return "https://example.com";
    }

    return /^https?:\/\//i.test(homepage) ? homepage : `https://${homepage}`;
  }

  function resolveInputToUrl(rawInput) {
    const input = (rawInput ?? "").trim();

    if (!input) {
      return {
        kind: "blank",
        url: "about:blank"
      };
    }

    if (isLikelyUrl(input)) {
      return {
        kind: "url",
        url: normalizeUrl(input)
      };
    }

    return {
      kind: "search",
      url: `${getSearchEngineBaseUrl()}${encodeURIComponent(input)}`
    };
  }

  function navigateFromInput(input) {
    const resolved = resolveInputToUrl(input);

    const title =
      resolved.kind === "search"
        ? `Pesquisa: ${(input ?? "").trim()}`
        : deriveTitleFromUrl(resolved.url);

    return tabsStore.navigateActive(resolved.url, {
      title
    });
  }

  function navigateToUrl(url, options = {}) {
    if (!url) {
      return null;
    }

    return tabsStore.navigateActive(url, {
      title: options.title ?? deriveTitleFromUrl(url)
    });
  }

  function goBack() {
    return tabsStore.goBackActive();
  }

  function goForward() {
    return tabsStore.goForwardActive();
  }

  function reload() {
    return tabsStore.reloadActive();
  }

  function goHome() {
    const homepage = getHomepage();
    tabsStore.setHomeUrlForAll(homepage);

    return tabsStore.navigateActive(homepage, {
      title: "Inicio"
    });
  }

  return {
    resolveInputToUrl,
    navigateFromInput,
    navigateToUrl,
    getHomepage,
    goBack,
    goForward,
    reload,
    goHome
  };
}
