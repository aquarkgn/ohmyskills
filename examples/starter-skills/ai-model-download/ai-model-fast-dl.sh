#!/bin/bash

################################################################################
# AI 模型快速下载工具
# 功能: 使用 aria2 加速下载 HuggingFace 模型，支持断网续传、多镜像切换
# 作者: OpenCode
# 版本: 1.0.0
################################################################################

set -euo pipefail

# ============================================================================
# 配置变量
# ============================================================================

VERSION="1.0.0"
DEBUG="${DEBUG:-false}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$HOME/.ai-model-fast-dl/logs"
CONFIG_DIR="$HOME/.ai-model-fast-dl"
CACHE_DIR="$HOME/.ai-model-fast-dl/cache"

# 默认下载目录
DEFAULT_DOWNLOAD_DIR="$HOME/Downloads/huggingface"

# 默认配置
DEFAULT_THREADS=16
DEFAULT_TIMEOUT=300
DEFAULT_RETRIES=3

# 镜像源配置函数（替代关联数组，提高兼容性）
get_mirror_url() {
    local mirror_name="$1"
    case "$mirror_name" in
        cn)
            echo "https://hf-mirror.com"
            ;;
        us)
            echo "https://huggingface.co"
            ;;
        jp)
            echo "https://huggingface-mirror.co.jp"
            ;;
        eu)
            echo "https://huggingface-eu.org"
            ;;
        auto)
            echo "auto"
            ;;
        *)
            echo "us"
            ;;
    esac
}

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# ============================================================================
# 日志函数
# ============================================================================

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1" | tee -a "$LOG_DIR/$(date +%Y-%m-%d).log"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1" | tee -a "$LOG_DIR/$(date +%Y-%m-%d).log"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a "$LOG_DIR/$(date +%Y-%m-%d).log" >&2
}

log_debug() {
    if [ "${DEBUG:-false}" = "true" ]; then
        echo -e "${BLUE}[DEBUG]${NC} $1" | tee -a "$LOG_DIR/$(date +%Y-%m-%d).log"
    fi
}

# ============================================================================
# 初始化函数
# ============================================================================

init() {
    # 创建必要的目录
    mkdir -p "$LOG_DIR" "$CONFIG_DIR" "$CACHE_DIR"
    
    log_debug "初始化完成，日志目录: $LOG_DIR"
}

# ============================================================================
# 依赖检查函数
# ============================================================================

