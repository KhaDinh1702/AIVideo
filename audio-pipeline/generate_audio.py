"""Generate host intro/outro + scene WAV files, measure exact durations, concatenate full audio, and update episode JSON."""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import wave
from pathlib import Path
from typing import Any

from text_normalizer import normalize_vietnamese_text
from tts_adapter import VieneuConfig, create_tts_adapter, is_vieneu_installed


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


def measure_wav_duration_sec(wav_path: Path) -> float:
    """Measure WAV duration using ffprobe when available, falling back to Python wave."""
    ffprobe_bin = _resolve_binary("ffprobe")
    if ffprobe_bin:
        try:
            proc = subprocess.run(
                [
                    ffprobe_bin,
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "default=noprint_wrappers=1:nokey=1",
                    str(wav_path),
                ],
                check=True,
                capture_output=True,
                text=True,
            )
            value = proc.stdout.strip()
            if value:
                return round(float(value), 4)
        except (subprocess.SubprocessError, ValueError):
            pass

    with wave.open(str(wav_path), "rb") as wav_file:
        frames = wav_file.getnframes()
        rate = wav_file.getframerate()
        if rate <= 0:
            raise ValueError(f"Invalid sample rate in {wav_path}")
        return round(frames / float(rate), 4)


def _read_wav_pcm(wav_path: Path) -> tuple[int, int, int, bytes]:
    with wave.open(str(wav_path), "rb") as wf:
        return wf.getnchannels(), wf.getsampwidth(), wf.getframerate(), wf.readframes(wf.getnframes())


def _write_silent_wav(dst: Path, duration_sec: float, sample_rate: int = 48000) -> Path:
    dst.parent.mkdir(parents=True, exist_ok=True)
    num_frames = max(1, int(round(duration_sec * sample_rate)))
    with wave.open(str(dst), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(b"\x00\x00" * num_frames)
    return dst


def _resample_wav_with_ffmpeg(src: Path, dst: Path, sample_rate: int = 48000) -> None:
    ffmpeg_bin = _resolve_binary("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError(
            "Các file WAV có thông số sample rate/channel khác nhau và không tìm thấy ffmpeg để chuẩn hóa."
        )
    subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(src),
            "-ac",
            "1",
            "-ar",
            str(sample_rate),
            "-sample_fmt",
            "s16",
            str(dst),
        ],
        check=True,
        capture_output=True,
    )


def _mix_optional_sfx(base_wav: Path, sfx_path: Path, sfx_volume_db: float = -16.0) -> None:
    """Overlay a subtle SFX file onto base_wav in-place if FFmpeg is available."""
    ffmpeg_bin = _resolve_binary("ffmpeg")
    if not ffmpeg_bin or not sfx_path.exists():
        return
    temp_out = base_wav.with_suffix(".sfx_mix.wav")
    try:
        subprocess.run(
            [
                ffmpeg_bin,
                "-y",
                "-i",
                str(base_wav),
                "-i",
                str(sfx_path),
                "-filter_complex",
                f"[1:a]volume={sfx_volume_db}dB[sfx];[0:a][sfx]amix=inputs=2:duration=first:dropout_transition=0[out]",
                "-map",
                "[out]",
                "-ac",
                "1",
                "-sample_fmt",
                "s16",
                str(temp_out),
            ],
            check=True,
            capture_output=True,
        )
        if temp_out.exists():
            temp_out.replace(base_wav)
    except subprocess.SubprocessError:
        if temp_out.exists():
            temp_out.unlink()


