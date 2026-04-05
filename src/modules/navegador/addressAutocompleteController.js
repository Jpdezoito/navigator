import { escapeHtml } from "../utilitarios/text.js";

const DEFAULT_SUGGESTIONS = [
  { title: "Google", url: "https://google.com" },
  { title: "YouTube", url: "https://youtube.com" },
  { title: "Gmail", url: "https://gmail.com" },
  { title: "GitHub", url: "https://github.com" }
];

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function scoreMatch(value, query) {
  const normalizedValue = normalize(value);
  const normalizedQuery = normalize(query);

  if (!normalizedQuery) {
    return 10;
  }

  if (normalizedValue.startsWith(normalizedQuery)) {
    return 80;
  }

  if (normalizedValue.includes(normalizedQuery)) {
    return 40;
  }

  return 0;
}

function normalizeSource(source) {
  if (source === "autocomplete" || source === "history" || source === "favorite" || source === "default" || source === "online") {
    return source;
  }

  return "default";
}

function sourceLabel(source) {
  const labels = {
    autocomplete: "Recente",
    history: "Historico",
    favorite: "Favorito",
    default: "Sugestao",
    online: "Online"
  };

  return labels[normalizeSource(source)] || labels.default;
}

function scoreSuggestion(suggestion, query) {
  const source = normalizeSource(suggestion.source);
  const sourceWeight = {
    autocomplete: 150,
    favorite: 130,
    history: 110,
    default: 70,
    online: 45
  };

  const urlMatch = scoreMatch(suggestion.url, query);
  const titleMatch = scoreMatch(suggestion.title, query);
  const base = sourceWeight[source] || 50;
  return base + Math.max(urlMatch, titleMatch);
}

function dedupeSuggestions(items) {
  const unique = new Map();

  items.forEach((item) => {
    const key = normalize(item.url || item.query || item.title);
    if (!key) {
      return;
    }

    const current = unique.get(key);
    if (!current) {
      unique.set(key, item);
      return;
    }

    if ((item.weight || 0) > (current.weight || 0)) {
      unique.set(key, item);
    }
  });

  return [...unique.values()];
}

