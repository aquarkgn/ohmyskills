//! OhMySkills Core Engine
//! High-performance native engine for AI rule parsing, token estimation, and meta-router compilation.

pub mod doctor;
pub mod parser;
pub mod paths;
pub mod ranking;
pub mod router;
pub mod sponsor;

pub use doctor::{diagnose_skills, DiagnosticIssue, DiagnosticReport};
pub use parser::{estimate_tokens, infer_domain, parse_file, SkillModel};
pub use paths::{catalog_dir, data_dir, data_file, home_dir, is_catalog_entry};
pub use ranking::{rank, score_skill, usage_multiplier, Match};
pub use router::compile_router;
pub use sponsor::{get_default_sponsor, SponsorInfo};