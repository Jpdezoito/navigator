import { createSecurityEvent } from "./securityEvents.js";
import { createSafeBrowsingService } from "./safeBrowsingService.js";
import { createThreatAnalyzer } from "./threatAnalyzer.js";

function normalizeProtectionMode(mode) {
  const value = String(mode || "alert").toLowerCase();
  if (value === "block" || value === "confirm" || value === "alert") {
    return value;
  }

  return "alert";
}

function mapBackendVerdict(backendResult) {
  if (!backendResult?.success) {
    return {
      available: false,
      success: false,
      verdict: "offline",
      suspicious: false,
      dangerous: false,
      reason: backendResult?.message || "Backend indisponivel",
      raw: backendResult || null
    };
  }

  const verdict = String(backendResult.data?.response?.verdict || "clean").toLowerCase();
  const dangerous = verdict === "malicious" || verdict === "blocked";
  const suspicious = dangerous || verdict === "suspicious";

  return {
    available: true,
    success: true,
    verdict,
    suspicious,
    dangerous,
    reason: backendResult.data?.response?.reason || "Sem detalhes do backend",
    raw: backendResult.data?.response || null
  };
}

function mapSafeBrowsingVerdict(result) {
  if (!result?.success) {
    return {
      available: Boolean(result?.available),
      success: false,
      verdict: "offline",
      suspicious: false,
      dangerous: false,
      reason: result?.message || "Google Safe Browsing indisponivel",
      raw: result?.data || null
    };
  }

  return {
    available: true,
    success: true,
    verdict: result.data?.verdict || "clean",
    suspicious: Boolean(result.data?.suspicious),
    dangerous: Boolean(result.data?.dangerous),
    reason: result.data?.reason || "Sem detalhes",
    raw: result.data || null
  };
}

function decisionFromRisk({ level, mode }) {
  if (level === "safe") {
    return {
      action: "allow",
      blocked: false,
      showWarning: false,
      requiresConfirmation: false,
      allowProceed: false
    };
  }

  if (mode === "block") {
    return {
      action: "block",
      blocked: true,
      showWarning: true,
      requiresConfirmation: false,
      allowProceed: false
    };
  }

  if (mode === "confirm") {
    return {
      action: "confirm",
      blocked: false,
      showWarning: true,
      requiresConfirmation: true,
      allowProceed: true
    };
  }

  return {
    action: "alert",
    blocked: false,
    showWarning: true,
    requiresConfirmation: false,
    allowProceed: true
  };
}

function buildFinalRisk({ heuristic, safeBrowsing, antivirus }) {
  const reasons = [];
  const providers = {
    heuristic: {
      level: heuristic.level,
      score: heuristic.score,
      reasons: heuristic.reasons,
      indicators: heuristic.indicators
    },
    safeBrowsing,
    sentinela: antivirus
  };

  let riskLevel = "safe";
  let verdict = "clean";

  if (safeBrowsing.dangerous || antivirus.dangerous) {
    riskLevel = "dangerous";
    verdict = "malicious";
  } else if (safeBrowsing.suspicious || antivirus.suspicious) {
    riskLevel = "suspicious";
    verdict = "suspicious";
  } else if (heuristic.level === "dangerous") {
    riskLevel = "dangerous";
    verdict = "heuristic-dangerous";
  } else if (heuristic.level === "suspicious") {
    riskLevel = "suspicious";
    verdict = "heuristic-suspicious";
  }

  if (riskLevel !== "safe") {
    reasons.push(...heuristic.reasons.filter((reason) => reason !== "Nenhum sinal heuristico suspeito"));
  }

  if (safeBrowsing.suspicious || safeBrowsing.dangerous) {
    reasons.push(`Google Safe Browsing: ${safeBrowsing.reason}`);
  } else if (!safeBrowsing.success) {
    reasons.push(`Google Safe Browsing indisponivel: ${safeBrowsing.reason}`);
  }

  if (antivirus.suspicious || antivirus.dangerous) {
    reasons.push(`SentinelaPC: ${antivirus.reason}`);
  } else if (!antivirus.success) {
    reasons.push(`SentinelaPC indisponivel: ${antivirus.reason}`);
  }

  const fallbackUsed = !safeBrowsing.success && !antivirus.success;

  return {
    riskLevel,
    verdict,
    reason: reasons[0] || "URL verificada sem sinais de risco",
    reasons: reasons.length > 0 ? reasons : ["URL verificada sem sinais de risco"],
    providers,
    fallbackUsed
  };
}