check_dependencies() {
    local missing=()

    # aria2c + curl 均为必需
    for cmd in aria2c curl; do
        if ! command -v "$cmd" &> /dev/null; then
            missing+=("$cmd")
        fi
    done

    # 检查可选工具
    for cmd in wget git; do
        if ! command -v "$cmd" &> /dev/null; then
            log_debug "可选工具 $cmd 未找到"
        fi
    done

    if [ ${#missing[@]} -gt 0 ]; then
        log_error "缺少必需工具: ${missing[*]}"
        log_info "安装方法:"
        if [[ "$OSTYPE" == "darwin"* ]]; then
            log_info "  macOS: brew install ${missing[*]}"
        elif [[ -f /etc/debian_version ]]; then
            log_info "  Ubuntu/Debian: sudo apt-get install ${missing[*]}"
        elif [[ -f /etc/redhat-release ]]; then
            log_info "  CentOS/RHEL: sudo yum install ${missing[*]}"
        else
            log_info "  请参考发行版文档安装: ${missing[*]}"
        fi
        return 1
    fi

    return 0
}

# ============================================================================
# 网络检测函数
# ============================================================================

detect_network() {
    local mirror_choice="$1"

    if [ "$mirror_choice" != "auto" ]; then
        echo "$mirror_choice"
        return 0
    fi

    log_info "检测网络环境..."

    local best_mirror="us"
    local best_time=99999

    # 只测 cn/us，jp/eu 镜像稳定性较差
    for mirror_name in "cn" "us"; do
        local mirror_url
        mirror_url=$(get_mirror_url "$mirror_name")
        local start
        start=$(date +%s%N 2>/dev/null || echo 0)

        if timeout 3 curl -s -o /dev/null -w "%{http_code}" "$mirror_url" 2>/dev/null | grep -qE "^[23]"; then
            local end
            end=$(date +%s%N 2>/dev/null || echo 1)
            local elapsed=$(( (end - start) / 1000000 ))
            log_debug "镜像 $mirror_name: ${elapsed}ms"
            if [ "$elapsed" -lt "$best_time" ]; then
                best_time=$elapsed
                best_mirror=$mirror_name
            fi
        else
            log_debug "镜像 $mirror_name 不可达"
        fi
    done

    log_info "选择镜像: $best_mirror (${best_time}ms)"
    echo "$best_mirror"
}

# ============================================================================
# 文件列表获取（通过 HF API，awk 解析 JSON，无需 jq）
# ============================================================================

fetch_file_list() {
    local model_name="$1"
    local api_base="$2"
    local revision="${3:-main}"

    # 注意：此函数所有日志必须走 stderr，stdout 仅输出文件路径列表
    log_info "获取模型文件列表..." >&2

    local api_url="${api_base}/api/models/${model_name}/tree/${revision}?recursive=true"
    log_debug "API 请求: $api_url" >&2

    local response
    if ! response=$(curl -fsSL --max-time 30 "$api_url" 2>/dev/null); then
        log_error "无法获取文件列表，请检查模型名称和网络连接" >&2
        return 1
    fi

    # python3 解析 JSON（类型字段为 "file" 非 "blob"）
    local file_list
    file_list=$(echo "$response" | python3 -c "
import sys, json
data = json.load(sys.stdin)
for f in data:
    if f.get('type') == 'file':
        print(f['path'])
") || {
        log_error "JSON 解析失败，请确认 python3 已安装" >&2
        return 1
    }

    if [ -z "$file_list" ]; then
        log_error "文件列表为空，模型可能不存在或 API 返回异常" >&2
        log_debug "API 响应(前500字符): ${response:0:500}" >&2
        return 1
    fi

    local count
    count=$(echo "$file_list" | wc -l | tr -d ' ')
    log_info "共发现 $count 个文件" >&2
    echo "$file_list"  # 唯一走 stdout 的输出
}

# ============================================================================
# 下载函数
# ============================================================================

download_model() {
    local model_name="$1"
    local download_dir="$2"
    local threads="$3"
    local mirror="$4"
    local timeout="$5"
    local retries="$6"

    # 验证模型名称格式（允许点号/连字符，如 Qwen3-VL-8B-Instruct）
    if [[ ! "$model_name" =~ ^[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+$ ]]; then
        log_error "模型名称格式错误: $model_name (应为 owner/model-name)"
        return 1
    fi

    # 获取最优镜像
    local selected_mirror
    selected_mirror=$(detect_network "$mirror")
    local mirror_url
    mirror_url=$(get_mirror_url "$selected_mirror")

    local target_dir="$download_dir/$model_name"
    mkdir -p "$target_dir"

    log_info "开始下载模型: $model_name"
    log_info "镜像源: $mirror_url"
    log_info "目标目录: $target_dir"
    log_info "并发线程: $threads"

    # 1. 通过 HF API 获取文件列表（hf-mirror.com 同样支持 /api/ 接口）
    local file_list
    file_list=$(fetch_file_list "$model_name" "$mirror_url") || return 1

    # 2. 生成 aria2 输入清单
    local safe_name="${model_name//\//_}"
    local aria2_input_file="$CACHE_DIR/${safe_name}_filelist.txt"
    : > "$aria2_input_file"

    local skipped=0
    local queued=0
    while IFS= read -r file_path; do
        [ -z "$file_path" ] && continue
        local local_file="$target_dir/$file_path"
        local file_dir
        file_dir="$(dirname "$local_file")"
        mkdir -p "$file_dir"

        # 已完整下载则跳过（有 .aria2 控制文件说明未完成，仍需续传）
        if [ -f "$local_file" ] && [ ! -f "${local_file}.aria2" ]; then
            log_debug "跳过已存在: $file_path"
            skipped=$((skipped + 1))
            continue
        fi

        # aria2 输入格式
        {
            echo "${mirror_url}/${model_name}/resolve/main/${file_path}"
            echo "  dir=${file_dir}"
            echo "  out=$(basename "$file_path")"
            echo "  continue=true"
        } >> "$aria2_input_file"
        queued=$((queued + 1))
    done <<< "$file_list"

    log_info "待下载: $queued 个，已跳过(已存在): $skipped 个"

    if [ "$queued" -eq 0 ]; then
        log_info "✓ 所有文件已存在，无需重新下载"
        verify_download "$target_dir"
        return 0
    fi

    # 3. aria2 批量并发下载
    local aria2_options=(
        "--input-file=$aria2_input_file"
        "--max-concurrent-downloads=$threads"
        "--max-connection-per-server=16"
        "--split=16"
        "--max-tries=$retries"
        "--timeout=$timeout"
        "--connect-timeout=30"
        "--enable-rpc=false"
        "--allow-overwrite=false"
        "--auto-file-renaming=false"
        "--continue=true"
        "--summary-interval=10"
        "--console-log-level=warn"
    )

    log_debug "aria2 选项: ${aria2_options[*]}"
    log_info "启动 aria2 批量下载..."

    if aria2c "${aria2_options[@]}"; then
        log_info "✓ 模型下载完成: $target_dir"
        rm -f "$aria2_input_file"
        verify_download "$target_dir"
        return 0
    else
        local exit_code=$?
        log_error "✗ 模型下载失败，退出码: $exit_code"
        case $exit_code in
            1) log_error "aria2 内部异常" ;;
            2) log_error "超时" ;;
            3) log_error "协议错误" ;;
            4) log_error "网络问题" ;;
            *) log_error "未知错误" ;;
        esac
        log_info "提示: 重新运行相同命令可续传"
        return 1
    fi
}

