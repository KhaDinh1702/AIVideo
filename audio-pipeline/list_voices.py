"""List real VieNeu-TTS preset voices and synthesize short audition samples."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from tts_adapter import VieneuConfig, VieneuTTSAdapter, is_vieneu_installed


def load_real_vieneu_voices() -> list[dict[str, Any]]:
    """Read real preset voices shipped with the installed `vieneu` package."""
    if not is_vieneu_installed():
        return []

    import vieneu  # type: ignore[import-not-found]

    pkg_dir = Path(vieneu.__file__).resolve().parent
    voices_json = pkg_dir / "assets" / "voices_v3_turbo.json"
    if not voices_json.exists():
        # Fallback to runtime engine inspection if package layout changes
        engine = VieneuTTSAdapter()._engine
        items = engine.list_preset_voices()
        return [
            {"id": str(vid), "label": str(label), "description": str(label), "featured": False}
            for label, vid in items
        ]

    data = json.loads(voices_json.read_text(encoding="utf-8"))
    presets = data.get("presets", {})
    default_voice = data.get("default_voice")

    entries: list[dict[str, Any]] = []
    for name, meta in presets.items():
        featured_raw = meta.get("featured")
        try:
            featured_rank = int(featured_raw) if featured_raw is not None else None
        except (TypeError, ValueError):
            featured_rank = None

        desc = str(meta.get("description") or "").strip()
        label = f"{name} — {desc}" if desc else name
        entries.append(
            {
                "id": name,
                "label": label,
                "description": desc,
                "gender": str(meta.get("gender") or ""),
                "featuredRank": featured_rank,
                "isDefault": name == default_voice,
            }
        )

    entries.sort(
        key=lambda item: (
            item["featuredRank"] is None,
            item["featuredRank"] if item["featuredRank"] is not None else 9999,
            item["id"],
        )
    )
    return entries


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect real VieNeu-TTS preset voices.")
    parser.add_argument("--preview-voice", type=str, default=None, help="Synthesize a short audition sample.")
    parser.add_argument("--output", type=Path, default=None, help="Output WAV path for --preview-voice.")
    parser.add_argument(
        "--text",
        type=str,
        default="Xin chào, đây là giọng đọc thử của kênh Viet Pantry Lab.",
        help="Sample Vietnamese text for voice audition.",
    )
    args = parser.parse_args()

    if args.preview_voice:
        if not args.output:
            raise SystemExit("--output is required with --preview-voice")
        adapter = VieneuTTSAdapter(VieneuConfig(voice_id=args.preview_voice))
        out_path = adapter.synthesize(args.text, args.output.resolve())
        print(json.dumps({"ok": True, "voiceId": args.preview_voice, "output": str(out_path)}, ensure_ascii=False))
        return

    voices = load_real_vieneu_voices()
    print(json.dumps({"voices": voices}, ensure_ascii=False))


if __name__ == "__main__":
    main()
