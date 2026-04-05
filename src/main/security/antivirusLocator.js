import { promises as fs } from "node:fs";
import path from "node:path";

const MAX_DEPTH = 4;
const MAX_ENTRIES = 600;
const IGNORED_DIRECTORY_NAMES = new Set([
  ".git",
  ".venv",
  "venv",
  "env",
  "node_modules",
  "site-packages",
  "__pycache__"
]);

const EXACT_PRIORITY_FILES = [
  "antivirus_bridge.py",
  "security_manager.py",
  "scanner.py",
  "file_scanner.py",
  "url_checker.py",
  "hash_checker.py",
  "risk_classifier.py",
  "sentinelapc.exe",
  "sentinela.exe",
  "modulo-seguranca.exe",
  "modulo-seguranca.dll",
  "security-module.exe",
  "security-module.dll",
  "antivirus.exe",
  "guard.exe"
];

const ACCEPTED_EXTENSIONS = new Set([".exe", ".dll", ".node", ".js", ".mjs", ".cjs", ".py"]);
const NAME_HINTS = ["sentinela", "sentinel", "security", "secure", "protec", "antivirus", "guard"];

function scoreCandidate(fileName, relativePath) {
  const normalized = fileName.toLowerCase();
  let score = 0;

  const normalizedRelative = String(relativePath || "").toLowerCase().replaceAll("\\", "/");

  if (EXACT_PRIORITY_FILES.includes(normalized)) {
    score += 120;
  }

  if (normalizedRelative.startsWith("src/") || normalizedRelative.startsWith("core/")) {
    score += 18;
  }

  if (normalizedRelative.includes("/pip/") || normalizedRelative.includes("/vendor/")) {
    score -= 40;
  }

  if (normalized.endsWith(".py")) {
    score += 14;
  }

  for (const hint of NAME_HINTS) {
    if (normalized.includes(hint)) {
      score += 20;
    }
  }

  if (normalized.includes("module") || normalized.includes("modulo")) {
    score += 8;
  }

  if (normalized.includes("scanner") || normalized.includes("checker") || normalized.includes("classifier")) {
    score += 10;
  }

  const extension = path.extname(normalized);
  if (extension === ".exe") {
    score += 12;
  }

  return score;
}

async function collectFilesRecursively(basePath, depth = 0, output = []) {
  if (depth > MAX_DEPTH || output.length >= MAX_ENTRIES) {
    return output;
  }

  let entries;
  try {
    entries = await fs.readdir(basePath, { withFileTypes: true });
  } catch {
    return output;
  }

  for (const entry of entries) {
    if (output.length >= MAX_ENTRIES) {
      break;
    }

    const fullPath = path.join(basePath, entry.name);

    if (entry.isDirectory()) {
      if (IGNORED_DIRECTORY_NAMES.has(entry.name.toLowerCase())) {
        continue;
      }

      await collectFilesRecursively(fullPath, depth + 1, output);
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    output.push(fullPath);
  }

  return output;
}

export async function findAntivirusMainModule(basePath) {
  const files = await collectFilesRecursively(basePath);
  const candidates = files
    .map((filePath) => {
      const fileName = path.basename(filePath);
      const extension = path.extname(fileName).toLowerCase();
      const relativePath = path.relative(basePath, filePath);

      if (!ACCEPTED_EXTENSIONS.has(extension)) {
        return null;
      }

      const score = scoreCandidate(fileName, relativePath);
      if (score <= 0) {
        return null;
      }

      return {
        filePath,
        fileName,
        relativePath,
        score
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.fileName.localeCompare(b.fileName));

  return {
    modulePath: candidates[0]?.filePath ?? null,
    candidates
  };
}

