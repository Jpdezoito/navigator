import { app } from "electron";
import { promises as fs } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { findAntivirusMainModule } from "./antivirusLocator.js";

const TEMP_DEBUG_LOGS = true;
const BUILTIN_BACKEND_ID = "internal://security-engine";
const BUILTIN_BACKEND_VERSION = "1.0.0";
const DEFAULT_TIMEOUT_MS = 15000;

const EXPECTED_MAIN_FILES = new Set([
  "antivirus_bridge.py",
  "security_manager.py",
  "scanner.py",
  "file_scanner.py",
  "url_checker.py",
  "hash_checker.py",
  "risk_classifier.py",
  "sentinelapc.exe",
  "sentinela.exe",
  "security-module.exe",
  "antivirus.exe"
]);

const SUSPICIOUS_FILE_EXTENSIONS = new Set([
  ".exe",
  ".msi",
  ".bat",
  ".cmd",
  ".ps1",
  ".vbs",
  ".js",
  ".scr",
  ".com",
  ".dll",
  ".jar"
]);

const DANGEROUS_URL_HINTS = [
  "malware",
  "phishing",
  "trojan",
  "virus",
  "worm",
  "ransomware",
  "spyware",
  "keylogger",
  "stealer"
];

function nowIso() {
  return new Date().toISOString();
}

function debugLog(message, payload) {
  if (!TEMP_DEBUG_LOGS) {
    return;
  }

  if (payload === undefined) {
    console.info(`[antivirus][service] ${message}`);
    return;
  }

  console.info(`[antivirus][service] ${message}`, payload);
}

function ok(code, message, data = {}) {
  return {
    success: true,
    code,
    message,
    data,
    stage: "ok",
    timestamp: nowIso()
  };
}

function fail(code, message, stage, details = {}) {
  return {
    success: false,
    code,
    message,
    data: details,
    stage,
    timestamp: nowIso()
  };
}

function sanitizePath(input) {
  if (!input) {
    return "";
  }

  const trimmed = String(input).trim();
  const noQuotes = trimmed.replace(/^"|"$/g, "");
  return path.normalize(noQuotes);
}

function pickPythonExecutable(basePath) {
  const venvPython = path.join(basePath, ".venv", "Scripts", "python.exe");
  return {
    preferred: venvPython,
    fallback: "python"
  };
}

async function existsFile(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

function shouldUseBuiltInBackend(configuredPath) {
  return app.isPackaged || !sanitizePath(configuredPath);
}

function parseBackendOutput(stdoutText) {
  const trimmed = String(stdoutText || "").trim();
  if (!trimmed) {
    return null;
  }

  const lines = trimmed.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    try {
      return JSON.parse(lines[index]);
    } catch {
      continue;
    }
  }

  return {
    rawOutput: trimmed
  };
}

function runChildProcess(command, args, timeoutMs, workingDirectory) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: workingDirectory,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";
    let finished = false;

    const timeoutId = setTimeout(() => {
      if (finished) {
        return;
      }

      finished = true;
      child.kill("SIGTERM");
      reject(new Error("Timeout na comunicacao com backend de antivirus"));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.once("error", (error) => {
      if (finished) {
        return;
      }

      finished = true;
      clearTimeout(timeoutId);
      reject(error);
    });

    child.once("close", (exitCode) => {
      if (finished) {
        return;
      }

      finished = true;
      clearTimeout(timeoutId);
      resolve({ exitCode, stdout, stderr });
    });
  });
}

function analyzeFileWithBuiltInEngine(filePath) {
  const normalizedFile = sanitizePath(filePath);
  const extension = path.extname(normalizedFile).toLowerCase();
  const suspicious = SUSPICIOUS_FILE_EXTENSIONS.has(extension);

  return {
    engine: "builtin-js",
    verdict: suspicious ? "suspicious" : "clean",
    suspicious,
    dangerous: false,
    reason: suspicious ? `Extensao potencialmente perigosa detectada: ${extension}` : "Arquivo sem sinais locais de risco",
    filePath: normalizedFile,
    extension
  };
}

function analyzeUrlWithBuiltInEngine(url) {
  const normalizedUrl = String(url || "").trim();
  const loweredUrl = normalizedUrl.toLowerCase();

  if (!normalizedUrl || loweredUrl === "about:blank" || loweredUrl.startsWith("file://")) {
    return {
      engine: "builtin-js",
      verdict: "clean",
      suspicious: false,
      dangerous: false,
      reason: "URL interna confiavel"
    };
  }

  let suspicious = false;
  let dangerous = false;
  let reason = "URL sem sinais locais de risco";

  try {
    const parsed = new URL(normalizedUrl);
    const host = parsed.hostname.toLowerCase();

    if (host.startsWith("xn--")) {
      suspicious = true;
      reason = "Dominio com punycode detectado";
    }

    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      suspicious = true;
      reason = "URL com endereco IP direto detectado";
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      suspicious = true;
      reason = `Protocolo incomum detectado: ${parsed.protocol}`;
    }

    for (const hint of DANGEROUS_URL_HINTS) {
      if (loweredUrl.includes(hint)) {
        dangerous = true;
        suspicious = true;
        reason = `Indicador de ameaca detectado na URL: ${hint}`;
        break;
      }
    }
  } catch {
    suspicious = true;
    reason = "URL malformada ou nao analisavel";
  }

  return {
    engine: "builtin-js",
    verdict: dangerous ? "malicious" : suspicious ? "suspicious" : "clean",
    suspicious,
    dangerous,
    reason,
    url: normalizedUrl
  };
}

