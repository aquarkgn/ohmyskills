import * as path from "node:path";
import type { DiagnosticIssue, DiagnosticReport } from "./cli";

export type DiagnosticLevel = "error" | "warning" | "info";

export interface MappedDiagnostic {
  filePath: string;
  line: number; // 0-based
  severity: DiagnosticLevel;
  code: string;
  message: string;
  fix: string;
  skillName: string;
}

/**
 * Canonical default severities matching ohmyskills-core/src/doctor.rs rule_catalog()
 * plus local lockfile drift warning.
 */
export const RULE_SEVERITY_DEFAULTS: Record<string, DiagnosticLevel> = {
  DUPLICATE_NAME: "error",
  MISSING_DESCRIPTION: "error",
  ALWAYS_APPLY_BLOAT: "warning",
  FRONTMATTER_INVALID: "error",
  EMPTY_BODY: "warning",
  DEAD_PATH_REF: "warning",
  GLOB_CONFLICT: "warning",
  PROMPT_INJECTION_RISK: "error",
  SOURCE_LOCK_DRIFT: "warning",
};

const EXACT_RULE_FILENAMES = new Set([
  "SKILL.md",
  "AGENTS.md",
  "CLAUDE.md",
  ".cursorrules",
  ".windsurfrules",
  ".clinerules",
  "copilot-instructions.md",
]);

export function isRuleFilePath(filePath: string): boolean {
  if (!filePath) {
    return false;
  }
  const normalized = filePath.replace(/\\/g, "/");
  const base = path.posix.basename(normalized);
  if (EXACT_RULE_FILENAMES.has(base)) {
    return true;
  }
  if (base.toLowerCase().endsWith(".mdc")) {
    return true;
  }
  if (normalized.includes("/.cursor/rules/") || normalized.includes("/.clinerules/")) {
    return base.toLowerCase().endsWith(".md") || base.toLowerCase().endsWith(".mdc");
  }
  return false;
}

function resolveSeverity(issue: DiagnosticIssue): DiagnosticLevel {
  const raw = (issue.level || "").toLowerCase();
  if (raw === "error" || raw === "warning" || raw === "info") {
    return raw;
  }
  return RULE_SEVERITY_DEFAULTS[issue.code] ?? "warning";
}

export function mapIssueToDiagnosticData(
  issue: DiagnosticIssue,
  rootDir: string,
): MappedDiagnostic {
  const rawPath = (issue.path || "").trim();
  const filePath = rawPath
    ? path.isAbsolute(rawPath)
      ? rawPath
      : path.join(rootDir, rawPath)
    : rootDir;
  const rawLine = typeof issue.line === "number" && Number.isFinite(issue.line) ? issue.line : 1;
  const line = Math.max(0, Math.floor(rawLine) - 1);
  const fix = (issue.fix || "").trim();
  const message = fix ? `${issue.message} (Fix: ${fix})` : issue.message;
  return {
    filePath,
    line,
    severity: resolveSeverity(issue),
    code: issue.code,
    message,
    fix,
    skillName: issue.skill_name,
  };
}

export function mapAuditToDiagnosticData(
  report: DiagnosticReport,
  rootDir: string,
): MappedDiagnostic[] {
  const issues = Array.isArray(report?.issues) ? report.issues : [];
  return issues.map((issue) => mapIssueToDiagnosticData(issue, rootDir));
}

export interface VscodeLike<TUri = any, TRange = any> {
  Uri: { file(fsPath: string): TUri };
  Range: new (startLine: number, startChar: number, endLine: number, endChar: number) => TRange;
  Diagnostic: new (range: TRange, message: string, severity?: number) => {
    code?: string | number | { value: string | number; target: TUri };
    source?: string;
  };
  DiagnosticSeverity: {
    Error: number;
    Warning: number;
    Information: number;
  };
}

export interface DiagnosticCollectionLike<TUri = any, TDiag = any> {
  clear(): void;
  set(uri: TUri, diagnostics: TDiag[]): void;
}

export function applyAuditToCollection<TUri, TRange>(
  vscodeApi: VscodeLike<TUri, TRange>,
  collection: DiagnosticCollectionLike<TUri>,
  report: DiagnosticReport,
  rootDir: string,
): MappedDiagnostic[] {
  const mapped = mapAuditToDiagnosticData(report, rootDir);
  const grouped = new Map<string, unknown[]>();

  for (const item of mapped) {
    const sev =
      item.severity === "error"
        ? vscodeApi.DiagnosticSeverity.Error
        : item.severity === "warning"
          ? vscodeApi.DiagnosticSeverity.Warning
          : vscodeApi.DiagnosticSeverity.Information;
    const range = new vscodeApi.Range(item.line, 0, item.line, 120);
    const diag = new vscodeApi.Diagnostic(range, item.message, sev);
    diag.code = item.code;
    diag.source = "OhMySkills";
    const bucket = grouped.get(item.filePath) ?? [];
    bucket.push(diag);
    grouped.set(item.filePath, bucket);
  }

  collection.clear();
  for (const [filePath, diags] of grouped.entries()) {
    collection.set(vscodeApi.Uri.file(filePath), diags);
  }
  return mapped;
}
