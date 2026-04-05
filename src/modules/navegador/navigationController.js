import { createSecurityWarningMarkup } from "../seguranca/securityWarningPage.js";
import { escapeHtml, stripProtocol } from "../utilitarios/text.js";

function createBlankPaneMarkup() {
  return `
    <section class="viewport-pane viewport-pane-blank is-entering">
      <div class="empty-state">
        <h2>Nova aba pronta</h2>
        <p>Digite uma URL ou texto de busca para navegar nesta aba.</p>
      </div>
    </section>
  `;
}

function createFramePaneMarkup(url) {
  return `
    <section class="viewport-pane is-entering">
      <webview
        id="active-webview"
        class="page-frame"
        src="${escapeHtml(url)}"
        title="Conteudo da aba"
      ></webview>
    </section>
  `;
}

function deriveTitleFromUrl(url) {
  try {
    const hostname = new URL(url).hostname;
    return hostname || "Pagina";
  } catch {
    return "Pagina";
  }
}

function toBypassKey(url) {
  return String(url || "").trim().toLowerCase();
}

export function createNavigationController({ tabsStore, navigationService, elements, onVisit }) {
  const listeners = new Set();
  const riskyProceedSet = new Set();
  let resizeRafId = null;
  let viewportResizeObserver = null;

  const state = {
    renderedTabId: null,
    renderedUrl: null,
    activePane: null,
    activeWebview: null
  };

  function getElements() {
    if (
      !elements.addressInput ||
      !elements.viewportUrl ||
      !elements.viewportContent ||
      !elements.backButton ||
      !elements.forwardButton ||
      !elements.reloadButton ||
      !elements.homeButton
    ) {
      throw new Error("Elementos da navegacao nao encontrados.");
    }

    return elements;
  }

  function syncNavButtons(tab) {
    const { backButton, forwardButton } = getElements();
    backButton.disabled = !tab?.canGoBack;
    forwardButton.disabled = !tab?.canGoForward;
  }

  function syncUrlUi(url) {
    const { addressInput, viewportUrl } = getElements();
    addressInput.value = url;
    viewportUrl.textContent = stripProtocol(url);
  }

  function applyHistoryUrl(url, source = "navigation", titleOverride = "") {
    const tab = tabsStore.navigateActive(url, {
      title: titleOverride || deriveTitleFromUrl(url)
    });

    if (tab) {
      syncUrlUi(tab.url);
      syncNavButtons(tab);
      onVisit?.({ tab, source });
      listeners.forEach((listener) => listener(tab));
    }
  }

  function registerRiskyProceed(url) {
    riskyProceedSet.add(toBypassKey(url));
  }

  function consumeRiskyProceed(url) {
    const key = toBypassKey(url);
    if (!riskyProceedSet.has(key)) {
      return false;
    }

    riskyProceedSet.delete(key);
    return true;
  }

  function renderSecurityWarning({ url, reason, riskLevel, canProceed }) {
    const { viewportContent } = getElements();
    viewportContent.innerHTML = createSecurityWarningMarkup({
      url,
      reason,
      level: riskLevel,
      canProceed
    });

    const safeBackButton = viewportContent.querySelector("[data-warning-safe-back]");
    const continueButton = viewportContent.querySelector("[data-warning-continue]");

    safeBackButton?.addEventListener("click", () => {
      const activeTab = tabsStore.getActive();
      if (activeTab?.canGoBack) {
        const tab = navigationService.goBack();
        if (tab) {
          onVisit?.({ tab, source: "security-warning-back" });
        }
        renderActiveTabWithOptions();
        return;
      }

      const tab = navigationService.navigateToUrl("about:blank", {
        title: "Navegacao interrompida"
      });
      if (tab) {
        onVisit?.({ tab, source: "security-warning-blank" });
      }
      renderActiveTabWithOptions();
    });

    continueButton?.addEventListener("click", () => {
      registerRiskyProceed(url);
      const tab = navigationService.navigateToUrl(url, {
        title: deriveTitleFromUrl(url)
      });
      if (tab) {
        onVisit?.({ tab, source: "security-warning-continue" });
      }
      renderActiveTabWithOptions();
    });
  }

  function renderActiveTab() {
    renderActiveTabWithOptions({});
  }

  async function checkUrlBeforeNavigate(url, source = "navigation") {
    if (consumeRiskyProceed(url)) {
      return {
        allowed: true,
        action: "bypass-user-confirmed"
      };
    }

    const api = window.antivirusAPI;
    if (!api?.checkUrl) {
      return {
        allowed: true,
        action: "allow"
      };
    }

    try {
      const result = await api.checkUrl(url, { source });
      if (!result?.success) {
        console.warn("[antivirus][renderer] checkUrl indisponivel, navegacao liberada", result);
        return {
          allowed: true,
          action: "allow",
          reason: "Antivirus indisponivel"
        };
      }

      const decision = result.data?.decision || {};
      const reason = result.data?.reason || "Risco de seguranca detectado";
      const riskLevel = result.data?.riskLevel || (result.data?.dangerous ? "dangerous" : result.data?.suspicious ? "suspicious" : "safe");

      if (decision.showWarning && riskLevel !== "safe") {
        return {
          allowed: false,
          action: decision.action || "warn",
          reason,
          riskLevel,
          canProceed: Boolean(decision.allowProceed),
          result
        };
      }

      if (decision.blocked) {
        return {
          allowed: false,
          action: "block",
          reason,
          riskLevel,
          canProceed: false,
          result
        };
      }

      return {
        allowed: true,
        action: decision.action || "allow",
        reason,
        riskLevel,
        result
      };
    } catch (error) {
      console.error("[antivirus][renderer] Falha ao chamar checkUrl", error);
      return {
        allowed: true,
        action: "allow",
        reason: "Erro na verificacao"
      };
    }
  }

  function bindWebviewProtectionGuards(webview) {
    if (!webview) {
      return;
    }

    const oneShotAllowedLoads = new Set();

    function allowNextLoad(url) {
      oneShotAllowedLoads.add(toBypassKey(url));
      webview.loadURL(url);
    }

    function consumeAllowedLoad(url) {
      const key = toBypassKey(url);
      if (!oneShotAllowedLoads.has(key)) {
        return false;
      }

      oneShotAllowedLoads.delete(key);
      return true;
    }

    function commitFromWebview(source, fallbackUrl = "") {
      const resolvedUrl = fallbackUrl || webview.getURL?.() || "";
      if (!resolvedUrl) {
        return;
      }

      const resolvedTitle = webview.getTitle?.() || "";
      applyHistoryUrl(resolvedUrl, source, resolvedTitle);
    }

    webview.addEventListener("new-window", async (event) => {
      event.preventDefault();
      const targetUrl = event.url;
      const check = await checkUrlBeforeNavigate(targetUrl, "webview-new-window");
      if (!check.allowed) {
        renderSecurityWarning({
          url: targetUrl,
          reason: check.reason,
          riskLevel: check.riskLevel,
          canProceed: check.canProceed
        });
        return;
      }

      const tab = navigationService.navigateToUrl(targetUrl, {
        title: "Link externo"
      });
      onVisit?.({ tab, source: "new-window" });
      renderActiveTabWithOptions();
    });

    webview.addEventListener("will-navigate", async (event) => {
      const targetUrl = event.url;

      if (consumeAllowedLoad(targetUrl)) {
        applyHistoryUrl(targetUrl, "webview-will-navigate");
        return;
      }

      event.preventDefault();
      const check = await checkUrlBeforeNavigate(targetUrl, "webview-will-navigate");
      if (!check.allowed) {
        renderSecurityWarning({
          url: targetUrl,
          reason: check.reason,
          riskLevel: check.riskLevel,
          canProceed: check.canProceed
        });
        console.warn("[antivirus][renderer] Navegacao interna bloqueada", targetUrl, check.reason);
        return;
      }

      allowNextLoad(targetUrl);
    });

    webview.addEventListener("did-redirect-navigation", async (event) => {
      const targetUrl = event.url;
      const check = await checkUrlBeforeNavigate(targetUrl, "webview-redirect");

      if (!check.allowed) {
        webview.stop();
        renderSecurityWarning({
          url: targetUrl,
          reason: check.reason,
          riskLevel: check.riskLevel,
          canProceed: check.canProceed
        });
        console.warn("[antivirus][renderer] Redirecionamento bloqueado", targetUrl, check.reason);
        return;
      }

      applyHistoryUrl(targetUrl, "webview-redirect");
    });

    webview.addEventListener("did-navigate", (event) => {
      commitFromWebview("webview-did-navigate", event.url);
    });

    webview.addEventListener("did-navigate-in-page", (event) => {
      commitFromWebview("webview-did-navigate-in-page", event.url);
    });

    webview.addEventListener("dom-ready", () => {
      commitFromWebview("webview-dom-ready");
    });

    webview.addEventListener("did-stop-loading", () => {
      commitFromWebview("webview-did-stop-loading");
    });

    webview.addEventListener("page-title-updated", (event) => {
      const activeTab = tabsStore.getActive();
      if (!activeTab) {
        return;
      }

      const title = String(event.title || webview.getTitle?.() || "").trim();
      if (!title) {
        return;
      }

      const nextTab = tabsStore.updateActive({ title });
      if (nextTab) {
        listeners.forEach((listener) => listener(nextTab));
      }
    });
  }

  function syncActiveWebviewSize() {
    const { viewportContent } = getElements();
    const pane = state.activePane;
    const target = state.activeWebview;
    if (!pane || !target || !viewportContent) {
      return;
    }

    const rect = viewportContent.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const w = Math.round(rect.width);
    const h = Math.round(rect.height);

    pane.style.cssText =
      `position:absolute;top:0;left:0;width:${w}px;height:${h}px;min-width:0;min-height:0;`;

    target.style.cssText =
      `display:block;position:absolute;top:0;left:0;width:${w}px;height:${h}px;min-width:0;min-height:0;border:0;`;
  }

  function requestWebviewResizeSync() {
    if (resizeRafId !== null) {
      return;
    }

    resizeRafId = window.requestAnimationFrame(() => {
      resizeRafId = null;
      syncActiveWebviewSize();
    });
  }

  function renderActiveTabWithOptions(options = {}) {
    const { addressInput, viewportUrl, viewportContent } = getElements();
    const activeTab = tabsStore.getActive();

    if (!activeTab) {
      return;
    }

    addressInput.value = activeTab.url;
    viewportUrl.textContent = stripProtocol(activeTab.url);

    const tabDidChange = state.renderedTabId !== activeTab.id;
    const urlDidChange = state.renderedUrl !== activeTab.url;
    const mustRebuildViewport = tabDidChange || urlDidChange;

    if (mustRebuildViewport) {
      viewportContent.innerHTML =
        activeTab.url === "about:blank" ? createBlankPaneMarkup() : createFramePaneMarkup(activeTab.url);

      state.activePane = viewportContent.querySelector(".viewport-pane");
      state.activeWebview = viewportContent.querySelector("webview");
      bindWebviewProtectionGuards(state.activeWebview);
      if (!state.activeWebview) {
        state.activePane = null;
      }
      state.renderedTabId = activeTab.id;
      state.renderedUrl = activeTab.url;
      requestWebviewResizeSync();
    } else if (options.forceReload === true && state.activeWebview) {
      state.activeWebview.reload();
      requestWebviewResizeSync();
    }

    syncNavButtons(activeTab);
    listeners.forEach((listener) => listener(activeTab));
    requestWebviewResizeSync();
  }

  async function navigateFromAddressBar() {
    const { addressInput } = getElements();
    const resolved = navigationService.resolveInputToUrl(addressInput.value);

    if (resolved.kind !== "blank") {
      const check = await checkUrlBeforeNavigate(resolved.url, "address-bar");
      if (!check.allowed) {
        renderSecurityWarning({
          url: resolved.url,
          reason: check.reason || "URL suspeita",
          riskLevel: check.riskLevel,
          canProceed: check.canProceed
        });
        return;
      }
    }

    const tab = navigationService.navigateFromInput(addressInput.value);
    renderActiveTabWithOptions();

    if (tab) {
      syncUrlUi(tab.url);
    }
  }

  async function load_mobile_url() {
    await navigateFromAddressBar();
  }

  function getBackTargetUrl() {
    const activeTab = tabsStore.getActive();
    if (!activeTab?.canGoBack) {
      return null;
    }

    const nextIndex = activeTab.historyIndex - 1;
    return activeTab.history[nextIndex] || null;
  }

  function getForwardTargetUrl() {
    const activeTab = tabsStore.getActive();
    if (!activeTab?.canGoForward) {
      return null;
    }

    const nextIndex = activeTab.historyIndex + 1;
    return activeTab.history[nextIndex] || null;
  }

  function bindEvents() {
    const {
      addressInput,
      backButton,
      forwardButton,
      reloadButton,
      homeButton,
      root,
      viewportContent,
      mobileBackButton,
      mobileForwardButton,
      mobileReloadButton,
      mobileHomeButton
    } = getElements();

    function bindClick(button, handler) {
      if (!button) {
        return;
      }

      button.addEventListener("click", handler);
    }

    async function goBackAction() {
      const targetUrl = getBackTargetUrl();
      if (targetUrl) {
        const check = await checkUrlBeforeNavigate(targetUrl, "history-back");
        if (!check.allowed) {
          renderSecurityWarning({
            url: targetUrl,
            reason: check.reason,
            riskLevel: check.riskLevel,
            canProceed: check.canProceed
          });
          return;
        }
      }

      const tab = navigationService.goBack();
      onVisit?.({ tab, source: "back" });
      renderActiveTabWithOptions();
    }

    async function goForwardAction() {
      const targetUrl = getForwardTargetUrl();
      if (targetUrl) {
        const check = await checkUrlBeforeNavigate(targetUrl, "history-forward");
        if (!check.allowed) {
          renderSecurityWarning({
            url: targetUrl,
            reason: check.reason,
            riskLevel: check.riskLevel,
            canProceed: check.canProceed
          });
          return;
        }
      }

      const tab = navigationService.goForward();
      onVisit?.({ tab, source: "forward" });
      renderActiveTabWithOptions();
    }

    async function goHomeAction() {
      const targetUrl = navigationService.getHomepage();
      const check = await checkUrlBeforeNavigate(targetUrl, "home");
      if (!check.allowed) {
        renderSecurityWarning({
          url: targetUrl,
          reason: check.reason,
          riskLevel: check.riskLevel,
          canProceed: check.canProceed
        });
        return;
      }

      const tab = navigationService.goHome();
      onVisit?.({ tab, source: "home" });
      renderActiveTabWithOptions();
    }

    function reloadAction() {
      const tab = navigationService.reload();
      onVisit?.({ tab, source: "reload" });
      renderActiveTabWithOptions({ forceReload: true });
    }

    addressInput.addEventListener("keydown", async (event) => {
      if (event.key !== "Enter") {
        return;
      }

      event.preventDefault();
      await navigateFromAddressBar();
    });

    bindClick(backButton, goBackAction);
    bindClick(mobileBackButton, goBackAction);
    bindClick(forwardButton, goForwardAction);
    bindClick(mobileForwardButton, goForwardAction);
    bindClick(reloadButton, reloadAction);
    bindClick(mobileReloadButton, reloadAction);
    bindClick(homeButton, goHomeAction);
    bindClick(mobileHomeButton, goHomeAction);

    window.addEventListener("resize", () => {
      requestWebviewResizeSync();
    });

    if (typeof ResizeObserver !== "undefined") {
      viewportResizeObserver = new ResizeObserver(() => {
        requestWebviewResizeSync();
      });
      viewportResizeObserver.observe(viewportContent);

      const viewport = viewportContent.closest(".viewport");
      if (viewport) {
        viewportResizeObserver.observe(viewport);
      }
    }
  }

  async function load_mobile_url() {
    await navigateFromAddressBar();
  }

  function init() {
    bindEvents();
    renderActiveTabWithOptions();
  }

  function onChange(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    init,
    renderActiveTab,
    onChange,
    load_mobile_url
  };
}
