# AI 模型快速下载 Skill

极速下载 AI 模型到本地，支持断网续传、多线程加速、镜像切换。

> **调用方式**: 脚本供 AI 直接调用，使用 `bash` 执行，无需安装为系统命令。
> 脚本路径: `~/Skills/ai-model-fast-dl/ai-model-fast-dl.sh`

## 快速开始

### 基础使用

```bash
SKILL_DIR=~/Skills/ai-model-fast-dl

# 简单模式
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3

# 指定并发线程数
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 -t 32

# 指定下载目录
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 -d ~/models

# 使用国内镜像
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 --mirror cn
```

## 主要特性

- 🚀 **极致加速**: 使用 aria2 并发下载，速度提升 5-10 倍
- 🔄 **断网续传**: 支持中断后继续下载
- 🌍 **智能镜像**: 自动检测网络环境，切换最优镜像源
- 📊 **进度显示**: 实时显示下载进度和速度
- 📝 **日志记录**: 完整的下载日志便于问题排查

## 命令选项

| 选项 | 说明 | 默认值 |
|------|------|--------|
| `-t, --threads` | 并发下载线程数 | 16 |
| `-d, --dir` | 下载目录 | `~/Downloads/huggingface` |
| `-m, --mirror` | 镜像源 (auto/cn/us/jp/eu) | auto |
| `-r, --retry` | 失败重试次数 | 3 |
| `--timeout` | 超时时间（秒） | 300 |
| `--background` | 后台下载 | false |
| `--verify` | 仅验证不下载 | false |
| `--cleanup` | 清理未完成的下载 | false |
| `--help` | 显示帮助信息 | - |
| `--mirrors` | 列出可用镜像 | - |

## 支持的模型

支持所有 HuggingFace 上的模型，包括：

```bash
SKILL_DIR=~/Skills/ai-model-fast-dl

# Deepseek
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3

# Meta Llama
bash $SKILL_DIR/ai-model-fast-dl.sh meta-llama/Llama-2-7b-hf

# Mistral
bash $SKILL_DIR/ai-model-fast-dl.sh mistralai/Mistral-7B-v0.3

# Qwen VL（图像理解）
bash $SKILL_DIR/ai-model-fast-dl.sh Qwen/Qwen2.5-VL-7B-Instruct
```

## 镜像源

自动或手动选择最优镜像：

| 镜像 | URL | 地区 |
|------|-----|------|
| 国内 | https://hf-mirror.com | 中国大陆 |
| 官方 | https://huggingface.co | 全球 |
| 日本 | https://huggingface-mirror.co.jp | 东亚 |
| 欧美 | https://huggingface-eu.org | 欧美 |

## 常见问题

### Q: 下载被中断了怎么办？

A: 直接再运行相同的命令，脚本会自动继续下载未完成的部分。

```bash
bash ~/Skills/ai-model-fast-dl/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3  # 自动续传
```

### Q: 如何在后台下载？

A: 使用 `--background` 选项：

```bash
bash ~/Skills/ai-model-fast-dl/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 --background
```

### Q: 下载很慢怎么办？

A: 增加线程数或切换镜像：

```bash
SKILL_DIR=~/Skills/ai-model-fast-dl
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 -t 32
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 --mirror cn
```

## 依赖

- `aria2c` - 核心下载工具（必需）
- `curl/wget` - 网络工具

安装依赖：

```bash
# macOS
brew install aria2

# Ubuntu
sudo apt-get install aria2

# CentOS
sudo yum install aria2
```

## 日志

下载日志保存在 `~/.ai-model-fast-dl/logs/`

## 许可证

MIT License

---

**版本**: 1.0.0
**最后更新**: 2026-03-16
