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
            commands::workbench::list_export_targets,
            commands::workbench::export_project_rules_cmd,
            commands::updater::get_update_state,
            commands::workbench::get_platform_info,
            commands::updater::install_release_update,
            commands::updater::set_skipped_version,
            commands::updater::save_update_check_state,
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
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]

#[cfg(test)]
mod tests {
    use crate::commands::jump::{
        build_session_deep_link, extract_cwd_from_jsonl, resolve_session_jump_plan,
        JumpCapabilities, SessionJumpPlan,
    };
    use crate::commands::updater::compute_file_sha256;
    use crate::commands::updater::{
        decode_minisign_pubkey, embedded_updater_pubkey, is_signature_required_asset,
        resolve_effective_signature_url, verify_file_minisign,
    };
    use crate::commands::workbench::is_path_within_allowed_roots;
    use std::fs;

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
    fn allowed_roots_matches_existing_temp_subdir() {
        let base = std::env::temp_dir().join("oms_test_allowed_roots");
        let _ = fs::remove_dir_all(&base);
        let img = base.join("sub").join("shot.png");
        fs::create_dir_all(img.parent().unwrap()).unwrap();
        fs::write(&img, b"png").unwrap();
        let canonical = fs::canonicalize(&img).unwrap();
        assert!(is_path_within_allowed_roots(&canonical, &[base.clone()]));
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
}
