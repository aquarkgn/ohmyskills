import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

export interface DiagnosticIssue {
  level: "error" | "warning" | "info" | string;
  code: string;
  skill_id: string;
  skill_name: string;
  message: string;
  message_zh?: string;
  fix: string;
  fix_zh?: string;
  path?: string;
  line?: number;
}

export interface DiagnosticReport {
  issues: DiagnosticIssue[];
  total_skills: number;
  total_tokens: number;
  always_apply_tokens: number;
  estimated_savings: number;
  health_score: string;
}

export interface AuditJsonResult {
  directory: string;
  skills: Array<Record<string, unknown>>;
  report: DiagnosticReport;
  fixes?: RuleFixReport;
}

export interface RuleFixAction {
  path: string;
  rule_code: string;
  summary: string;
  summary_zh?: string;
  before_snippet: string;
  after_snippet: string;
  applied: boolean;
}

export interface RuleFixReport {
  dry_run: boolean;
  actions: RuleFixAction[];
  modified_files: number;
  skipped_files: number;
}

export interface SourceStatusEntry {
  source: {
    name: string;
    kind: string;
    location: string;
    git_ref?: string | null;
    subdir?: string | null;
    enabled: boolean;
    auth_env?: string | null;
  };
  synced_skills: number;
  drifted_skills: number;
  commit_sha?: string | null;
  last_synced_at?: number | null;
  auth_env_present?: boolean | null;
}

export interface LockDriftItem {
  skill_name: string;
  source_name: string;
  local_path: string;
  expected_sha256: string;
  actual_sha256?: string | null;
  status: string;
}

export interface SourceListJsonResult {
  sources: SourceStatusEntry[];
  drift: LockDriftItem[];
}

export interface CliExecOptions {
  binaryPath?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}

const DEFAULT_TIMEOUT_MS = 15000;
const MAX_BUFFER_BYTES = 10 * 1024 * 1024;

function isExecutableFile(candidate: string): boolean {
  if (!candidate) {
    return false;
  }
  try {
    const stat = fs.statSync(candidate);
    if (!stat.isFile()) {
      return false;
    }
    if (process.platform === "win32") {
      return true;
    }
    fs.accessSync(candidate, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Locate the local ohmyskills CLI binary in strict order:
 * 1. User-configured binaryPath
 * 2. PATH lookup
 * 3. ~/.local/bin/ohmyskills (or ohmyskills.exe on Windows)
 */
export function findOhMySkillsBinary(
  configuredPath?: string,
  env: NodeJS.ProcessEnv = process.env,
  homeDir: string = os.homedir(),
): string | null {
  const exeName = process.platform === "win32" ? "ohmyskills.exe" : "ohmyskills";
  const trimmedConfig = (configuredPath ?? "").trim();
  if (trimmedConfig && isExecutableFile(trimmedConfig)) {
    return trimmedConfig;
  }

  const pathValue = env.PATH ?? env.Path ?? "";
  for (const dir of pathValue.split(path.delimiter)) {
    if (!dir) {
      continue;
    }
    const candidate = path.join(dir, exeName);
    if (isExecutableFile(candidate)) {
      return candidate;
    }
  }

  const fallback = path.join(homeDir, ".local", "bin", exeName);
  if (isExecutableFile(fallback)) {
    return fallback;
  }

  return null;
}

export function execCliRaw(
  args: string[],
  opts: CliExecOptions = {},
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const bin = findOhMySkillsBinary(opts.binaryPath, opts.env);
  if (!bin) {
    return Promise.reject(
      new Error(
        "ohmyskills CLI binary not found. Install it or set ohmyskills.binaryPath.",
      ),
    );
  }

  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      {
        cwd: opts.cwd,
        env: opts.env ?? process.env,
        timeout: opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        maxBuffer: MAX_BUFFER_BYTES,
        signal: opts.signal,
        windowsHide: true,
      },
      (err, stdout, stderr) => {
        const outText = typeof stdout === "string" ? stdout : String(stdout ?? "");
        const errText = typeof stderr === "string" ? stderr : String(stderr ?? "");
        if (!err) {
          resolve({ stdout: outText, stderr: errText, exitCode: 0 });
          return;
        }
        const code = (err as NodeJS.ErrnoException & { code?: number | string }).code;
        if (typeof code === "number") {
          resolve({ stdout: outText, stderr: errText, exitCode: code });
          return;
        }
        reject(err);
      },
    );
  });
}

export async function runAuditJson(
  dir: string,
  opts: CliExecOptions = {},
): Promise<AuditJsonResult> {
  const res = await execCliRaw(["audit", dir, "--format", "json"], opts);
  if (res.exitCode !== 0 && !res.stdout.trim()) {
    throw new Error(`ohmyskills audit failed (${res.exitCode}): ${res.stderr.trim()}`);
  }
  return JSON.parse(res.stdout) as AuditJsonResult;
}

export async function runAuditFixJson(
  dir: string,
  dryRun = true,
  opts: CliExecOptions = {},
): Promise<AuditJsonResult> {
  const args = ["audit", dir, "--format", "json", "--fix"];
  if (dryRun) {
    args.push("--dry-run");
  }
  const res = await execCliRaw(args, opts);
  if (res.exitCode !== 0 && !res.stdout.trim()) {
    throw new Error(`ohmyskills audit --fix failed (${res.exitCode}): ${res.stderr.trim()}`);
  }
  return JSON.parse(res.stdout) as AuditJsonResult;
}

export async function runRoute(
  query: string,
  limit = 5,
  opts: CliExecOptions = {},
): Promise<string> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const res = await execCliRaw(["route", query, "--limit", String(safeLimit)], opts);
  if (res.exitCode !== 0) {
    throw new Error(`ohmyskills route failed (${res.exitCode}): ${res.stderr.trim()}`);
  }
  return res.stdout;
}

export async function runSkillDiff(
  onlyTargets?: string[],
  opts: CliExecOptions = {},
): Promise<unknown> {
  const args = ["skill", "diff", "--json"];
  if (onlyTargets && onlyTargets.length > 0) {
    args.push("--only", onlyTargets.join(","));
  }
  const res = await execCliRaw(args, opts);
  if (res.exitCode !== 0 && !res.stdout.trim()) {
    throw new Error(`ohmyskills skill diff failed (${res.exitCode}): ${res.stderr.trim()}`);
  }
  return JSON.parse(res.stdout);
}

export async function runSourceListJson(
  opts: CliExecOptions = {},
): Promise<SourceListJsonResult> {
  const res = await execCliRaw(["source", "list", "--json"], opts);
  if (res.exitCode !== 0 && !res.stdout.trim()) {
    throw new Error(`ohmyskills source list failed (${res.exitCode}): ${res.stderr.trim()}`);
  }
  return JSON.parse(res.stdout) as SourceListJsonResult;
}

export async function runCompileRouter(
  dir: string,
  target: string,
  opts: CliExecOptions = {},
): Promise<string> {
  const res = await execCliRaw(["compile", dir, "--target", target], opts);
  if (res.exitCode !== 0) {
    throw new Error(`ohmyskills compile failed (${res.exitCode}): ${res.stderr.trim()}`);
  }
  return res.stdout;
}

export async function runOpenDesktop(opts: CliExecOptions = {}): Promise<void> {
  const res = await execCliRaw(["open"], opts);
  if (res.exitCode !== 0) {
    throw new Error(`ohmyskills open failed (${res.exitCode}): ${res.stderr.trim()}`);
  }
}
