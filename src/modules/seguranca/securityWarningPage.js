import { escapeHtml } from "../utilitarios/text.js";

function statusLabel(level) {
  if (level === "dangerous") {
    return "Perigosa";
  }

  if (level === "suspicious") {
    return "Suspeita";
  }

  return "Em analise";
}

export function createSecurityWarningMarkup({ url, reason, level = "dangerous", canProceed = false }) {
  const normalizedUrl = escapeHtml(String(url || "about:blank"));
  const normalizedReason = escapeHtml(String(reason || "Risco de seguranca detectado"));

  return `
    <section class="viewport-pane viewport-pane-warning is-entering" data-security-warning>
      <article class="security-warning-card" role="alert" aria-live="assertive">
        <p class="security-warning-chip">Site perigoso</p>
        <h2>Site perigoso</h2>
        <p class="security-warning-summary">A navegacao foi interrompida para proteger seus dados.</p>

        <dl class="security-warning-details">
          <div>
            <dt>Nivel</dt>
            <dd>${statusLabel(level)}</dd>
          </div>
          <div>
            <dt>Motivo</dt>
            <dd>${normalizedReason}</dd>
          </div>
          <div>
            <dt>URL analisada</dt>
            <dd class="security-warning-url">${normalizedUrl}</dd>
          </div>
        </dl>

        <div class="security-warning-actions">
          <button class="security-warning-btn" type="button" data-warning-safe-back>
            Voltar a seguranca
          </button>
          ${
            canProceed
              ? '<button class="security-warning-btn danger" type="button" data-warning-continue>Continuar por conta e risco</button>'
              : ""
          }
        </div>
      </article>
    </section>
  `;
}
