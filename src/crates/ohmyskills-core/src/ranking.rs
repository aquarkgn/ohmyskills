//! Plain-text ranking shared by the CLI route command and the editor panels.
//!
//! Everything here is dependency-free on purpose (no serde, no regex): it is
//! the common denominator both `ohmyskills route` and the DSH plugin `/route`
//! endpoint call, so a skill scores the same everywhere.

use std::collections::HashMap;

/// One catalog hit for a user query.
#[derive(Debug, Clone, PartialEq)]
pub struct Match {
    pub name: String,
    /// Raw score; query-length normalised so short and long queries compare.
    pub score: f64,
    /// Human-readable Chinese explanation, e.g. `命中关键触发词: 周报`.
    pub reason: String,
}

const KEY_TRIGGER_WEIGHT: f64 = 1.6;
/// A skill's own name (or an ASCII fragment of it) is a weak trigger: every
/// panel route matches the name through the name rule anyway.
const NAME_FRAGMENT_WEIGHT: f64 = 0.2;
/// Description token overlap; multiplied by the share of the description it
/// covers so a long catch-all description cannot outrank a focused skill.
/// Shared content runs between the request and the skill's stated scope.
const DESC_COVERAGE_WEIGHT: f64 = 2.4;
/// The whole query appearing inside the description, damped by √length.
const PHRASE_WEIGHT: f64 = 2.0;
const TRIGGER_WEIGHT: f64 = 1.0;
const NAME_WEIGHT: f64 = 1.2;

/// Score `name` against a user query.
///
/// `triggers` are matched as whole phrases (longest first so overlapping
/// phrases do not double count); name and description are matched by token
/// overlap after lowercasing and dropping one-character noise words.
pub fn score_skill(name: &str, triggers: &[&str], description: &str, query: &str) -> (f64, String) {
    let q = query.trim().to_lowercase();
    if q.is_empty() {
        return (0.0, String::new());
    }

    let mut score = 0.0f64;
    let mut reasons: Vec<String> = Vec::new();
    let mut rest = q.clone();

    // A trigger equal to the skill's own name is matched by the name rule below;
    // counting it twice would inflate every self-named query.
    let name_l = name.to_lowercase();
    let mut phrases: Vec<String> = triggers
        .iter()
        .map(|t| t.trim().to_lowercase())
        .filter(|t| t.chars().count() >= 2)
        .filter(|t| *t != name_l)
        .collect();
    phrases.sort_by_key(|p| std::cmp::Reverse(p.len()));

    // The first phrase of a skill's trigger list is its key trigger; it keeps
    // its slot when the longest-first ordering reshuffles the rest.
    let key = phrases.first().cloned();
    // Return the matched phrase so the report can quote it after the borrow ends.
    let matches: Vec<(String, bool)> = phrases
        .iter()
        .filter(|phrase| rest.contains(phrase.as_str()))
        .map(|phrase| (phrase.clone(), Some(phrase.clone()) == key))
        .collect();
    for (phrase, is_key) in matches {
        let weight = if is_key {
            KEY_TRIGGER_WEIGHT
        } else if phrase.is_ascii() && (name_l.contains(phrase.as_str()) || phrase.contains(name_l.as_str())) {
            NAME_FRAGMENT_WEIGHT
        } else {
            TRIGGER_WEIGHT
        };
        score += weight * phrase.chars().count() as f64;
        reasons.push(format!("命中触发词 {}", phrase));
        rest = rest.replace(&phrase, " ");
    }
    if !reasons.is_empty() {
        reasons[0] = format!("命中关键触发词: {}", reasons[0].trim_start_matches("命中触发词 "));
        if reasons.len() > 1 {
            reasons.push("多触发词重叠".to_string());
        }
    }

    if !name_l.is_empty() && q.contains(&name_l) {
        score += NAME_WEIGHT * name_l.chars().count() as f64;
        reasons.push(format!("技能名命中 {}", name));
    }

    let desc_l = description.to_lowercase();
    let desc_len = desc_l.chars().count().max(1) as f64;

    // Grammar words carry no routing signal; leaving them in a Chinese query
    // would otherwise leave no matchable core ("帮我写周报" -> "写周报").
    let stripped = strip_filler(&q);
    let probe = if stripped.chars().count() >= 2 { stripped.as_str() } else { q.as_str() };
    let probe_len = probe.chars().count();
    let probe_runs = cjk_runs(probe, 2);

    // 1) Whole-phrase containment, damped by √description-length so a long
    //    catch-all cannot win every query on a single shared word.
    if desc_l.contains(probe) && probe_len >= 2 {
        score += PHRASE_WEIGHT * (probe_len as f64) / desc_len.sqrt();
        reasons.push(format!("描述命中「{}」", probe));
    }

    // 2) Content-word hit rate. Every 2+ character run of the request is
    //    checked against the description; the hit rate (not the covered length)
    //    decides how much of the description-scoped weight applies, so a short
    //    focused description and a long protocol that both contain every requested
    //    word are separated by focus, not by length.
    let focus_weight = |hits: usize, desc_chars: f64| -> f64 {
        let scope = desc_chars.max(60.0);
        let focus = (75.0 / scope).sqrt().clamp(0.35, 1.0);
        DESC_COVERAGE_WEIGHT * (hits as f64) * focus
    };
    if !probe_runs.is_empty() {
        // The scope statement is everything before "不做/not for": matches that
        // live only in the exclusion clause route away from the skill.
        let mention_only = description.to_lowercase();
        let scope_text = mention_only
            .split(|c| "不做不用不适用".contains(c) || c == '⚠')
            .next()
            .unwrap_or("")
            .to_string();
        for (scope, penalty) in [(scope_text, 1.0f64), (mention_only, 0.5f64)] {
            let scope_runs = cjk_runs(&scope, 2);
            let hits: Vec<String> = probe_runs
                .iter()
                .filter(|run| scope_runs.iter().any(|cand| runs_match(run, cand)))
                .cloned()
                .collect();
            if hits.is_empty() {
                continue;
            }
            let total_run_len: usize = probe_runs.iter().map(|r| r.chars().count()).sum();
            let covered: usize = hits.iter().map(|r| r.chars().count()).sum();
            let hit_rate = covered as f64 / total_run_len.max(1) as f64;
            let points = focus_weight(hits.len(), scope.chars().count() as f64)
                * hit_rate.powi(2)
                * penalty;
            if points > 0.0 {
                score += points;
                reasons.push(format!(
                    "描述共享词 {}{}",
                    hits.iter().take(3).cloned().collect::<Vec<_>>().join("/"),
                    if penalty < 1.0 { "（仅出现在排除条款中）" } else { "" }
                ));
            }
            break;
        }
    }

    // Normalise so long queries do not trivially outrank short ones.
    let normalised = score / (q.chars().count() as f64).sqrt().max(1.0);
    let reason = if reasons.is_empty() {
        String::new()
    } else {
        reasons.join("; ")
    };
    (round2(normalised), reason)
}

