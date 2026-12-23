"""Unit tests for Vietnamese text normalization and mock TTS audio synthesis."""

from __future__ import annotations

from pathlib import Path

from generate_audio import concatenate_scene_wavs, measure_wav_duration_sec
from prepare_host_clip import generate_placeholder_frames
from text_normalizer import (
    estimate_vietnamese_syllables,
    normalize_vietnamese_text,
    number_to_vietnamese,
)
from tts_adapter import MockTTSAdapter


def test_number_to_vietnamese() -> None:
    assert number_to_vietnamese(0) == "không"
    assert number_to_vietnamese(15) == "mười lăm"
    assert number_to_vietnamese(21) == "hai mươi mốt"
    assert number_to_vietnamese(25) == "hai mươi lăm"
    assert number_to_vietnamese(92) == "chín mươi hai"
    assert number_to_vietnamese(100) == "một trăm"
    assert number_to_vietnamese(105) == "một trăm linh năm"


def test_normalize_units_and_ranges() -> None:
    assert normalize_vietnamese_text("90-95°C") == "chín mươi đến chín mươi lăm độ xê"
    assert normalize_vietnamese_text("Ủ 25ml trong 30s") == "Ủ hai mươi lăm mi li lít trong ba mươi giây"
    assert normalize_vietnamese_text("25g cà phê") == "hai mươi lăm gam cà phê"
    assert normalize_vietnamese_text("~10K/ly") == "khoảng mười nghìn mỗi ly"
    assert normalize_vietnamese_text("2,5g muối") == "hai phẩy năm gam muối"


def test_estimate_syllables_and_mock_wav(tmp_path: Path) -> None:
    text = "Cà phê phin tự pha chỉ khoảng mười nghìn."
    assert estimate_vietnamese_syllables(text) == 9

    adapter = MockTTSAdapter(syllables_per_sec=3.6)
    wav_a = adapter.synthesize(text, tmp_path / "a.wav")
    wav_b = adapter.synthesize(text, tmp_path / "b.wav")

    dur_a = measure_wav_duration_sec(wav_a)
    assert 2.4 <= dur_a <= 2.6

    full_path = tmp_path / "full.wav"
    total_dur = concatenate_scene_wavs([(wav_a, 0.35), (wav_b, 0.4)], full_path)
    assert abs(total_dur - (dur_a * 2 + 0.75)) < 0.02


def test_prepare_host_placeholder(tmp_path: Path) -> None:
    frames_dir = tmp_path / "intro_frames"
    manifest = generate_placeholder_frames(
        frames_dir=frames_dir,
        slot="intro",
        duration_sec=0.5,
        fps=30,
        fit_mode="box4x3",
        img_format="png",
    )
    assert manifest["slot"] == "intro"
    assert manifest["frameCount"] == 15
    assert manifest["width"] == 1080
    assert manifest["height"] == 810
    assert (frames_dir / "manifest.json").exists()
    assert (frames_dir / "0001.png").exists()
    assert (frames_dir / "0015.png").exists()
