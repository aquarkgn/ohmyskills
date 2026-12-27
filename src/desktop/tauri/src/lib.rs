mod commands;
mod screenshot;


#[cfg(feature = "tray")]
fn maybe_setup_tray(app: &tauri::AppHandle) {
    if std::env::var("OHMYSKILLS_ENABLE_TRAY").as_deref() != Ok("1") {
        return;
    }
    use tauri::menu::{Menu, MenuItem};
    use tauri::tray::TrayIconBuilder;
    use tauri::Manager;
    if let (Ok(show_item), Ok(spotlight_item), Ok(scan_item), Ok(quit_item)) = (
        MenuItem::with_id(app, "tray_show", "打开 OhMySkills 工作台", true, None::<&str>),
        MenuItem::with_id(app, "tray_spotlight", "全局搜索 (Spotlight)", true, None::<&str>),
        MenuItem::with_id(app, "tray_scan", "立即增量扫描", true, None::<&str>),
        MenuItem::with_id(app, "tray_quit", "退出", true, None::<&str>),
    ) {
        if let Ok(menu) = Menu::with_items(app, &[&show_item, &spotlight_item, &scan_item, &quit_item]) {
            let _ = TrayIconBuilder::new()
                .tooltip("OhMySkills")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "tray_show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "tray_spotlight" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                            let _ = win.eval("if (typeof openSpotlightSearch === 'function') openSpotlightSearch('all');");
                        }
                    }
                    "tray_scan" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                            let _ = win.eval("if (typeof triggerSidebarScan === 'function') triggerSidebarScan();");
                        }
                    }
                    "tray_quit" => app.exit(0),
                    _ => {}
                })
                .build(app);
        }
    }
}

