const MOBILE_BREAKPOINT_PX = 760;

export function createMobileBrowserController({ elements, tabsStore }) {
  let mediaQueryList = null;
  let removeListener = null;

  function setMobileFlag(enabled) {
    document.documentElement.setAttribute("data-mobile-ui", enabled ? "true" : "false");
  }

  function updateMobileTabCount() {
    if (!elements.mobileTabsCount || !tabsStore?.getCount) {
      return;
    }

    elements.mobileTabsCount.textContent = String(tabsStore.getCount());
  }

  function update_mobile_browser_ui() {
    updateMobileTabCount();
  }

  function build_mobile_browser_ui() {
    mediaQueryList = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`);

    const applyMode = () => {
      setMobileFlag(mediaQueryList.matches);
      update_mobile_browser_ui();
    };

    applyMode();

    if (typeof mediaQueryList.addEventListener === "function") {
      mediaQueryList.addEventListener("change", applyMode);
      removeListener = () => mediaQueryList.removeEventListener("change", applyMode);
      return;
    }

    mediaQueryList.addListener(applyMode);
    removeListener = () => mediaQueryList.removeListener(applyMode);
  }

  function destroy() {
    removeListener?.();
  }

  return {
    build_mobile_browser_ui,
    update_mobile_browser_ui,
    destroy
  };
}
