use super::DOWNLOAD_CANCELLED_ERR;
use ohmyskills_core::paths::hide_console_window;
use std::collections::VecDeque;
use std::fs;
use std::io::Read;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

pub(crate) fn parse_final_content_length(headers_text: &str) -> Option<u64> {
    let mut current_status: Option<u16> = None;
    let mut current_len: Option<u64> = None;
    let mut final_ok_len: Option<u64> = None;

    let flush_block = |status: Option<u16>, len: Option<u64>, out: &mut Option<u64>| {
        if matches!(status, Some(200) | Some(206)) {
            *out = len.filter(|&v| v > 0);
        }
    };

    for raw in headers_text.lines() {
        let line = raw.trim();
        if line.is_empty() {
            flush_block(current_status, current_len, &mut final_ok_len);
            current_status = None;
            current_len = None;
            continue;
        }
        if line.to_ascii_uppercase().starts_with("HTTP/") {
            flush_block(current_status, current_len, &mut final_ok_len);
            current_status = line
                .split_whitespace()
                .nth(1)
                .and_then(|code| code.parse::<u16>().ok());
            current_len = None;
            continue;
        }
        if let Some((name, value)) = line.split_once(':') {
            if name.trim().eq_ignore_ascii_case("content-length") {
                if let Ok(parsed) = value.trim().parse::<u64>() {
                    current_len = Some(parsed);
                }
            }
        }
    }
    flush_block(current_status, current_len, &mut final_ok_len);
    final_ok_len
}

pub(crate) fn compute_download_progress(
    downloaded_bytes: u64,
    total_bytes: Option<u64>,
    speed_bps: Option<u64>,
    finished: bool,
) -> (Option<f64>, Option<u64>) {
    if finished {
        return (Some(100.0), Some(0));
    }
    let Some(total) = total_bytes.filter(|&v| v > 0) else {
        return (None, None);
    };
    let pct = ((downloaded_bytes as f64 / total as f64) * 100.0).clamp(0.0, 99.9);
    let eta = speed_bps.filter(|&s| s > 0).map(|s| {
        let rem = total.saturating_sub(downloaded_bytes);
        rem.div_ceil(s)
    });
    (Some(pct), eta)
}

pub(crate) struct SpeedTracker {
    samples: VecDeque<(Instant, u64)>,
    window: Duration,
}

impl SpeedTracker {
    fn new(window: Duration) -> Self {
        Self {
            samples: VecDeque::new(),
            window,
        }
    }

    fn record(&mut self, now: Instant, bytes: u64) -> Option<u64> {
        if let Some(&(_, last_bytes)) = self.samples.back() {
            if bytes < last_bytes {
                self.samples.clear();
            }
        }
        self.samples.push_back((now, bytes));
        while self.samples.len() > 2 {
            if let Some(&(ts, _)) = self.samples.front() {
                if now.saturating_duration_since(ts) > self.window {
                    self.samples.pop_front();
                    continue;
                }
            }
            break;
        }
        let &(first_ts, first_bytes) = self.samples.front()?;
        let elapsed = now.saturating_duration_since(first_ts);
        if elapsed < Duration::from_millis(120) || bytes <= first_bytes {
            return None;
        }
        let delta_bytes = bytes - first_bytes;
        Some(((delta_bytes as f64) / elapsed.as_secs_f64()).round() as u64)
    }
}

pub(crate) fn read_capped_stderr<R: Read>(mut reader: R) -> String {
    let mut buf = Vec::new();
    let _ = reader.by_ref().take(4096).read_to_end(&mut buf);
    String::from_utf8_lossy(&buf).trim().to_string()
}

pub(crate) fn format_curl_error(code: Option<i32>, stderr_tail: &str) -> String {
    let cleaned = stderr_tail
        .lines()
        .map(str::trim)
        .rfind(|l| !l.is_empty())
        .unwrap_or("");
    if cleaned.is_empty() {
        format!("下载失败（curl 退出码 {:?}）", code)
    } else {
        format!("下载失败（curl 退出码 {:?}）：{}", code, cleaned)
    }
}

pub(crate) fn download_file_via_curl(url: &str, dest: &Path) -> Result<(), String> {
    let mut cmd = Command::new("curl");
    hide_console_window(&mut cmd);
    let output = cmd
        .args([
            "-fSL",
            "-sS",
            "--connect-timeout",
            "15",
            "--max-time",
            "45",
            "--retry",
            "2",
            "-o",
        ])
        .arg(dest)
        .arg(url)
        .output()
        .map_err(|e| format!("无法启动下载器 curl: {e}"))?;
    if !output.status.success() {
        let stderr_text = String::from_utf8_lossy(&output.stderr);
        return Err(format_curl_error(output.status.code(), &stderr_text));
    }
    let meta = fs::metadata(dest).map_err(|e| format!("无法读取已下载文件: {e}"))?;
    if meta.len() == 0 {
        return Err("下载的文件为空".to_string());
    }
    Ok(())
}