# ============================================================================
# 验证函数
# ============================================================================

verify_download() {
    local target_dir="$1"
    
    log_info "验证下载完整性..."
    
    if [ ! -d "$target_dir" ]; then
        log_error "目录不存在: $target_dir"
        return 1
    fi
    
    local file_count=$(find "$target_dir" -type f | wc -l)
    local total_size=$(du -sh "$target_dir" | awk '{print $1}')
    
    log_info "验证完成:"
    log_info "  文件数量: $file_count"
    log_info "  总大小: $total_size"
    
    # 检查关键文件
    local critical_files=("config.json" "README.md")
    local missing_files=()
    
    for file in "${critical_files[@]}"; do
        if [ ! -f "$target_dir/$file" ]; then
            missing_files+=("$file")
        fi
    done
    
    if [ ${#missing_files[@]} -gt 0 ]; then
        log_warn "缺少文件: ${missing_files[*]}"
        return 1
    fi
    
    return 0
}

# ============================================================================
# 清理函数
# ============================================================================

cleanup_incomplete() {
    log_info "清理未完成的下载..."
    
    local download_dir="${1:-.}"
    local cleaned=0
    
    # 查找未完成的文件（.aria2 标记文件）
    while IFS= read -r -d '' file; do
        local incomplete_file="${file%.aria2}"
        log_info "删除未完成文件: $incomplete_file"
        rm -f "$incomplete_file" "$file"
        ((cleaned++))
    done < <(find "$download_dir" -name "*.aria2" -print0)
    
    log_info "✓ 清理完成，删除了 $cleaned 个未完成的文件"
}

# ============================================================================
# 帮助和版本信息
# ============================================================================

show_help() {
    cat << EOF
AI 模型快速下载工具 v$VERSION

使用方法:
  $0 <MODEL> [OPTIONS]

参数:
  MODEL                HuggingFace 模型名称 (格式: owner/model-name)

选项:
  -t, --threads NUM    并发线程数 (默认: $DEFAULT_THREADS)
  -d, --dir DIR        下载目录 (默认: $DEFAULT_DOWNLOAD_DIR)
  -m, --mirror SOURCE  镜像源: auto/cn/us/jp/eu (默认: auto)
  -r, --retry NUM      重试次数 (默认: $DEFAULT_RETRIES)
  --timeout SEC        超时时间，秒 (默认: $DEFAULT_TIMEOUT)
  --background         后台下载
  --verify             仅验证，不下载
  --cleanup            清理未完成的下载
  --mirrors            显示可用镜像
  --help               显示此帮助信息
  --version            显示版本号
  --debug              调试模式

示例:
  # 基础使用
  $0 deepseek-ai/DeepSeek-V3

  # 指定线程数和目录
  $0 meta-llama/Llama-2-7b-hf -t 32 -d ~/models

  # 使用国内镜像
  $0 Qwen/Qwen2-7B --mirror cn

  # 后台下载
  $0 mistralai/Mistral-7B-v0.3 --background

EOF
}

show_version() {
    echo "AI 模型快速下载工具 v$VERSION"
}

show_mirrors() {
    echo "可用的镜像源:"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    for mirror_name in "cn" "us" "jp" "eu" "auto"; do
        local mirror_url=$(get_mirror_url "$mirror_name")
        printf "  %-10s %s\n" "$mirror_name:" "$mirror_url"
    done
}

# ============================================================================
# 主程序
# ============================================================================

main() {
    # 初始化
    init
    
    # 检查依赖
    if ! check_dependencies; then
        exit 1
    fi
    
    # 解析参数
    local model_name=""
    local download_dir="$DEFAULT_DOWNLOAD_DIR"
    local threads="$DEFAULT_THREADS"
    local mirror="auto"
    local timeout="$DEFAULT_TIMEOUT"
    local retries="$DEFAULT_RETRIES"
    local background=false
    local verify_only=false
    local cleanup_only=false
    
    if [ $# -eq 0 ]; then
        show_help
        exit 0
    fi
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -v|--version)
                show_version
                exit 0
                ;;
            --mirrors)
                show_mirrors
                exit 0
                ;;
            --debug)
                DEBUG=true
                shift
                ;;
            -t|--threads)
                threads="$2"
                shift 2
                ;;
            -d|--dir)
                download_dir="$2"
                shift 2
                ;;
            -m|--mirror)
                mirror="$2"
                shift 2
                ;;
            -r|--retry)
                retries="$2"
                shift 2
                ;;
            --timeout)
                timeout="$2"
                shift 2
                ;;
            --background)
                background=true
                shift
                ;;
            --verify)
                verify_only=true
                shift
                ;;
            --cleanup)
                cleanup_only=true
                shift
                ;;
            -*)
                log_error "未知选项: $1"
                show_help
                exit 1
                ;;
            *)
                model_name="$1"
                shift
                ;;
        esac
    done
    
    # 处理特殊操作
    if [ "$cleanup_only" = "true" ]; then
        cleanup_incomplete "$download_dir"
        exit 0
    fi
    
    # 验证模型名称
    if [ -z "$model_name" ]; then
        log_error "请指定模型名称"
        show_help
        exit 1
    fi
    
    # 后台运行
    if [ "$background" = "true" ]; then
        log_info "后台运行下载任务..."
        nohup "$0" "$model_name" -t "$threads" -d "$download_dir" -m "$mirror" -r "$retries" --timeout "$timeout" > "$LOG_DIR/background.log" 2>&1 &
        log_info "任务已在后台运行，PID: $!"
        log_info "日志文件: $LOG_DIR/background.log"
        exit 0
    fi
    
    # 执行下载
    if download_model "$model_name" "$download_dir" "$threads" "$mirror" "$timeout" "$retries"; then
        log_info "✓ 下载成功完成"
        exit 0
    else
        log_error "✗ 下载失败"
        exit 1
    fi
}

# 执行主程序
main "$@"