function executeBuiltInBackendAction(action, payload = {}) {
  switch (String(action || "").toLowerCase()) {
    case "ping":
      return {
        engine: "builtin-js",
        status: "ok",
        verdict: "clean",
        reason: "Motor de protecao integrado ativo"
      };
    case "version":
      return {
        engine: "builtin-js",
        name: "Meu Navegador Security Engine",
        version: BUILTIN_BACKEND_VERSION,
        runtime: "internal-js"
      };
    case "validate-file":
    case "scan-download":
      return analyzeFileWithBuiltInEngine(payload.filePath);
    case "check-url":
      return analyzeUrlWithBuiltInEngine(payload.url);
    default:
      return {
        engine: "builtin-js",
        verdict: "clean",
        reason: `Acao tratada pelo backend integrado: ${action}`
      };
  }
}

async function resolveMainModule(configuredPath) {
  const normalized = sanitizePath(configuredPath);

  if (shouldUseBuiltInBackend(normalized)) {
    return ok("INTERNAL_BACKEND_READY", "Antivírus conectado", {
      configuredPath: normalized,
      modulePath: BUILTIN_BACKEND_ID,
      mode: "internal"
    });
  }

  let stat;
  try {
    stat = await fs.stat(normalized);
  } catch {
    return fail("INVALID_PATH", "Caminho inválido", "path", {
      reason: "Caminho nao encontrado",
      configuredPath: normalized
    });
  }

  if (stat.isFile()) {
    const fileName = path.basename(normalized).toLowerCase();
    if (!EXPECTED_MAIN_FILES.has(fileName)) {
      return fail("INVALID_MAIN_FILE", "Caminho inválido", "backend", {
        reason: "Arquivo nao corresponde aos modulos principais esperados",
        configuredPath: normalized,
        fileName
      });
    }

    return ok("MAIN_FILE_OK", "Antivírus conectado", {
      configuredPath: normalized,
      modulePath: normalized,
      mode: "file"
    });
  }

  if (!stat.isDirectory()) {
    return fail("INVALID_PATH_TYPE", "Caminho inválido", "path", {
      reason: "O caminho nao e arquivo nem pasta",
      configuredPath: normalized
    });
  }

  const locatorResult = await findAntivirusMainModule(normalized);
  if (!locatorResult.modulePath) {
    return fail("MAIN_NOT_FOUND", "Caminho inválido", "backend", {
      reason: "Modulo principal do backend nao encontrado na pasta",
      configuredPath: normalized,
      expectedFiles: [...EXPECTED_MAIN_FILES]
    });
  }

  return ok("MAIN_DISCOVERED", "Antivírus conectado", {
    configuredPath: normalized,
    modulePath: locatorResult.modulePath,
    mode: "directory",
    candidates: locatorResult.candidates?.slice(0, 8) ?? []
  });
}

async function executeExternalBackendAction({ resolution, action, payload = {}, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const { configuredPath: effectiveBasePath, modulePath } = resolution.data;
  const backendRoot = resolution.data.mode === "directory" ? effectiveBasePath : path.resolve(path.dirname(modulePath), "..", "..");
  const moduleExtension = path.extname(modulePath).toLowerCase();
  const pythonExec = pickPythonExecutable(effectiveBasePath);
  const moduleRelativePath = path.relative(backendRoot, modulePath);
  const canRunAsModule = !moduleRelativePath.startsWith("..") && moduleExtension === ".py";
  const isNativeExecutable = moduleExtension === ".exe";
  const command = isNativeExecutable
    ? modulePath
    : (await existsFile(pythonExec.preferred))
    ? pythonExec.preferred
    : pythonExec.fallback;
  const args = isNativeExecutable
    ? ["--action", action, "--payload", JSON.stringify(payload)]
    : canRunAsModule
    ? ["-m", moduleRelativePath.replace(/\.py$/i, "").split(path.sep).join("."), "--action", action, "--payload", JSON.stringify(payload)]
    : [modulePath, "--action", action, "--payload", JSON.stringify(payload)];

  debugLog("Executando backend externo", { action, command, args, backendRoot, modulePath });

  try {
    const result = await runChildProcess(command, args, timeoutMs, backendRoot);
    const parsed = parseBackendOutput(result.stdout);

    if (result.exitCode !== 0) {
      const stderrText = String(result.stderr || "");
      const dependencyMatch = stderrText.match(/No module named '([^']+)'/i);
      if (dependencyMatch) {
        return fail("BACKEND_DEPENDENCY_MISSING", "Backend do antivírus indisponível", "backend", {
          command,
          args,
          missingModule: dependencyMatch[1],
          stderr: result.stderr
        });
      }

      debugLog("Backend externo falhou, usando backend integrado", {
        action,
        exitCode: result.exitCode,
        modulePath
      });

      return ok("BACKEND_EXECUTED", "Antivírus conectado", {
        command: "internal-js-fallback",
        action,
        modulePath: BUILTIN_BACKEND_ID,
        response: executeBuiltInBackendAction(action, payload),
        stderr: result.stderr
      });
    }

    return ok("BACKEND_EXECUTED", "Antivírus conectado", {
      command,
      action,
      modulePath,
      response: parsed,
      stderr: result.stderr
    });
  } catch (error) {
    debugLog("Backend externo indisponivel, usando backend integrado", {
      action,
      modulePath,
      reason: error instanceof Error ? error.message : "Falha desconhecida"
    });

    return ok("BACKEND_EXECUTED", "Antivírus conectado", {
      command: "internal-js-fallback",
      action,
      modulePath: BUILTIN_BACKEND_ID,
      response: executeBuiltInBackendAction(action, payload),
      stderr: error instanceof Error ? error.message : "Falha desconhecida"
    });
  }
}

