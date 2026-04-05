export function createWindowControlsController({ elements }) {
  function getElements() {
    if (!elements.windowMinimizeButton || !elements.windowMaximizeButton || !elements.windowCloseButton) {
      throw new Error("Elementos de controles da janela nao encontrados.");
    }

    return elements;
  }

  function getApi() {
    return window.windowControls || null;
  }

  function applyWindowState(state) {
    const { windowMaximizeButton } = getElements();
    const iconElement = windowMaximizeButton.querySelector(".window-control-icon");
    const isMaximized = Boolean(state?.maximized);

    windowMaximizeButton.setAttribute("aria-label", isMaximized ? "Restaurar janela" : "Maximizar janela");
    windowMaximizeButton.title = isMaximized ? "Restaurar" : "Maximizar";

    if (iconElement) {
      iconElement.innerHTML = isMaximized ? "&#10064;" : "&#9723;";
    }
  }

  async function handleMinimize() {
    const api = getApi();
    if (!api?.minimize) {
      return;
    }

    const nextState = await api.minimize();
    applyWindowState(nextState);
  }

  async function handleToggleMaximize() {
    const api = getApi();
    if (!api?.toggleMaximize) {
      return;
    }

    const nextState = await api.toggleMaximize();
    applyWindowState(nextState);
  }

  async function handleClose() {
    const api = getApi();
    if (!api?.close) {
      return;
    }

    await api.close();
  }

  async function syncInitialState() {
    const api = getApi();
    if (!api?.getState) {
      return;
    }

    const state = await api.getState();
    applyWindowState(state);
  }

  function bindEvents() {
    const { windowMinimizeButton, windowMaximizeButton, windowCloseButton } = getElements();

    windowMinimizeButton.addEventListener("click", () => {
      handleMinimize();
    });

    windowMaximizeButton.addEventListener("click", () => {
      handleToggleMaximize();
    });

    windowCloseButton.addEventListener("click", () => {
      handleClose();
    });
  }

  function bindWindowStateSubscription() {
    const api = getApi();
    if (!api?.onStateChanged) {
      return () => {};
    }

    return api.onStateChanged((state) => {
      applyWindowState(state);
    });
  }

  let unsubscribeState = null;

  async function init() {
    bindEvents();
    unsubscribeState = bindWindowStateSubscription();
    await syncInitialState();
  }

  function destroy() {
    unsubscribeState?.();
  }

  return {
    init,
    destroy
  };
}