def concatenate_scene_wavs(
    scene_items: list[tuple[Path, float]],
    output_wav: Path,
) -> float:
    """Concatenate WAV files with trailing padding silence into one master WAV."""
    if not scene_items:
        raise ValueError("Danh sách file WAV cảnh trống.")

    first_ch, first_sw, first_sr, _ = _read_wav_pcm(scene_items[0][0])
    chunks: list[bytes] = []

    for wav_path, pad_after_sec in scene_items:
        ch, sw, sr, pcm = _read_wav_pcm(wav_path)
        if (ch, sw, sr) != (first_ch, first_sw, first_sr):
            temp_norm = wav_path.with_suffix(".norm.wav")
            try:
                _resample_wav_with_ffmpeg(wav_path, temp_norm, sample_rate=first_sr)
                _, _, _, pcm = _read_wav_pcm(temp_norm)
            finally:
                if temp_norm.exists():
                    temp_norm.unlink()

        chunks.append(pcm)
        if pad_after_sec > 0:
            pad_frames = int(round(pad_after_sec * first_sr))
            chunks.append(b"\x00" * (pad_frames * first_ch * first_sw))

    output_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(output_wav), "wb") as out_wf:
        out_wf.setnchannels(first_ch)
        out_wf.setsampwidth(first_sw)
        out_wf.setframerate(first_sr)
        out_wf.writeframes(b"".join(chunks))

    return measure_wav_duration_sec(output_wav)


_WHISPER_MODEL_CACHE: dict[str, Any] = {}


def extract_whisper_word_timings(
    wav_path: Path,
    language: str = "vi",
    model_size: str = "small",
) -> list[dict[str, Any]]:
    """Extract word-level timestamps using a cached faster-whisper instance."""
    if importlib.util.find_spec("faster_whisper") is None:
        return []

    model = _WHISPER_MODEL_CACHE.get(model_size)
    if model is None:
        from faster_whisper import WhisperModel  # type: ignore[import-not-found]

        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        _WHISPER_MODEL_CACHE[model_size] = model

    segments, _ = model.transcribe(
        str(wav_path),
        language=language,
        word_timestamps=True,
        vad_filter=True,
    )
    timings: list[dict[str, Any]] = []
    for seg in segments:
        if not seg.words:
            continue
        for w in seg.words:
            token = w.word.strip()
            if token:
                timings.append(
                    {
                        "word": token,
                        "startSec": round(float(w.start), 3),
                        "endSec": round(float(w.end), 3),
                    }
                )
    return timings


def _compute_tts_hash(normalized_text: str, voice_id: str | None, mode_name: str) -> str:
    payload = f"{mode_name}|{voice_id or ''}|{normalized_text}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:16]