/// Rank the whole catalog for a query, highest first. Ties keep name order.
pub fn rank<'a, I>(skills: I, query: &str, limit: usize) -> Vec<Match>
where
    I: IntoIterator<Item = (&'a str, Vec<&'a str>, &'a str)>,
{
    let mut scored: Vec<Match> = skills
        .into_iter()
        .map(|(name, triggers, desc)| {
            let (score, reason) = score_skill(name, &triggers, desc, query);
            Match {
                name: name.to_string(),
                score,
                reason,
            }
        })
        .filter(|m| m.score > 0.0)
        .collect();
    scored.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal).then_with(|| a.name.cmp(&b.name)));
    scored.truncate(limit);
    scored
}

/// Explain why a route query produced zero catalog matches so users can refine intent.
pub fn explain_no_match(query: &str) -> String {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return "查询内容为空，请输入 2 个以上关键词（例如：周报、数据库迁移、security audit）。".to_string();
    }
    let probe = strip_filler(&trimmed.to_lowercase());
    let probe_len = probe.chars().count();
    if probe_len < 2 {
        return format!(
            "去掉常见口语词后有效关键词不足 2 个字符（原查询: \"{}\"），请补充具体领域词或技能名。",
            trimmed
        );
    }
    format!(
        "未命中包含「{}」的触发词、名称或描述；可尝试 `ohmyskills tree` 查看全部技能或缩短为 2-4 字核心词。",
        probe
    )
}

