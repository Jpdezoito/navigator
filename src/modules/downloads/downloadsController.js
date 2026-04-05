import { escapeHtml } from "../utilitarios/text.js";

function formatBytes(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB"];
  let size = value;
  let idx = 0;

  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024;
    idx += 1;
  }

  return `${size.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatStatus(status) {
  const labels = {
    pending: "Pendente",
    downloading: "Baixando",
    interrupted: "Interrompido",
    completed: "Concluido",
    cancelled: "Cancelado"
  };

  return labels[status] ?? status;
}

function formatSecurityScan(scan) {
  if (!scan) {
    return "Aguardando verificacao de seguranca";
  }

  const labels = {
    clean: "Verificado: sem ameacas",
    suspicious: "Alerta: arquivo suspeito",
    infected: "Alerta: arquivo suspeito",
    offline: "Antivirus offline",
    unavailable: "Antivirus indisponivel",
    error: "Erro no escaneamento"
  };

  const label = labels[scan.status] ?? "Status de seguranca desconhecido";
  const reason = scan.reason ? ` (${scan.reason})` : "";
  return `${label}${reason}`;
}

export function createDownloadsController({ downloadsStore, elements }) {
  let unsubscribeMainUpdates = null;
  let renderScheduled = false;

  function getElements() {
    if (
      !elements.downloadsPanel ||
      !elements.downloadsToggleButton ||
      !elements.downloadsCloseButton ||
      !elements.downloadsList ||
      !elements.downloadsEmpty
    ) {
      throw new Error("Elementos de downloads nao encontrados.");
    }

    return elements;
  }

  function renderListNow() {
    const { downloadsList, downloadsEmpty } = getElements();
    const items = downloadsStore.getAll();

    downloadsList.innerHTML = items
      .map(
        (item) => `
          <article class="download-item" data-download-id="${item.id}">
            <div class="download-main">
              <div class="download-title">${escapeHtml(item.fileName || "Arquivo")}</div>
              <div class="download-meta">${escapeHtml(formatStatus(item.status))} • ${escapeHtml(
                formatBytes(item.receivedBytes)
              )} / ${escapeHtml(formatBytes(item.totalBytes))}</div>
              <div class="download-destination" title="${escapeHtml(item.destinationFolder)}">${escapeHtml(
                item.destinationFolder || "Pasta nao definida"
              )}</div>
              <div class="download-meta">${escapeHtml(formatSecurityScan(item.securityScan))}</div>
              <div class="download-progress-track">
                <div class="download-progress-fill" style="width: ${Math.max(0, Math.min(100, item.progress))}%"></div>
              </div>
            </div>
            <div class="download-actions">
              <button class="download-open-folder" type="button" data-open-folder-id="${item.id}">Abrir pasta</button>
              <button class="download-remove" type="button" data-remove-download-id="${item.id}">Remover</button>
            </div>
          </article>
        `
      )
      .join("");

    downloadsEmpty.hidden = items.length > 0;
  }

  function renderList() {
    if (renderScheduled) {
      return;
    }

    renderScheduled = true;
    requestAnimationFrame(() => {
      renderScheduled = false;
      renderListNow();
    });
  }

  function togglePanel(forceState) {
    const { downloadsPanel } = getElements();
    const nextState = typeof forceState === "boolean" ? forceState : !downloadsPanel.classList.contains("open");
    downloadsPanel.classList.toggle("open", nextState);
  }

  async function loadInitialItems() {
    const api = window.browserApi?.downloads;
    if (!api?.getItems) {
      renderList();
      return;
    }

    const items = await api.getItems();
    downloadsStore.setAll(items);
    renderList();
  }

  async function openFolderById(id) {
    const api = window.browserApi?.downloads;
    if (!api?.openFolder) {
      return;
    }

    await api.openFolder(id);
  }

  async function removeById(id) {
    const api = window.browserApi?.downloads;
    if (api?.removeItem) {
      await api.removeItem(id);
    }

    downloadsStore.removeById(id);
    renderList();
  }

  function handleListClick(event) {
    const openFolderButton = event.target.closest("[data-open-folder-id]");
    if (openFolderButton) {
      openFolderById(openFolderButton.dataset.openFolderId);
      return;
    }

    const removeButton = event.target.closest("[data-remove-download-id]");
    if (removeButton) {
      removeById(removeButton.dataset.removeDownloadId);
    }
  }

  function bindMainUpdates() {
    const api = window.browserApi?.downloads;
    if (!api?.onUpdated) {
      return;
    }

    unsubscribeMainUpdates = api.onUpdated((item) => {
      downloadsStore.upsert(item);
      renderList();
    });
  }

  function bindEvents() {
    const { downloadsToggleButton, mobileDownloadsToggleButton, downloadsCloseButton, downloadsList } = getElements();

    downloadsToggleButton.addEventListener("click", () => togglePanel());
    mobileDownloadsToggleButton?.addEventListener("click", () => togglePanel());
    downloadsCloseButton.addEventListener("click", () => togglePanel(false));
    downloadsList.addEventListener("click", handleListClick);
  }

  async function init() {
    bindEvents();
    bindMainUpdates();
    await loadInitialItems();
  }

  function destroy() {
    unsubscribeMainUpdates?.();
  }

  return {
    init,
    destroy,
    renderList
  };
}
