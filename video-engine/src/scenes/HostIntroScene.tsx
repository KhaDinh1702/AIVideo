import { useEffect } from 'react';
import type { HostBumperConfig, HostManifest } from '../types';
import { clamp, easeInOutQuad, easeOutCubic, interpolate } from '../lib/easing';

interface HostIntroSceneProps {
  config: HostBumperConfig;
  manifest: HostManifest;
  localFrame: number;
  totalBumperFrames: number;
  fps: number;
  isRenderMode: boolean;
}

export function formatHostFrameUrl(manifest: HostManifest, frameIndex1Based: number): string {
  const safeIdx = clamp(Math.floor(frameIndex1Based), 1, Math.max(1, manifest.frameCount));
  const padded = String(safeIdx).padStart(4, '0');
  const rawPath = manifest.pattern.replace('%04d', padded);
  return rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
}

export function HostIntroScene({
  config,
  manifest,
  localFrame,
  totalBumperFrames,
  fps,
  isRenderMode,
}: HostIntroSceneProps) {
  // Preload image frames in interactive dev preview so scrubbing is silky smooth
  useEffect(() => {
    if (isRenderMode || manifest.frameCount <= 0) return;
    const step = manifest.frameCount > 180 ? 2 : 1;
    for (let i = 1; i <= manifest.frameCount; i += step) {
      const preload = new Image();
      preload.src = formatHostFrameUrl(manifest, i);
    }
  }, [isRenderMode, manifest]);

  const localSec = localFrame / Math.max(1, fps);
  const frameIdx = Math.min(manifest.frameCount, Math.max(1, Math.floor(localFrame) + 1));
  const frameUrl = formatHostFrameUrl(manifest, frameIdx);

  // Subtle living zoom (1.0 -> 1.03) when voiceover extends past last source frame
  const overtimeFrames = Math.max(0, localFrame - (manifest.frameCount - 1));
  const maxOvertime = Math.max(1, totalBumperFrames - manifest.frameCount);
  const holdZoom =
    overtimeFrames > 0
      ? 1 + 0.03 * easeInOutQuad(clamp(overtimeFrames / maxOvertime, 0, 1))
      : 1;

  // Transition window in the final `transitionFrames` frames
  const transLen = Math.max(1, config.transitionFrames || 14);
  const transStart = Math.max(0, totalBumperFrames - transLen);
  const transRaw = clamp((localFrame - transStart) / transLen, 0, 1);
  const transEased = easeInOutQuad(transRaw);

  // Minimalist top text fade-in & fade-out within [overlayStartSec, overlayEndSec]
  const fadeDur = 0.32;
  const overlayFadeIn = interpolate(
    localSec,
    [config.overlayStartSec, config.overlayStartSec + fadeDur],
    [0, 1],
    easeOutCubic,
  );
  const overlayFadeOut = interpolate(
    localSec,
    [Math.max(config.overlayStartSec + fadeDur, config.overlayEndSec - fadeDur), config.overlayEndSec],
    [1, 0],
    easeInOutQuad,
  );
  const overlayOpacity = clamp(overlayFadeIn * overlayFadeOut * (1 - transEased * 1.4), 0, 1);
  const overlaySlideY = interpolate(
    localSec,
    [config.overlayStartSec, config.overlayStartSec + fadeDur],
    [12, 0],
    easeOutCubic,
  );

  // Frame box geometry: box4x3 sits centered in 1080x1920 and expands to full 1080x1920 on expand-grid
  const isBox4x3 = config.frameStyle === 'box4x3';
  const expandT = config.transitionType === 'expand-grid' ? transEased : 0;

  const boxWidth = isBox4x3 ? Math.round(980 + (1080 - 980) * expandT) : 1080;
  const boxHeight = isBox4x3 ? Math.round(735 + (1920 - 735) * expandT) : 1920;
  const boxTop = isBox4x3 ? Math.round(540 * (1 - expandT)) : 0;
  const boxLeft = isBox4x3 ? Math.round((1080 - boxWidth) / 2) : 0;
  const boxRadius = isBox4x3 ? Math.round(14 * (1 - expandT)) : 0;

  // Transition overlays into cream 40px grid paper (#FBF6EE)
  let gridRevealOpacity = 0;
  let lightSweepOpacity = 0;

  if (config.transitionType === 'expand-grid') {
    gridRevealOpacity = easeInOutQuad(clamp((transRaw - 0.12) / 0.88, 0, 1));
    lightSweepOpacity = Math.sin(transRaw * Math.PI) * 0.42;
  } else if (config.transitionType === 'fade-grid') {
    gridRevealOpacity = transEased;
  } else if (config.transitionType === 'flash-grid') {
    // 4-frame soft glasses-glint flash peaking near 40% of transition, then opening into grid paper
    gridRevealOpacity = easeOutCubic(clamp((transRaw - 0.35) / 0.65, 0, 1));
    lightSweepOpacity = Math.sin(clamp(transRaw / 0.72, 0, 1) * Math.PI) * 0.88;
  }

  const hostOpacity = clamp(1 - gridRevealOpacity * 1.05, 0, 1);

  return (
    <div
      className="relative overflow-hidden select-none"
      style={{
        width: 1080,
        height: 1920,
        backgroundColor: '#181C18',
      }}
    >
      {/* Subtle dark retro canvas backdrop for box4x3 mode */}
      {isBox4x3 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 38% 42%, rgba(72, 78, 66, 0.35) 0%, rgba(20, 24, 20, 0.98) 78%)',
          }}
        />
      )}

      {/* Host Frame Sequence Viewport */}
      <div
        className="absolute overflow-hidden"
        style={{
          top: boxTop,
          left: boxLeft,
          width: boxWidth,
          height: boxHeight,
          borderRadius: boxRadius,
          opacity: hostOpacity,
          boxShadow: isBox4x3
            ? `0 24px 70px rgba(0, 0, 0, ${(0.55 * (1 - expandT)).toFixed(2)}), 0 0 0 1px rgba(232, 223, 209, ${(0.2 * (1 - expandT)).toFixed(2)})`
            : 'none',
        }}
      >
        <img
          src={frameUrl}
          alt={`Host ${config.slot} frame ${frameIdx}`}
          className="h-full w-full object-cover"
          style={{
            transform: `scale(${holdZoom.toFixed(4)})`,
            transformOrigin: 'center center',
          }}
        />

        {/* Optional subtle PS2 retro vignette + warm directional haze (never covering face) */}
        {config.showRetroVignette && (
          <>
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 48%, rgba(12, 15, 12, 0.56) 100%)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(125deg, rgba(220, 182, 132, 0.14) 0%, rgba(220, 182, 132, 0) 45%)',
              }}
            />
          </>
        )}
      </div>

      {/* Minimalist Top Title Overlay strictly inside TikTok/Shorts Safe Zone (T:160 B:300 L:60 R:130) */}
      <div
        className="pointer-events-none absolute flex flex-col gap-2"
        style={{
          top: 204,
          left: 60,
          right: 130,
          opacity: overlayOpacity,
          transform: `translateY(${overlaySlideY.toFixed(1)}px)`,
        }}
      >
        {config.titleTop && (
          <div className="flex items-center gap-3">
            <span className="inline-block h-[2px] w-7 bg-[#C68B59]" />
            <span
              className="font-mono-lab text-[20px] font-medium tracking-[0.22em] text-[#E8DFD1]"
              style={{ textShadow: '0 2px 10px rgba(0,0,0,0.45)' }}
            >
              {config.titleTop}
            </span>
          </div>
        )}
        {config.subtitleEpisode && (
          <h1
            className="font-sans-lab m-0 text-[38px] leading-snug font-bold tracking-[-0.01em] text-[#FBF6EE]"
            style={{ textShadow: '0 3px 16px rgba(0,0,0,0.55)' }}
          >
            {config.subtitleEpisode}
          </h1>
        )}
      </div>

      {/* Subtle Bottom Film-Note Indicator in box4x3 mode (kept well above 300px bottom safe zone) */}
      {isBox4x3 && (
        <div
          className="pointer-events-none absolute flex items-center justify-between"
          style={{
            bottom: 324,
            left: 60,
            right: 130,
            opacity: overlayOpacity * 0.72,
          }}
        >
          <span className="font-mono-lab text-[15px] tracking-[0.14em] text-[#E8DFD1]/70">
            REC • {manifest.fps}FPS
          </span>
          <span className="font-mono-lab text-[15px] tracking-[0.14em] text-[#C68B59]/85">
            00:{String(Math.floor(localSec)).padStart(2, '0')}
          </span>
        </div>
      )}

      {/* Target Cream 40px Grid Paper (#FBF6EE) Transition Layer */}
      {gridRevealOpacity > 0.001 && (
        <div
          className="grid-paper-bg pointer-events-none absolute inset-0"
          style={{ opacity: gridRevealOpacity }}
        />
      )}

      {/* Gentle Warm-White Light Sweep / Glint Flash */}
      {lightSweepOpacity > 0.001 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              config.transitionType === 'flash-grid'
                ? '#FBF6EE'
                : 'linear-gradient(115deg, rgba(251,246,238,0) 15%, rgba(251,246,238,0.9) 50%, rgba(251,246,238,0) 85%)',
            opacity: lightSweepOpacity,
          }}
        />
      )}
    </div>
  );
}
