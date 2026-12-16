#!/usr/bin/env python3
"""检查 PNG 或 JPEG 图标是否严格为 64×64 像素。"""

from pathlib import Path
import struct
import sys


def read_png_size(data: bytes) -> tuple[int, int]:
    if data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("不是有效的 PNG 文件")
    return struct.unpack(">II", data[16:24])


def read_jpeg_size(data: bytes) -> tuple[int, int]:
    if data[:2] != b"\xff\xd8":
        raise ValueError("不是有效的 JPEG 文件")

    position = 2
    sof_markers = set(range(0xC0, 0xC4)) | set(range(0xC5, 0xC8))
    sof_markers |= set(range(0xC9, 0xCC)) | set(range(0xCD, 0xD0))
    while position + 9 < len(data):
        if data[position] != 0xFF:
            position += 1
            continue
        while position < len(data) and data[position] == 0xFF:
            position += 1
        marker = data[position]
        position += 1
        if marker in {0xD8, 0xD9}:
            continue
        if position + 2 > len(data):
            break
        segment_length = struct.unpack(">H", data[position : position + 2])[0]
        if marker in sof_markers:
            if position + 7 > len(data):
                break
            height, width = struct.unpack(">HH", data[position + 3 : position + 7])
            return width, height
        position += segment_length
    raise ValueError("JPEG 文件中没有找到图像尺寸")


def read_size(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if data.startswith(b"\x89PNG"):
        return read_png_size(data)
    if data.startswith(b"\xff\xd8"):
        return read_jpeg_size(data)
    raise ValueError("只支持 PNG 和 JPEG 图标")


def main() -> int:
    if len(sys.argv) != 2:
        print("用法：validate-icon-size.py 图标路径", file=sys.stderr)
        return 2
    path = Path(sys.argv[1])
    try:
        width, height = read_size(path)
    except (OSError, ValueError) as error:
        print(f"图标校验失败：{error}", file=sys.stderr)
        return 1
    if (width, height) != (64, 64):
        print(f"图标必须为 64×64，当前为 {width}×{height}：{path}", file=sys.stderr)
        return 1
    print(f"图标尺寸通过：{path}（64×64）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
