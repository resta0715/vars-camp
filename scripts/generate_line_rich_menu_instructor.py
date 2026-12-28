#!/usr/bin/env python3
"""講師用公式LINE リッチメニュー画像（2500x1686 / 6マス）。受講者用と同型、色だけ変更。"""

from __future__ import annotations

import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "line"
FONT_BOLD = Path.home() / ".fonts" / "NotoSansCJKjp-Bold.otf"

W, H = 2500, 1686
SCALE = 2
SW, SH = W * SCALE, H * SCALE
COL_W = (833, 834, 833)
ROW_H = (843, 843)

# 受講者は紫＋オレンジ。講師はティール＋アンバーで同じ役割分担。
TEAL_900 = (13, 62, 72)
TEAL_800 = (17, 94, 99)
TEAL_700 = (15, 118, 110)
TEAL_600 = (20, 148, 136)
TEAL_500 = (45, 166, 154)
AMBER_600 = (217, 119, 6)
AMBER_500 = (245, 158, 11)
WHITE = (255, 255, 255)

BASE = "https://vars-camp.vercel.app"


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT_BOLD), size * SCALE)


def cell_bounds(col: int, row: int) -> tuple[int, int, int, int]:
    x = sum(COL_W[:col]) * SCALE
    y = sum(ROW_H[:row]) * SCALE
    w = COL_W[col] * SCALE
    h = ROW_H[row] * SCALE
    return x, y, w, h


def paint_cell_bg(img: Image.Image, x: int, y: int, w: int, h: int, c1, c2) -> None:
    strip = Image.new("RGB", (1, h))
    px = strip.load()
    for j in range(h):
        t = j / max(h - 1, 1)
        px[0, j] = (
            int(c1[0] * (1 - t) + c2[0] * t),
            int(c1[1] * (1 - t) + c2[1] * t),
            int(c1[2] * (1 - t) + c2[2] * t),
        )
    img.paste(strip.resize((w, h), Image.Resampling.BILINEAR).convert("RGBA"), (x, y))


