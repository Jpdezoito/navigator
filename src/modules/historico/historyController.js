import { escapeHtml, stripProtocol } from "../utilitarios/text.js";

function formatTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function createHistoryController({ historyStore, navigationService, elements, onNavigate }) {
  let searchTerm = "";

  function getElements() {
    if (
      !elements.historyPanel ||
      !elements.historyList ||
      !elements.historyEmpty ||
      !elements.historyToggleButton ||
      !elements.historyCloseButton ||
      !elements.historySearchInput ||
      !elements.historyClearButton
    ) {
      throw new Error("Elementos de historico nao encontrados.");
    }

    return elements;
  }

  function getFilteredEntries() {
    return searchTerm ? historyStore.search(searchTerm) : historyStore.getAll();
  }

  function renderHistoryList() {
    const { historyList, historyEmpty } = getElements();
    const entries = getFilteredEntries();

    historyList.innerHTML = entries
      .map(
        (entry) => `
          <article class="history-item" data-history-id="${entry.id}">
            <button class="history-open" type="button" data-open-history-id="${entry.id}" title="Abrir no navegador">
              <span class="history-title">${escapeHtml(entry.title || stripProtocol(entry.url))}</span>
              <span class="history-url">${escapeHtml(stripProtocol(entry.url))}</span>
              <span class="history-time">${escapeHtml(formatTime(entry.visitedAt))}</span>
            </button>
          </article>
        `
      )
      .join("");

    historyEmpty.hidden = entries.length > 0;
  }

  function togglePanel(forceState) {
    const { historyPanel } = getElements();
    const nextState = typeof forceState === "boolean" ? forceState : !historyPanel.classList.contains("open");
    historyPanel.classList.toggle("open", nextState);
  }

  function openHistoryItemById(id) {
    const entry = historyStore.getById(id);
    if (!entry) {
      return;
    }

    const tab = navigationService.navigateToUrl(entry.url, {
      title: entry.title
    });

    onNavigate?.({
      tab,
      source: "history-open"
    });

    togglePanel(false);
  }

  function clearHistory() {
    historyStore.clear();
    renderHistoryList();
  }

  function handleListClick(event) {
    const openButton = event.target.closest("[data-open-history-id]");
    if (openButton) {
      openHistoryItemById(openButton.dataset.openHistoryId);
    }
  }

  function bindEvents() {
    const {
      historyToggleButton,
      mobileHistoryToggleButton,
      historyCloseButton,
      historySearchInput,
      historyClearButton,
      historyList
    } = getElements();

    historyToggleButton.addEventListener("click", () => togglePanel());
    mobileHistoryToggleButton?.addEventListener("click", () => togglePanel());
    historyCloseButton.addEventListener("click", () => togglePanel(false));

    historySearchInput.addEventListener("input", (event) => {
      searchTerm = event.target.value.trim();
      renderHistoryList();
    });

    historyClearButton.addEventListener("click", clearHistory);
    historyList.addEventListener("click", handleListClick);
  }

  function addVisit(entry) {
    if (!entry?.url || entry.url === "about:blank") {
      return;
    }

    historyStore.add({
      title: entry.title,
      url: entry.url
    });

    renderHistoryList();
  }

  function init() {
    bindEvents();
    renderHistoryList();
  }

  return {
    init,
    addVisit,
    renderHistoryList
  };
}
