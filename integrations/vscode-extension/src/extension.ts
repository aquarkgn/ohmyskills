import * as crypto from "node:crypto";
import * as path from "node:path";
import * as vscode from "vscode";
import {
  AuditJsonResult,
  CliExecOptions,
  SourceListJsonResult,
  findOhMySkillsBinary,
  runAuditFixJson,
  runAuditJson,
  runCompileRouter,
  runOpenDesktop,
  runSkillDiff,
  runSourceListJson,
} from "./cli";
import {
  MappedDiagnostic,
  applyAuditToCollection,
  isRuleFilePath,
} from "./diagnostics";

function escapeHtml(raw: string): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export interface SidebarState {
  workspaceRoot: string;
  binaryPath: string | null;
  audit?: AuditJsonResult;
  issues: MappedDiagnostic[];
  sources?: SourceListJsonResult;
  error?: string;
}

/**
 * Pure HTML builder with strict CSP (script-src-attr 'none' and nonce-gated script).
 * Exported so Node unit tests can assert CSP compliance without the VS Code host.
 */
export function buildSidebarHtml(
  state: SidebarState,
  cspSource: string,
  nonce: string,
): string {
  const grade = state.audit?.report?.health_score ?? "-";
  const totalSkills = state.audit?.report?.total_skills ?? 0;
  const savings = state.audit?.report?.estimated_savings ?? 0;
  const sourceCount = state.sources?.sources?.length ?? 0;
  const driftCount = state.sources?.drift?.length ?? 0;

  const issuesHtml =
    state.issues.length === 0
      ? `<p class="muted">No rule issues detected.</p>`
      : `<ul class="list">${state.issues
          .slice(0, 40)
          .map(
            (issue) => `
        <li class="item sev-${escapeHtml(issue.severity)}">
          <button type="button" class="link-btn" data-action="openIssue" data-file="${escapeHtml(issue.filePath)}" data-line="${issue.line}">
            <span class="badge">${escapeHtml(issue.code)}</span>
            <span class="loc">${escapeHtml(path.basename(issue.filePath))}:${issue.line + 1}</span>
          </button>
          <div class="msg">${escapeHtml(issue.message)}</div>
        </li>`,
          )
          .join("")}</ul>`;

  const errorBanner = state.error
    ? `<div class="error">${escapeHtml(state.error)}</div>`
    : "";

  const binStatus = state.binaryPath
    ? `CLI: ${escapeHtml(state.binaryPath)}`
    : "CLI not found (install ohmyskills or set ohmyskills.binaryPath)";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${escapeHtml(cspSource)} 'unsafe-inline'; script-src 'nonce-${escapeHtml(nonce)}'; script-src-attr 'none';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>OhMySkills</title>
  <style>
    body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 10px; font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 10px; }
    .card { border: 1px solid var(--vscode-panel-border); border-radius: 6px; padding: 8px; }
    .kpi { font-size: 18px; font-weight: 600; }
    .muted { opacity: 0.72; font-size: 11px; }
    .actions { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
    button { cursor: pointer; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; border-radius: 4px; padding: 5px 8px; font-size: 11px; }
    button.secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
    button.link-btn { background: transparent; color: var(--vscode-textLink-foreground); padding: 0; text-align: left; display: flex; gap: 6px; align-items: center; }
    .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .item { border-left: 3px solid var(--vscode-editorWarning-foreground); padding: 4px 6px; background: var(--vscode-editorWidget-background); border-radius: 2px; }
    .item.sev-error { border-left-color: var(--vscode-editorError-foreground); }
    .item.sev-info { border-left-color: var(--vscode-editorInfo-foreground); }
    .badge { font-weight: 600; font-size: 10px; }
    .loc { opacity: 0.8; font-size: 10px; }
    .msg { margin-top: 2px; line-height: 1.35; }
    .error { border: 1px solid var(--vscode-editorError-foreground); padding: 6px; border-radius: 4px; margin-bottom: 8px; }
  </style>
</head>
<body>
  ${errorBanner}
  <div class="grid">
    <div class="card"><div class="muted">Health</div><div class="kpi">${escapeHtml(String(grade))}</div></div>
    <div class="card"><div class="muted">Rules</div><div class="kpi">${totalSkills}</div></div>
    <div class="card"><div class="muted">Est. Savings</div><div class="kpi">${savings}</div></div>
    <div class="card"><div class="muted">Sources / Drift</div><div class="kpi">${sourceCount} / ${driftCount}</div></div>
  </div>
  <div class="actions">
    <button type="button" data-action="refresh">Refresh</button>
    <button type="button" class="secondary" data-action="fixRules">Safe Fix</button>
    <button type="button" class="secondary" data-action="compileRouter">Compile Router</button>
    <button type="button" class="secondary" data-action="openDesktop">Open Desktop</button>
  </div>
  <div class="muted">${binStatus}</div>
  <h3>Issues (${state.issues.length})</h3>
  ${issuesHtml}
  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const vscode = acquireVsCodeApi();
      document.addEventListener('click', function (ev) {
        const el = ev.target && ev.target.closest ? ev.target.closest('[data-action]') : null;
        if (!el) return;
        const action = el.getAttribute('data-action');
        if (action === 'openIssue') {
          vscode.postMessage({
            type: 'openIssue',
            file: el.getAttribute('data-file') || '',
            line: Number(el.getAttribute('data-line') || '0')
          });
        } else {
          vscode.postMessage({ type: action });
        }
      });
    })();
  </script>
