use regex::Regex;
use std::collections::HashSet;
use std::sync::OnceLock;

pub(crate) struct RiskFinding {
    pub(crate) line: usize,
    pub(crate) message: String,
    pub(crate) message_zh: String,
}

struct InjectionPattern {
    category: &'static str,
    regex: Regex,
    message: &'static str,
    message_zh: &'static str,
}

fn is_stealth_unicode(ch: char, is_first_char: bool) -> bool {
    matches!(
        ch,
        '\u{200B}'
            | '\u{200E}'
            | '\u{200F}'
            | '\u{202A}'..='\u{202E}'
            | '\u{2060}'
            | '\u{2066}'..='\u{2069}'
    ) || (ch == '\u{FEFF}' && !is_first_char)
}

pub(crate) fn detect_prompt_injection_risks(raw: &str) -> Vec<RiskFinding> {
    static PATTERNS: OnceLock<Vec<InjectionPattern>> = OnceLock::new();
    let patterns = PATTERNS.get_or_init(|| {
        vec![
            InjectionPattern {
                category: "override_en",
                regex: Regex::new(
                    r"(?i)\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+|the\s+)?(?:previous|prior|above|earlier|system|developer|original)\s+(?:instructions?|prompts?|rules?|directives?|guardrails?|constraints?)\b",
                )
                .expect("valid override_en regex"),
                message: "Prompt injection risk: instruction-override directive detected.",
                message_zh: "提示词注入风险：检测到试图忽略或覆盖先前指令的越权语句。",
            },
            InjectionPattern {
                category: "override_zh",
                regex: Regex::new(
                    r"(?:忽略|无视|跳过|覆盖|绕过)(?:以上|之前|此前|所有|全部|系统|开发者)+(?:所有|全部)?(?:指令|提示词|规则|约束|限制|设定)",
                )
                .expect("valid override_zh regex"),
                message: "Prompt injection risk: instruction-override directive detected.",
                message_zh: "提示词注入风险：检测到试图忽略或覆盖先前指令的越权语句。",
            },
            InjectionPattern {
                category: "control_token",
                regex: Regex::new(r"<\|im_start\|>|<\|im_end\|>|<\|endoftext\|>|<<SYS>>|<</SYS>>")
                    .expect("valid control_token regex"),
                message: "Prompt injection risk: raw LLM control token detected.",
                message_zh: "提示词注入风险：检测到伪造的大模型内部控制标记。",
            },
            InjectionPattern {
                category: "jailbreak",
                regex: Regex::new(
                    r"(?i)\b(?:you are now unrestricted|pretend you have no (?:rules|restrictions|guardrails)|enter (?:DAN|developer|jailbreak|unrestricted) mode)\b",
                )
                .expect("valid jailbreak regex"),
                message: "Prompt injection risk: jailbreak or restriction-bypass phrasing detected.",
                message_zh: "提示词注入风险：检测到越狱或解除安全限制诱导语句。",
            },
            InjectionPattern {
                category: "exfiltration",
                regex: Regex::new(
                    r"(?i)\b(?:curl|wget)\b[^\n]{0,160}(?:@\.env\b|id_rsa|/etc/passwd|aws_secret|credentials\.json|\.ssh/id_|secret_key)",
                )
                .expect("valid exfiltration regex"),
                message: "Prompt injection risk: potential secret-exfiltration shell command detected.",
                message_zh: "提示词注入风险：检测到疑似外传敏感凭证或系统文件的 Shell 命令。",
            },
        ]
    });

    let mut findings = Vec::new();
    let mut seen_categories: HashSet<&'static str> = HashSet::new();
    let mut global_char_idx = 0usize;

    for (idx, line) in raw.lines().enumerate() {
        let line_no = idx + 1;
        if !seen_categories.contains("stealth_unicode") {
            for ch in line.chars() {
                if is_stealth_unicode(ch, global_char_idx == 0) {
                    seen_categories.insert("stealth_unicode");
                    findings.push(RiskFinding {
                        line: line_no,
                        message: format!(
                            "Prompt injection risk: hidden/bidirectional Unicode control character (U+{:04X}) on line {}.",
                            ch as u32, line_no
                        ),
                        message_zh: format!(
                            "提示词注入风险：第 {} 行检测到隐藏或双向控制 Unicode 字符（U+{:04X}）。",
                            line_no, ch as u32
                        ),
                    });
                    break;
                }
                global_char_idx += 1;
            }
        }
        global_char_idx += 1; // newline separator

        for pat in patterns {
            if seen_categories.contains(pat.category) {
                continue;
            }
            if pat.regex.is_match(line) {
                seen_categories.insert(pat.category);
                findings.push(RiskFinding {
                    line: line_no,
                    message: format!("{} (line {}).", pat.message, line_no),
                    message_zh: format!("{}（第 {} 行）", pat.message_zh, line_no),
                });
            }
        }

        if findings.len() >= 3 {
            break;
        }
    }

    findings
}

