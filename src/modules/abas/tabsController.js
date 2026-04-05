import { escapeHtml } from "../utilitarios/text.js";

function createTabTitle(nextIndex) {
  return `Nova aba ${nextIndex}`;
}

function deriveTabTitle(url, fallbackTitle) {
  try {
    const parsed = new URL(url);
    return parsed.hostname || fallbackTitle;
  } catch {
    return fallbackTitle;
  }
}

export function createTabsController({ tabsStore, elements, getDefaultNewTabUrl }) {
  const listeners = new Set();

  function getElements() {
    if (
      !elements.root ||
      !elements.newTabButton ||
      !elements.tabsScroller ||
      !elements.mobileTabsPanel ||
      !elements.mobileTabsList ||
      !elements.mobileTabsCount ||
      !elements.mobileTabsCloseButton ||
      !elements.mobileTabsNewButton ||
      !elements.mobileTabsToggleButtons ||
      !elements.addressInput ||
      !elements.viewportUrl ||
      !elements.viewportContent
    ) {
      throw new Error("Elementos da interface de abas nao foram encontrados.");
    }

    return elements;
  }

  function renderTabs() {
    const { tabsScroller, mobileTabsList, mobileTabsCount } = getElements();
    const tabs = tabsStore.getAll();

    tabsScroller.innerHTML = tabs
      .map(
        (tab) => `
          <article class="tab ${tab.active ? "active" : ""}" data-tab-id="${tab.id}">
            <span class="tab-title">${escapeHtml(tab.title)}</span>
            <button class="tab-close" type="button" aria-label="Fechar aba" data-close-tab-id="${tab.id}">x</button>
          </article>
        `
      )
      .join("");

    const activeTabElement = tabsScroller.querySelector(".tab.active");
    activeTabElement?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });

    mobileTabsList.innerHTML = tabs
      .map(
        (tab, index) => `
          <article class="mobile-tab-card ${tab.active ? "active" : ""}" data-mobile-tab-id="${tab.id}">
            <button class="mobile-tab-open" type="button" data-mobile-open-tab-id="${tab.id}" title="Abrir aba">
              <span class="mobile-tab-index">${index + 1}</span>
              <span class="mobile-tab-content">
                <strong>${escapeHtml(tab.title)}</strong>
                <small>${escapeHtml(tab.url)}</small>
              </span>
            </button>
            <button class="mobile-tab-close" type="button" data-mobile-close-tab-id="${tab.id}" aria-label="Fechar aba">x</button>
          </article>
        `
      )
      .join("");

    mobileTabsCount.textContent = String(tabs.length);
  }

  function render() {
    renderTabs();
  }

  function notifyTabStateChange() {
    const activeTab = tabsStore.getActive();
    listeners.forEach((listener) => listener(activeTab));
  }

  function createNewTab() {
    const nextIndex = tabsStore.getCount() + 1;
    const fallbackTitle = createTabTitle(nextIndex);
    const newTabUrl =
      typeof getDefaultNewTabUrl === "function"
        ? getDefaultNewTabUrl()
        : tabsStore.getDefaultHomeUrl?.() || "https://example.com";

    tabsStore.add({
      title: deriveTabTitle(newTabUrl, fallbackTitle),
      url: newTabUrl,
      homeUrl: newTabUrl
    });

    render();
    notifyTabStateChange();
  }

  function openNewMobileTab() {
    createNewTab();
    toggleMobileTabs(false);
  }

  function open_new_mobile_tab() {
    openNewMobileTab();
  }

  function activateTabById(tabId) {
    const activeTab = tabsStore.getActive();
    if (activeTab?.id === tabId) {
      return;
    }

    tabsStore.setActive(tabId);
    render();
    notifyTabStateChange();
  }

  function closeTabById(tabId) {
    tabsStore.close(tabId);
    render();
    notifyTabStateChange();
  }

  function toggleMobileTabs(forceState) {
    const { mobileTabsPanel } = getElements();
    const nextState = typeof forceState === "boolean" ? forceState : !mobileTabsPanel.classList.contains("open");
    mobileTabsPanel.classList.toggle("open", nextState);
  }

  function show_mobile_tabs(forceState) {
    toggleMobileTabs(forceState);
  }

  function handleTabClick(event) {
    const closeButton = event.target.closest("[data-close-tab-id]");
    if (closeButton) {
      closeTabById(closeButton.dataset.closeTabId);
      return;
    }

    const tabElement = event.target.closest("[data-tab-id]");
    if (!tabElement) {
      return;
    }

    activateTabById(tabElement.dataset.tabId);
  }

  function handleMobileTabClick(event) {
    const closeButton = event.target.closest("[data-mobile-close-tab-id]");
    if (closeButton) {
      closeTabById(closeButton.dataset.mobileCloseTabId);
      return;
    }

    const openButton = event.target.closest("[data-mobile-open-tab-id]");
    if (openButton) {
      activateTabById(openButton.dataset.mobileOpenTabId);
      toggleMobileTabs(false);
    }
  }

  function bindEvents() {
    const {
      newTabButton,
      mobileNewTabButton,
      tabsScroller,
      mobileTabsToggleButtons,
      mobileTabsCloseButton,
      mobileTabsNewButton,
      mobileTabsList
    } = getElements();

    newTabButton.addEventListener("click", createNewTab);
    mobileNewTabButton?.addEventListener("click", createNewTab);
    tabsScroller.addEventListener("click", handleTabClick);
    mobileTabsToggleButtons.forEach((button) => {
      button.addEventListener("click", () => toggleMobileTabs());
    });
    mobileTabsCloseButton.addEventListener("click", () => toggleMobileTabs(false));
    mobileTabsNewButton.addEventListener("click", openNewMobileTab);
    mobileTabsList.addEventListener("click", handleMobileTabClick);
  }

  function init() {
    bindEvents();
    render();
    notifyTabStateChange();
  }

  function onChange(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    init,
    onChange,
    renderTabs: render,
    open_new_mobile_tab,
    show_mobile_tabs
  };
}
