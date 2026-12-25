#!/usr/bin/env python3
"""设计 token 静态校验：按 WCAG 2.1 核对 src/style.css 中的亮/暗配色对比度。

用法：python scripts/check_design_tokens.py
退出码：0 全部通过，1 存在不达标项。仅使用 Python 标准库。
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = ROOT / "src" / "style.css"

# (token, 背景, 最低对比度, 说明)
LIGHT_CHECKS = [
    ("--text", "#ffffff", 7.0, "主文本 AAA"),
    ("--text-2", "#ffffff", 4.5, "次级文本 AA"),
    ("--text-3", "#ffffff", 4.5, "辅助文本 AA"),
    ("--text-4", "#ffffff", 3.0, "占位符 / 禁用图标"),
    ("--brand", "#ffffff", 4.5, "品牌文字 / 链接"),
    ("--brand-solid", "#ffffff", 4.5, "实心按钮白字"),
    ("--danger", "#ffffff", 4.5, "危险文字"),
    ("--success", "#ffffff", 4.5, "成功文字"),
    ("--warn", "#ffffff", 4.5, "警告文字"),
    ("--info", "#ffffff", 4.5, "信息文字"),
    ("--violet", "#ffffff", 4.5, "跟催 / 紫色语义文字"),
    ("--lo", "#ffffff", 4.5, "低优先级文字"),
    ("--none", "#ffffff", 4.5, "无优先级文字"),
    ("--hi", "#ffffff", 4.5, "高优先级文字"),
    ("--mid", "#ffffff", 3.0, "中优先级色条"),
]
DARK_CHECKS = [
    ("--text", "#1d2130", 7.0, "主文本 AAA"),
    ("--text-2", "#1d2130", 4.5, "次级文本 AA"),
    ("--text-3", "#1d2130", 4.5, "辅助文本 AA"),
    ("--text-4", "#1d2130", 3.0, "占位符 / 禁用图标"),
    ("--brand", "#1d2130", 4.5, "品牌文字 / 链接"),
    ("--danger", "#1d2130", 4.5, "危险文字"),
    ("--success", "#1d2130", 4.5, "成功文字"),
    ("--warn", "#1d2130", 4.5, "警告文字"),
    ("--info", "#1d2130", 4.5, "信息文字"),
    ("--violet", "#1d2130", 4.5, "跟催 / 紫色语义文字"),
    ("--hi", "#1d2130", 4.5, "高优先级文字"),
    ("--mid", "#1d2130", 3.0, "中优先级色条"),
    ("--none", "#1d2130", 4.5, "无优先级文字"),
]
# 承载白字的实心色（前景固定 #ffffff）
SOLID_WHITE_TEXT = [
    ("light", "--brand-solid", 4.5),
    ("dark", "--brand-solid", 4.5),
    ("light", "--danger-solid", 4.5),
    ("dark", "--danger-solid", 4.5),
]


def luminance(hex_color: str) -> float:
    h = hex_color.lstrip("#")
    if len(h) != 6:
        raise ValueError(f"需要 6 位十六进制颜色，实际为 {hex_color}")
    channels = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(a: str, b: str) -> float:
    l1, l2 = sorted([luminance(a), luminance(b)], reverse=True)
    return (l1 + 0.05) / (l2 + 0.05)


def parse_tokens(css: str) -> dict:
    blocks = {}
    for name, pattern in [("light", r":root\s*\{([^}]*)\}"), ("dark", r"html\.dark\s*\{([^}]*)\}")]:
        m = re.search(pattern, css, re.S)
        if not m:
            raise ValueError(f"未找到 {name} token 块")
        blocks[name] = dict(re.findall(r"(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;", m.group(1)))
    return blocks


def main() -> int:
    tokens = parse_tokens(CSS.read_text(encoding="utf-8"))
    failures = []
    checked = 0
    for theme, checks in [("light", LIGHT_CHECKS), ("dark", DARK_CHECKS)]:
        for token, bg, minimum, desc in checks:
            value = tokens[theme].get(token)
            if value is None:
                failures.append(f"[{theme}] 缺少 {token}（{desc}）")
                continue
            ratio = contrast(value, bg)
            checked += 1
            status = "PASS" if ratio >= minimum else "FAIL"
            print(f"{status} [{theme}] {token:14s} {value} / {bg} = {ratio:5.2f} (>= {minimum:.1f}) {desc}")
            if status == "FAIL":
                failures.append(f"[{theme}] {token} = {ratio:.2f} < {minimum:.1f}")
    for theme, token, minimum in SOLID_WHITE_TEXT:
        value = tokens[theme].get(token)
        if value is None:
            failures.append(f"[{theme}] 缺少 {token}")
            continue
        ratio = contrast("#ffffff", value)
        checked += 1
        status = "PASS" if ratio >= minimum else "FAIL"
        print(f"{status} [{theme}] {token:14s} #ffffff / {value} = {ratio:5.2f} (>= {minimum:.1f}) 实心按钮白字")
        if status == "FAIL":
            failures.append(f"[{theme}] {token} 白字 = {ratio:.2f} < {minimum:.1f}")
    print(f"\n共校验 {checked} 项，失败 {len(failures)} 项")
    for f in failures:
        print("  -", f)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