pub(crate) fn download_file_with_progress<F>(
    url: &str,
    dest: &Path,
    expected_size: Option<u64>,
    cancel_flag: &AtomicBool,
    mut on_progress: F,
) -> Result<u64, String>
where
    F: FnMut(u64, Option<u64>, Option<f64>, Option<u64>, Option<u64>),
{
    let part_path = dest.with_file_name(format!(
        "{}.part",
        dest.file_name().and_then(|n| n.to_str()).unwrap_or("download")
    ));
    let headers_path = dest.with_file_name(format!(
        "{}.headers.txt",
        dest.file_name().and_then(|n| n.to_str()).unwrap_or("download")
    ));
    let _ = fs::remove_file(&part_path);
    let _ = fs::remove_file(&headers_path);

    let mut cmd = Command::new("curl");
    hide_console_window(&mut cmd);
    cmd.args([
        "-fSL",
        "-sS",
        "--connect-timeout",
        "15",
        "--max-time",
        "300",
        "--retry",
        "2",
        "-D",
    ])
    .arg(&headers_path)
    .arg("-o")
    .arg(&part_path)
    .arg(url)
    .stdin(Stdio::null())
    .stdout(Stdio::null())
    .stderr(Stdio::piped());

    let mut child = cmd.spawn().map_err(|e| format!("无法启动下载器 curl: {e}"))?;
    let stderr_handle = child
        .stderr
        .take()
        .map(|stderr| std::thread::spawn(move || read_capped_stderr(stderr)));

    let mut tracker = SpeedTracker::new(Duration::from_secs(2));
    let mut last_bytes: Option<u64> = None;
    let mut last_total: Option<u64> = expected_size.filter(|&v| v > 0);
    let mut last_emit = Instant::now() - Duration::from_secs(1);

    let status = loop {
        if cancel_flag.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            if let Some(handle) = stderr_handle {
                let _ = handle.join();
            }
            let _ = fs::remove_file(&part_path);
            let _ = fs::remove_file(&headers_path);
            return Err(DOWNLOAD_CANCELLED_ERR.to_string());
        }

        let header_total = fs::read_to_string(&headers_path)
            .ok()
            .and_then(|txt| parse_final_content_length(&txt));
        let effective_total = header_total.or(expected_size.filter(|&v| v > 0));
        let current_bytes = fs::metadata(&part_path).map(|m| m.len()).unwrap_or(0);
        let now = Instant::now();
        let speed = tracker.record(now, current_bytes);
        let changed = last_bytes != Some(current_bytes) || last_total != effective_total;
        if changed || last_emit.elapsed() >= Duration::from_millis(250) {
            let (pct, eta) = compute_download_progress(current_bytes, effective_total, speed, false);
            on_progress(current_bytes, effective_total, pct, speed, eta);
            last_bytes = Some(current_bytes);
            last_total = effective_total;
            last_emit = now;
        }

        match child.try_wait() {
            Ok(Some(st)) => break st,
            Ok(None) => std::thread::sleep(Duration::from_millis(150)),
            Err(e) => {
                let _ = child.kill();
                let _ = child.wait();
                if let Some(handle) = stderr_handle {
                    let _ = handle.join();
                }
                let _ = fs::remove_file(&part_path);
                let _ = fs::remove_file(&headers_path);
                return Err(format!("监控下载进程失败: {e}"));
            }
        }
    };

    let stderr_tail = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    if cancel_flag.load(Ordering::SeqCst) {
        let _ = fs::remove_file(&part_path);
        let _ = fs::remove_file(&headers_path);
        return Err(DOWNLOAD_CANCELLED_ERR.to_string());
    }

    if !status.success() {
        let _ = fs::remove_file(&part_path);
        let _ = fs::remove_file(&headers_path);
        return Err(format_curl_error(status.code(), &stderr_tail));
    }

    let meta = fs::metadata(&part_path).map_err(|e| {
        let _ = fs::remove_file(&headers_path);
        format!("无法读取已下载文件: {e}")
    })?;
    let final_len = meta.len();
    if final_len == 0 {
        let _ = fs::remove_file(&part_path);
        let _ = fs::remove_file(&headers_path);
        return Err("下载的文件为空".to_string());
    }

    if dest.exists() {
        let _ = fs::remove_file(dest);
    }
    fs::rename(&part_path, dest).map_err(|e| {
        let _ = fs::remove_file(&part_path);
        let _ = fs::remove_file(&headers_path);
        format!("保存更新包失败: {e}")
    })?;
    let _ = fs::remove_file(&headers_path);

    let (pct, eta) = compute_download_progress(final_len, Some(final_len), None, true);
    on_progress(final_len, Some(final_len), pct, None, eta);
    Ok(final_len)
}