/// Apply past-usage weighting on top of a semantic score.
pub fn usage_multiplier(count: u32, last_used_epoch: i64, now_epoch: i64) -> f64 {
    if count == 0 || last_used_epoch <= 0 {
        return 1.0;
    }
    let recency_days = ((now_epoch - last_used_epoch).max(0) as f64) / 86_400.0;
    let recency = (1.0 / (1.0 + recency_days / 30.0)).clamp(0.1, 1.0);
    let frequency = (count as f64).ln_1p() / 5.0;
    1.0 + frequency.min(0.6) * recency
}

/// Remove Chinese grammar words and punctuation so the content words survive.
fn strip_filler(text: &str) -> String {
    const FILLER: [&str; 24] = [
        "帮我", "帮忙", "麻烦", "请", "一下", "这个", "那个", "怎样", "怎么", "如何", "可以", "能否", "我想", "我要",
        "给我", "需要", "帮我做", "用于", "关于", "以及", "然后", "并且", "还有", "处理",
    ];
    let mut out = text.to_string();
    for word in FILLER {
        out = out.replace(word, "");
    }
    out.retain(|c| c.is_alphanumeric());
    out
}

/// Contiguous CJK/alphanumeric runs of at least `min` characters.
fn cjk_runs(text: &str, min: usize) -> Vec<String> {
    let mut runs = Vec::new();
    let mut current = String::new();
    for ch in text.chars() {
        if ch.is_alphanumeric() {
            current.push(ch);
        } else if !current.is_empty() {
            if current.chars().count() >= min {
                runs.push(current.clone());
            }
            current.clear();
        }
    }
    if current.chars().count() >= min {
        runs.push(current);
    }
    runs
}

/// Match a query run against a description candidate run.
/// CJK keeps 2-char overlap sensitivity, while pure-ASCII tokens require
/// exact match, a >=3-char substring match, or a strong shared stem
/// (>=4 chars covering >=60% of the shorter token) to avoid random 2-letter hits.
fn runs_match(query_run: &str, cand_run: &str) -> bool {
    if query_run == cand_run {
        return true;
    }
    if query_run.is_ascii() && cand_run.is_ascii() {
        let q_len = query_run.len();
        let c_len = cand_run.len();
        let min_len = q_len.min(c_len);
        if min_len >= 3 && (cand_run.contains(query_run) || query_run.contains(cand_run)) {
            return true;
        }
        let cr = common_run(query_run, cand_run).0;
        return cr >= 4 && (cr as f64) / (min_len.max(1) as f64) >= 0.6;
    }
    if cand_run.contains(query_run) || query_run.contains(cand_run) {
        return true;
    }
    let (cr_len, cr_is_ascii) = common_run(query_run, cand_run);
    if cr_is_ascii {
        cr_len >= 4
    } else {
        cr_len >= 2
    }
}

/// Longest common contiguous run between two strings: `(char_len, is_all_ascii)`.
fn common_run(a: &str, b: &str) -> (usize, bool) {
    let a: Vec<char> = a.chars().collect();
    let b: Vec<char> = b.chars().collect();
    let mut best = 0usize;
    let mut best_end = 0usize;
    let mut prev = vec![0usize; b.len() + 1];
    for i in 1..=a.len() {
        let mut cur = vec![0usize; b.len() + 1];
        for j in 1..=b.len() {
            if a[i - 1] == b[j - 1] {
                cur[j] = prev[j - 1] + 1;
                if cur[j] > best {
                    best = cur[j];
                    best_end = i;
                }
            }
        }
        prev = cur;
    }
    let all_ascii = best > 0 && a[(best_end - best)..best_end].iter().all(|c| c.is_ascii());
    (best, all_ascii)
}

fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

