"""Normalize a reusable host intro/outro video clip into deterministic image frames + manifest.json."""

from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any


def _resolve_binary(name: str) -> str:
    found = shutil.which(name)
    if found:
        return found
    local_app_data = os.environ.get("LOCALAPPDATA", "")
    if local_app_data:
        winget_link = Path(local_app_data) / "Microsoft" / "WinGet" / "Links" / f"{name}.exe"
        if winget_link.exists():
            return str(winget_link)
    raise RuntimeError(f"Không tìm thấy `{name}` trong PATH. Hãy cài đặt FFmpeg trước.")


def _target_dimensions(fit_mode: str) -> tuple[int, int]:
    if fit_mode == "box4x3":
        return 1080, 810
    return 1080, 1920


def _clear_old_frames(frames_dir: Path) -> None:
    if not frames_dir.exists():
        return
    for item in frames_dir.iterdir():
        if item.is_file() and (item.suffix.lower() in {".png", ".webp", ".jpg"} or item.name == "manifest.json"):
            item.unlink()


def extract_frames_from_video(
    input_path: Path,
    frames_dir: Path,
    slot: str,
    max_sec: float,
    fps: int,
    fit_mode: str,
    img_format: str,
) -> dict[str, Any]:
    """Extract muted, normalized frame sequence from a real host MP4/MOV clip via FFmpeg."""
    if not input_path.exists():
        raise FileNotFoundError(f"Không tìm thấy file video nguồn: {input_path}")

    ffmpeg_bin = _resolve_binary("ffmpeg")
    width, height = _target_dimensions(fit_mode)

    frames_dir.mkdir(parents=True, exist_ok=True)
    _clear_old_frames(frames_dir)

    vf = (
        f"fps={fps},"
        f"scale={width}:{height}:force_original_aspect_ratio=increase,"
        f"crop={width}:{height},"
        f"setsar=1"
    )
    out_pattern = frames_dir / f"%04d.{img_format}"

    cmd = [
        ffmpeg_bin,
        "-y",
        "-i",
        str(input_path),
        "-t",
        f"{max_sec:.3f}",
        "-an",
        "-vf",
        vf,
    ]
    if img_format == "webp":
        cmd.extend(["-q:v", "86"])
    cmd.append(str(out_pattern))

    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg tách frame thất bại:\n{proc.stderr}")

    extracted = sorted(frames_dir.glob(f"*.{img_format}"))
    frame_count = len(extracted)
    if frame_count == 0:
        raise RuntimeError("FFmpeg không xuất được frame nào từ clip nguồn.")

    duration_sec = round(frame_count / float(fps), 4)
    manifest = {
        "slot": slot,
        "frameCount": frame_count,
        "fps": fps,
        "durationSec": duration_sec,
        "width": width,
        "height": height,
        "fitMode": fit_mode,
        "format": img_format,
        "pattern": f"assets/host/{slot}_frames/%04d.{img_format}",
        "isPlaceholder": False,
        "sourceFile": input_path.name,
    }
    (frames_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return manifest


def _render_retro_placeholder_base(width: int, height: int):
    """Build static retro PS2 moody kitchen backdrop + wooden counter + left light shaft."""
    from PIL import Image, ImageDraw

    img = Image.new("RGB", (width, height), (36, 42, 37))
    draw = ImageDraw.Draw(img, "RGBA")

    # Subtle vertical ambient gradient (dark olive-slate wall)
    for y in range(0, height, 4):
        t = y / max(1, height)
        r = int(34 + 14 * (1 - t))
        g = int(40 + 16 * (1 - t))
        b = int(35 + 10 * (1 - t))
        draw.rectangle([(0, y), (width, y + 4)], fill=(r, g, b, 255))

    # Subtle architectural shelf/tile lines in background
    shelf_y = int(height * 0.36)
    draw.rectangle([(0, shelf_y), (width, shelf_y + 12)], fill=(25, 29, 25, 220))
    # Minimal jar silhouettes on shelf
    for jx, jw, jh in [(int(width * 0.14), 56, 78), (int(width * 0.22), 42, 62), (int(width * 0.78), 64, 86)]:
        draw.rounded_rectangle(
            [(jx, shelf_y - jh), (jx + jw, shelf_y)],
            radius=10,
            fill=(49, 55, 48, 220),
            outline=(70, 76, 66, 180),
            width=2,
        )

    # Diagonal warm window light beam from upper-left
    beam = [
        (0, int(height * 0.04)),
        (int(width * 0.44), 0),
        (int(width * 0.72), height),
        (0, int(height * 0.85)),
    ]
    draw.polygon(beam, fill=(214, 174, 120, 26))

    # Wooden workbench foreground
    table_y = int(height * 0.74)
    draw.rectangle([(0, table_y), (width, height)], fill=(78, 52, 34, 255))
    draw.rectangle([(0, table_y), (width, table_y + 10)], fill=(122, 84, 54, 255))
    for plank in range(1, 5):
        py = table_y + int((height - table_y) * plank / 5)
        draw.line([(0, py), (width, py)], fill=(58, 38, 24, 180), width=2)

    # Simple aluminum phin & mug silhouette on the wooden table
    cup_x = int(width * 0.72)
    draw.rounded_rectangle(
        [(cup_x, table_y - 68), (cup_x + 74, table_y + 8)],
        radius=12,
        fill=(46, 34, 26, 245),
        outline=(168, 126, 86, 180),
        width=3,
    )
    draw.rectangle(
        [(cup_x - 8, table_y - 78), (cup_x + 82, table_y - 66)],
        fill=(146, 136, 124, 230),
    )

    # Soft PS2 scanline grain texture
    for y in range(0, height, 6):
        draw.line([(0, y), (width, y)], fill=(10, 12, 10, 22), width=1)

    return img


def generate_placeholder_frames(
    frames_dir: Path,
    slot: str,
    duration_sec: float,
    fps: int,
    fit_mode: str,
    img_format: str,
) -> dict[str, Any]:
    """Generate a deterministic retro PS2-inspired host placeholder sequence via Pillow."""
    from PIL import ImageDraw, ImageFont

    width, height = _target_dimensions(fit_mode)
    frame_count = max(15, int(round(duration_sec * fps)))
    frames_dir.mkdir(parents=True, exist_ok=True)
    _clear_old_frames(frames_dir)

    base_img = _render_retro_placeholder_base(width, height)

    # Try loading local JetBrains Mono for crisp small label
    repo_font = (
        Path(__file__).resolve().parent.parent
        / "video-engine"
        / "public"
        / "fonts"
        / "JetBrainsMono-Medium.ttf"
    )
    try:
        label_font = ImageFont.truetype(str(repo_font), 20) if repo_font.exists() else ImageFont.load_default()
    except OSError:
        label_font = ImageFont.load_default()

    cx = int(width * 0.46)
    table_y = int(height * 0.74)
    head_r = int(min(width, height) * 0.115)

    for idx in range(frame_count):
        t = idx / max(1, frame_count - 1)
        bob = math.sin(t * math.pi * 2.0) * 5.0
        head_cy = int(height * 0.45 + bob)

        frame_img = base_img.copy()
        draw = ImageDraw.Draw(frame_img, "RGBA")

        # Shoulders / lab apron silhouette
        shoulder_w = int(head_r * 2.45)
        draw.pieslice(
            [(cx - shoulder_w, head_cy + int(head_r * 0.85)), (cx + shoulder_w, table_y + int(head_r * 2.1))],
            start=180,
            end=360,
            fill=(42, 34, 29, 255),
            outline=(152, 114, 78, 120),
            width=3,
        )
        # Apron vertical straps
        strap_dx = int(head_r * 0.85)
        draw.rectangle(
            [(cx - strap_dx, head_cy + int(head_r * 1.1)), (cx - strap_dx + 18, table_y + 12)],
            fill=(110, 78, 52, 220),
        )
        draw.rectangle(
            [(cx + strap_dx - 18, head_cy + int(head_r * 1.1)), (cx + strap_dx, table_y + 12)],
            fill=(110, 78, 52, 220),
        )

        # Neck & Head silhouette with warm rim light on left side
        draw.rectangle(
            [(cx - int(head_r * 0.34), head_cy + int(head_r * 0.65)), (cx + int(head_r * 0.34), head_cy + int(head_r * 1.25))],
            fill=(62, 48, 39, 255),
        )
        draw.ellipse(
            [(cx - head_r, head_cy - head_r), (cx + head_r, head_cy + head_r)],
            fill=(56, 44, 36, 255),
            outline=(198, 149, 98, 150),
            width=3,
        )
        # Stylized retro hair sweep
        draw.pieslice(
            [(cx - head_r - 4, head_cy - head_r - 12), (cx + head_r + 4, head_cy + int(head_r * 0.25))],
            start=185,
            end=355,
            fill=(30, 23, 19, 255),
        )

        # Minimalist glasses + subtle animated glint sweeping left -> right
        glass_y = head_cy - int(head_r * 0.08)
        gw = int(head_r * 0.56)
        gh = int(head_r * 0.36)
        gap = int(head_r * 0.1)
        left_box = [(cx - gap - gw, glass_y), (cx - gap, glass_y + gh)]
        right_box = [(cx + gap, glass_y), (cx + gap + gw, glass_y + gh)]

        glint_strength = max(0.0, math.sin(t * math.pi * 2.5 - 0.6))
        lens_fill = (205, 185, 150, int(45 + 75 * glint_strength))
        draw.rounded_rectangle(left_box, radius=8, fill=lens_fill, outline=(220, 196, 162, 235), width=4)
        draw.rounded_rectangle(right_box, radius=8, fill=lens_fill, outline=(220, 196, 162, 235), width=4)
        draw.line([(cx - gap, glass_y + gh // 2), (cx + gap, glass_y + gh // 2)], fill=(220, 196, 162, 235), width=4)

        # Animated glint slash across glasses
        if glint_strength > 0.25:
            gx_shift = int(glint_strength * 14)
            draw.line(
                [(cx - gap - gw + 10 + gx_shift, glass_y + gh - 6), (cx - gap - gw + 24 + gx_shift, glass_y + 6)],
                fill=(251, 246, 238, int(190 * glint_strength)),
                width=4,
            )
            draw.line(
                [(cx + gap + 10 + gx_shift, glass_y + gh - 6), (cx + gap + 24 + gx_shift, glass_y + 6)],
                fill=(251, 246, 238, int(190 * glint_strength)),
                width=4,
            )

        # Small unobtrusive placeholder watermark tucked near bottom-left table edge
        draw.text(
            (40, height - 46),
            f"HOST PLACEHOLDER • {slot.upper()} • F{idx + 1:03d}/{frame_count:03d}",
            fill=(232, 223, 209, 130),
            font=label_font,
        )

        out_file = frames_dir / f"{idx + 1:04d}.{img_format}"
        if img_format == "webp":
            frame_img.save(out_file, format="WEBP", quality=86)
        else:
            frame_img.save(out_file, format="PNG", compress_level=3)

    actual_dur = round(frame_count / float(fps), 4)
    manifest = {
        "slot": slot,
        "frameCount": frame_count,
        "fps": fps,
        "durationSec": actual_dur,
        "width": width,
        "height": height,
        "fitMode": fit_mode,
        "format": img_format,
        "pattern": f"assets/host/{slot}_frames/%04d.{img_format}",
        "isPlaceholder": True,
        "sourceFile": None,
    }
    (frames_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return manifest


def parse_args() -> argparse.Namespace:
    root_dir = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Normalize a reusable host intro/outro clip into deterministic frames + manifest.json."
    )
    parser.add_argument("--input", type=Path, default=None, help="Path to source host MP4/MOV video.")
    parser.add_argument("--slot", choices=["intro", "outro"], default="intro", help="Target slot (default: intro).")
    parser.add_argument("--max-sec", type=float, default=5.0, help="Maximum clip duration in seconds (default: 5.0).")
    parser.add_argument("--fps", type=int, default=30, help="Target FPS (default: 30).")
    parser.add_argument(
        "--fit",
        choices=["crop", "box4x3"],
        default="box4x3",
        help="crop (1080x1920 full bleed) or box4x3 (1080x810 retro 4:3).",
    )
    parser.add_argument("--format", choices=["png", "webp"], default="png", help="Frame image format (default: png).")
    parser.add_argument(
        "--create-placeholder",
        action="store_true",
        help="Generate retro PS2 placeholder frames when no real host clip exists yet.",
    )
    parser.add_argument(
        "--placeholder-sec",
        type=float,
        default=4.5,
        help="Duration in seconds for placeholder sequence (default: 4.5).",
    )
    parser.add_argument(
        "--output-root",
        type=Path,
        default=root_dir / "video-engine" / "public" / "assets" / "host",
        help="Output root folder for <slot>_frames.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    frames_dir = args.output_root.resolve() / f"{args.slot}_frames"

    if args.create_placeholder:
        dur = min(args.max_sec, args.placeholder_sec)
        manifest = generate_placeholder_frames(
            frames_dir=frames_dir,
            slot=args.slot,
            duration_sec=dur,
            fps=args.fps,
            fit_mode=args.fit,
            img_format=args.format,
        )
    else:
        if not args.input:
            raise SystemExit("[ERROR] Cần truyền `--input <đường_dẫn_clip.mp4>` hoặc `--create-placeholder`.")
        manifest = extract_frames_from_video(
            input_path=args.input.resolve(),
            frames_dir=frames_dir,
            slot=args.slot,
            max_sec=args.max_sec,
            fps=args.fps,
            fit_mode=args.fit,
            img_format=args.format,
        )

    print(json.dumps(manifest, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