def cap_line(draw: ImageDraw.ImageDraw, pts, fill, width: int) -> None:
    draw.line(pts, fill=fill, width=width, joint="curve")
    r = max(width // 2, 1)
    for p in (pts[0], pts[-1]):
        draw.ellipse((p[0] - r, p[1] - r, p[0] + r, p[1] + r), fill=fill)


def draw_calendar(draw: ImageDraw.ImageDraw, cx: int, cy: int, color, s: int) -> None:
    x0, y0 = cx - s, cy - int(s * 0.72)
    x1, y1 = cx + s, cy + int(s * 0.92)
    rad = int(s * 0.22)
    stroke = max(int(s * 0.12), 8)
    draw.rounded_rectangle((x0, y0, x1, y1), radius=rad, outline=color, width=stroke)
    draw.rectangle((x0, y0, x1, y0 + int(s * 0.42)), fill=color)
    for dx in (-int(s * 0.42), int(s * 0.42)):
        cap_line(draw, [(cx + dx, y0 - int(s * 0.22)), (cx + dx, y0 + int(s * 0.12))], color, stroke)
    for dx in (-int(s * 0.42), 0, int(s * 0.42)):
        for dy in (int(s * 0.18), int(s * 0.52)):
            r = max(int(s * 0.08), 6)
            draw.ellipse((cx + dx - r, cy + dy - r, cx + dx + r, cy + dy + r), fill=color)


def draw_people(draw: ImageDraw.ImageDraw, cx: int, cy: int, color, s: int) -> None:
    stroke = max(int(s * 0.12), 8)
    r1 = int(s * 0.28)
    c1 = (cx - int(s * 0.38), cy - int(s * 0.22))
    draw.ellipse((c1[0] - r1, c1[1] - r1, c1[0] + r1, c1[1] + r1), outline=color, width=stroke)
    draw.arc(
        (cx - s, cy - int(s * 0.05), cx + int(s * 0.05), cy + int(s * 0.95)),
        200,
        340,
        fill=color,
        width=stroke,
    )
    r2 = int(s * 0.34)
    c2 = (cx + int(s * 0.28), cy - int(s * 0.32))
    draw.ellipse((c2[0] - r2, c2[1] - r2, c2[0] + r2, c2[1] + r2), outline=color, width=stroke)
    draw.arc(
        (cx - int(s * 0.22), cy - int(s * 0.05), cx + s, cy + int(s * 1.05)),
        200,
        340,
        fill=color,
        width=stroke,
    )


def draw_guide(draw: ImageDraw.ImageDraw, cx: int, cy: int, color, s: int) -> None:
    stroke = max(int(s * 0.12), 8)
    x0, y0 = cx - int(s * 0.92), cy - int(s * 0.78)
    x1, y1 = cx + int(s * 0.92), cy + int(s * 0.78)
    draw.rounded_rectangle((x0, y0, x1, y1), radius=int(s * 0.18), outline=color, width=stroke)
    for i, dy in enumerate((-int(s * 0.32), 0, int(s * 0.32))):
        r = max(int(s * 0.10), 8)
        draw.ellipse((x0 + int(s * 0.28) - r, cy + dy - r, x0 + int(s * 0.28) + r, cy + dy + r), outline=color, width=stroke)
        cap_line(
            draw,
            [(x0 + int(s * 0.52), cy + dy), (x1 - int(s * 0.28), cy + dy)],
            color,
            max(stroke // 2, 6),
        )


def draw_book(draw: ImageDraw.ImageDraw, cx: int, cy: int, color, s: int) -> None:
    stroke = max(int(s * 0.12), 8)
    left = [
        (cx, cy - int(s * 0.78)),
        (cx - int(s * 0.95), cy - int(s * 0.52)),
        (cx - int(s * 0.95), cy + int(s * 0.72)),
        (cx, cy + int(s * 0.46)),
    ]
    right = [
        (cx, cy - int(s * 0.78)),
        (cx + int(s * 0.95), cy - int(s * 0.52)),
        (cx + int(s * 0.95), cy + int(s * 0.72)),
        (cx, cy + int(s * 0.46)),
    ]
    cap_line(draw, left, color, stroke)
    cap_line(draw, right, color, stroke)
    cap_line(draw, [(cx, cy - int(s * 0.78)), (cx, cy + int(s * 0.46))], color, stroke)


def draw_mypage(draw: ImageDraw.ImageDraw, cx: int, cy: int, color, s: int) -> None:
    stroke = max(int(s * 0.12), 8)
    r = int(s * 0.32)
    draw.ellipse((cx - r, cy - int(s * 0.62) - r, cx + r, cy - int(s * 0.62) + r), outline=color, width=stroke)
    draw.arc(
        (cx - int(s * 0.72), cy - int(s * 0.10), cx + int(s * 0.72), cy + int(s * 1.05)),
        200,
        340,
        fill=color,
        width=stroke,
    )


def star(draw: ImageDraw.ImageDraw, cx: int, cy: int, r: int, color) -> None:
    pts = []
    for i in range(10):
        ang = math.radians(-90 + i * 36)
        rad = r if i % 2 == 0 else int(r * 0.42)
        pts.append((cx + int(rad * math.cos(ang)), cy + int(rad * math.sin(ang))))
    draw.polygon(pts, fill=color)


def draw_pass(draw: ImageDraw.ImageDraw, cx: int, cy: int, color, s: int) -> None:
    stroke = max(int(s * 0.12), 8)
    x0, y0 = cx - int(s * 1.05), cy - int(s * 0.62)
    x1, y1 = cx + int(s * 1.05), cy + int(s * 0.62)
    draw.rounded_rectangle((x0, y0, x1, y1), radius=int(s * 0.18), outline=color, width=stroke)
    dash = int(s * 0.10)
    gap = int(s * 0.10)
    x = cx - int(s * 0.72)
    yy = cy
    while x < cx + int(s * 0.72):
        cap_line(draw, [(x, yy), (min(x + dash, cx + int(s * 0.72)), yy)], color, max(stroke // 2, 4))
        x += dash + gap
    star(draw, cx, cy - int(s * 0.22), int(s * 0.22), color)


def text_wh(draw: ImageDraw.ImageDraw, text: str, fnt: ImageFont.FreeTypeFont) -> tuple[int, int]:
    bbox = draw.textbbox((0, 0), text, font=fnt)
    return bbox[2] - bbox[0], bbox[3] - bbox[1]


def draw_label(draw: ImageDraw.ImageDraw, cx: int, y: int, lines: list[str], fnt, fill) -> None:
    sizes = [text_wh(draw, t, fnt) for t in lines]
    gap = 6 * SCALE if len(lines) > 1 else 0
    yy = y
    for (tw, th), text in zip(sizes, lines):
        draw.text((cx - tw // 2, yy), text, font=fnt, fill=fill)
        yy += th + gap


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    img = Image.new("RGBA", (SW, SH), (*TEAL_900, 255))

    cells = [
        {"col": 0, "row": 0, "colors": (TEAL_700, TEAL_800), "icon": draw_book, "label": ["利用規約"]},
        {
            "col": 1,
            "row": 0,
            "colors": (TEAL_500, TEAL_700),
            "icon": draw_calendar,
            "label": ["予約", "セミナー日程"],
            "cta": True,
        },
        {"col": 2, "row": 0, "colors": (TEAL_600, TEAL_700), "icon": draw_pass, "label": ["講師登録"]},
        {"col": 0, "row": 1, "colors": ((56, 178, 172), TEAL_600), "icon": draw_mypage, "label": ["マイページ"]},
        {
            "col": 1,
            "row": 1,
            "colors": (AMBER_500, AMBER_600),
            "icon": draw_people,
            "label": ["視聴者に", "薦める"],
            "cta": True,
        },
        {
            "col": 2,
            "row": 1,
            "colors": (TEAL_800, TEAL_900),
            "icon": draw_guide,
            "label": ["講座の", "進め方"],
            "cta": True,
        },
    ]

    label_font = font(96)
    cta_font = font(86)

    for cell in cells:
        x, y, w, h = cell_bounds(cell["col"], cell["row"])
        paint_cell_bg(img, x, y, w, h, cell["colors"][0], cell["colors"][1])
        overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)
        cx, cy_icon = w // 2, int(h * 0.36)
        badge_r = int(min(w, h) * 0.20)
        od.ellipse(
            (cx - badge_r, cy_icon - badge_r, cx + badge_r, cy_icon + badge_r),
            fill=(255, 255, 255, 40),
        )
        img.alpha_composite(overlay, (x, y))

        draw = ImageDraw.Draw(img)
        cell["icon"](draw, x + cx, y + cy_icon, WHITE, int(84 * SCALE))

        fnt = cta_font if cell.get("cta") else label_font
        label_y = y + int(h * (0.62 if cell.get("cta") else 0.64))
        draw_label(draw, x + w // 2, label_y, cell["label"], fnt, WHITE)

    grid = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    x1 = COL_W[0] * SCALE
    x2 = (COL_W[0] + COL_W[1]) * SCALE
    y1 = ROW_H[0] * SCALE
    line_color = (255, 255, 255, 52)
    gd.line([(x1, 0), (x1, SH)], fill=line_color, width=3 * SCALE)
    gd.line([(x2, 0), (x2, SH)], fill=line_color, width=3 * SCALE)
    gd.line([(0, y1), (SW, y1)], fill=line_color, width=3 * SCALE)
    img = Image.alpha_composite(img, grid)

    out = img.resize((W, H), Image.Resampling.LANCZOS).convert("RGB")
    png_path = OUT_DIR / "rich-menu-instructor.png"
    jpg_path = OUT_DIR / "rich-menu-instructor.jpg"
    out.save(png_path, "PNG", optimize=True)
    out.save(jpg_path, "JPEG", quality=90, optimize=True)

    areas = {
        "size": {"width": 2500, "height": 1686},
        "selected": True,
        "name": "Vアカデミー 講師メニュー",
        "chatBarText": "メニュー",
        "areas": [
            {
                "bounds": {"x": 0, "y": 0, "width": 833, "height": 843},
                "action": {"type": "uri", "label": "利用規約", "uri": f"{BASE}/terms/instructor"},
            },
            {
                "bounds": {"x": 833, "y": 0, "width": 834, "height": 843},
                "action": {
                    "type": "uri",
                    "label": "予約・セミナー日程",
                    "uri": f"{BASE}/instructor",
                },
            },
            {
                "bounds": {"x": 1667, "y": 0, "width": 833, "height": 843},
                "action": {
                    "type": "postback",
                    "label": "講師登録",
                    "data": "action=instructor_apply",
                    "displayText": "講師登録",
                },
            },
            {
                "bounds": {"x": 0, "y": 843, "width": 833, "height": 843},
                "action": {"type": "uri", "label": "マイページ", "uri": f"{BASE}/instructor/profile"},
            },
            {
                "bounds": {"x": 833, "y": 843, "width": 834, "height": 843},
                "action": {
                    "type": "uri",
                    "label": "視聴者に薦める",
                    "uri": f"{BASE}/for-instructors/share",
                },
            },
            {
                "bounds": {"x": 1667, "y": 843, "width": 833, "height": 843},
                "action": {
                    "type": "uri",
                    "label": "講座の進め方",
                    "uri": f"{BASE}/for-instructors/how-to",
                },
            },
        ],
    }
    (OUT_DIR / "rich-menu-instructor.json").write_text(
        json.dumps(areas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"PNG {png_path} {png_path.stat().st_size / 1024:.0f}KB")
    print(f"JPG {jpg_path} {jpg_path.stat().st_size / 1024:.0f}KB")


if __name__ == "__main__":
    main()
