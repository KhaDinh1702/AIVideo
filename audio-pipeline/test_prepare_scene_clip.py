"""Unit tests for prepare_scene_clip.py (Friction PNG sequence .zip extraction)."""

from __future__ import annotations

import json
import tempfile
import unittest
import zipfile
from pathlib import Path

from PIL import Image

from prepare_scene_clip import prepare_scene_clip, sanitize_clip_id


class PrepareSceneClipTests(unittest.TestCase):
    def test_sanitize_clip_id(self) -> None:
        self.assertEqual(sanitize_clip_id("  Pour_Coffee 01! "), "pour-coffee-01")
        with self.assertRaises(ValueError):
            sanitize_clip_id("!!!")

    def test_extracts_png_sequence_zip_with_alpha(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            zip_path = root / "friction_export.zip"
            clips_root = root / "clips"

            with zipfile.ZipFile(zip_path, "w") as zf:
                for idx in range(1, 5):
                    img_path = root / f"frame_{idx:04d}.png"
                    img = Image.new("RGBA", (320, 240), (198, 139, 89, 180))
                    img.save(img_path, format="PNG")
                    zf.write(img_path, arcname=f"seq/frame_{idx:04d}.png")

            manifest = prepare_scene_clip(
                input_path=zip_path,
                clip_id="demo-alpha",
                clips_root=clips_root,
                fps=30,
                max_sec=5.0,
                fit_mode="contain",
                source_name="friction_export.zip",
            )

            self.assertEqual(manifest["frameCount"], 4)
            self.assertEqual(manifest["width"], 320)
            self.assertEqual(manifest["height"], 240)
            self.assertTrue(manifest["hasAlpha"])
            self.assertTrue((clips_root / "demo-alpha" / "0001.png").exists())
            saved = json.loads((clips_root / "demo-alpha" / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(saved["pattern"], "/assets/clips/demo-alpha/%04d.png")


if __name__ == "__main__":
    unittest.main()
