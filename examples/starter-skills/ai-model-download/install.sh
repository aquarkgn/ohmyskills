#!/bin/bash

################################################################################
# AI 模型快速下载工具 - 安装脚本
################################################################################

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_PATH="/usr/local/bin/ai-model-fast-dl"

echo "=========================================="
echo "AI 模型快速下载工具 - 安装程序"
echo "=========================================="
echo ""

# 检查是否为 root（部分系统需要）
if [ ! -w "/usr/local/bin" ]; then
    echo "⚠️  需要 sudo 权限安装到 /usr/local/bin"
    INSTALL_PATH="$HOME/bin/ai-model-fast-dl"
    mkdir -p "$HOME/bin"
    echo "改为安装到: $INSTALL_PATH"
    echo ""
fi

# 复制主脚本
echo "📋 安装主脚本..."
cp "$SCRIPT_DIR/ai-model-fast-dl" "$INSTALL_PATH"
chmod +x "$INSTALL_PATH"
echo "✓ 脚本已安装到: $INSTALL_PATH"
echo ""

# 检查依赖
echo "🔍 检查依赖..."
missing_deps=()

if ! command -v aria2c &> /dev/null; then
    missing_deps+=("aria2")
fi

if [ ${#missing_deps[@]} -gt 0 ]; then
    echo "⚠️  缺少依赖: ${missing_deps[*]}"
    echo ""
    echo "安装方法:"
    
    if [[ "$OSTYPE" == "darwin"* ]]; then
        echo "  macOS: brew install ${missing_deps[*]}"
    elif [[ -f /etc/debian_version ]]; then
        echo "  Ubuntu/Debian: sudo apt-get install ${missing_deps[*]}"
    elif [[ -f /etc/redhat-release ]]; then
        echo "  CentOS/RHEL: sudo yum install ${missing_deps[*]}"
    fi
    echo ""
else
    echo "✓ 所有依赖已安装"
    echo ""
fi

# 创建配置目录
echo "📁 创建配置目录..."
mkdir -p "$HOME/.ai-model-fast-dl/logs"
mkdir -p "$HOME/.ai-model-fast-dl/cache"
echo "✓ 配置目录已创建"
echo ""

# 验证安装
echo "✅ 验证安装..."
if [ -x "$INSTALL_PATH" ]; then
    echo "✓ 安装成功！"
    echo ""
    echo "快速开始:"
    echo ""
    if [[ "$PATH" == *"$HOME/bin"* ]] || [ "$INSTALL_PATH" = "/usr/local/bin/ai-model-fast-dl" ]; then
        echo "  ai-model-fast-dl deepseek-ai/DeepSeek-V3"
    else
        echo "  $INSTALL_PATH deepseek-ai/DeepSeek-V3"
    fi
    echo ""
    echo "更多信息:"
    echo "  $INSTALL_PATH --help"
    echo ""
else
    echo "❌ 安装失败！"
    exit 1
fi

# 添加到 PATH
if [[ ! "$PATH" == *"$HOME/bin"* ]] && [ "$INSTALL_PATH" = "$HOME/bin/ai-model-fast-dl" ]; then
    echo "💡 提示: 将 ~/bin 添加到 PATH"
    echo ""
    echo "在 ~/.bashrc 或 ~/.zshrc 中添加:"
    echo "  export PATH=\$HOME/bin:\$PATH"
fi

echo "=========================================="
echo "安装完成！"
echo "=========================================="
