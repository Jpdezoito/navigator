const SAFE_BROWSING_ENDPOINT = "https://safebrowsing.googleapis.com/v4/threatMatches:find";
const DEFAULT_TIMEOUT_MS = 4500;

function getApiKey() {
  return String(process.env.SAFE_BROWSING_API_KEY || process.env.GOOGLE_SAFE_BROWSING_API_KEY || "").trim();
}

function withTimeout(signal, timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  if (signal) {
    signal.addEventListener("abort", () => {
      controller.abort();
    });
  }

  return {
    signal: controller.signal,
    clear() {
      clearTimeout(timeoutId);
    }
  };
}

function mapMatchToRisk(matches = []) {
  if (!Array.isArray(matches) || matches.length === 0) {
    return {
      suspicious: false,
      dangerous: false,
      verdict: "clean",
      reason: "Google Safe Browsing: sem correspondencias"
    };
  }

  const threatTypes = matches.map((item) => String(item.threatType || "").toUpperCase());
  const dangerous = threatTypes.some((value) =>
    ["MALWARE", "SOCIAL_ENGINEERING", "THREAT_TYPE_UNSPECIFIED", "UNWANTED_SOFTWARE"].includes(value)
  );

  return {
    suspicious: true,
    dangerous,
    verdict: dangerous ? "malicious" : "suspicious",
    reason: `Google Safe Browsing detectou: ${threatTypes.join(", ")}`
  };
}

export function createSafeBrowsingService() {
  async function checkUrl(url, { timeoutMs = DEFAULT_TIMEOUT_MS, signal } = {}) {
    const apiKey = getApiKey();
    if (!apiKey) {
      return {
        available: false,
        success: false,
        code: "SAFE_BROWSING_NOT_CONFIGURED",
        message: "API key do Google Safe Browsing nao configurada",
        data: {
          provider: "google-safe-browsing"
        }
      };
    }

    const requestBody = {
      client: {
        clientId: "meunavegador-electron",
        clientVersion: "0.2.0"
      },
      threatInfo: {
        threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
        platformTypes: ["ANY_PLATFORM"],
        threatEntryTypes: ["URL"],
        threatEntries: [{ url }]
      }
    };

    const timeout = withTimeout(signal, timeoutMs);

    try {
      const response = await fetch(`${SAFE_BROWSING_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(requestBody),
        signal: timeout.signal
      });

      if (!response.ok) {
        return {
          available: true,
          success: false,
          code: "SAFE_BROWSING_HTTP_ERROR",
          message: "Falha na consulta ao Google Safe Browsing",
          data: {
            provider: "google-safe-browsing",
            status: response.status,
            statusText: response.statusText
          }
        };
      }

      const payload = await response.json();
      const matches = Array.isArray(payload?.matches) ? payload.matches : [];
      const mapped = mapMatchToRisk(matches);

      return {
        available: true,
        success: true,
        code: "SAFE_BROWSING_OK",
        message: mapped.reason,
        data: {
          provider: "google-safe-browsing",
          ...mapped,
          matches
        }
      };
    } catch (error) {
      return {
        available: true,
        success: false,
        code: "SAFE_BROWSING_UNREACHABLE",
        message: "Google Safe Browsing indisponivel",
        data: {
          provider: "google-safe-browsing",
          reason: error instanceof Error ? error.message : "Falha desconhecida"
        }
      };
    } finally {
      timeout.clear();
    }
  }

  return {
    checkUrl
  };
}
