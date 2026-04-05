const PHISHING_KEYWORDS = [
  "verify",
  "verification",
  "update",
  "security-check",
  "login-confirm",
  "password-reset",
  "account-locked",
  "confirm-account",
  "unlock-account",
  "billing",
  "invoice",
  "wallet",
  "recover",
  "authenticate"
];

const LOGIN_BAIT_KEYWORDS = ["login", "signin", "password", "token", "2fa", "otp"];
const FORCED_DOWNLOAD_EXTENSIONS = [".exe", ".msi", ".bat", ".cmd", ".scr", ".zip", ".rar"];

const LOCAL_DANGEROUS_HOSTS = new Set([
  "testsafebrowsing.appspot.com",
  "malware.testing.google.test"
]);

const SUSPICIOUS_TLDS = new Set(["zip", "top", "click", "gq", "work", "country", "tk"]);

function safeParseUrl(rawUrl) {
  try {
    return new URL(String(rawUrl || "").trim());
  } catch {
    return null;
  }
}

function includesAny(text, words) {
  const normalized = String(text || "").toLowerCase();
  return words.filter((word) => normalized.includes(word));
}

function isIpv4(hostname) {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname);
}

function normalizeLevel(score) {
  if (score >= 75) {
    return "dangerous";
  }

  if (score >= 35) {
    return "suspicious";
  }

  return "safe";
}

export function createThreatAnalyzer() {
  function analyzeUrl(url, { source = "navigation" } = {}) {
    const parsed = safeParseUrl(url);
    const raw = String(url || "").trim();

    if (!parsed) {
      return {
        valid: false,
        score: 80,
        level: "dangerous",
        source,
        url: raw,
        hostname: "",
        reasons: ["URL invalida"],
        indicators: ["invalid-url"]
      };
    }

    const reasons = [];
    const indicators = [];
    let score = 0;

    const protocol = parsed.protocol.toLowerCase();
    const hostname = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    const search = parsed.search.toLowerCase();
    const full = `${hostname}${pathname}${search}`;

    if (["javascript:", "data:", "file:"].includes(protocol)) {
      reasons.push("Protocolo inseguro detectado");
      indicators.push("protocol-insecure");
      score += 95;
    }

    if (LOCAL_DANGEROUS_HOSTS.has(hostname)) {
      reasons.push("Dominio em lista local de risco para testes de phishing/malware");
      indicators.push("local-blocklist-host");
      score += 90;
    }

    if (hostname.includes("xn--")) {
      reasons.push("Dominio com punycode (possivel imitacao)");
      indicators.push("punycode-host");
      score += 28;
    }

    if (isIpv4(hostname)) {
      reasons.push("Endereco IP direto na URL");
      indicators.push("ip-host");
      score += 24;
    }

    if ((hostname.match(/\./g) || []).length >= 3) {
      reasons.push("Muitos subdominios (padrao comum em phishing)");
      indicators.push("many-subdomains");
      score += 18;
    }

    if (raw.length >= 120) {
      reasons.push("URL longa e ofuscada");
      indicators.push("long-url");
      score += 12;
    }

    if (raw.includes("@")) {
      reasons.push("Uso de @ na URL (tecnica de mascara)");
      indicators.push("at-symbol-obfuscation");
      score += 30;
    }

    if (protocol === "http:" && includesAny(full, LOGIN_BAIT_KEYWORDS).length > 0) {
      reasons.push("Pagina de login em HTTP sem criptografia");
      indicators.push("login-over-http");
      score += 24;
    }

    const keywordHits = includesAny(full, PHISHING_KEYWORDS);
    if (keywordHits.length > 0) {
      reasons.push(`Termos de engenharia social encontrados: ${keywordHits.join(", ")}`);
      indicators.push("phishing-keywords");
      score += Math.min(40, keywordHits.length * 10);
    }

    if (/([?&])(url|next|redirect|continue|return)=/i.test(parsed.search)) {
      reasons.push("Parametro de redirecionamento detectado");
      indicators.push("redirect-parameter");
      score += 20;
    }

    if (FORCED_DOWNLOAD_EXTENSIONS.some((ext) => pathname.endsWith(ext))) {
      reasons.push("Download executavel/arquivo compactado direto na URL");
      indicators.push("forced-download-pattern");
      score += 22;
    }

    const topLevelDomain = hostname.split(".").pop() || "";
    if (SUSPICIOUS_TLDS.has(topLevelDomain)) {
      reasons.push(`TLD de alta incidencia em abuso: .${topLevelDomain}`);
      indicators.push("suspicious-tld");
      score += 18;
    }

    const loginBaitHits = includesAny(full, LOGIN_BAIT_KEYWORDS);
    if (loginBaitHits.length >= 2 && keywordHits.length > 0) {
      reasons.push("Sinais combinados de pagina falsa de login/atualizacao");
      indicators.push("fake-login-update-pattern");
      score += 18;
    }

    return {
      valid: true,
      source,
      url: parsed.toString(),
      protocol,
      hostname,
      score,
      level: normalizeLevel(score),
      reasons: reasons.length > 0 ? reasons : ["Nenhum sinal heuristico suspeito"],
      indicators
    };
  }

  return {
    analyzeUrl
  };
}
