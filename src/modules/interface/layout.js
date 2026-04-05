export function renderMainLayout(container) {
  container.innerHTML = `
    <section class="app-shell" id="browser-app">
      <header class="browser-top" id="browser-top" aria-label="Barra superior integrada do navegador">
        <section class="top-row" data-drag-region>
          <div class="brand-wrap" title="Meu Navegador">
            <span class="brand-dot" aria-hidden="true"></span>
            <div class="brand-meta">
              <strong>Meu Navegador</strong>
              <span class="brand-subtitle">Seguro</span>
            </div>
          </div>

          <section class="tabbar" aria-label="Abas">
            <div class="tabs-scroller" data-tabs-scroller></div>
          </section>

          <div class="window-controls" aria-label="Controles da janela">
            <button class="window-control-btn" type="button" aria-label="Minimizar janela" data-window-minimize>
              <span class="window-control-icon" aria-hidden="true">&#9472;</span>
            </button>
            <button class="window-control-btn" type="button" aria-label="Maximizar janela" data-window-maximize>
              <span class="window-control-icon" aria-hidden="true">&#9723;</span>
            </button>
            <button class="window-control-btn danger" type="button" aria-label="Fechar janela" data-window-close>
              <span class="window-control-icon" aria-hidden="true">&#10005;</span>
            </button>
          </div>
        </section>

        <nav class="toolbar-row" aria-label="Barra de navegacao">
          <div class="nav-controls">
            <button class="icon-btn" type="button" aria-label="Voltar">&larr;</button>
            <button class="icon-btn" type="button" aria-label="Avancar">&rarr;</button>
            <button class="icon-btn" type="button" aria-label="Recarregar">&#8635;</button>
            <button class="icon-btn" type="button" aria-label="Home">&#8962;</button>
          </div>

          <label class="address-wrap" aria-label="Barra de endereco">
            <span class="address-lock">&#128274;</span>
            <input
              class="address-input"
              type="text"
              value=""
              placeholder="Digite uma URL ou termo de busca"
              aria-label="Endereco"
              data-address-input
            />
            <section class="address-suggestions" data-address-suggestions hidden>
              <ul class="address-suggestions-list" data-address-suggestions-list></ul>
            </section>
          </label>

          <button class="icon-btn favorite-btn" type="button" aria-label="Favoritar pagina atual" title="Favoritar pagina atual">
            &#9734;
          </button>

          <button class="action-pill" type="button" aria-label="Nova aba">+ Nova Aba</button>
          <button class="action-pill ghost" type="button" aria-label="Alternar tema" data-theme-quick-toggle>Tema: Escuro</button>

          <button class="menu-btn" type="button" aria-label="Abrir configuracoes" data-settings-toggle>
            <span></span>
            <span></span>
            <span></span>
          </button>

          <button class="mobile-tabs-toggle" type="button" data-mobile-tabs-toggle aria-label="Abrir abas no mobile">
            <span class="mobile-tabs-icon" aria-hidden="true">▦</span>
            <span class="mobile-tabs-count" data-mobile-tabs-count>1</span>
          </button>
        </nav>
      </header>

      <main class="main-view" id="browser-content" aria-label="Area principal para abrir paginas">
        <section class="content-stage" aria-label="Area de conteudo das abas">
          <section class="viewport tab-panel active">
            <header class="viewport-top">
              <span class="viewport-chip">Pagina</span>
              <span class="viewport-url" data-viewport-url>about:blank</span>
              <button
                class="protection-indicator"
                type="button"
                data-protection-indicator
                data-protection-toggle
                aria-label="Alternar protecao do navegador"
                aria-pressed="true"
                title="Clique para ativar ou desativar a protecao"
              >
                Protecao: ativada
              </button>
              <span class="protection-last-event" data-protection-last-event>Sem eventos recentes</span>
              <button class="downloads-toggle" type="button" data-downloads-toggle>Downloads</button>
              <button class="history-toggle" type="button" data-history-toggle>Historico</button>
              <button class="favorites-toggle" type="button" data-favorites-toggle>Favoritos</button>
            </header>

            <section class="tab-content" aria-label="Conteudo da aba ativa">
              <div class="page-host viewport-content" id="active-webview-host" data-viewport-content></div>
            </section>
          </section>
        </section>

        <section class="mobile-bottom-bar" aria-label="Acoes mobile">
          <button class="mobile-action-btn" type="button" data-mobile-back aria-label="Voltar">
            <span aria-hidden="true">&#8592;</span>
            <small>Voltar</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-forward aria-label="Avancar">
            <span aria-hidden="true">&#8594;</span>
            <small>Avancar</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-home aria-label="Home">
            <span aria-hidden="true">&#8962;</span>
            <small>Home</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-reload aria-label="Recarregar">
            <span aria-hidden="true">&#8635;</span>
            <small>Atualizar</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-new-tab aria-label="Nova aba">
            <span aria-hidden="true">+</span>
            <small>Nova Aba</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-tabs-toggle aria-label="Abas abertas">
            <span aria-hidden="true">▦</span>
            <small>Abas</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-favorites-toggle aria-label="Favoritos">
            <span aria-hidden="true">&#9733;</span>
            <small>Favoritos</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-history-toggle aria-label="Historico">
            <span aria-hidden="true">&#9783;</span>
            <small>Historico</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-downloads-toggle aria-label="Downloads">
            <span aria-hidden="true">&#8681;</span>
            <small>Downloads</small>
          </button>
          <button class="mobile-action-btn" type="button" data-mobile-settings-toggle aria-label="Configuracoes">
            <span aria-hidden="true">&#9881;</span>
            <small>Ajustes</small>
          </button>
        </section>

        <aside class="mobile-tabs-panel" data-mobile-tabs-panel aria-label="Gerenciador de abas mobile">
          <header class="mobile-tabs-header">
            <h3>Abas abertas</h3>
            <button class="mobile-tabs-close" type="button" data-mobile-tabs-close aria-label="Fechar gerenciador de abas">x</button>
          </header>
          <div class="mobile-tabs-actions">
            <button class="mobile-tabs-new" type="button" data-mobile-tabs-new>+ Nova aba</button>
          </div>
          <div class="mobile-tabs-list" data-mobile-tabs-list></div>
        </aside>

        <aside class="downloads-panel" data-downloads-panel aria-label="Painel de downloads">
          <header class="downloads-header">
            <h3>Downloads</h3>
            <button class="downloads-close" type="button" data-downloads-close aria-label="Fechar downloads">x</button>
          </header>

          <p class="downloads-empty" data-downloads-empty>Nenhum download registrado ainda.</p>
          <div class="downloads-list" data-downloads-list></div>
        </aside>

        <aside class="settings-panel" data-settings-panel aria-label="Painel de configuracoes">
          <header class="settings-header">
            <h3>Configuracoes</h3>
            <button class="settings-close" type="button" data-settings-close aria-label="Fechar configuracoes">x</button>
          </header>

          <section class="settings-body">
            <article class="settings-group">
              <h4>Navegacao</h4>
              <label class="settings-field">
                <span>Pagina inicial</span>
                <input type="text" data-settings-homepage />
              </label>

              <label class="settings-field">
                <span>Mecanismo de busca</span>
                <select data-settings-search-engine>
                  <option value="duckduckgo">DuckDuckGo</option>
                  <option value="google">Google</option>
                  <option value="bing">Bing</option>
                  <option value="yahoo">Yahoo</option>
                </select>
              </label>
            </article>

            <article class="settings-group">
              <h4>Aparencia</h4>
              <label class="settings-field">
                <span>Tema</span>
                <select data-settings-theme>
                  <option value="dark">Escuro</option>
                  <option value="light">Claro</option>
                </select>
              </label>
            </article>

            <article class="settings-group">
              <h4>Downloads</h4>
              <label class="settings-field">
                <span>Pasta padrao</span>
                <input type="text" data-settings-downloads-folder />
              </label>
              <button class="settings-inline-action" type="button" data-settings-browse-folder>Escolher pasta</button>
            </article>

            <article class="settings-group">
              <h4>Integracao com antivirus</h4>
              <p class="settings-antivirus-helper">
                A integracao com antivirus e opcional. O navegador funciona normalmente sem configuracao.
              </p>
              <label class="settings-field">
                <span>Caminho do antivirus</span>
                <input type="text" data-settings-antivirus-path placeholder="Ex.: C:/Program Files/MeuAntivirus" />
              </label>
              <label class="settings-field">
                <span>Modo de protecao em tempo real</span>
                <select data-settings-protection-mode>
                  <option value="alert">Somente alertar</option>
                  <option value="confirm">Alertar e pedir confirmacao</option>
                  <option value="block">Bloquear automaticamente</option>
                </select>
              </label>
              <button class="settings-inline-action" type="button" data-settings-antivirus-validate>Validar integracao</button>
              <p class="settings-security-status optional" data-settings-antivirus-status>
                Integracao opcional nao configurada.
              </p>

              <details class="settings-antivirus-tutorial" data-settings-antivirus-tutorial>
                <summary>Como ativar o antivirus no navegador</summary>
                <div class="settings-antivirus-tutorial-body">
                  <p>A integracao com antivirus e opcional e o navegador funciona normalmente sem ela.</p>
                  <ol>
                    <li>Instale o antivirus compativel no computador.</li>
                    <li>Informe o caminho da pasta ou executavel do antivirus.</li>
                    <li>Clique em "Validar integracao".</li>
                    <li>Com validacao bem-sucedida, os recursos integrados de protecao serao usados.</li>
                  </ol>
                </div>
              </details>

              <label class="settings-field">
                <span>Arquivo para validacao manual</span>
                <input type="text" data-settings-antivirus-file placeholder="Ex.: C:/Downloads/arquivo.exe" />
              </label>
              <button class="settings-inline-action" type="button" data-settings-antivirus-validate-file>Validar arquivo</button>
              <p class="settings-security-status" data-settings-antivirus-file-status>
                Nenhuma validacao manual executada.
              </p>
            </article>

            <article class="settings-group">
              <h4>Privacidade e dados</h4>
              <div class="settings-actions-grid">
                <button class="settings-inline-action danger" type="button" data-settings-clear-history>Limpar historico</button>
                <button class="settings-inline-action danger" type="button" data-settings-clear-favorites>Limpar favoritos</button>
              </div>
            </article>

            <article class="settings-group">
              <h4>Outras configuracoes</h4>
              <label class="settings-check">
                <input type="checkbox" data-settings-block-popups />
                <span>Bloquear popups</span>
              </label>
              <label class="settings-check">
                <input type="checkbox" data-settings-ask-close-tabs />
                <span>Confirmar antes de fechar abas</span>
              </label>
              <label class="settings-check">
                <input type="checkbox" data-settings-restore-session />
                <span>Restaurar ultima sessao</span>
              </label>
            </article>
          </section>
        </aside>

        <aside class="history-panel" data-history-panel aria-label="Painel de historico">
          <header class="history-header">
            <h3>Historico</h3>
            <button class="history-close" type="button" data-history-close aria-label="Fechar historico">x</button>
          </header>

          <div class="history-toolbar">
            <input
              class="history-search"
              type="text"
              placeholder="Pesquisar no historico"
              data-history-search
            />
            <button class="history-clear" type="button" data-history-clear>Limpar</button>
          </div>

          <p class="history-empty" data-history-empty>Nenhum registro no historico ainda.</p>
          <div class="history-list" data-history-list></div>
        </aside>

        <aside class="favorites-panel" data-favorites-panel aria-label="Painel de favoritos">
          <header class="favorites-header">
            <h3>Favoritos</h3>
            <button class="favorites-close" type="button" data-favorites-close aria-label="Fechar favoritos">x</button>
          </header>
          <p class="favorites-empty" data-favorites-empty>Nenhum favorito salvo ainda.</p>
          <div class="favorites-list" data-favorites-list></div>
        </aside>
      </main>
    </section>
  `;

  return {
    root: container.querySelector(".app-shell"),
    newTabButton: container.querySelector('.action-pill[aria-label="Nova aba"]'),
    themeQuickToggleButton: container.querySelector('[data-theme-quick-toggle]'),
    tabsScroller: container.querySelector("[data-tabs-scroller]"),
    addressInput: container.querySelector("[data-address-input]"),
    addressSuggestions: container.querySelector("[data-address-suggestions]"),
    addressSuggestionsList: container.querySelector("[data-address-suggestions-list]"),
    favoriteButton: container.querySelector('.favorite-btn[aria-label="Favoritar pagina atual"]'),
    viewportUrl: container.querySelector("[data-viewport-url]"),
    protectionIndicator: container.querySelector("[data-protection-indicator]"),
    protectionLastEvent: container.querySelector("[data-protection-last-event]"),
    viewportContent: container.querySelector("[data-viewport-content]"),
    backButton: container.querySelector('.icon-btn[aria-label="Voltar"]'),
    forwardButton: container.querySelector('.icon-btn[aria-label="Avancar"]'),
    reloadButton: container.querySelector('.icon-btn[aria-label="Recarregar"]'),
    homeButton: container.querySelector('.icon-btn[aria-label="Home"]'),
    settingsPanel: container.querySelector("[data-settings-panel]"),
    settingsToggleButton: container.querySelector("[data-settings-toggle]"),
    mobileSettingsToggleButton: container.querySelector("[data-mobile-settings-toggle]"),
    settingsCloseButton: container.querySelector("[data-settings-close]"),
    settingsHomepageInput: container.querySelector("[data-settings-homepage]"),
    settingsSearchEngineSelect: container.querySelector("[data-settings-search-engine]"),
    settingsThemeSelect: container.querySelector("[data-settings-theme]"),
    settingsDownloadsFolderInput: container.querySelector("[data-settings-downloads-folder]"),
    settingsAntivirusPathInput: container.querySelector("[data-settings-antivirus-path]"),
    settingsProtectionModeSelect: container.querySelector("[data-settings-protection-mode]"),
    settingsAntivirusValidateButton: container.querySelector("[data-settings-antivirus-validate]"),
    settingsAntivirusStatusText: container.querySelector("[data-settings-antivirus-status]"),
    settingsAntivirusFileInput: container.querySelector("[data-settings-antivirus-file]"),
    settingsAntivirusValidateFileButton: container.querySelector("[data-settings-antivirus-validate-file]"),
    settingsAntivirusFileStatusText: container.querySelector("[data-settings-antivirus-file-status]"),
    settingsBrowseFolderButton: container.querySelector("[data-settings-browse-folder]"),
    settingsClearHistoryButton: container.querySelector("[data-settings-clear-history]"),
    settingsClearFavoritesButton: container.querySelector("[data-settings-clear-favorites]"),
    settingsBlockPopupsCheckbox: container.querySelector("[data-settings-block-popups]"),
    settingsAskBeforeClosingTabsCheckbox: container.querySelector("[data-settings-ask-close-tabs]"),
    settingsRestoreSessionCheckbox: container.querySelector("[data-settings-restore-session]"),
    windowMinimizeButton: container.querySelector("[data-window-minimize]"),
    windowMaximizeButton: container.querySelector("[data-window-maximize]"),
    windowCloseButton: container.querySelector("[data-window-close]"),
    downloadsPanel: container.querySelector("[data-downloads-panel]"),
    downloadsToggleButton: container.querySelector("[data-downloads-toggle]"),
    mobileDownloadsToggleButton: container.querySelector("[data-mobile-downloads-toggle]"),
    downloadsCloseButton: container.querySelector("[data-downloads-close]"),
    downloadsList: container.querySelector("[data-downloads-list]"),
    downloadsEmpty: container.querySelector("[data-downloads-empty]"),
    historyPanel: container.querySelector("[data-history-panel]"),
    historyToggleButton: container.querySelector("[data-history-toggle]"),
    mobileHistoryToggleButton: container.querySelector("[data-mobile-history-toggle]"),
    historyCloseButton: container.querySelector("[data-history-close]"),
    historySearchInput: container.querySelector("[data-history-search]"),
    historyClearButton: container.querySelector("[data-history-clear]"),
    historyList: container.querySelector("[data-history-list]"),
    historyEmpty: container.querySelector("[data-history-empty]"),
    favoritesPanel: container.querySelector("[data-favorites-panel]"),
    favoritesToggleButton: container.querySelector("[data-favorites-toggle]"),
    mobileFavoritesToggleButton: container.querySelector("[data-mobile-favorites-toggle]"),
    favoritesCloseButton: container.querySelector("[data-favorites-close]"),
    favoritesList: container.querySelector("[data-favorites-list]"),
    favoritesEmpty: container.querySelector("[data-favorites-empty]"),
    mobileBackButton: container.querySelector("[data-mobile-back]"),
    mobileForwardButton: container.querySelector("[data-mobile-forward]"),
    mobileReloadButton: container.querySelector("[data-mobile-reload]"),
    mobileHomeButton: container.querySelector("[data-mobile-home]"),
    mobileNewTabButton: container.querySelector("[data-mobile-new-tab]"),
    mobileTabsToggleButtons: container.querySelectorAll("[data-mobile-tabs-toggle]"),
    mobileTabsCount: container.querySelector("[data-mobile-tabs-count]"),
    mobileTabsPanel: container.querySelector("[data-mobile-tabs-panel]"),
    mobileTabsCloseButton: container.querySelector("[data-mobile-tabs-close]"),
    mobileTabsList: container.querySelector("[data-mobile-tabs-list]"),
    mobileTabsNewButton: container.querySelector("[data-mobile-tabs-new]")
  };
}