def _read_host_manifest(public_dir: Path, slot: str) -> dict[str, Any] | None:
    manifest_path = public_dir / "assets" / "host" / f"{slot}_frames" / "manifest.json"
    if not manifest_path.exists():
        return None
    try:
        return json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def _prepare_host_bumper_audio(
    bumper_cfg: dict[str, Any] | None,
    slot_default: str,
    public_dir: Path,
    output_audio_dir: Path,
    web_audio_prefix: str,
    adapter: Any,
    voice_id: str | None,
    default_padding: float,
    only_scene_id: str | None,
) -> tuple[Path, float, float] | None:
    """Prepare audio WAV + trailing pad for hostIntro or hostOutro when enabled & manifest exists."""
    if not bumper_cfg or not bumper_cfg.get("enabled"):
        return None

    slot = str(bumper_cfg.get("slot") or slot_default)
    manifest = _read_host_manifest(public_dir, slot)
    if not manifest:
        print(
            f"[WARN] Bỏ qua host {slot}: không tìm thấy assets/host/{slot}_frames/manifest.json.",
            flush=True,
        )
        return None

    clip_duration_sec = float(manifest.get("durationSec") or bumper_cfg.get("durationSec") or 4.5)
    raw_tts = str(bumper_cfg.get("ttsText") or "").strip()
    wav_filename = f"{slot}_dynamic.wav"
    wav_path = output_audio_dir / wav_filename

    if raw_tts:
        normalized_tts = normalize_vietnamese_text(raw_tts)
        cache_hash = _compute_tts_hash(normalized_tts, voice_id, adapter.mode_name)
        is_cached = (
            wav_path.exists()
            and bumper_cfg.get("ttsCacheHash") == cache_hash
            and only_scene_id != f"host-{slot}"
        )

        if is_cached:
            tts_duration_sec = measure_wav_duration_sec(wav_path)
            print(
                f"[TTS] Host {slot}: Dùng cache SHA-256 ({tts_duration_sec:.2f}s).",
                flush=True,
            )
        else:
            print(f"[TTS] Host {slot}: Đang sinh giọng đọc mở đầu/kết thúc...", flush=True)
            adapter.synthesize(normalized_tts, wav_path)
            tts_duration_sec = measure_wav_duration_sec(wav_path)
            bumper_cfg["ttsCacheHash"] = cache_hash
            print(f"[TTS] Host {slot} xong ({tts_duration_sec:.2f}s).", flush=True)

        # Optional subtle SFX overlay
        sfx_rel = str(bumper_cfg.get("sfxFile") or "").strip().lstrip("/")
        if sfx_rel and not is_cached:
            sfx_path = public_dir / sfx_rel
            if sfx_path.exists():
                _mix_optional_sfx(wav_path, sfx_path, sfx_volume_db=-16.0)
                print(f"[SFX] Đã trộn nhẹ {sfx_rel} vào host {slot}.", flush=True)

        effective_sec = round(max(clip_duration_sec, tts_duration_sec + default_padding), 4)
        pad_after = round(max(0.0, effective_sec - tts_duration_sec), 4)
        bumper_cfg["normalizedTtsText"] = normalized_tts
        bumper_cfg["ttsDurationSec"] = tts_duration_sec
    else:
        effective_sec = round(clip_duration_sec, 4)
        _write_silent_wav(wav_path, effective_sec)
        pad_after = 0.0
        bumper_cfg["ttsDurationSec"] = 0.0

    bumper_cfg["audioFile"] = f"{web_audio_prefix.lstrip('/')}/{wav_filename}"
    bumper_cfg["durationSec"] = effective_sec
    return wav_path, pad_after, effective_sec


