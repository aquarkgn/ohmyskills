use ohmyskills_core::{
    compile_router as core_compile_router,
    diagnose_skills as core_diagnose_skills,
    estimate_tokens as core_estimate_tokens,
    get_default_sponsor as core_get_default_sponsor,
    parse_file as core_parse_file,
    DiagnosticReport, SkillModel, SponsorInfo,
};

#[tauri::command]
fn parse_file(filename: String, content: String, path: String) -> SkillModel {
    core_parse_file(&filename, &content, &path)
}

#[tauri::command]
fn estimate_tokens(text: String) -> usize {
    core_estimate_tokens(&text)
}

#[tauri::command]
fn compile_router(skills: Vec<SkillModel>, platform: String) -> String {
    core_compile_router(&skills, &platform)
}

#[tauri::command]
fn diagnose_skills(skills: Vec<SkillModel>) -> DiagnosticReport {
    core_diagnose_skills(&skills)
}

#[tauri::command]
fn get_sponsor_info() -> SponsorInfo {
    core_get_default_sponsor()
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            parse_file,
            estimate_tokens,
            compile_router,
            diagnose_skills,
            get_sponsor_info,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
