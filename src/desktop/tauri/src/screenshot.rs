//! 受控桌面端截图模式：仅在设置 OHMYSKILLS_SCREENSHOT_SPEC 环境变量时激活，
//! 正常用户启动桌面应用时完全不触发任何行为。

use serde::Deserialize;
use std::path::PathBuf;
#[cfg(target_os = "macos")]
use std::path::Path;
use std::sync::{Arc, Mutex};
#[cfg(target_os = "macos")]
use std::sync::mpsc;
use std::time::Duration;
use tauri::{AppHandle, Listener, LogicalSize, Manager, Size, WebviewWindow};

const DEFAULT_WIDTH: f64 = 1440.0;
const DEFAULT_HEIGHT: f64 = 920.0;
const DEFAULT_PIXEL_WIDTH: f64 = 2880.0;
const DEFAULT_SETTLE_MS: u64 = 700;

#[derive(Debug, Deserialize)]
struct CaptureItem {
    lang: String,
    tab: String,
    #[serde(default)]
    subtab: Option<String>,
    #[serde(default)]
    theme: Option<String>,
    #[serde(default)]
    audit_dir: Option<String>,
    #[serde(default)]
    update_modal_state: Option<String>,
    out: String,
}

#[derive(Debug, Deserialize)]
struct ScreenshotSpec {
    #[serde(default = "default_width")]
    width: f64,
    #[serde(default = "default_height")]
    height: f64,
    #[serde(default = "default_pixel_width")]
    target_pixel_width: f64,
    #[serde(default = "default_settle_ms")]
    settle_ms: u64,
    captures: Vec<CaptureItem>,
}

fn default_width() -> f64 {
    DEFAULT_WIDTH
}

fn default_height() -> f64 {
    DEFAULT_HEIGHT
}

fn default_pixel_width() -> f64 {
    DEFAULT_PIXEL_WIDTH
}

fn default_settle_ms() -> u64 {
    DEFAULT_SETTLE_MS
}

/// 若设置了 `OHMYSKILLS_SCREENSHOT_SPEC`，则启动自动化截图流水线并在完成后退出应用。
pub fn maybe_start(app: &AppHandle) {
    let Ok(spec_path) = std::env::var("OHMYSKILLS_SCREENSHOT_SPEC") else {
        return;
    };
    let trimmed = spec_path.trim();
    if trimmed.is_empty() {
        return;
    }

    let raw = match std::fs::read_to_string(trimmed) {
        Ok(s) => s,
        Err(err) => {
            eprintln!("[screenshot] failed to read spec {trimmed}: {err}");
            app.exit(1);
            return;
        }
    };
    let spec: ScreenshotSpec = match serde_json::from_str(&raw) {
        Ok(s) => s,
        Err(err) => {
            eprintln!("[screenshot] invalid spec JSON: {err}");
            app.exit(1);
            return;
        }
    };

    let Some(window) = app.get_webview_window("main") else {
        eprintln!("[screenshot] main webview window not found");
        app.exit(1);
        return;
    };

    let _ = window.set_size(Size::Logical(LogicalSize::new(spec.width, spec.height)));
    let _ = window.center();
    let _ = window.show();

    let csp_violations: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
    let csp_sink = csp_violations.clone();
    app.listen("oms-screenshot-csp", move |event| {
        if let Ok(mut list) = csp_sink.lock() {
            list.push(event.payload().to_string());
        }
    });

    let app_handle = app.clone();
    std::thread::spawn(move || {
        let code = match run_capture_sequence(&window, &spec, &csp_violations) {
            Ok(()) => 0,
            Err(err) => {
                eprintln!("[screenshot] capture failed: {err}");
                1
            }
        };
        app_handle.exit(code);
    });
}

