use ohmyskills_core::catalog::dirs_home;
#[cfg(target_os = "windows")]
use ohmyskills_core::paths::hide_console_window;
use ohmyskills_core::paths::strip_verbatim_prefix;
#[cfg(any(target_os = "macos", target_os = "linux"))]
use std::fs;
use std::process::Command;

pub fn get_ohmyskills_bin() -> String {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(stem) = exe.file_stem().and_then(|s| s.to_str()) {
            if stem.eq_ignore_ascii_case("ohmyskills") && exe.exists() {
                return strip_verbatim_prefix(&exe).to_string_lossy().to_string();
            }
        }
    }
    let home = dirs_home();
    #[cfg(windows)]
    let bin_name = "ohmyskills.exe";
    #[cfg(not(windows))]
    let bin_name = "ohmyskills";
    let bin_path = home.join(".local").join("bin").join(bin_name);
    if bin_path.exists() {
        bin_path.to_string_lossy().to_string()
    } else {
        "ohmyskills".to_string()
    }
}

pub fn is_daemon_installed() -> bool {
    #[cfg(target_os = "macos")]
    {
        dirs_home()
            .join("Library")
            .join("LaunchAgents")
            .join("dev.ohmyskills.scanner.plist")
            .exists()
    }
    #[cfg(target_os = "linux")]
    {
        dirs_home()
            .join(".config")
            .join("systemd")
            .join("user")
            .join("ohmyskills-scan.timer")
            .exists()
    }
    #[cfg(target_os = "windows")]
    {
        let mut cmd = Command::new("schtasks");
        hide_console_window(&mut cmd);
        cmd.args(["/query", "/tn", "OhMySkillsScanner"])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
    #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
    {
        false
    }
}

pub fn install_daemon() -> std::io::Result<()> {
    #[cfg(target_os = "macos")]
    {
        #[allow(clippy::needless_return)]
        return install_macos_launchagent();
    }
    #[cfg(target_os = "linux")]
    {
        #[allow(clippy::needless_return)]
        return install_linux_systemd();
    }
    #[cfg(target_os = "windows")]
    {
        return install_windows_schtasks();
    }
    #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
    {
        Err(std::io::Error::new(
            std::io::ErrorKind::Unsupported,
            "当前平台暂不支持后台定时守护服务",
        ))
    }
}

pub fn uninstall_daemon() -> std::io::Result<()> {
    #[cfg(target_os = "macos")]
    {
        #[allow(clippy::needless_return)]
        return uninstall_macos_launchagent();
    }
    #[cfg(target_os = "linux")]
    {
        #[allow(clippy::needless_return)]
        return uninstall_linux_systemd();
    }
    #[cfg(target_os = "windows")]
    {
        return uninstall_windows_schtasks();
    }
    #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
    {
        Err(std::io::Error::new(
            std::io::ErrorKind::Unsupported,
            "当前平台暂不支持后台定时守护服务",
        ))
    }
}

#[cfg(target_os = "macos")]
fn install_macos_launchagent() -> std::io::Result<()> {
    let launch_agents_dir = dirs_home().join("Library").join("LaunchAgents");
    let _ = fs::create_dir_all(&launch_agents_dir);
    let plist_path = launch_agents_dir.join("dev.ohmyskills.scanner.plist");
    let bin_path = get_ohmyskills_bin();

    let plist_content = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>dev.ohmyskills.scanner</string>
    <key>ProgramArguments</key>
    <array>
        <string>{}</string>
        <string>scan</string>
    </array>
    <key>StartInterval</key>
    <integer>3600</integer>
    <key>RunAtLoad</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/tmp/ohmyskills-scan.log</string>
    <key>StandardErrorPath</key>
    <string>/tmp/ohmyskills-scan.err</string>
</dict>
</plist>
"#,
        bin_path
    );

    fs::write(&plist_path, plist_content)?;
    println!("已生成 macOS LaunchAgent 描述文件: {}", plist_path.display());

    // 每小时在 scan 之后补一次技能全局目录同步（--quiet 只写 sync_report.json）
    let sync_status = Command::new(&bin_path).arg("sync").arg("--quiet").status();
    match sync_status {
        Ok(s) if s.success() => println!("已完成一次技能全局目录同步 (ohmyskills sync)。"),
        _ => eprintln!("提示: 首次技能全局目录同步未成功，可手动执行 `ohmyskills sync` 排查。"),
    }
    let routines_status = Command::new(&bin_path)
        .args(["routines", "--save"])
        .status();
    match routines_status {
        Ok(s) if s.success() => println!("已生成只读治理巡检快照 (routines_report.json)。"),
        _ => eprintln!("提示: 初始巡检快照未生成，可手动执行 `ohmyskills routines --save` 查看。"),
    }

    let _ = Command::new("launchctl")
        .args(["unload", plist_path.to_str().unwrap_or_default()])
        .output();

    let status = Command::new("launchctl")
        .args(["load", plist_path.to_str().unwrap_or_default()])
        .status()?;

    if status.success() {
        println!("成功注册并激活后台增量定时扫描任务 (dev.ohmyskills.scanner, 周期: 1小时)。");
    } else {
        eprintln!("警告: launchctl 加载失败，请检查系统安全策略。");
    }

    Ok(())
}