function eventTypeFromLevel(level) {
  if (level === "dangerous") {
    return "url-dangerous";
  }

  if (level === "suspicious") {
    return "url-suspicious";
  }

  return "url-clean";
}

function messageFromLevel(level) {
  if (level === "dangerous") {
    return "Site perigoso detectado";
  }

  if (level === "suspicious") {
    return "URL suspeita detectada";
  }

  return "URL verificada";
}

function codeFromLevel(level) {
  if (level === "dangerous") {
    return "URL_DANGEROUS";
  }

  if (level === "suspicious") {
    return "URL_SUSPICIOUS";
  }

  return "URL_SAFE";
}

function isTrustedInternalNavigation(url, source) {
  const normalizedUrl = String(url || "").toLowerCase();
  const normalizedSource = String(source || "").toLowerCase();

  if (normalizedUrl === "about:blank") {
    return true;
  }

  if (normalizedUrl.startsWith("file://") && normalizedSource.startsWith("main-")) {
    return true;
  }

  return false;
}

export function createUrlProtection({
  antivirusService,
  safeBrowsingService,
  threatAnalyzer,
  emitEvent,
  getProtectionMode,
  isBrowserProtectionEnabled
}) {
  const safeBrowsing = safeBrowsingService || createSafeBrowsingService();
  const analyzer = threatAnalyzer || createThreatAnalyzer();

  async function analyzeUrl(url, { source = "navigation" } = {}) {
    const mode = normalizeProtectionMode(getProtectionMode());
    const protectionEnabled = typeof isBrowserProtectionEnabled === "function" ? isBrowserProtectionEnabled() : true;

    if (!protectionEnabled) {
      return {
        success: true,
        code: "BROWSER_PROTECTION_DISABLED",
        message: "Proteção do navegador desativada",
        data: {
          url,
          source,
          mode,
          suspicious: false,
          dangerous: false,
          riskLevel: "safe",
          verdict: "skipped",
          reason: "Proteção do navegador desativada pelo usuário",
          reasons: ["Proteção do navegador desativada pelo usuário"],
          fallbackUsed: false,
          decision: {
            action: "allow",
            blocked: false,
            showWarning: false,
            requiresConfirmation: false,
            allowProceed: false
          },
          providers: {
            heuristic: {
              level: "safe",
              score: 0,
              reasons: ["Proteção desativada"],
              indicators: ["protection-disabled"]
            }
          },
          protectionEnabled: false
        }
      };
    }

    if (isTrustedInternalNavigation(url, source)) {
      const decision = decisionFromRisk({
        level: "safe",
        mode
      });

      emitEvent(
        createSecurityEvent({
          type: "url-clean",
          level: "success",
          message: "URL interna confiavel",
          data: {
            url,
            source,
            mode,
            code: "URL_SAFE",
            verdict: "trusted-internal",
            riskLevel: "safe",
            reason: "URL interna da aplicacao",
            reasons: ["URL interna da aplicacao"],
            decision,
            fallbackUsed: false,
            providers: {
              heuristic: {
                level: "safe",
                score: 0,
                reasons: ["URL interna da aplicacao"],
                indicators: ["trusted-internal"]
              },
              safeBrowsing: {
                available: false,
                success: false,
                verdict: "skipped",
                suspicious: false,
                dangerous: false,
                reason: "Ignorado para URL interna"
              },
              sentinela: {
                available: false,
                success: false,
                verdict: "skipped",
                suspicious: false,
                dangerous: false,
                reason: "Ignorado para URL interna"
              }
            }
          }
        })
      );

      return {
        success: true,
        code: "URL_SAFE",
        message: "URL verificada",
        data: {
          url,
          source,
          mode,
          suspicious: false,
          dangerous: false,
          riskLevel: "safe",
          verdict: "trusted-internal",
          reason: "URL interna da aplicacao",
          reasons: ["URL interna da aplicacao"],
          fallbackUsed: false,
          decision,
          providers: {
            heuristic: {
              level: "safe",
              score: 0,
              reasons: ["URL interna da aplicacao"],
              indicators: ["trusted-internal"]
            }
          }
        }
      };
    }

    const heuristic = analyzer.analyzeUrl(url, { source });

    emitEvent(
      createSecurityEvent({
        type: "url-check-started",
        level: "info",
        message: "Iniciando analise de URL",
        data: {
          url,
          source,
          mode,
          heuristicScore: heuristic.score,
          heuristicLevel: heuristic.level,
          indicators: heuristic.indicators
        }
      })
    );

    const [safeBrowsingResult, antivirusResult] = await Promise.allSettled([
      safeBrowsing.checkUrl(url),
      antivirusService.checkUrl(url)
    ]);

    const mappedSafeBrowsing = mapSafeBrowsingVerdict(
      safeBrowsingResult.status === "fulfilled"
        ? safeBrowsingResult.value
        : {
            available: true,
            success: false,
            message: safeBrowsingResult.reason instanceof Error ? safeBrowsingResult.reason.message : "Falha desconhecida"
          }
    );

    const mappedAntivirus = mapBackendVerdict(
      antivirusResult.status === "fulfilled"
        ? antivirusResult.value
        : {
            success: false,
            message: antivirusResult.reason instanceof Error ? antivirusResult.reason.message : "Falha desconhecida"
          }
    );

    const finalRisk = buildFinalRisk({
      heuristic,
      safeBrowsing: mappedSafeBrowsing,
      antivirus: mappedAntivirus
    });

    if (finalRisk.riskLevel === "safe") {
      const cleanReason =
        mappedSafeBrowsing.success || mappedAntivirus.success
          ? "Sem sinais de phishing/malware"
          : "Sem sinais heuristicas; provedores externos indisponiveis";

      finalRisk.reason = cleanReason;
      finalRisk.reasons = [cleanReason];
    }

    const decision = decisionFromRisk({
      level: finalRisk.riskLevel,
      mode
    });

    const eventLevel = finalRisk.riskLevel === "safe" ? "success" : finalRisk.riskLevel === "suspicious" ? "warning" : "error";

    emitEvent(
      createSecurityEvent({
        type: eventTypeFromLevel(finalRisk.riskLevel),
        level: eventLevel,
        message: messageFromLevel(finalRisk.riskLevel),
        data: {
          url,
          source,
          mode,
          code: codeFromLevel(finalRisk.riskLevel),
          verdict: finalRisk.verdict,
          riskLevel: finalRisk.riskLevel,
          reason: finalRisk.reason,
          reasons: finalRisk.reasons,
          decision,
          fallbackUsed: finalRisk.fallbackUsed,
          providers: finalRisk.providers
        }
      })
    );

    return {
      success: true,
      code: codeFromLevel(finalRisk.riskLevel),
      message: messageFromLevel(finalRisk.riskLevel),
      data: {
        url,
        source,
        mode,
        suspicious: finalRisk.riskLevel !== "safe",
        dangerous: finalRisk.riskLevel === "dangerous",
        riskLevel: finalRisk.riskLevel,
        verdict: finalRisk.verdict,
        reason: finalRisk.reason,
        reasons: finalRisk.reasons,
        fallbackUsed: finalRisk.fallbackUsed,
        decision,
        providers: finalRisk.providers
      }
    };
  }

  return {
    analyzeUrl
  };
}