fn run_capture_sequence(
    window: &WebviewWindow,
    spec: &ScreenshotSpec,
    csp_violations: &Arc<Mutex<Vec<String>>>,
) -> Result<(), String> {
    // 等待前端初始化与 AnalyticsEngine 加载完成
    std::thread::sleep(Duration::from_millis(1600));

    let prep_js = r#"
      try {
        window.__OMS_DISABLE_STARTUP_SCAN = true;
        window.__OMS_SCREENSHOT_MODE__ = true;
        localStorage.setItem('ohmyskills_guided', 'true');
        window.initUpdateChecker = function() {};
        window.__OMS_CSP_VIOLATIONS = [];
        document.addEventListener('securitypolicyviolation', (ev) => {
          const msg = JSON.stringify({
            directive: ev.violatedDirective || ev.effectiveDirective || '',
            blocked: ev.blockedURI || '',
            source: ev.sourceFile || '',
            line: ev.lineNumber || 0
          });
          window.__OMS_CSP_VIOLATIONS.push(msg);
          console.error('[screenshot CSP violation]', msg);
          if (window.__TAURI__ && window.__TAURI__.event && typeof window.__TAURI__.event.emit === 'function') {
            window.__TAURI__.event.emit('oms-screenshot-csp', msg);
          }
        });
        if (typeof window.hideStartupLoader === 'function') window.hideStartupLoader();
        const loader = document.getElementById('startup-loader');
        if (loader) loader.remove();
        const banner = document.getElementById('updateBanner');
        if (banner) banner.classList.add('hidden');
      } catch (e) { console.warn('[screenshot prep]', e); }
    "#;
    window.eval(prep_js).map_err(|e| format!("eval prep failed: {e}"))?;
    std::thread::sleep(Duration::from_millis(350));

    for item in &spec.captures {
        let theme = item.theme.as_deref().unwrap_or("light");
        let subtab_js = match item.subtab.as_deref() {
            Some(st) => format!(
                "if (typeof switchScanSubTab === 'function') switchScanSubTab({});",
                serde_json::to_string(st).map_err(|e| e.to_string())?
            ),
            None => String::new(),
        };
        let audit_js = match item.audit_dir.as_deref() {
            Some(ad) => format!(
                "const adInp = document.getElementById('auditDirInput'); if (adInp) adInp.value = {}; if (typeof runProjectAudit === 'function') runProjectAudit();",
                serde_json::to_string(ad).map_err(|e| e.to_string())?
            ),
            None => String::new(),
        };
        let update_modal_js = match item.update_modal_state.as_deref() {
            Some("downloading") => r#"
              if (typeof openUpdatePromptModal === 'function') {
                openUpdatePromptModal({
                  version: '0.5.9',
                  tag_name: 'v0.5.9',
                  published_at: '2026-12-26T14:00:00Z',
                  body: '- Real byte-level download progress with speed & ETA\n- Mid-stream download cancellation\n- Two-step manual install confirmation after Ed25519 verification',
                  html_url: 'https://github.com/aquarkgn/ohmyskills/releases/tag/v0.5.9',
                  assets: [{ name: 'OhMySkills_aarch64.app.tar.gz', size: 55201041, download_url: 'https://github.com/aquarkgn/ohmyskills/releases/download/v0.5.9/OhMySkills_aarch64.app.tar.gz' }]
                });
              }
              const isEn = typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en';
              const dlBtn = document.getElementById('updatePromptDownloadBtn');
              const dlText = document.getElementById('updatePromptDownloadBtnText');
              const abortBtn = document.getElementById('updatePromptAbortBtn');
              const installBtn = document.getElementById('updatePromptInstallBtn');
              const skipBtn = document.getElementById('updatePromptSkipBtn');
              const cancelBtn = document.getElementById('updatePromptCancelBtn');
              const verBox = document.getElementById('updatePromptVerifiedBox');
              const pBox = document.getElementById('updatePromptProgressBox');
              const pText = document.getElementById('updatePromptProgressText');
              const pPct = document.getElementById('updatePromptProgressPercent');
              const pMeta = document.getElementById('updatePromptProgressMeta');
              const pBar = document.getElementById('updatePromptProgressBar');
              if (dlBtn) { dlBtn.disabled = true; dlBtn.classList.remove('hidden'); dlBtn.classList.add('inline-flex'); }
              if (dlText) dlText.textContent = isEn ? 'Downloading...' : '正在下载...';
              if (abortBtn) { abortBtn.disabled = false; abortBtn.classList.remove('hidden'); abortBtn.classList.add('inline-flex'); }
              if (installBtn) { installBtn.classList.add('hidden'); installBtn.classList.remove('inline-flex'); }
              if (skipBtn) skipBtn.disabled = true;
              if (skipBtn) skipBtn.classList.add('hidden');
              if (cancelBtn) cancelBtn.classList.add('hidden');
              if (verBox) verBox.classList.add('hidden');
              if (pBox) pBox.classList.remove('hidden');
              if (pText) pText.textContent = isEn ? 'Downloading OhMySkills_aarch64.app.tar.gz...' : '正在下载 OhMySkills_aarch64.app.tar.gz...';
              if (pPct) pPct.textContent = '42.5%';
              if (pMeta) pMeta.textContent = isEn ? '22.4 MB / 52.6 MB · 6.4 MB/s · ETA 5s' : '22.4 MB / 52.6 MB · 6.4 MB/s · 剩余 5s';
              if (pBar) { pBar.classList.remove('oms-progress-indeterminate'); pBar.style.width = '42.5%'; }
            "#.to_string(),
            Some("ready_to_install") => r#"
              if (typeof openUpdatePromptModal === 'function') {
                openUpdatePromptModal({
                  version: '0.5.9',
                  tag_name: 'v0.5.9',
                  published_at: '2026-12-26T14:00:00Z',
                  body: '- Real byte-level download progress with speed & ETA\n- Mid-stream download cancellation\n- Two-step manual install confirmation after Ed25519 verification',
                  html_url: 'https://github.com/aquarkgn/ohmyskills/releases/tag/v0.5.9',
                  assets: [{ name: 'OhMySkills_aarch64.app.tar.gz', size: 55201041, download_url: 'https://github.com/aquarkgn/ohmyskills/releases/download/v0.5.9/OhMySkills_aarch64.app.tar.gz' }]
                });
              }
              const isEn = typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en';
              const dlBtn = document.getElementById('updatePromptDownloadBtn');
              const abortBtn = document.getElementById('updatePromptAbortBtn');
              const installBtn = document.getElementById('updatePromptInstallBtn');
              const revealBtn = document.getElementById('updatePromptRevealBtn');
              const cancelBtn = document.getElementById('updatePromptCancelBtn');
              const skipBtn = document.getElementById('updatePromptSkipBtn');
              const verBox = document.getElementById('updatePromptVerifiedBox');
              const vTitle = document.getElementById('updatePromptVerifiedTitle');
              const vDetail = document.getElementById('updatePromptVerifiedDetail');
              const vSha = document.getElementById('updatePromptVerifiedSha');
              const vSig = document.getElementById('updatePromptVerifiedSig');
              const vPath = document.getElementById('updatePromptVerifiedPath');
              const pBox = document.getElementById('updatePromptProgressBox');
              const pText = document.getElementById('updatePromptProgressText');
              const pPct = document.getElementById('updatePromptProgressPercent');
              const pMeta = document.getElementById('updatePromptProgressMeta');
              const pBar = document.getElementById('updatePromptProgressBar');
              if (dlBtn) { dlBtn.classList.add('hidden'); dlBtn.classList.remove('inline-flex'); }
              if (abortBtn) { abortBtn.classList.add('hidden'); abortBtn.classList.remove('inline-flex'); }
              if (installBtn) { installBtn.disabled = false; installBtn.classList.remove('hidden'); installBtn.classList.add('inline-flex'); }
              if (revealBtn) { revealBtn.classList.remove('hidden'); revealBtn.classList.add('inline-flex'); }
              if (skipBtn) skipBtn.classList.add('hidden');
              if (cancelBtn) { cancelBtn.classList.remove('hidden'); cancelBtn.disabled = false; cancelBtn.textContent = isEn ? 'Install Later' : '稍后安装'; }
              if (pBox) pBox.classList.remove('hidden');
              if (pText) pText.textContent = isEn ? 'Download and verification complete. Click Install & Restart to continue.' : '下载与安全校验已完成，请点击「立即安装并重启」确认升级。';
              if (pPct) pPct.textContent = '100.0%';
              if (pMeta) pMeta.textContent = '52.6 MB / 52.6 MB';
              if (pBar) { pBar.classList.remove('oms-progress-indeterminate'); pBar.style.width = '100.0%'; }
              if (verBox) verBox.classList.remove('hidden');
              if (vTitle) vTitle.textContent = isEn ? 'Update verified and ready to install' : '安装包已下载并校验就绪';
              if (vDetail) vDetail.textContent = 'OhMySkills_aarch64.app.tar.gz · 52.6 MB';
              if (vSha) vSha.textContent = isEn ? 'SHA-256 verified' : 'SHA-256 已匹配';
              if (vSig) vSig.textContent = isEn ? 'Ed25519 verified' : 'Ed25519 签名已验证';
              if (vPath) vPath.textContent = isEn ? 'Target: /Applications/OhMySkills.app' : '目标位置：/Applications/OhMySkills.app';
            "#.to_string(),
            _ => String::new(),
        };
        let lang_json = serde_json::to_string(&item.lang).map_err(|e| e.to_string())?;
        let tab_json = serde_json::to_string(&item.tab).map_err(|e| e.to_string())?;
        let theme_json = serde_json::to_string(theme).map_err(|e| e.to_string())?;

        let nav_js = format!(
            r#"
            (function() {{
              try {{
                if (typeof applyTheme === 'function') applyTheme({theme_json});
                if (typeof I18n !== 'undefined' && typeof I18n.setLanguage === 'function') {{
                  I18n.setLanguage({lang_json});
                }}
                if (typeof selectSidebarNav === 'function') {{
                  selectSidebarNav({tab_json});
                }} else if (typeof switchTab === 'function') {{
                  switchTab({tab_json});
                }}
                {subtab_js}
                {audit_js}
                {update_modal_js}
                requestAnimationFrame(() => {{
                  const activeNav = document.querySelector('.sidebar-item.active');
                  if (activeNav && typeof syncSidebarDroplet === 'function') {{
                    syncSidebarDroplet(activeNav);
                  }}
                }});
                const scroller = document.querySelector('main');
                if (scroller) scroller.scrollTop = 0;
                window.scrollTo(0, 0);
              }} catch (e) {{
                console.error('[screenshot nav]', e);
              }}
            }})();
            "#
        );

        window.eval(&nav_js).map_err(|e| format!("eval nav failed: {e}"))?;
        std::thread::sleep(Duration::from_millis(spec.settle_ms));

        let out_path = PathBuf::from(&item.out);
        if let Some(parent) = out_path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("create output dir failed: {e}"))?;
        }
        capture_webview_png(window, &out_path, spec.target_pixel_width)?;
        println!("[screenshot] captured {} ({}/{})", item.out, item.lang, item.tab);
    }

    if let Ok(list) = csp_violations.lock() {
        if !list.is_empty() {
            return Err(format!("detected {} CSP violation(s): {}", list.len(), list.join(" | ")));
        }
    }
    println!("[screenshot] CSP check passed: 0 securitypolicyviolation events");
    Ok(())
}

