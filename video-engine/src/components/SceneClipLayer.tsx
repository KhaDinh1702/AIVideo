import { useEffect, useState } from 'react';
import type { SceneClipManifest } from '../types';

const CLIP_MANIFEST_CACHE = new Map<string, SceneClipManifest>();
const PRELOADED_CLIPS = new Set<string>();

function resolveClipFrameUrl(manifest: SceneClipManifest, frameNumber1Based: number): string {
  const padded = String(frameNumber1Based).padStart(4, '0');
  const raw = manifest.pattern.replace('%04d', padded);
  return raw.startsWith('/') ? raw : `/${raw}`;
}

interface SceneClipLayerProps {
  clipId: string;
  localFrame: number;
  fps: number;
  loop?: boolean;
  fit?: 'contain' | 'cover';
  isRenderMode?: boolean;
}

/**
 * Deterministic Friction PNG-sequence / video-frame renderer for ANY scene.
 * Never uses <video>; renders exact 1-based PNG frame from `manifest.json` with alpha support.
 */
export function SceneClipLayer({
  clipId,
  localFrame,
  fps,
  loop = true,
  fit = 'contain',
  isRenderMode = false,
}: SceneClipLayerProps) {
  const [manifest, setManifest] = useState<SceneClipManifest | null>(
    () => CLIP_MANIFEST_CACHE.get(clipId) ?? null,
  );
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(() =>
    CLIP_MANIFEST_CACHE.has(clipId) ? 'ready' : 'loading',
  );

  useEffect(() => {
    if (CLIP_MANIFEST_CACHE.has(clipId)) {
      setManifest(CLIP_MANIFEST_CACHE.get(clipId) ?? null);
      setStatus('ready');
      return undefined;
    }

    let cancelled = false;
    setStatus('loading');

    const loadManifest = async () => {
      try {
        const res = await fetch(`/assets/clips/${encodeURIComponent(clipId)}/manifest.json`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as SceneClipManifest;
        if (!data || data.frameCount <= 0) throw new Error('Invalid clip manifest');
        CLIP_MANIFEST_CACHE.set(clipId, data);
        if (!cancelled) {
          setManifest(data);
          setStatus('ready');
        }
      } catch {
        if (!cancelled) {
          setManifest(null);
          setStatus('error');
        }
      }
    };

    void loadManifest();
    return () => {
      cancelled = true;
    };
  }, [clipId]);

  // Preload clip frames once in interactive preview for smooth scrubbing
  useEffect(() => {
    if (isRenderMode || !manifest || PRELOADED_CLIPS.has(clipId)) return;
    PRELOADED_CLIPS.add(clipId);
    const limit = Math.min(manifest.frameCount, 180);
    for (let i = 1; i <= limit; i += 1) {
      const img = new Image();
      img.src = resolveClipFrameUrl(manifest, i);
    }
  }, [clipId, manifest, isRenderMode]);

  if (status === 'error') {
    return (
      <div
        data-scene-clip="ready"
        className="flex h-full w-full items-center justify-center text-[22px] font-semibold text-[#B84A39]"
      >
        Không tìm thấy clip: {clipId}
      </div>
    );
  }

  if (!manifest) {
    return <div data-scene-clip="loading" className="h-full w-full" />;
  }

  // Scale localFrame if clip fps differs from episode fps
  const clipFps = manifest.fps > 0 ? manifest.fps : fps;
  const scaledIndex0 = Math.max(0, Math.floor((localFrame / Math.max(1, fps)) * clipFps));
  const frameNum = loop
    ? (scaledIndex0 % manifest.frameCount) + 1
    : Math.min(manifest.frameCount, scaledIndex0 + 1);
  const frameUrl = resolveClipFrameUrl(manifest, frameNum);

  return (
    <div data-scene-clip="ready" className="flex h-full w-full items-center justify-center overflow-hidden">
      <img
        src={frameUrl}
        alt={manifest.name}
        className={fit === 'cover' ? 'h-full w-full object-cover' : 'h-full w-full object-contain'}
      />
    </div>
  );
}