/// Convenience wrapper for callers that already hold a name → score table.
pub fn rank_map(scores: &HashMap<String, f64>, limit: usize) -> Vec<(String, f64)> {
    let mut rows: Vec<(String, f64)> = scores.iter().map(|(k, v)| (k.clone(), *v)).collect();
    rows.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal).then_with(|| a.0.cmp(&b.0)));
    rows.truncate(limit);
    rows
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn key_trigger_beats_description_overlap() {
        let (trigger, reason) = score_skill("work-report", &["周报", "日报"], "写工作汇报", "帮我写周报");
        let (fuzzy, _) = score_skill("notes", &[], "工作汇报相关", "帮我写周报");
        assert!(trigger > fuzzy, "{trigger} should beat {fuzzy}");
        assert!(reason.contains("周报"), "reason should quote the trigger: {reason}");
    }

    #[test]
    fn longest_phrase_wins_so_there_is_no_double_count() {
        let (full, _) = score_skill("daily", &["周报", "工作周报"], "", "写工作周报");
        let (single, _) = score_skill("daily", &["周报"], "", "写工作周报");
        assert!(full > single);
    }

    #[test]
    fn empty_query_scores_nothing() {
        assert_eq!(score_skill("anything", &["x"], "desc", "  ").0, 0.0);
        assert!(rank([("a", vec!["周报"], "d")], "", 5).is_empty());
    }

    #[test]
    fn usage_multiplier_rewards_recency_and_frequency() {
        let now = 1_800_000_000;
        assert_eq!(usage_multiplier(0, 0, now), 1.0);
        let frequent = usage_multiplier(20, now - 86_400, now);
        let stale = usage_multiplier(20, now - 8_640_000, now);
        assert!(frequent > stale, "{frequent} vs {stale}");
        assert!(frequent <= 1.6);
    }

    #[test]
    fn focused_description_beats_a_long_catalogue() {
        // Real registry shapes: a one-line skill and a multi-product catalogue
        // that happens to list the same word.
        let work = "生成日报/周报文案，支持法定节假日前夕自动生成两份双发数据，沉淀缓存到本地";
        let catalogue = "长尾产品集合技能，覆盖低频钉钉产品：OA审批查询与处理/法务智能合同/考勤/直播/DING紧急消息/开放平台应用与MCP开发/Agoal目标管理/日志日报周报/电子表格/开放平台文档搜索与OpenAPI逃生舱/独立白板";
        let focused = score_skill("work-report", &["周报", "日报"], work, "帮我写周报").0;
        let broad = score_skill("dingtalk-misc", &["周报"], catalogue, "帮我写周报").0;
        assert!(focused > broad, "focused {focused} should beat catalogue {broad}");
    }

    #[test]
    fn exclusion_clause_is_deprioritised() {
        let excluded = "钉钉待办。不做日报周报（走 dingtalk-misc）";
        let included = "生成周报文案";
        let a = score_skill("todo", &[], excluded, "写周报").0;
        let b = score_skill("report", &[], included, "写周报").0;
        assert!(b > a, "included {b} should beat excluded {a}");
    }

    #[test]
    fn filler_words_do_not_block_matching() {
        let desc = "生成日报/周报文案";
        let plain = score_skill("work-report", &["周报"], desc, "写周报").0;
        let polite = score_skill("work-report", &["周报"], desc, "帮我写周报").0;
        assert!(polite > 0.0 && plain > 0.0, "both {plain} / {polite} should match");
    }

    #[test]
    fn ranking_is_deterministic_for_ties() {
        let rows = rank(
            [("b-skill", vec!["同触发"], "d"), ("a-skill", vec!["同触发"], "d")],
            "同触发",
            5,
        );
        assert_eq!(rows[0].name, "a-skill");
    }

    #[test]
    fn explain_no_match_covers_empty_short_and_unmatched_queries() {
        assert!(explain_no_match("   ").contains("为空"));
        assert!(explain_no_match("帮我").contains("不足 2 个字符"));
        assert!(explain_no_match("量子拓扑编译").contains("量子拓扑编译"));
    }

    #[test]
    fn random_ascii_strings_do_not_match_on_two_letter_overlap() {
        let desc = "Database migration safety guide for PostgreSQL schemas and documentation.";
        for noise in ["xqzwkrptvmbnjhy", "abqwertyuiop", "zzinzz", "quantumxyz"] {
            let (score, reason) = score_skill("pg-safety", &["postgres"], desc, noise);
            assert_eq!(score, 0.0, "noise query '{}' unexpectedly matched: {} ({})", noise, score, reason);
        }
        // Real English stems must still match.
        let (stem_score, _) = score_skill("pg-safety", &[], desc, "migrate");
        assert!(stem_score > 0.0, "stem query 'migrate' should still match 'migration'");
        // Mixed CJK+ASCII must not match on accidental 2-letter ASCII fragment like "in".
        let (mixed_noise, _) = score_skill("pg-safety", &[], desc, "测试in无关");
        assert_eq!(mixed_noise, 0.0, "mixed query should not match on 2-letter ASCII fragment");
    }
}
