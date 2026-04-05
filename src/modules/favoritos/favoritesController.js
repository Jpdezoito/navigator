import { escapeHtml, stripProtocol } from "../utilitarios/text.js";

export function createFavoritesController({ favoritesStore, tabsStore, navigationService, elements, onNavigate }) {
  function getElements() {
    if (
      !elements.favoriteButton ||
      !elements.favoritesPanel ||
      !elements.favoritesList ||
      !elements.favoritesEmpty ||
      !elements.favoritesToggleButton ||
      !elements.favoritesCloseButton
    ) {
      throw new Error("Elementos de favoritos nao encontrados.");
    }

    return elements;
  }

  function getActiveTab() {
    return tabsStore.getActive();
  }

  function renderFavoriteButtonState() {
    const { favoriteButton } = getElements();
    const activeTab = getActiveTab();

    const isFavorite = activeTab?.url ? favoritesStore.isFavorite(activeTab.url) : false;
    favoriteButton.classList.toggle("active", isFavorite);
  }

  function renderFavoritesList() {
    const { favoritesList, favoritesEmpty } = getElements();
    const items = favoritesStore.getAll();

    favoritesList.innerHTML = items
      .map(
        (item) => `
          <article class="favorite-item" data-favorite-id="${item.id}">
            <button class="favorite-open" type="button" data-open-favorite-id="${item.id}" title="Abrir favorito">
              <span class="favorite-title">${escapeHtml(item.title || stripProtocol(item.url))}</span>
              <span class="favorite-url">${escapeHtml(stripProtocol(item.url))}</span>
            </button>
            <button class="favorite-remove" type="button" data-remove-favorite-id="${item.id}" aria-label="Remover favorito">x</button>
          </article>
        `
      )
      .join("");

    favoritesEmpty.hidden = items.length > 0;
  }

  function togglePanel(forceState) {
    const { favoritesPanel } = getElements();
    const nextState = typeof forceState === "boolean" ? forceState : !favoritesPanel.classList.contains("open");
    favoritesPanel.classList.toggle("open", nextState);
  }

  function addCurrentPageToFavorites() {
    const activeTab = getActiveTab();
    if (!activeTab || activeTab.url === "about:blank") {
      return;
    }

    favoritesStore.add({
      title: activeTab.title,
      url: activeTab.url
    });

    renderFavoritesList();
    renderFavoriteButtonState();
  }

  function openFavoriteById(favoriteId) {
    const item = favoritesStore.getById(favoriteId);
    if (!item) {
      return;
    }

    const tab = navigationService.navigateToUrl(item.url, { title: item.title });
    onNavigate?.({ tab, source: "favorite-open" });
  }

  function removeFavoriteById(favoriteId) {
    favoritesStore.removeById(favoriteId);
    renderFavoritesList();
    renderFavoriteButtonState();
  }

  function handleFavoritesListClick(event) {
    const removeButton = event.target.closest("[data-remove-favorite-id]");
    if (removeButton) {
      removeFavoriteById(removeButton.dataset.removeFavoriteId);
      return;
    }

    const openButton = event.target.closest("[data-open-favorite-id]");
    if (openButton) {
      openFavoriteById(openButton.dataset.openFavoriteId);
      togglePanel(false);
    }
  }

  function bindEvents() {
    const { favoriteButton, favoritesToggleButton, mobileFavoritesToggleButton, favoritesCloseButton, favoritesList } = getElements();

    favoriteButton.addEventListener("click", addCurrentPageToFavorites);
    favoritesToggleButton.addEventListener("click", () => togglePanel());
    mobileFavoritesToggleButton?.addEventListener("click", () => togglePanel());
    favoritesCloseButton.addEventListener("click", () => togglePanel(false));
    favoritesList.addEventListener("click", handleFavoritesListClick);
  }

  function syncFromActiveTab() {
    renderFavoriteButtonState();
  }

  function init() {
    bindEvents();
    renderFavoritesList();
    renderFavoriteButtonState();
  }

  return {
    init,
    syncFromActiveTab,
    renderFavoritesList
  };
}
