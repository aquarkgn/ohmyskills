---
name: ai-model-download
description: 极速下载 AI 模型到本地，支持断网续传、多线程加速、镜像切换。
---

# AI 模型快速下载 Skill

极速下载 AI 模型到本地，支持断网续传、多线程加速、镜像切换。

> **调用规范**: 脚本文件均以 `.sh` 结尾，供 AI 直接通过 `bash` 调用，无需安装为系统命令。
> 脚本路径: `~/Skills/ai-model-fast-dl/ai-model-fast-dl.sh`

## 功能特性

- 🚀 **极致加速**: 使用 aria2 并发下载，速度提升 5-10 倍
- 🔄 **断网续传**: 支持中断后继续下载，不浪费已下载的数据
- 🌍 **智能镜像**: 自动检测网络环境，切换最优镜像源
- 📊 **进度显示**: 实时显示下载进度和速度
- ⚙️ **灵活配置**: 支持自定义线程数、超时时间、重试次数
- 📝 **日志记录**: 完整的下载日志便于问题排查

## 快速开始

### 1. 基础使用

```bash
SKILL_DIR=~/Skills/ai-model-fast-dl

# 简单模式：使用默认配置下载模型
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3

# 指定并发线程数
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 -t 32

# 指定下载目录
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 -d ~/models

# 使用国内镜像（自动检测，也可手动指定）
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 --mirror cn
```

### 2. 支持的模型仓库

支持所有 HuggingFace 上的模型：

```bash
SKILL_DIR=~/Skills/ai-model-fast-dl

# Deepseek
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-Coder-V2

# Meta Llama
bash $SKILL_DIR/ai-model-fast-dl.sh meta-llama/Llama-2-7b-hf
bash $SKILL_DIR/ai-model-fast-dl.sh meta-llama/Llama-3-70b-hf

# Mistral
bash $SKILL_DIR/ai-model-fast-dl.sh mistralai/Mistral-7B-v0.3

# Qwen VL（图像理解/反推）
bash $SKILL_DIR/ai-model-fast-dl.sh Qwen/Qwen2.5-VL-7B-Instruct

# 其他任何 HuggingFace 模型
bash $SKILL_DIR/ai-model-fast-dl.sh <owner>/<model-name>
```

### 3. 高级选项

```bash
SKILL_DIR=~/Skills/ai-model-fast-dl

# 查看帮助
bash $SKILL_DIR/ai-model-fast-dl.sh --help

# 查看可用镜像
bash $SKILL_DIR/ai-model-fast-dl.sh --mirrors

# 后台下载（使用 nohup）
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 --background

# 仅验证模型完整性（不下载）
bash $SKILL_DIR/ai-model-fast-dl.sh deepseek-ai/DeepSeek-V3 --verify

# 清理不完整的下载
bash $SKILL_DIR/ai-model-fast-dl.sh --cleanup
```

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

## 镜像源

根据网络环境自动选择：

| 镜像 | 适用地区 | 速度 |
|------|---------|------|
| HF Mirror (hf-mirror.com) | 中国大陆 | ⭐⭐⭐⭐⭐ |
| Hugging Face (huggingface.co) | 全球 | ⭐⭐⭐ |
| 日本镜像 | 东亚 | ⭐⭐⭐⭐ |
| 欧美镜像 | 欧美 | ⭐⭐⭐⭐ |

## 常见问题

### Q: 下载被中断了怎么办？

A: 直接再运行相同的命令，脚本会自动检测已下载的文件，继续下载未完成的部分。

```bash
ai-model-fast-dl deepseek-ai/DeepSeek-V3
# 中断后...
ai-model-fast-dl deepseek-ai/DeepSeek-V3  # 自动续传
```

### Q: 下载速度很慢怎么办？

A: 尝试以下方案：

1. 增加线程数（但不要超过 64）：
   ```bash
   ai-model-fast-dl deepseek-ai/DeepSeek-V3 -t 32
   ```