#[cfg(target_os = "macos")]
fn uninstall_macos_launchagent() -> std::io::Result<()> {
    let plist_path = dirs_home()
        .join("Library")
        .join("LaunchAgents")
        .join("dev.ohmyskills.scanner.plist");

    if plist_path.exists() {
        let _ = Command::new("launchctl")
            .args(["unload", plist_path.to_str().unwrap_or_default()])
            .output();
        let _ = fs::remove_file(&plist_path);
        println!("已成功卸载并删除 LaunchAgent 定时扫描任务。");
    } else {
        println!("未检测到已安装的 LaunchAgent 定时任务。");
    }
    Ok(())
}

#[cfg(target_os = "linux")]
fn install_linux_systemd() -> std::io::Result<()> {
    let systemd_dir = dirs_home().join(".config").join("systemd").join("user");
    let _ = fs::create_dir_all(&systemd_dir);
    let bin_path = get_ohmyskills_bin();

    let service_path = systemd_dir.join("ohmyskills-scan.service");
    let timer_path = systemd_dir.join("ohmyskills-scan.timer");

    let service_content = format!(
        r#"[Unit]
Description=OhMySkills Background Incremental Session Scanner

[Service]
Type=oneshot
ExecStart={} scan
"#,
        bin_path
    );

    let timer_content = r#"[Unit]
Description=OhMySkills Hourly Incremental Scan Timer

[Timer]
OnCalendar=hourly
Persistent=true

[Install]
WantedBy=timers.target
"#;

    fs::write(&service_path, service_content)?;
    fs::write(&timer_path, timer_content)?;

    let _ = Command::new("systemctl")
        .args(["--user", "daemon-reload"])
        .status();

    let status = Command::new("systemctl")
        .args(["--user", "enable", "--now", "ohmyskills-scan.timer"])
        .status()?;

    if status.success() {
        println!("成功注册并启动 Linux systemd user 定时任务 (ohmyskills-scan.timer)。");
    }
    Ok(())
}

#[cfg(target_os = "linux")]
fn uninstall_linux_systemd() -> std::io::Result<()> {
    let systemd_dir = dirs_home().join(".config").join("systemd").join("user");
    let timer_path = systemd_dir.join("ohmyskills-scan.timer");
    let service_path = systemd_dir.join("ohmyskills-scan.service");

    let _ = Command::new("systemctl")
        .args(["--user", "disable", "--now", "ohmyskills-scan.timer"])
        .output();

    if timer_path.exists() {
        let _ = fs::remove_file(timer_path);
    }
    if service_path.exists() {
        let _ = fs::remove_file(service_path);
    }
    println!("已卸载 Linux systemd 定时任务。");
    Ok(())
}

#[cfg(target_os = "windows")]
fn install_windows_schtasks() -> std::io::Result<()> {
    let bin_path = get_ohmyskills_bin();
    let mut cmd = Command::new("schtasks");
    hide_console_window(&mut cmd);
    let output = cmd
        .args([
            "/create",
            "/tn",
            "OhMySkillsScanner",
            "/sc",
            "hourly",
            "/tr",
            &format!("\"{}\" scan", bin_path),
            "/f",
        ])
        .output()?;

    if output.status.success() {
        println!("成功在 Windows 任务计划程序中注册每小时增量扫描任务。");
        Ok(())
    } else {
        Err(std::io::Error::new(
            std::io::ErrorKind::Other,
            String::from_utf8_lossy(&output.stderr).trim().to_string(),
        ))
    }
}

#[cfg(target_os = "windows")]
fn uninstall_windows_schtasks() -> std::io::Result<()> {
    let mut cmd = Command::new("schtasks");
    hide_console_window(&mut cmd);
    let _ = cmd
        .args(["/delete", "/tn", "OhMySkillsScanner", "/f"])
        .output();
    println!("已卸载 Windows 计划任务。");
    Ok(())
}
