use ohmyskills_core::catalog::dirs_home;
use std::fs;
use std::process::Command;

pub fn get_ohmyskills_bin() -> String {
    let home = dirs_home();
    let bin_path = home.join(".local").join("bin").join("ohmyskills");
    if bin_path.exists() {
        bin_path.to_string_lossy().to_string()
    } else {
        "ohmyskills".to_string()
    }
}

pub fn install_daemon() -> std::io::Result<()> {
    #[cfg(target_os = "macos")]
    {
        return install_macos_launchagent();
    }
    #[cfg(target_os = "linux")]
    {
        return install_linux_systemd();
    }
    #[cfg(target_os = "windows")]
    {
        return install_windows_schtasks();
    }
    #[allow(unreachable_code)]
    {
        install_macos_launchagent()
    }
}

pub fn uninstall_daemon() -> std::io::Result<()> {
    #[cfg(target_os = "macos")]
    {
        return uninstall_macos_launchagent();
    }
    #[cfg(target_os = "linux")]
    {
        return uninstall_linux_systemd();
    }
    #[cfg(target_os = "windows")]
    {
        return uninstall_windows_schtasks();
    }
    #[allow(unreachable_code)]
    {
        uninstall_macos_launchagent()
    }
}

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

    let _ = Command::new("launchctl")
        .args(&["unload", plist_path.to_str().unwrap_or_default()])
        .output();

    let status = Command::new("launchctl")
        .args(&["load", plist_path.to_str().unwrap_or_default()])
        .status()?;

    if status.success() {
        println!("成功注册并激活后台增量定时扫描任务 (dev.ohmyskills.scanner, 周期: 1小时)。");
    } else {
        eprintln!("警告: launchctl 加载失败，请检查系统安全策略。");
    }

    Ok(())
}

fn uninstall_macos_launchagent() -> std::io::Result<()> {
    let plist_path = dirs_home()
        .join("Library")
        .join("LaunchAgents")
        .join("dev.ohmyskills.scanner.plist");

    if plist_path.exists() {
        let _ = Command::new("launchctl")
            .args(&["unload", plist_path.to_str().unwrap_or_default()])
            .output();
        let _ = fs::remove_file(&plist_path);
        println!("已成功卸载并删除 LaunchAgent 定时扫描任务。");
    } else {
        println!("未检测到已安装的 LaunchAgent 定时任务。");
    }
    Ok(())
}

#[allow(dead_code)]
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
        .args(&["--user", "daemon-reload"])
        .status();

    let status = Command::new("systemctl")
        .args(&["--user", "enable", "--now", "ohmyskills-scan.timer"])
        .status()?;

    if status.success() {
        println!("成功注册并启动 Linux systemd user 定时任务 (ohmyskills-scan.timer)。");
    }
    Ok(())
}

#[allow(dead_code)]
fn uninstall_linux_systemd() -> std::io::Result<()> {
    let systemd_dir = dirs_home().join(".config").join("systemd").join("user");
    let timer_path = systemd_dir.join("ohmyskills-scan.timer");
    let service_path = systemd_dir.join("ohmyskills-scan.service");

    let _ = Command::new("systemctl")
        .args(&["--user", "disable", "--now", "ohmyskills-scan.timer"])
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

#[allow(dead_code)]
fn install_windows_schtasks() -> std::io::Result<()> {
    let bin_path = get_ohmyskills_bin();
    let status = Command::new("schtasks")
        .args(&[
            "/create",
            "/tn",
            "OhMySkillsScanner",
            "/sc",
            "hourly",
            "/tr",
            &format!("\"{}\" scan", bin_path),
            "/f",
        ])
        .status()?;

    if status.success() {
        println!("成功在 Windows 任务计划程序中注册每小时增量扫描任务。");
    }
    Ok(())
}

#[allow(dead_code)]
fn uninstall_windows_schtasks() -> std::io::Result<()> {
    let _ = Command::new("schtasks")
        .args(&["/delete", "/tn", "OhMySkillsScanner", "/f"])
        .status();
    println!("已卸载 Windows 计划任务。");
    Ok(())
}