pub fn run() {
    tauri::Builder::default()
        .manage(commands::updater::UpdaterRuntimeState::default())
        .setup(|app| {
            screenshot::maybe_start(app.handle());
            #[cfg(feature = "tray")]
            maybe_setup_tray(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::workbench::parse_file,
            commands::workbench::estimate_tokens,
            commands::workbench::compile_router,
            commands::workbench::diagnose_skills,
            commands::workbench::get_sponsor_info,
            commands::workbench::get_workbench_data,
            commands::scan::run_full_scan,
            commands::scan::get_scan_history,
            commands::scan::clear_scan_history,
            commands::scan::get_auto_scan_config,
            commands::scan::set_auto_scan_config,
            commands::workbench::sync_skills,
            commands::workbench::route_skills,
            commands::workbench::audit_directory,
            commands::workbench::fix_directory_rules,
            commands::workbench::batch_audit_directories,
            commands::workbench::get_audit_rule_catalog,
            commands::workbench::get_audit_quick_dirs,
            commands::workbench::check_directory_exists,
            commands::workbench::open_path_in_os,
            commands::workbench::export_audit_report,
            commands::workbench::save_text_with_dialog,
            commands::workbench::write_router_to_project,
            commands::workbench::list_export_targets,
            commands::workbench::export_project_rules_cmd,
            commands::registry::list_skill_sources,
            commands::registry::diff_skill_sources,
            commands::registry::detect_skill_source_conflicts,
            commands::registry::add_skill_source,
            commands::registry::remove_skill_source,
            commands::registry::sync_skill_source_cmd,
            commands::updater::get_update_state,
            commands::workbench::get_platform_info,
            commands::updater::fetch_latest_release_manifest,
            commands::updater::get_prepared_update,
            commands::updater::download_and_verify_update,
            commands::updater::cancel_update_download,
            commands::updater::apply_prepared_update,
            commands::updater::open_prepared_update_folder,
            commands::updater::set_skipped_version,
            commands::updater::save_update_check_state,
            commands::updater::focus_update_window,
            commands::scan::get_custom_scan_dirs,
            commands::scan::set_custom_scan_dirs,
            commands::scan::get_scan_rules_config,
            commands::scan::set_scan_rules_config,
            commands::scan::get_default_scan_targets,
            commands::scan::pick_scan_directory,
            commands::workbench::open_external_url,
            commands::jump::get_jump_capabilities,
            commands::jump::open_session_in_app,
            commands::workbench::read_local_image_data_url,
            commands::workflow::inspect_team_pack_cmd,
            commands::workflow::install_team_pack_cmd,
            commands::workflow::build_session_handoff_cmd,
            commands::workflow::deliver_handoff_to_app_cmd,
            commands::workflow::get_routines_summary_cmd,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use crate::commands::jump::{
        build_session_deep_link, extract_cwd_from_jsonl, resolve_session_jump_plan,
        JumpCapabilities, SessionJumpPlan,
    };
    use crate::commands::updater::compute_file_sha256;
    use crate::commands::updater::{
        compute_download_progress, decode_minisign_pubkey, download_file_with_progress,
        embedded_updater_pubkey, is_signature_required_asset, parse_final_content_length,
        resolve_effective_signature_url, validate_prepared_update, verify_file_minisign,
        PreparedUpdateRecord, DOWNLOAD_CANCELLED_ERR,
    };
    use crate::commands::workbench::is_path_within_allowed_roots;
    use std::fs;
    use std::io::Write;
    use std::net::TcpListener;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Arc;
    use std::time::Duration;

    #[test]
    fn compute_file_sha256_matches_known_digest() {
        let tmp = std::env::temp_dir().join("oms_test_sha256_check.txt");
        fs::write(&tmp, b"ohmyskills-sha256").unwrap();
        let hash = compute_file_sha256(&tmp).unwrap();
        assert_eq!(hash.len(), 64);
        assert_eq!(
            hash,
            "3d4a0d2a9803dbca6d4ebea0781a9997d1bd8949ab900935fd03c51b17afb796"
        );
        let _ = fs::remove_file(&tmp);
    }

    #[test]
    fn embedded_updater_pubkey_decodes_expected_key_id() {
        use base64::Engine;
        let pubkey_b64 = embedded_updater_pubkey().expect("embedded pubkey should exist");
        let decoded = base64::engine::general_purpose::STANDARD
            .decode(pubkey_b64.as_bytes())
            .expect("outer base64 should decode");
        let text = String::from_utf8(decoded).expect("pubkey file should be utf-8");
        assert!(text.contains("C58C96F9D8D3D991"), "unexpected key comment: {text}");
        assert!(decode_minisign_pubkey(&pubkey_b64).is_ok());
    }

    #[test]
    fn minisign_verification_accepts_valid_and_rejects_tampered_or_wrong_key() {
        let test_pubkey_b64 = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDAzQjk3NzA0MTM3NzkxMTMKUldRVGtYY1RCSGU1QS80cWlOTXdGUXpMQUpDMVVpNER6UzN6WHBBOFFzU0RNcStOYXBaZVBCWnkK";
        let other_pubkey_b64 = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDU3Njk5ODFEMzMwOTk0RDYKUldUV2xBa3pIWmhwVTIzWTRIZW15UTVXVUhZQmhiWGtzVTYzUEFrWTlKcnRDOUdNd0Vwa1FibHoK";
        let wrapped_sig = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVRVGtYY1RCSGU1QTNpU29HZE5zRHFTbVZ0d3g2NkVBZXNiUjBaMnNHd1YwQnlNSnc3TFRQUTZlcmVNOUZtc05XY1c0M3JWVnRXQnovanBRazZ3K1ovbmtucmZLSXVVaHc4PQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4Mjg5OTE5CWZpbGU6c2FtcGxlLmJpbgpxTWd5TlRIbnRWTUxXQ3NvYkpSVjNUOGJ4dk10V2FlNkNwUG15c25MMS9FWFZxeFZaOXdDOHdTRTl3dGEvWS9oN0JzZE15b0VoVTl5UnhLZkVxYk5DUT09Cg==";
        let raw_sig = "untrusted comment: signature from tauri secret key\nRUQTkXcTBHe5A3iSoGdNsDqSmVtwx66EAesbR0Z2sGwV0ByMJw7LTPQ6ereM9FmsNWcW43rVVtWBz/jpQk6w+Z/nknrfKIuUhw8=\ntrusted comment: timestamp:1798289919\tfile:sample.bin\nqMgyNTHntVMLWCsobJRV3T8bxvMtWae6CpPmysnL1/EXVqxVZ9wC8wSE9wta/Y/h7BsdMyoEhU9yRxKfEqbNCQ==\n";

        let tmp = std::env::temp_dir().join("oms_test_minisign_fixture.bin");
        fs::write(&tmp, b"ohmyskills-minisign-fixture").unwrap();

        assert!(verify_file_minisign(&tmp, wrapped_sig, test_pubkey_b64).is_ok());
        assert!(verify_file_minisign(&tmp, raw_sig, test_pubkey_b64).is_ok());
        assert!(verify_file_minisign(&tmp, wrapped_sig, other_pubkey_b64).is_err());
        assert!(verify_file_minisign(&tmp, "not-a-valid-signature", test_pubkey_b64).is_err());

        fs::write(&tmp, b"ohmyskills-minisign-tampered").unwrap();
        assert!(verify_file_minisign(&tmp, wrapped_sig, test_pubkey_b64).is_err());

        let _ = fs::remove_file(&tmp);
    }

    #[test]
    fn updater_signature_policy_enforces_signed_assets_and_allowlist() {
        assert!(is_signature_required_asset("OhMySkills_aarch64.app.tar.gz"));
        assert!(is_signature_required_asset("OhMySkills_0.5.6_x86_64.AppImage"));
        assert!(is_signature_required_asset("OhMySkills_0.5.6_amd64.deb"));
        assert!(is_signature_required_asset("OhMySkills_0.5.6_x86_64.rpm"));
        assert!(is_signature_required_asset("OhMySkills_0.5.6_x64-setup.exe"));
        assert!(is_signature_required_asset("OhMySkills_0.5.6_x64_en-US.msi"));
        assert!(!is_signature_required_asset("OhMySkills_0.5.6_aarch64.dmg"));
        assert!(!is_signature_required_asset("OhMySkills_0.5.6_x64-portable.zip"));

        let base = "https://github.com/aquarkgn/ohmyskills/releases/download/v0.5.6";
        assert_eq!(
            resolve_effective_signature_url(
                &format!("{base}/OhMySkills_aarch64.app.tar.gz"),
                "OhMySkills_aarch64.app.tar.gz",
                None,
            )
            .unwrap(),
            Some(format!("{base}/OhMySkills_aarch64.app.tar.gz.sig"))
        );
        assert!(resolve_effective_signature_url(
            &format!("{base}/OhMySkills_aarch64.app.tar.gz"),
            "OhMySkills_aarch64.app.tar.gz",
            Some("https://evil.example/fake.sig"),
        )
        .is_err());
        assert!(resolve_effective_signature_url(
            "https://objects.githubusercontent.com/pkg?sig=1",
            "OhMySkills_aarch64.app.tar.gz",
            None,
        )
        .is_err());
        assert_eq!(
            resolve_effective_signature_url(
                &format!("{base}/OhMySkills_0.5.6_aarch64.dmg"),
                "OhMySkills_0.5.6_aarch64.dmg",
                None,
            )
            .unwrap(),
            None
        );
    }

    #[test]
    fn updater_parses_final_content_length_across_redirects_and_chunked() {
        let redirected = concat!(
            "HTTP/2 302 \r\n",
            "location: https://release-assets.githubusercontent.com/pkg\r\n",
            "content-length: 0\r\n",
            "\r\n",
            "HTTP/2 200 \r\n",
            "Content-Length: 55201041\r\n",
            "\r\n",
        );
        assert_eq!(parse_final_content_length(redirected), Some(55_201_041));

        let retry_chunked = concat!(
            "HTTP/1.1 200 OK\r\n",
            "Content-Length: 1024\r\n",
            "\r\n",
            "HTTP/1.1 200 OK\r\n",
            "Transfer-Encoding: chunked\r\n",
            "\r\n",
        );
        assert_eq!(parse_final_content_length(retry_chunked), None);
        assert_eq!(parse_final_content_length(""), None);
    }

    #[test]
    fn updater_computes_real_percent_and_eta_without_fake_values() {
        assert_eq!(compute_download_progress(0, None, Some(1024), false), (None, None));
        assert_eq!(compute_download_progress(500, Some(0), Some(100), false), (None, None));

        let (pct, eta) = compute_download_progress(250, Some(1000), Some(250), false);
        assert!((pct.unwrap() - 25.0).abs() < 0.01);
        assert_eq!(eta, Some(3));

        let (capped, eta_zero) = compute_download_progress(1000, Some(1000), Some(500), false);
        assert_eq!(capped, Some(99.9));
        assert_eq!(eta_zero, Some(0));

        assert_eq!(compute_download_progress(1000, Some(1000), None, true), (Some(100.0), Some(0)));
    }

    #[test]
    fn updater_streams_real_progress_and_supports_cancel_against_local_http() {
        let base_dir = std::env::temp_dir().join(format!("oms_test_dl_prog_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base_dir);
        fs::create_dir_all(&base_dir).unwrap();

        // 1) Progress streaming test
        let total_len: usize = 64 * 1024;
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let server = std::thread::spawn(move || {
            if let Ok((mut stream, _)) = listener.accept() {
                let header = format!(
                    "HTTP/1.1 200 OK\r\nContent-Length: {total_len}\r\nConnection: close\r\n\r\n"
                );
                let _ = stream.write_all(header.as_bytes());
                let chunk = vec![b'A'; 16 * 1024];
                for _ in 0..4 {
                    if stream.write_all(&chunk).is_err() {
                        break;
                    }
                    let _ = stream.flush();
                    std::thread::sleep(Duration::from_millis(200));
                }
            }
        });

        let dest = base_dir.join("sample.bin");
        let cancel = AtomicBool::new(false);
        let mut events: Vec<(u64, Option<u64>, Option<f64>)> = Vec::new();
        let final_len = download_file_with_progress(
            &format!("http://127.0.0.1:{port}/sample.bin"),
            &dest,
            None,
            &cancel,
            |downloaded, total, pct, _speed, _eta| {
                events.push((downloaded, total, pct));
            },
        )
        .expect("local download should succeed");
        let _ = server.join();

        assert_eq!(final_len, total_len as u64);
        assert_eq!(fs::metadata(&dest).unwrap().len(), total_len as u64);
        assert!(
            events.iter().any(|&(d, t, p)| d > 0 && d < total_len as u64 && t == Some(total_len as u64) && p.map(|v| v > 0.0 && v < 100.0).unwrap_or(false)),
            "expected intermediate byte-level progress events, got: {events:?}"
        );
        assert_eq!(events.last().unwrap().2, Some(100.0));
        assert!(!base_dir.join("sample.bin.part").exists());
        assert!(!base_dir.join("sample.bin.headers.txt").exists());

        // 2) Cancel mid-stream test
        let cancel_listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let cancel_port = cancel_listener.local_addr().unwrap().port();
        let cancel_server = std::thread::spawn(move || {
            if let Ok((mut stream, _)) = cancel_listener.accept() {
                let header = "HTTP/1.1 200 OK\r\nContent-Length: 1048576\r\nConnection: close\r\n\r\n";
                let _ = stream.write_all(header.as_bytes());
                let chunk = vec![b'B'; 8192];
                for _ in 0..30 {
                    if stream.write_all(&chunk).is_err() {
                        break;
                    }
                    let _ = stream.flush();
                    std::thread::sleep(Duration::from_millis(120));
                }
            }
        });

        let cancel_dest = base_dir.join("cancelled.bin");
        let cancel_flag = Arc::new(AtomicBool::new(false));
        let cancel_err = download_file_with_progress(
            &format!("http://127.0.0.1:{cancel_port}/cancelled.bin"),
            &cancel_dest,
            Some(1_048_576),
            &cancel_flag,
            |downloaded, _total, _pct, _speed, _eta| {
                if downloaded > 0 {
                    cancel_flag.store(true, Ordering::SeqCst);
                }
            },
        )
        .unwrap_err();
        let _ = cancel_server.join();

        assert_eq!(cancel_err, DOWNLOAD_CANCELLED_ERR);
        assert!(!cancel_dest.exists());
        assert!(!base_dir.join("cancelled.bin.part").exists());
        assert!(!base_dir.join("cancelled.bin.headers.txt").exists());

        let _ = fs::remove_dir_all(&base_dir);
    }

    #[test]
    fn updater_validate_prepared_update_rejects_mismatch_unsigned_and_tampered() {
        let base_dir = std::env::temp_dir().join(format!("oms_test_prepared_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base_dir);
        fs::create_dir_all(&base_dir).unwrap();

        let pkg = base_dir.join("OhMySkills_aarch64.app.tar.gz");
        fs::write(&pkg, b"verified-archive-bytes").unwrap();
        let sha = compute_file_sha256(&pkg).unwrap();

        let record = PreparedUpdateRecord {
            version: "0.5.8".to_string(),
            asset_name: "OhMySkills_aarch64.app.tar.gz".to_string(),
            file_path: pkg.to_string_lossy().to_string(),
            byte_size: 22,
            sha256: sha,
            sha256_verified: true,
            signature_verified: true,
            target_path: Some("/Applications/OhMySkills.app".to_string()),
            install_mode: "replace_app".to_string(),
        };
        assert!(validate_prepared_update(&record, "v0.5.8", "OhMySkills_aarch64.app.tar.gz", &base_dir).is_ok());
        assert!(validate_prepared_update(&record, "0.5.9", "OhMySkills_aarch64.app.tar.gz", &base_dir).is_err());

        let mut unsigned = record.clone();
        unsigned.signature_verified = false;
        assert!(validate_prepared_update(&unsigned, "0.5.8", "OhMySkills_aarch64.app.tar.gz", &base_dir).is_err());

        let mut outside = record.clone();
        outside.file_path = "/etc/hosts".to_string();
        assert!(validate_prepared_update(&outside, "0.5.8", "OhMySkills_aarch64.app.tar.gz", &base_dir).is_err());

        // Tampered content with same length must fail SHA-256 TOCTOU check and delete file
        fs::write(&pkg, b"tampered-archive-bytes").unwrap();
        assert!(validate_prepared_update(&record, "0.5.8", "OhMySkills_aarch64.app.tar.gz", &base_dir).is_err());
        assert!(!pkg.exists());

        let _ = fs::remove_dir_all(&base_dir);
    }

    #[test]
    fn allowed_roots_matches_existing_temp_subdir() {
        let base = std::env::temp_dir().join("oms_test_allowed_roots");
        let _ = fs::remove_dir_all(&base);
        let img = base.join("sub").join("shot.png");
        fs::create_dir_all(img.parent().unwrap()).unwrap();
        fs::write(&img, b"png").unwrap();
        let canonical = fs::canonicalize(&img).unwrap();
        assert!(is_path_within_allowed_roots(&canonical, std::slice::from_ref(&base)));
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn build_session_deep_link_handles_doubao_targets_and_rejects_invalid_ids() {
        assert_eq!(
            build_session_deep_link("doubao", "38461323188531714", "doubao").unwrap(),
            "doubao://doubao-chat/chat/38461323188531714"
        );
        assert_eq!(
            build_session_deep_link("doubao", "38461216667699458", "doubaowork").unwrap(),
            "doubaowork://doubaowork-chat/chat/38461216667699458"
        );
        assert_eq!(
            build_session_deep_link("doubao", "38461323188531714", "web").unwrap(),
            "https://www.doubao.com/chat/38461323188531714"
        );
        assert_eq!(
            build_session_deep_link("codex", "01a13a8d-a366-7573-8870-16d15aee3377", "codex")
                .unwrap(),
            "codex://threads/01a13a8d-a366-7573-8870-16d15aee3377"
        );
        assert_eq!(
            build_session_deep_link("workbuddy", "cbf6feae-e4de-4bb8-b7e2-665f0275304a", "workbuddy")
                .unwrap(),
            "workbuddy://chat/cbf6feae-e4de-4bb8-b7e2-665f0275304a"
        );
        assert_eq!(
            build_session_deep_link("qwenworkcn", "mw2wna6tn75zarps", "qwenworkcn").unwrap(),
            "qwenwork-cn://notification-click?chatId=mw2wna6tn75zarps"
        );
        assert!(build_session_deep_link("doubao", "123;rm -rf /", "doubao").is_err());
        assert!(build_session_deep_link("doubao", "", "doubao").is_err());
        assert!(build_session_deep_link("claude", "01a13a8d-a366-7573-8870-16d15aee3377", "claude").is_err());
        assert!(build_session_deep_link("codex", "bad-id", "codex").is_err());
        assert!(build_session_deep_link("qwenworkcn", "bad&x=1", "qwenworkcn").is_err());
    }

    #[test]
    fn resolve_session_jump_plan_covers_all_tiers_and_fallbacks() {
        let uuid = "01a13a8d-a366-7573-8870-16d15aee3377";
        let both_doubao = JumpCapabilities {
            os: "macos".to_string(),
            doubao: true,
            doubaowork: true,
            codex_app: true,
            codex_cli: true,
            claude_cli: true,
            agy_cli: true,
            opencode_cli: false,
            workbuddy: true,
            qwenworkcn: true,
        };
        let empty_caps = JumpCapabilities {
            os: "windows".to_string(),
            ..Default::default()
        };
        let only_work = JumpCapabilities {
            doubaowork: true,
            ..empty_caps.clone()
        };
        let only_doubao = JumpCapabilities {
            doubao: true,
            ..empty_caps.clone()
        };

        // Doubao source_app 优先对应客户端，缺失时互为回退，全缺回退网页版
        match resolve_session_jump_plan("doubao", "38461323188531714", None, Some("doubaowork"), &both_doubao).unwrap() {
            SessionJumpPlan::DeepLink { target_used, bundle_id, .. } => {
                assert_eq!(target_used, "doubaowork");
                assert_eq!(bundle_id, "com.work.pc.doubao");
            }
            other => panic!("expected doubaowork deep link, got {:?}", other),
        }
        match resolve_session_jump_plan("doubao", "38461323188531714", Some("doubao"), None, &only_work).unwrap() {
            SessionJumpPlan::DeepLink { target_used, fallback_reason, .. } => {
                assert_eq!(target_used, "doubaowork");
                assert_eq!(fallback_reason, Some("doubao_not_installed"));
            }
            other => panic!("expected fallback to doubaowork, got {:?}", other),
        }
        match resolve_session_jump_plan("doubao", "38461323188531714", Some("doubaowork"), None, &only_doubao).unwrap() {
            SessionJumpPlan::DeepLink { target_used, fallback_reason, .. } => {
                assert_eq!(target_used, "doubao");
                assert_eq!(fallback_reason, Some("doubaowork_not_installed"));
            }
            other => panic!("expected fallback to doubao, got {:?}", other),
        }
        match resolve_session_jump_plan("doubao", "38461323188531714", None, None, &empty_caps).unwrap() {
            SessionJumpPlan::Browser { target_used, url, fallback_reason } => {
                assert_eq!(target_used, "web");
                assert_eq!(url, "https://www.doubao.com/chat/38461323188531714");
                assert_eq!(fallback_reason, Some("client_not_installed"));
            }
            other => panic!("expected browser fallback, got {:?}", other),
        }

        // Codex: 有桌面端直达，仅 CLI 走终端，都缺失则复制命令
        assert!(matches!(
            resolve_session_jump_plan("codex", uuid, None, None, &both_doubao).unwrap(),
            SessionJumpPlan::DeepLink { target_used: "codex_app", .. }
        ));
        let codex_cli_only = JumpCapabilities { codex_cli: true, ..empty_caps.clone() };
        assert!(matches!(
            resolve_session_jump_plan("codex", uuid, None, None, &codex_cli_only).unwrap(),
            SessionJumpPlan::Terminal { target_used: "codex_cli", fallback_reason: Some("codex_app_not_installed"), .. }
        ));
        assert!(matches!(
            resolve_session_jump_plan("codex", uuid, None, None, &empty_caps).unwrap(),
            SessionJumpPlan::CopyCommand { target_used: "codex_cli", .. }
        ));

        // Claude / Antigravity: 有 CLI 走终端，缺失则复制命令
        assert!(matches!(
            resolve_session_jump_plan("claude", uuid, None, None, &both_doubao).unwrap(),
            SessionJumpPlan::Terminal { target_used: "claude_cli", program: "claude", .. }
        ));
        assert!(matches!(
            resolve_session_jump_plan("claude", uuid, None, None, &empty_caps).unwrap(),
            SessionJumpPlan::CopyCommand { target_used: "claude_cli", .. }
        ));
        assert!(matches!(
            resolve_session_jump_plan("antigravity", uuid, None, None, &both_doubao).unwrap(),
            SessionJumpPlan::Terminal { target_used: "agy_cli", program: "agy", .. }
        ));
        assert!(matches!(
            resolve_session_jump_plan("antigravity", uuid, None, None, &empty_caps).unwrap(),
            SessionJumpPlan::CopyCommand { target_used: "agy_cli", .. }
        ));

        // WorkBuddy / QwenWorkCN: 已验证会话深链直达，缺失仅复制 ID
        match resolve_session_jump_plan("workbuddy", uuid, None, None, &both_doubao).unwrap() {
            SessionJumpPlan::DeepLink { target_used, bundle_id, url, .. } => {
                assert_eq!(target_used, "workbuddy");
                assert_eq!(bundle_id, "com.tencent.workbuddy.mac");
                assert_eq!(url, format!("workbuddy://chat/{uuid}"));
            }
            other => panic!("expected workbuddy deep link, got {:?}", other),
        }
        match resolve_session_jump_plan("qwenworkcn", "mw2wna6tn75zarps", None, None, &both_doubao).unwrap() {
            SessionJumpPlan::DeepLink { target_used, bundle_id, url, .. } => {
                assert_eq!(target_used, "qwenworkcn");
                assert_eq!(bundle_id, "cn.qwenwork.desktop.mac");
                assert_eq!(url, "qwenwork-cn://notification-click?chatId=mw2wna6tn75zarps");
            }
            other => panic!("expected qwenworkcn deep link, got {:?}", other),
        }
        assert!(matches!(
            resolve_session_jump_plan("workbuddy", uuid, None, None, &empty_caps).unwrap(),
            SessionJumpPlan::CopyCommand { target_used: "workbuddy", .. }
        ));

        // Qoder / 非数字豆包工作区产物 / 注入串均拒绝
        assert!(resolve_session_jump_plan("qoder", "qoder-session-demo", None, None, &both_doubao).is_err());
        assert!(resolve_session_jump_plan("doubao", "38461323188531714-report", None, None, &both_doubao).is_err());
        assert!(resolve_session_jump_plan("claude", "abc;rm -rf /", None, None, &both_doubao).is_err());
        assert!(resolve_session_jump_plan("opencode", "--bad-flag", None, None, &both_doubao).is_err());
    }

    #[test]
    fn extract_cwd_from_jsonl_reads_claude_and_codex_shapes() {
        let base = std::env::temp_dir().join("oms_test_extract_cwd");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        let target_dir = std::env::temp_dir();
        let target_str = target_dir.to_string_lossy().to_string();

        let claude_log = base.join("claude.jsonl");
        fs::write(&claude_log, format!("{{\"type\":\"user\",\"cwd\":\"{}\"}}\n", target_str.replace('\\', "\\\\"))).unwrap();
        assert_eq!(extract_cwd_from_jsonl(&claude_log), Some(target_dir.clone()));

        let codex_log = base.join("codex.jsonl");
        fs::write(&codex_log, format!("{{\"payload\":{{\"cwd\":\"{}\"}}}}\n", target_str.replace('\\', "\\\\"))).unwrap();
        assert_eq!(extract_cwd_from_jsonl(&codex_log), Some(target_dir));

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn audit_router_write_dry_run_backup_and_options_work() {
        use crate::commands::workbench::{
            format_audit_markdown, router_target_relative_path, run_audit_sync,
            write_router_to_project_sync, AuditOptionsInput,
        };

        assert_eq!(router_target_relative_path("cursor").unwrap(), ".cursor/rules/ohmyskills-meta-router.mdc");
        assert_eq!(router_target_relative_path("claude").unwrap(), "CLAUDE.md");
        assert_eq!(router_target_relative_path("codex").unwrap(), "AGENTS.md");
        assert!(router_target_relative_path("unknown-editor").is_err());

        let base = std::env::temp_dir().join("oms_test_audit_workbench");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(base.join(".cursor/rules")).unwrap();
        fs::write(
            base.join(".cursor/rules/demo.mdc"),
            "---\nname: demo\ndescription: valid demo rule\nalwaysApply: true\n---\n# Demo\n",
        )
        .unwrap();
        fs::write(base.join("README.md"), "# Readme\n").unwrap();
        fs::write(base.join("CLAUDE.md"), "# Old Claude\n").unwrap();

        let default_res = run_audit_sync(base.to_string_lossy().to_string(), None).unwrap();
        assert_eq!(default_res.report.total_skills, 2); // demo.mdc + CLAUDE.md

        let all_md_opts = AuditOptionsInput {
            include_all_md: Some(true),
            ..AuditOptionsInput::default()
        };
        let all_res = run_audit_sync(base.to_string_lossy().to_string(), Some(&all_md_opts)).unwrap();
        assert_eq!(all_res.report.total_skills, 3); // includes README.md
        let md = format_audit_markdown(&all_res);
        assert!(md.contains("OhMySkills Rule Audit Report"));
        assert!(md.contains("Health Grade"));

        let preview = write_router_to_project_sync(
            &base.to_string_lossy(),
            "claude",
            "# New Router\n",
            true,
        )
        .unwrap();
        assert!(preview.exists);
        assert!(!preview.written);
        assert_eq!(fs::read_to_string(base.join("CLAUDE.md")).unwrap(), "# Old Claude\n");

        let wrote = write_router_to_project_sync(
            &base.to_string_lossy(),
            "claude",
            "# New Router\n",
            false,
        )
        .unwrap();
        assert!(wrote.written);
        assert_eq!(fs::read_to_string(base.join("CLAUDE.md")).unwrap(), "# New Router\n");
        assert_eq!(
            fs::read_to_string(base.join("CLAUDE.md.oms-backup")).unwrap(),
            "# Old Claude\n"
        );

        let _ = fs::remove_dir_all(&base);
    }
}