2. 手动切换镜像：
   ```bash
   ai-model-fast-dl deepseek-ai/DeepSeek-V3 --mirror cn
   ```

3. 检查网络连接和 ISP 限制

### Q: 如何在后台下载？

A: 使用 `--background` 选项：

```bash
ai-model-fast-dl deepseek-ai/DeepSeek-V3 --background

# 或使用系统命令
nohup ai-model-fast-dl deepseek-ai/DeepSeek-V3 > download.log 2>&1 &
```

### Q: 下载的模型在哪里？

A: 默认下载到 `~/Downloads/huggingface/` 目录，可以用 `-d` 选项修改：

```bash
ai-model-fast-dl deepseek-ai/DeepSeek-V3 -d /data/models
```

### Q: 如何验证下载是否完整？

A: 使用 `--verify` 选项检查文件完整性：

```bash
ai-model-fast-dl deepseek-ai/DeepSeek-V3 --verify
```

### Q: 能否只下载特定的文件？

A: 暂不支持。当前版本下载整个模型仓库。如需定制，可查看脚本源码进行修改。

## 性能对比

| 工具 | 速度 | 断网续传 | 多镜像支持 |
|------|------|---------|-----------|
| huggingface-cli | 基准 (1x) | ✓ | ✗ |
| git-lfs | 2-3x | ✓ | ✗ |
| **ai-model-fast-dl** | **5-10x** | **✓** | **✓** |

## 技术实现

### 核心组件

1. **ai-model-fast-dl.sh** - 主下载脚本，基于 aria2
2. **install.sh** - 依赖安装辅助脚本
3. **环境检测** - 自动识别网络环境和 OS
4. **镜像管理** - 支持多个 HuggingFace 镜像源
5. **断点续传** - aria2 内置支持，自动恢复中断

### 工作流程

```
用户输入
  ↓
参数解析
  ↓
环境检测 (网络/OS/工具)
  ↓
镜像选择
  ↓
下载器配置
  ↓
启动 aria2 并发下载
  ↓
实时监控进度
  ↓
错误处理与重试
  ↓
完整性验证
  ↓
完成
```

## 依赖检查

脚本会自动检查以下依赖：

- `aria2c` - 核心下载工具（必需）
- `wget` 或 `curl` - 备用下载工具
- `git` - 模型仓库管理（可选）
- `md5sum` 或 `shasum` - 文件验证（可选）

如果缺少依赖，脚本会提示安装：

```bash
# macOS
brew install aria2 wget

# Ubuntu/Debian
sudo apt-get install aria2 wget

# CentOS/RHEL
sudo yum install aria2 wget
```

## 日志文件

下载日志保存在：

```
~/.ai-model-fast-dl/logs/
├── 2026-03-16_deepseek-v3.log
├── 2026-03-16_llama2-7b.log
└── error.log
```

## 故障排查

### 问题：aria2 命令不找到

```bash
# 安装 aria2
brew install aria2  # macOS
sudo apt install aria2  # Ubuntu
```

### 问题：权限被拒绝

```bash
# 检查下载目录权限
ls -la ~/Downloads/huggingface

# 修复权限
chmod 755 ~/Downloads/huggingface
```

### 问题：磁盘空间不足

```bash
# 检查磁盘空间
df -h

# 清理未完成的下载
ai-model-fast-dl --cleanup
```

### 问题：网络连接问题

```bash
# 检查网络连接
ping huggingface.co

# 测试代理（如果使用）
curl -x socks5://127.0.0.1:1080 https://huggingface.co

# 使用其他镜像
ai-model-fast-dl deepseek-ai/DeepSeek-V3 --mirror cn
```

## 更新和反馈

- 检查更新: `ai-model-fast-dl --version`
- 查看日志: `tail -f ~/.ai-model-fast-dl/logs/error.log`
- 获取帮助: `ai-model-fast-dl --help`

## 许可证

MIT License

---

**最后更新**: 2026-03-16
**版本**: 1.0.0