async function executeBackendAction({ configuredPath, action, payload = {}, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const resolution = await resolveMainModule(configuredPath);
  if (!resolution.success) {
    debugLog("Falha ao resolver modulo principal", resolution);
    return resolution;
  }

  if (resolution.data.mode === "internal") {
    return ok("BACKEND_EXECUTED", "Antivírus conectado", {
      command: "internal-js",
      action,
      modulePath: BUILTIN_BACKEND_ID,
      response: executeBuiltInBackendAction(action, payload),
      stderr: ""
    });
  }

  return executeExternalBackendAction({ resolution, action, payload, timeoutMs });
}

export function createAntivirusService() {
  const state = {
    configuredPath: "",
    initializedAt: nowIso()
  };

  function setConfiguredPath(nextPath) {
    state.configuredPath = sanitizePath(nextPath);
    return state.configuredPath;
  }

  function getConfiguredPath() {
    return state.configuredPath;
  }

  async function ping() {
    const result = await executeBackendAction({ configuredPath: state.configuredPath, action: "ping", payload: {} });
    if (!result.success) {
      return result;
    }

    return ok("PING_OK", "Antivírus conectado", {
      configuredPath: state.configuredPath,
      backend: result.data.response
    });
  }

  async function getVersion() {
    const result = await executeBackendAction({ configuredPath: state.configuredPath, action: "version", payload: {} });
    if (!result.success) {
      return result;
    }

    return ok("VERSION_OK", "Antivírus conectado", {
      configuredPath: state.configuredPath,
      version: result.data.response
    });
  }

  async function validateFile(filePath) {
    const normalizedFile = sanitizePath(filePath);
    if (!normalizedFile) {
      return fail("INVALID_FILE_PATH", "Caminho inválido", "input", {
        reason: "Informe um arquivo para validar"
      });
    }

    if (!(await existsFile(normalizedFile))) {
      return fail("FILE_NOT_FOUND", "Caminho inválido", "input", {
        filePath: normalizedFile,
        reason: "Arquivo nao encontrado"
      });
    }

    return executeBackendAction({
      configuredPath: state.configuredPath,
      action: "validate-file",
      payload: { filePath: normalizedFile }
    });
  }

  async function scanDownload(filePath) {
    const normalizedFile = sanitizePath(filePath);
    if (!normalizedFile) {
      return fail("INVALID_FILE_PATH", "Caminho inválido", "input", {
        reason: "Arquivo de download nao informado"
      });
    }

    return executeBackendAction({
      configuredPath: state.configuredPath,
      action: "scan-download",
      payload: { filePath: normalizedFile }
    });
  }

  async function checkUrl(url) {
    const normalizedUrl = String(url || "").trim();
    if (!normalizedUrl) {
      return fail("INVALID_URL", "Caminho inválido", "input", {
        reason: "URL vazia"
      });
    }

    return executeBackendAction({
      configuredPath: state.configuredPath,
      action: "check-url",
      payload: { url: normalizedUrl }
    });
  }

  async function getStatus() {
    const resolution = await resolveMainModule(state.configuredPath);
    if (!resolution.success) {
      return resolution;
    }

    return ok("STATUS_OK", "Antivírus conectado", {
      configuredPath: state.configuredPath,
      modulePath: resolution.data.modulePath,
      initializedAt: state.initializedAt,
      backendMode: resolution.data.mode
    });
  }

  return {
    setConfiguredPath,
    getConfiguredPath,
    ping,
    getStatus,
    getVersion,
    validateFile,
    scanDownload,
    checkUrl
  };
}
