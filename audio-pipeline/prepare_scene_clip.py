"""Convert Friction 2D exports (.mp4/.webm/.mov/.mkv or PNG sequence .zip) into deterministic PNG frames."""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path
from typing import Any


def _resolve_binary(name: str) -> str | None:
    found = shutil.which(name)
    if found:
        return found
    local_app_data = os.environ.get("LOCALAPPDATA", "")
    if local_app_data:
        winget_link = Path(local_app_data) / "Microsoft" / "WinGet" / "Links" / f"{name}.exe"
        if winget_link.exists():
            return str(winget_link)
    return None


def sanitize_clip_id(raw: str) -> str:
    slug = re.sub(r"[^a-z0-9-]+", "-", raw.strip().lower()).strip("-")
    slug = re.sub(r"-+", "-", slug)
    if not slug or not re.match(r"^[a-z0-9][a-z0-9-]{0,60}$", slug):
        raise ValueError(f"clip-id không hợp lệ: {raw!r}")
    return slug


def _probe_image_size(img_path: Path) -> tuple[int, int, bool]:
    try:
        from PIL import Image  # type: ignore[import-not-found]

        with Image.open(img_path) as im:
            has_alpha = im.mode in ("RGBA", "LA") or "transparency" in im.info
            return im.width, im.height, has_alpha
    except Exception:
        return 1080, 1080, True


def _extract_png_sequence_zip(
    zip_path: Path,
    out_dir: Path,
    fps: int,
    max_sec: float,
    fit_mode: str,
    source_name: str,
) -> dict[str, Any]:
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    max_frames = max(1, int(round(max_sec * fps)))
    extracted_paths: list[Path] = []

    with tempfile.TemporaryDirectory() as tmp_str:
        tmp_dir = Path(tmp_str)
        with zipfile.ZipFile(zip_path, "r") as zf:
            png_members = sorted(
                m
                for m in zf.namelist()
                if m.lower().endswith(".png")
                and not m.startswith("__MACOSX/")
                and not Path(m).name.startswith(".")
            )
            if not png_members:
                raise RuntimeError("File .zip không chứa ảnh .png nào từ chuỗi frame Friction.")

            for idx, member in enumerate(png_members[:max_frames], start=1):
                raw_bytes = zf.read(member)
                dst = out_dir / f"{idx:04d}.png"
                dst.write_bytes(raw_bytes)
                extracted_paths.append(dst)

    if not extracted_paths:
        raise RuntimeError("Không trích xuất được frame PNG nào từ file .zip.")

    w, h, has_alpha = _probe_image_size(extracted_paths[0])
    clip_id = out_dir.name
    frame_count = len(extracted_paths)
    manifest: dict[str, Any] = {
        "clipId": clip_id,
        "name": source_name,
        "frameCount": frame_count,
        "fps": fps,
        "durationSec": round(frame_count / float(fps), 3),
        "width": w,
        "height": h,
        "hasAlpha": has_alpha,
        "fitMode": fit_mode,
        "format": "png",
        "pattern": f"/assets/clips/{clip_id}/%04d.png",
    }
    (out_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return manifest


def _extract_video_frames(
    video_path: Path,
    out_dir: Path,
    fps: int,
    max_sec: float,
    fit_mode: str,
    source_name: str,
) -> dict[str, Any]:
    ffmpeg_bin = _resolve_binary("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("Không tìm thấy FFmpeg để tách frame clip Friction.")

    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    if fit_mode == "cover":
        vf = (
            f"fps={fps},scale=1080:1920:force_original_aspect_ratio=increase,"
            f"crop=1080:1920,format=rgba"
        )
    else:
        # Preserve original aspect ratio & transparent alpha channel, capped neatly at 1080px
        vf = (
            f"fps={fps},scale='min(1080,iw)':'min(1440,ih)':"
            f"force_original_aspect_ratio=decrease,format=rgba"
        )

    cmd = [
        ffmpeg_bin,
        "-y",
        "-i",
        str(video_path),
        "-t",
        f"{max_sec:.3f}",
        "-an",
        "-vf",
        vf,
        "-pix_fmt",
        "rgba",
        str(out_dir / "%04d.png"),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or "FFmpeg tách frame clip thất bại.")

    frames = sorted(out_dir.glob("*.png"))
    if not frames:
        raise RuntimeError("FFmpeg không tạo ra frame PNG nào từ video đầu vào.")

    w, h, has_alpha = _probe_image_size(frames[0])
    clip_id = out_dir.name
    frame_count = len(frames)
    manifest: dict[str, Any] = {
        "clipId": clip_id,
        "name": source_name,
        "frameCount": frame_count,
        "fps": fps,
        "durationSec": round(frame_count / float(fps), 3),
        "width": w,
        "height": h,
        "hasAlpha": has_alpha,
        "fitMode": fit_mode,
        "format": "png",
        "pattern": f"/assets/clips/{clip_id}/%04d.png",
    }
    (out_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return manifest


def prepare_scene_clip(
    input_path: Path,
    clip_id: str,
    clips_root: Path,
    fps: int = 30,
    max_sec: float = 12.0,
    fit_mode: str = "contain",
    source_name: str | None = None,
) -> dict[str, Any]:
    safe_id = sanitize_clip_id(clip_id)
    out_dir = clips_root / safe_id
    display_name = source_name or input_path.name
    ext = input_path.suffix.lower()

    if ext == ".zip":
        return _extract_png_sequence_zip(
            zip_path=input_path,
            out_dir=out_dir,
            fps=fps,
            max_sec=max_sec,
            fit_mode=fit_mode,
            source_name=display_name,
        )
    return _extract_video_frames(
        video_path=input_path,
        out_dir=out_dir,
        fps=fps,
        max_sec=max_sec,
        fit_mode=fit_mode,
        source_name=display_name,
    )


def main() -> None:
    root_dir = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Convert Friction 2D video or PNG-sequence .zip into deterministic PNG frames."
    )
    parser.add_argument("--input", type=Path, required=True, help="Input .mp4/.webm/.mov/.mkv or .zip")
    parser.add_argument("--clip-id", type=str, required=True, help="Target clip folder slug")
    parser.add_argument("--name", type=str, default=None, help="Display filename")
    parser.add_argument("--fps", type=int, default=30, help="Target frame rate (default 30)")
    parser.add_argument("--max-sec", type=float, default=12.0, help="Max clip duration in seconds")
    parser.add_argument(
        "--fit",
        type=str,
        choices=["contain", "cover"],
        default="contain",
        help="contain (preserve alpha/aspect) or cover (full 1080x1920)",
    )
    parser.add_argument(
        "--clips-root",
        type=Path,
        default=root_dir / "video-engine" / "public" / "assets" / "clips",
        help="Output clips root directory",
    )
    args = parser.parse_args()

    manifest = prepare_scene_clip(
        input_path=args.input.resolve(),
        clip_id=args.clip_id,
        clips_root=args.clips_root.resolve(),
        fps=args.fps,
        max_sec=args.max_sec,
        fit_mode=args.fit,
        source_name=args.name,
    )
    print(json.dumps(manifest, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
