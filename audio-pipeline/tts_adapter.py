"""Decoupled TTS adapter for VieNeu-TTS with offline --mock fallback."""

from __future__ import annotations

import importlib.util
import os
import shutil
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from text_normalizer import estimate_vietnamese_syllables


def _materialize_hf_onnx_symlinks() -> None:
    """Convert HuggingFace cache symlinks for VieNeu/MOSS ONNX snapshots into hardlinks on Windows.

    ONNX Runtime >= 1.22 rejects external `.data` files whose symlink realpath resolves to a
    different `blobs/<xx>` directory than the `.onnx` graph file. Hardlinks share the exact same
    underlying blob without duplicating disk space and satisfy ORT's directory check.
    """
    if os.name != "nt":
        return

    hub_dir = Path.home() / ".cache" / "huggingface" / "hub"
    if not hub_dir.exists():
        return

    repo_globs = [
        "models--pnnbao-ump--VieNeu-TTS*",
        "models--OpenMOSS-Team--MOSS-Audio-Tokenizer*",
    ]
    for pattern in repo_globs:
        for repo_dir in hub_dir.glob(pattern):
            snapshots_dir = repo_dir / "snapshots"
            if not snapshots_dir.exists():
                continue
            for file_path in snapshots_dir.rglob("*"):
                if not file_path.is_symlink():
                    continue
                if file_path.suffix.lower() not in {".onnx", ".data"}:
                    continue
                target = file_path.resolve()
                if not target.exists():
                    continue
                tmp_path = file_path.with_suffix(file_path.suffix + ".tmp_hl")
                try:
                    if tmp_path.exists():
                        tmp_path.unlink()
                    try:
                        os.link(target, tmp_path)
                    except OSError:
                        shutil.copy2(target, tmp_path)
                    file_path.unlink()
                    tmp_path.rename(file_path)
                except OSError:
                    if tmp_path.exists():
                        tmp_path.unlink()


class TTSAdapter(Protocol):
    """Protocol implemented by real and mock TTS engines."""

    mode_name: str

    def synthesize(self, text: str, output_wav: Path) -> Path:
        """Generate a WAV file at output_wav and return its Path."""
        ...


@dataclass(frozen=True)
class VieneuConfig:
    """Configuration for the local VieNeu-TTS Python SDK."""

    voice_id: str | None = None
    ref_audio: str | None = None
    ref_text: str | None = None


def is_vieneu_installed() -> bool:
    """Check whether the local `vieneu` package is importable in the current environment."""
    return importlib.util.find_spec("vieneu") is not None


class VieneuTTSAdapter:
    """Adapter around the official local `vieneu` SDK (`from vieneu import Vieneu`)."""

    mode_name = "vieneu"

    def __init__(self, config: VieneuConfig | None = None) -> None:
        self._config = config or VieneuConfig()
        if not is_vieneu_installed():
            raise RuntimeError(
                "Chưa tìm thấy package `vieneu` (VieNeu-TTS) trong môi trường Python hiện tại.\n"
                "Cài đặt theo hướng dẫn trong README.md (`pip install vieneu` hoặc clone repo pnnbao97/VieNeu-TTS), "
                "hoặc chạy tạm với cờ `--mock` để kiểm tra pipeline video."
            )

        from vieneu import Vieneu  # type: ignore[import-not-found]

        _materialize_hf_onnx_symlinks()
        try:
            self._engine = Vieneu()
        except Exception as exc:
            if "External data path validation failed" in str(exc):
                # Retry once after newly downloaded HF snapshots are materialized
                _materialize_hf_onnx_symlinks()
                self._engine = Vieneu()
            else:
                raise

        self._voice_data = None
        if self._config.voice_id:
            self._voice_data = self._engine.get_preset_voice(self._config.voice_id)

    def synthesize(self, text: str, output_wav: Path) -> Path:
        output_wav.parent.mkdir(parents=True, exist_ok=True)
        kwargs: dict[str, object] = {"text": text}

        if self._config.ref_audio and self._config.ref_text:
            kwargs["ref_audio"] = self._config.ref_audio
            kwargs["ref_text"] = self._config.ref_text
        elif self._voice_data is not None:
            kwargs["voice"] = self._voice_data

        audio = self._engine.infer(**kwargs)
        self._engine.save(audio, str(output_wav))
        if not output_wav.exists():
            raise RuntimeError(f"VieNeu-TTS không tạo được file đầu ra: {output_wav}")
        return output_wav


class MockTTSAdapter:
    """Deterministic silent WAV generator for offline pipeline verification."""

    mode_name = "mock"

    def __init__(
        self,
        syllables_per_sec: float = 3.6,
        sample_rate: int = 24000,
        min_duration_sec: float = 1.5,
    ) -> None:
        if syllables_per_sec <= 0:
            raise ValueError("syllables_per_sec phải lớn hơn 0.")
        self._syllables_per_sec = syllables_per_sec
        self._sample_rate = sample_rate
        self._min_duration_sec = min_duration_sec

    def estimate_duration_sec(self, text: str) -> float:
        syllables = estimate_vietnamese_syllables(text)
        return round(max(self._min_duration_sec, syllables / self._syllables_per_sec), 3)

    def synthesize(self, text: str, output_wav: Path) -> Path:
        output_wav.parent.mkdir(parents=True, exist_ok=True)
        duration_sec = self.estimate_duration_sec(text)
        num_frames = int(round(duration_sec * self._sample_rate))
        silent_pcm = b"\x00\x00" * num_frames  # 16-bit mono silence

        with wave.open(str(output_wav), "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)
            wav_file.setframerate(self._sample_rate)
            wav_file.writeframes(silent_pcm)

        return output_wav


def create_tts_adapter(
    use_mock: bool,
    config: VieneuConfig | None = None,
    syllables_per_sec: float = 3.6,
) -> TTSAdapter:
    """Factory that returns either MockTTSAdapter or VieneuTTSAdapter."""
    if use_mock:
        return MockTTSAdapter(syllables_per_sec=syllables_per_sec)
    return VieneuTTSAdapter(config=config)