#[cfg(target_os = "macos")]
fn capture_webview_png(
    window: &WebviewWindow,
    out_path: &Path,
    target_pixel_width: f64,
) -> Result<(), String> {
    use block2::RcBlock;
    use objc2::MainThreadMarker;
    use objc2_app_kit::{NSBitmapImageFileType, NSBitmapImageRep, NSImage};
    use objc2_foundation::{NSDictionary, NSError, NSNumber};
    use objc2_web_kit::{WKSnapshotConfiguration, WKWebView};
    use std::ptr::NonNull;

    let scale_factor = window.scale_factor().unwrap_or(2.0).max(1.0);
    let snapshot_points = (target_pixel_width / scale_factor).max(1.0);
    let out_clone = out_path.to_path_buf();

    let (tx, rx) = mpsc::channel::<Result<(), String>>();
    let win_clone = window.clone();

    window
        .run_on_main_thread(move || {
            let tx_inner = tx.clone();
            let res = win_clone.with_webview(move |platform_webview| {
                let Some(mtm) = MainThreadMarker::new() else {
                    let _ = tx_inner.send(Err("not running on macOS main thread".to_string()));
                    return;
                };

                unsafe {
                    let wk_ptr = platform_webview.inner() as *mut WKWebView;
                    let Some(wk_ref) = wk_ptr.as_ref() else {
                        let _ = tx_inner.send(Err("WKWebView pointer was null".to_string()));
                        return;
                    };

                    let cfg = WKSnapshotConfiguration::new(mtm);
                    cfg.setAfterScreenUpdates(true);
                    let width_num = NSNumber::new_f64(snapshot_points);
                    cfg.setSnapshotWidth(Some(&width_num));

                    let tx_cb = tx_inner.clone();
                    let out_cb = out_clone.clone();
                    let block = RcBlock::new(move |img_ptr: *mut NSImage, err_ptr: *mut NSError| {
                        let outcome = (|| -> Result<(), String> {
                            if let Some(err) = NonNull::new(err_ptr) {
                                return Err(format!("WKWebView snapshot error: {:?}", err.as_ref()));
                            }
                            let Some(img) = NonNull::new(img_ptr) else {
                                return Err("WKWebView returned null NSImage".to_string());
                            };
                            let tiff = img
                                .as_ref()
                                .TIFFRepresentation()
                                .ok_or_else(|| "NSImage TIFFRepresentation returned None".to_string())?;
                            let rep = NSBitmapImageRep::imageRepWithData(&tiff)
                                .ok_or_else(|| "NSBitmapImageRep::imageRepWithData returned None".to_string())?;
                            let empty_props: objc2::rc::Retained<NSDictionary<objc2_foundation::NSString, objc2::runtime::AnyObject>> =
                                NSDictionary::new();
                            let png_data = rep
                                .representationUsingType_properties(
                                    NSBitmapImageFileType::PNG,
                                    &empty_props,
                                )
                                .ok_or_else(|| "PNG encoding returned None".to_string())?;
                            std::fs::write(&out_cb, png_data.to_vec())
                                .map_err(|e| format!("write {} failed: {e}", out_cb.display()))?;
                            Ok(())
                        })();
                        let _ = tx_cb.send(outcome);
                    });

                    wk_ref.takeSnapshotWithConfiguration_completionHandler(Some(&cfg), &block);
                }
            });

            if let Err(err) = res {
                let _ = tx.send(Err(format!("with_webview failed: {err}")));
            }
        })
        .map_err(|e| format!("run_on_main_thread failed: {e}"))?;

    rx.recv_timeout(Duration::from_secs(20))
        .map_err(|e| format!("snapshot timed out waiting for {}: {e}", out_path.display()))?
}

#[cfg(not(target_os = "macos"))]
fn capture_webview_png(
    _window: &WebviewWindow,
    _out_path: &PathBuf,
    _target_pixel_width: f64,
) -> Result<(), String> {
    Err("Native desktop screenshot capture is currently implemented for macOS only".to_string())
}