export function createAddressAutocompleteController({
  elements,
  historyStore,
  favoritesStore,
  autocompleteStore,
  onNavigateInput,
  navigationService,
  maxVisibleSuggestions = 8,
  enableOnlineSuggestions = true
}) {
  let suggestions = [];
  let selectedIndex = -1;
  let hideTimer = null;
  let fetchTimer = null;
  let onlineFetchToken = 0;

  function getElements() {
    if (!elements.addressInput || !elements.addressSuggestions || !elements.addressSuggestionsList) {
      throw new Error("Elementos de autocomplete da barra de endereco nao encontrados.");
    }

    return elements;
  }

  async function fetchOnlineSuggestions(query) {
    const trimmed = String(query || "").trim();
    if (!enableOnlineSuggestions || trimmed.length < 2) {
      return [];
    }

    const currentToken = ++onlineFetchToken;

    try {
      const response = await fetch(`https://duckduckgo.com/ac/?q=${encodeURIComponent(trimmed)}&type=list`);
      if (!response.ok) {
        return [];
      }

      const payload = await response.json();
      if (currentToken !== onlineFetchToken) {
        return [];
      }

      return Array.isArray(payload)
        ? payload.slice(0, 4).map((item) => {
            const phrase = String(item?.phrase || "").trim();
            return {
              title: phrase,
              subtitle: "Pesquisar na web",
              url: phrase,
              source: "online",
              kind: "search"
            };
          })
        : [];
    } catch {
      return [];
    }
  }

  function getLocalSuggestions(query) {
    const needle = normalize(query);

    const historySuggestions = historyStore.getAll().slice(0, 200).map((entry) => ({
      title: entry.title || entry.url,
      subtitle: entry.url,
      url: entry.url,
      source: "history",
      kind: "url"
    }));

    const favoriteSuggestions = favoritesStore.getAll().map((entry) => ({
      title: entry.title || entry.url,
      subtitle: entry.url,
      url: entry.url,
      source: "favorite",
      kind: "url"
    }));

    const recentSuggestions = autocompleteStore.queryEntries(query, 120).map((entry) => ({
      title: entry.title || entry.url,
      subtitle: entry.url,
      url: entry.url,
      source: "autocomplete",
      kind: "url"
    }));

    const defaultSuggestions = DEFAULT_SUGGESTIONS.map((entry) => ({
      title: entry.title,
      subtitle: entry.url,
      url: entry.url,
      source: "default",
      kind: "url"
    }));

    const merged = dedupeSuggestions([
      ...recentSuggestions,
      ...favoriteSuggestions,
      ...historySuggestions,
      ...defaultSuggestions
    ]);

    const filtered = merged.filter((item) => {
      if (!needle) {
        return true;
      }

      return normalize(item.url).includes(needle) || normalize(item.title).includes(needle);
    });

    return filtered
      .map((item) => ({
        ...item,
        weight: scoreSuggestion(item, query)
      }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, maxVisibleSuggestions);
  }

  function renderSuggestions() {
    const { addressSuggestions, addressSuggestionsList } = getElements();

    if (!suggestions.length) {
      addressSuggestions.hidden = true;
      addressSuggestionsList.innerHTML = "";
      return;
    }

    addressSuggestions.hidden = false;
    addressSuggestionsList.innerHTML = suggestions
      .map((item, index) => {
        const activeClass = selectedIndex === index ? "is-active" : "";
        return `
          <li>
            <button class="address-suggestion-item ${activeClass}" type="button" data-address-suggestion-index="${index}">
              <span class="address-suggestion-main">
                <strong>${escapeHtml(item.title || item.url)}</strong>
                <small>${escapeHtml(item.subtitle || item.url)}</small>
              </span>
              <span class="address-suggestion-source">${escapeHtml(sourceLabel(item.source))}</span>
            </button>
          </li>
        `;
      })
      .join("");
  }

  function hideSuggestions() {
    const { addressSuggestions, addressSuggestionsList } = getElements();
    selectedIndex = -1;
    suggestions = [];
    addressSuggestions.hidden = true;
    addressSuggestionsList.innerHTML = "";
  }

  function updateSelection(nextIndex) {
    if (!suggestions.length) {
      selectedIndex = -1;
      renderSuggestions();
      return;
    }

    if (nextIndex < 0) {
      selectedIndex = suggestions.length - 1;
    } else if (nextIndex >= suggestions.length) {
      selectedIndex = 0;
    } else {
      selectedIndex = nextIndex;
    }

    renderSuggestions();
  }

  function resolveSuggestionInput(suggestion) {
    if (!suggestion) {
      return "";
    }

    if (suggestion.kind === "search") {
      return suggestion.url;
    }

    return suggestion.url;
  }

  function applySuggestion(suggestion) {
    const { addressInput } = getElements();
    const nextInput = resolveSuggestionInput(suggestion);
    if (!nextInput) {
      return;
    }

    addressInput.value = nextInput;
    hideSuggestions();
    onNavigateInput?.(nextInput);
  }

  async function get_address_bar_suggestions(query) {
    const local = getLocalSuggestions(query);
    if (!query || String(query).trim().length < 2) {
      return local;
    }

    const online = await fetchOnlineSuggestions(query);
    const merged = dedupeSuggestions([...local, ...online])
      .map((item) => ({
        ...item,
        weight: scoreSuggestion(item, query)
      }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, maxVisibleSuggestions);

    return merged;
  }

  function show_address_suggestions() {
    const { addressInput } = getElements();
    clearTimeout(hideTimer);

    if (fetchTimer) {
      clearTimeout(fetchTimer);
    }

    const currentInput = addressInput.value;
    suggestions = getLocalSuggestions(currentInput);
    selectedIndex = -1;
    renderSuggestions();

    fetchTimer = setTimeout(async () => {
      const merged = await get_address_bar_suggestions(currentInput);
      if (addressInput.value !== currentInput) {
        return;
      }

      suggestions = merged;
      selectedIndex = -1;
      renderSuggestions();
    }, 120);
  }

  function save_visited_url(url, title) {
    autocompleteStore.save_visited_url(url, title);
  }

  function clear_history() {
    autocompleteStore.clear_history();
  }

  function load_saved_history() {
    return autocompleteStore.load_saved_history();
  }

  function bindEvents() {
    const { addressInput, addressSuggestionsList, addressSuggestions } = getElements();

    addressInput.addEventListener("input", () => {
      show_address_suggestions();
    });

    addressInput.addEventListener("focus", () => {
      show_address_suggestions();
    });

    addressInput.addEventListener("blur", () => {
      hideTimer = setTimeout(() => {
        hideSuggestions();
      }, 120);
    });

    addressInput.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!suggestions.length) {
          show_address_suggestions();
          return;
        }
        updateSelection(selectedIndex + 1);
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (!suggestions.length) {
          show_address_suggestions();
          return;
        }
        updateSelection(selectedIndex - 1);
        return;
      }

      if (event.key === "Escape") {
        hideSuggestions();
        return;
      }

      if (event.key === "Enter" && selectedIndex >= 0 && suggestions[selectedIndex]) {
        event.preventDefault();
        event.stopImmediatePropagation();
        applySuggestion(suggestions[selectedIndex]);
      }
    });

    addressSuggestionsList.addEventListener("mousedown", (event) => {
      const button = event.target.closest("[data-address-suggestion-index]");
      if (!button) {
        return;
      }

      event.preventDefault();
      const index = Number(button.dataset.addressSuggestionIndex);
      const suggestion = suggestions[index];
      if (!suggestion) {
        return;
      }

      applySuggestion(suggestion);
    });

    document.addEventListener("pointerdown", (event) => {
      if (event.target === addressInput || addressSuggestions.contains(event.target)) {
        return;
      }

      hideSuggestions();
    });
  }

  function init() {
    bindEvents();
  }

  return {
    init,
    get_address_bar_suggestions,
    save_visited_url,
    show_address_suggestions,
    clear_history,
    load_saved_history
  };
}