def build_episode_audio(
    episode_json_path: Path,
    output_audio_dir: Path,
    use_mock: bool,
    use_whisper: bool,
    voice_id: str | None = None,
    ref_audio: str | None = None,
    ref_text: str | None = None,
    syllables_per_sec: float = 3.6,
    whisper_model: str = "small",
    only_scene_id: str | None = None,
    missing_only: bool = False,
) -> dict[str, Any]:
    """Synthesize host intro/outro + scenes, write master WAV, and update episode JSON timelines."""
    episode = json.loads(episode_json_path.read_text(encoding="utf-8"))
    video_cfg = episode.get("video", {})
    default_padding = float(video_cfg.get("paddingSec", 0.35))
    tail_hold = float(video_cfg.get("tailHoldSec", 0.4))
    lang = str(episode.get("lang", "vi"))
    effective_voice = voice_id or str(episode.get("audio", {}).get("voiceId") or "").strip() or None

    engine_desc = "mock" if use_mock else f"VieNeu-TTS voice={effective_voice or 'default'}"
    scope_desc = f"chỉ cảnh {only_scene_id}" if only_scene_id else "toàn bộ tập"
    print(f"[TTS] Khởi tạo engine ({engine_desc}, {scope_desc})...", flush=True)
    adapter = create_tts_adapter(
        use_mock=use_mock,
        config=VieneuConfig(voice_id=effective_voice, ref_audio=ref_audio, ref_text=ref_text),
        syllables_per_sec=syllables_per_sec,
    )
    print("[TTS] Engine sẵn sàng.", flush=True)

    output_audio_dir.mkdir(parents=True, exist_ok=True)
    public_dir = episode_json_path.resolve().parent.parent / "public"
    try:
        rel_audio_dir = output_audio_dir.resolve().relative_to(public_dir).as_posix()
        web_audio_prefix = f"/{rel_audio_dir.strip('/')}"
    except ValueError:
        web_audio_prefix = "/audio"

    master_wav_items: list[tuple[Path, float]] = []
    cursor_sec = 0.0

    # 1. Optional Host Intro Bumper (prepended at t = 0)
    intro_result = _prepare_host_bumper_audio(
        bumper_cfg=episode.get("hostIntro"),
        slot_default="intro",
        public_dir=public_dir,
        output_audio_dir=output_audio_dir,
        web_audio_prefix=web_audio_prefix,
        adapter=adapter,
        voice_id=effective_voice,
        default_padding=default_padding,
        only_scene_id=only_scene_id,
    )
    if intro_result is not None:
        intro_wav, intro_pad, effective_intro_sec = intro_result
        master_wav_items.append((intro_wav, intro_pad))
        cursor_sec += effective_intro_sec

    # 2. Body Scenes (skip scenes explicitly disabled with enabled: false)
    all_scenes: list[dict[str, Any]] = episode["scenes"]
    enabled_scenes = [s for s in all_scenes if s.get("enabled") is not False]
    if not enabled_scenes:
        enabled_scenes = all_scenes
    total_scenes = len(enabled_scenes)

    for idx, scene in enumerate(enabled_scenes):
        scene_id = str(scene["id"])
        raw_tts_text = str(scene.get("ttsText") or scene.get("displayText") or "")
        normalized_tts = normalize_vietnamese_text(raw_tts_text)
        wav_path = output_audio_dir / f"{scene_id}.wav"
        cache_hash = _compute_tts_hash(normalized_tts, effective_voice, adapter.mode_name)
        is_cached_match = wav_path.exists() and scene.get("ttsCacheHash") == cache_hash

        if only_scene_id is not None:
            should_synthesize = scene_id == only_scene_id or not wav_path.exists()
        elif missing_only:
            should_synthesize = not is_cached_match
        else:
            should_synthesize = True

        if should_synthesize:
            print(f"[TTS] Cảnh {idx + 1}/{total_scenes} ({scene_id}): Đang sinh giọng đọc...", flush=True)
            adapter.synthesize(normalized_tts, wav_path)
            duration_sec = measure_wav_duration_sec(wav_path)
            scene["ttsCacheHash"] = cache_hash
            print(f"[TTS] Cảnh {idx + 1}/{total_scenes} xong ({duration_sec:.2f}s).", flush=True)
        else:
            duration_sec = measure_wav_duration_sec(wav_path)
            print(f"[TTS] Cảnh {idx + 1}/{total_scenes} ({scene_id}): Giữ nguyên WAV cũ ({duration_sec:.2f}s).", flush=True)

        pad_after = (
            tail_hold
            if idx == total_scenes - 1
            else float(scene.get("paddingAfterSec", default_padding))
        )

        word_timings: list[dict[str, Any]] = list(scene.get("wordTimings") or [])
        if should_synthesize:
            word_timings = []
            if use_whisper and not use_mock:
                try:
                    print(f"[WHISPER] Cảnh {idx + 1}/{total_scenes}: Đang căn chữ karaoke...", flush=True)
                    word_timings = extract_whisper_word_timings(
                        wav_path=wav_path,
                        language=lang,
                        model_size=whisper_model,
                    )
                except Exception as exc:
                    print(f"[WARN] Whisper alignment thất bại cho {scene_id}: {exc}. Dùng fallback đều theo cảnh.", flush=True)
                    word_timings = []

        scene["normalizedTtsText"] = normalized_tts
        scene["audioFile"] = f"{web_audio_prefix}/{scene_id}.wav"
        scene["startSec"] = round(cursor_sec, 4)
        scene["durationSec"] = duration_sec
        scene["paddingAfterSec"] = pad_after
        scene["wordTimings"] = word_timings

        master_wav_items.append((wav_path, pad_after))
        cursor_sec += duration_sec + pad_after

    # 3. Optional Host Outro Bumper (appended at the end)
    outro_result = _prepare_host_bumper_audio(
        bumper_cfg=episode.get("hostOutro"),
        slot_default="outro",
        public_dir=public_dir,
        output_audio_dir=output_audio_dir,
        web_audio_prefix=web_audio_prefix,
        adapter=adapter,
        voice_id=effective_voice,
        default_padding=default_padding,
        only_scene_id=only_scene_id,
    )
    if outro_result is not None:
        outro_wav, outro_pad, effective_outro_sec = outro_result
        if isinstance(episode.get("hostOutro"), dict):
            episode["hostOutro"]["startSec"] = round(cursor_sec, 4)
        master_wav_items.append((outro_wav, outro_pad))
        cursor_sec += effective_outro_sec

    print(f"[TTS] Đang ghép {len(master_wav_items)} đoạn âm thanh thành episode_full.wav...", flush=True)
    full_audio_path = output_audio_dir / "episode_full.wav"
    total_duration_sec = concatenate_scene_wavs(master_wav_items, full_audio_path)

    episode.setdefault("audio", {})
    episode["audio"]["fullAudioPath"] = f"{web_audio_prefix}/episode_full.wav"
    episode["audio"]["ttsMode"] = adapter.mode_name
    episode["audio"]["totalDurationSec"] = total_duration_sec

    episode_json_path.write_text(
        json.dumps(episode, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    return {
        "ttsMode": adapter.mode_name,
        "sceneCount": len(enabled_scenes),
        "hostIntroEnabled": intro_result is not None,
        "hostOutroEnabled": outro_result is not None,
        "totalDurationSec": total_duration_sec,
        "fullAudioPath": str(full_audio_path),
        "episodeJsonPath": str(episode_json_path),
    }


def parse_args() -> argparse.Namespace:
    root_dir = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Viet Pantry Lab audio generator (VieNeu-TTS / --mock + optional faster-whisper)."
    )
    parser.add_argument(
        "--episode",
        type=Path,
        default=root_dir / "video-engine" / "data" / "lab-001-ca-phe-phin.json",
        help="Path to episode JSON file.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=root_dir / "video-engine" / "public" / "audio",
        help="Directory to write per-scene WAV files and episode_full.wav.",
    )
    parser.add_argument(
        "--mock",
        action="store_true",
        help="Generate silent placeholder WAV files based on Vietnamese syllable timing.",
    )
    parser.add_argument(
        "--whisper",
        action="store_true",
        help="Run faster-whisper (vi, word_timestamps=True) when generating real speech.",
    )
    parser.add_argument(
        "--whisper-model",
        type=str,
        default="small",
        help="faster-whisper model size (default: small).",
    )
    parser.add_argument("--voice", type=str, default=None, help="VieNeu-TTS preset voice ID.")
    parser.add_argument("--scene-id", type=str, default=None, help="Regenerate audio for only this scene ID (or host-intro / host-outro).")
    parser.add_argument(
        "--missing-only",
        action="store_true",
        help="Only synthesize scenes whose WAV file is missing or whose TTS text/voice changed.",
    )
    parser.add_argument("--ref-audio", type=str, default=None, help="Reference WAV for voice cloning.")
    parser.add_argument("--ref-text", type=str, default=None, help="Transcript for reference WAV.")
    parser.add_argument(
        "--syllables-per-sec",
        type=float,
        default=3.6,
        help="Speaking rate estimate for --mock mode (default: 3.6).",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if not args.mock and not is_vieneu_installed():
        raise SystemExit(
            "[ERROR] VieNeu-TTS (`vieneu`) chưa được cài đặt. "
            "Hãy cài đặt theo README.md hoặc chạy kèm `--mock`."
        )

    summary = build_episode_audio(
        episode_json_path=args.episode.resolve(),
        output_audio_dir=args.output_dir.resolve(),
        use_mock=args.mock,
        use_whisper=args.whisper,
        voice_id=args.voice,
        ref_audio=args.ref_audio,
        ref_text=args.ref_text,
        syllables_per_sec=args.syllables_per_sec,
        whisper_model=args.whisper_model,
        only_scene_id=args.scene_id,
        missing_only=args.missing_only,
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