</body>
</html>`;
}

function readConfigOptions(): {
  cliOpts: CliExecOptions;
  routerTarget: string;
} {
  const cfg = vscode.workspace.getConfiguration("ohmyskills");
  const binaryPath = cfg.get<string>("binaryPath", "").trim() || undefined;
  const timeoutMs = cfg.get<number>("auditTimeoutMs", 15000);
  const routerTarget = cfg.get<string>("routerTarget", "cursor");
  return {
    cliOpts: { binaryPath, timeoutMs },
    routerTarget,
  };
}

function getWorkspaceRoot(): string | null {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? null;
}

export class OhMySkillsViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "ohmyskills.sidebar";
  private view?: vscode.WebviewView;
  private lastState: SidebarState = {
    workspaceRoot: "",
    binaryPath: null,
    issues: [],
  };

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.onDidReceiveMessage(async (msg) => {
      switch (msg?.type) {
        case "refresh":
          await vscode.commands.executeCommand("ohmyskills.refreshDiagnostics");
          break;
        case "fixRules":
          await vscode.commands.executeCommand("ohmyskills.fixRules");
          break;
        case "compileRouter":
          await vscode.commands.executeCommand("ohmyskills.compileRouter");
          break;
        case "openDesktop":
          await vscode.commands.executeCommand("ohmyskills.openDesktop");
          break;
        case "openIssue":
          if (msg.file) {
            const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(String(msg.file)));
            const editor = await vscode.window.showTextDocument(doc);
            const line = Math.max(0, Number(msg.line) || 0);
            const pos = new vscode.Position(line, 0);
            editor.selection = new vscode.Selection(pos, pos);
            editor.revealRange(new vscode.Range(pos, pos));
          }
          break;
      }
    });
    this.render(this.lastState);
  }

  render(state: SidebarState): void {
    this.lastState = state;
    if (!this.view) {
      return;
    }
    const nonce = crypto.randomBytes(16).toString("hex");
    this.view.webview.html = buildSidebarHtml(state, this.view.webview.cspSource, nonce);
  }
}

let activeAbort: AbortController | undefined;
let debounceTimer: NodeJS.Timeout | undefined;
let statusBarItem: vscode.StatusBarItem | undefined;

function updateStatusBar(state: SidebarState): void {
  if (!statusBarItem) {
    return;
  }
  if (state.error || !state.audit?.report) {
    statusBarItem.text = "$(shield) OMS: -";
    statusBarItem.tooltip = state.error || "OhMySkills rule health unavailable";
    statusBarItem.show();
    return;
  }
  const { health_score, total_skills, issues } = state.audit.report;
  statusBarItem.text = `$(shield) OMS: ${health_score} (${issues.length})`;
  statusBarItem.tooltip = `OhMySkills: ${total_skills} rules, ${issues.length} issue(s). Click to refresh.`;
  statusBarItem.show();
}

export async function refreshWorkspaceDiagnostics(
  collection: vscode.DiagnosticCollection,
  provider: OhMySkillsViewProvider,
): Promise<void> {
  const root = getWorkspaceRoot();
  const { cliOpts } = readConfigOptions();
  const binaryPath = findOhMySkillsBinary(cliOpts.binaryPath);

  if (!root) {
    const nextState: SidebarState = {
      workspaceRoot: "",
      binaryPath,
      issues: [],
      error: "Open a workspace folder to audit AI rules.",
    };
    provider.render(nextState);
    updateStatusBar(nextState);
    return;
  }
  if (!binaryPath) {
    const nextState: SidebarState = {
      workspaceRoot: root,
      binaryPath: null,
      issues: [],
      error: "ohmyskills CLI binary not found. Install it or set ohmyskills.binaryPath.",
    };
    provider.render(nextState);
    updateStatusBar(nextState);
    return;
  }

  activeAbort?.abort();
  const controller = new AbortController();
  activeAbort = controller;
  const execOpts: CliExecOptions = { ...cliOpts, binaryPath, signal: controller.signal };

  try {
    const [audit, sources] = await Promise.all([
      runAuditJson(root, execOpts),
      runSourceListJson(execOpts).catch(() => undefined),
    ]);
    if (controller.signal.aborted) {
      return;
    }
    const issues = applyAuditToCollection(vscode, collection, audit.report, root);
    const nextState: SidebarState = { workspaceRoot: root, binaryPath, audit, issues, sources };
    provider.render(nextState);
    updateStatusBar(nextState);
  } catch (err) {
    if (controller.signal.aborted) {
      return;
    }
    const nextState: SidebarState = {
      workspaceRoot: root,
      binaryPath,
      issues: [],
      error: err instanceof Error ? err.message : String(err),
    };
    provider.render(nextState);
    updateStatusBar(nextState);
  }
}

function scheduleRefresh(
  filePath: string,
  collection: vscode.DiagnosticCollection,
  provider: OhMySkillsViewProvider,
): void {
  if (!isRuleFilePath(filePath)) {
    return;
  }
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    void refreshWorkspaceDiagnostics(collection, provider);
  }, 350);
}

export function activate(context: vscode.ExtensionContext): void {
  const collection = vscode.languages.createDiagnosticCollection("ohmyskills");
  const provider = new OhMySkillsViewProvider();
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.command = "ohmyskills.refreshDiagnostics";
  statusBarItem.text = "$(shield) OMS: ...";
  statusBarItem.show();

  context.subscriptions.push(
    collection,
    statusBarItem,
    vscode.window.registerWebviewViewProvider(OhMySkillsViewProvider.viewType, provider),
    vscode.commands.registerCommand("ohmyskills.refreshDiagnostics", () =>
      refreshWorkspaceDiagnostics(collection, provider),
    ),
    vscode.commands.registerCommand("ohmyskills.compileRouter", async () => {
      const root = getWorkspaceRoot();
      if (!root) {
        vscode.window.showWarningMessage("Open a workspace folder before compiling a router.");
        return;
      }
      const { cliOpts, routerTarget } = readConfigOptions();
      try {
        const output = await runCompileRouter(root, routerTarget, cliOpts);
        const doc = await vscode.workspace.openTextDocument({
          language: "markdown",
          content: output,
        });
        await vscode.window.showTextDocument(doc);
      } catch (err) {
        vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    }),
    vscode.commands.registerCommand("ohmyskills.listSources", async () => {
      const { cliOpts } = readConfigOptions();
      try {
        const payload = await runSourceListJson(cliOpts);
        const doc = await vscode.workspace.openTextDocument({
          language: "json",
          content: JSON.stringify(payload, null, 2),
        });
        await vscode.window.showTextDocument(doc);
      } catch (err) {
        vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    }),
    vscode.commands.registerCommand("ohmyskills.skillDiff", async () => {
      const { cliOpts } = readConfigOptions();
      try {
        const diff = await runSkillDiff(undefined, cliOpts);
        const doc = await vscode.workspace.openTextDocument({
          language: "json",
          content: JSON.stringify(diff, null, 2),
        });
        await vscode.window.showTextDocument(doc);
      } catch (err) {
        vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    }),
    vscode.commands.registerCommand("ohmyskills.fixRules", async () => {
      const root = getWorkspaceRoot();
      if (!root) {
        vscode.window.showWarningMessage("Open a workspace folder before running safe fixes.");
        return;
      }
      const { cliOpts } = readConfigOptions();
      try {
        const preview = await runAuditFixJson(root, true, cliOpts);
        const actions = preview.fixes?.actions ?? [];
        if (actions.length === 0) {
          vscode.window.showInformationMessage("OhMySkills: No safe deterministic fixes needed.");
          return;
        }
        const choice = await vscode.window.showInformationMessage(
          `OhMySkills found ${actions.length} safe deterministic fix(es). Apply them now?`,
          { modal: true },
          "Apply Fixes",
          "Preview JSON",
        );
        if (choice === "Preview JSON") {
          const doc = await vscode.workspace.openTextDocument({
            language: "json",
            content: JSON.stringify(preview.fixes, null, 2),
          });
          await vscode.window.showTextDocument(doc);
        } else if (choice === "Apply Fixes") {
          const applied = await runAuditFixJson(root, false, cliOpts);
          const count = applied.fixes?.modified_files ?? 0;
          vscode.window.showInformationMessage(
            `OhMySkills applied safe fixes to ${count} file(s).`,
          );
          await refreshWorkspaceDiagnostics(collection, provider);
        }
      } catch (err) {
        vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    }),
    vscode.commands.registerCommand("ohmyskills.openDesktop", async () => {
      const { cliOpts } = readConfigOptions();
      try {
        await runOpenDesktop(cliOpts);
      } catch (err) {
        vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    }),
    vscode.workspace.onDidOpenTextDocument((doc) =>
      scheduleRefresh(doc.uri.fsPath, collection, provider),
    ),
    vscode.workspace.onDidSaveTextDocument((doc) =>
      scheduleRefresh(doc.uri.fsPath, collection, provider),
    ),
  );

  void refreshWorkspaceDiagnostics(collection, provider);
}

export function deactivate(): void {
  activeAbort?.abort();
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
}
