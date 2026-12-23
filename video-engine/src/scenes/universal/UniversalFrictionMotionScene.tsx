import type { SceneRenderProps } from '../../types';
import { easeOutCubic, interpolate } from '../../lib/easing';
import { FrictionSvgLayer } from '../../components/FrictionSvgLayer';
import { SceneClipLayer } from '../../components/SceneClipLayer';

/**
 * Universal Friction 2D Motion Graphics Scene.
 * Renders either a frame-synced SMIL SVG (`.svg`) or a deterministic PNG-sequence Clip (`clipId`)
 * cleanly over any canvas theme (contain mode) or full-bleed edge-to-edge (cover mode).
 */
export function UniversalFrictionMotionScene({
  episode,
  scene,
  localSec,
  localFrame,
  fps,
  progress,
}: SceneRenderProps) {
  const v = scene.visual ?? {};
  const isDark = episode.theme === 'dark-studio';
  const fit = v.motionFit ?? 'contain';
  const loop = v.motionLoop ?? true;
  const svgAsset = v.svgAsset || null;
  const clipId = v.clipId || null;

  const headerOpacity = interpolate(progress, [0, 0.14], [0, 1], easeOutCubic);
  const headerY = interpolate(progress, [0, 0.16], [16, 0], easeOutCubic);
  const stageScale = interpolate(progress, [0, 0.14], [0.97, 1], easeOutCubic);

  // Full-bleed cover mode (edge-to-edge motion clip or SVG behind SpecFrame overlay)
  if (fit === 'cover' && (svgAsset || clipId)) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#171310]">
        {svgAsset ? (
          <FrictionSvgLayer
            src={svgAsset}
            localSec={localSec}
            loop={loop}
            loopSec={v.svgLoopSec}
            fit="cover"
          />
        ) : clipId ? (
          <SceneClipLayer
            clipId={clipId}
            localFrame={localFrame}
            fps={fps}
            loop={loop}
            fit="cover"
          />
        ) : null}

        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,12,9,0.52) 0%, rgba(16,12,9,0.0) 32%, rgba(16,12,9,0.0) 64%, rgba(16,12,9,0.75) 100%)',
          }}
        />

        {v.highlightValue && (
          <div
            className="pointer-events-none absolute flex flex-col"
            style={{
              top: 230,
              left: 60,
              right: 130,
              opacity: headerOpacity,
              transform: `translateY(${headerY.toFixed(1)}px)`,
            }}
          >
            <span
              className="font-mono-lab text-[72px] leading-none font-bold text-[#FBF6EE]"
              style={{ textShadow: '0 6px 24px rgba(0,0,0,0.65)' }}
            >
              {v.highlightValue}
              {v.highlightUnit ?? ''}
            </span>
            {v.badge && (
              <span
                className="font-mono-lab mt-2 text-[19px] font-semibold tracking-[0.16em] text-[#F3BC7A]"
                style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
              >
                {v.badge}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  // Default Contain Mode: clean framed stage on paper/studio canvas with alpha transparency support
  const titleColor = isDark ? '#FBF6EE' : '#2E1E16';
  const badgeBg = isDark ? 'rgba(243, 188, 122, 0.16)' : '#F4ECE0';
  const badgeBorder = isDark ? 'rgba(243, 188, 122, 0.4)' : '#D8C7B2';
  const badgeColor = isDark ? '#F3BC7A' : '#5C3A21';

  return (
    <div className="flex h-full w-full flex-col justify-between gap-6 py-2">
      {/* Compact Header */}
      <div
        className="flex flex-col gap-3"
        style={{
          opacity: headerOpacity,
          transform: `translateY(${headerY.toFixed(1)}px)`,
        }}
      >
        {(v.badge || scene.stepLabel) && (
          <div className="flex items-center gap-3">
            <span
              className="font-mono-lab inline-flex items-center rounded-lg px-3.5 py-1.5 text-[18px] font-bold tracking-[0.14em]"
              style={{
                backgroundColor: badgeBg,
                border: `1.5px solid ${badgeBorder}`,
                color: badgeColor,
              }}
            >
              {v.badge || `MOTION ${scene.stepLabel}`}
            </span>
            {v.highlightValue && (
              <span
                className="font-mono-lab text-[26px] font-bold"
                style={{ color: isDark ? '#F3BC7A' : '#B84A39' }}
              >
                {v.highlightValue}
                {v.highlightUnit ?? ''}
              </span>
            )}
          </div>
        )}

        {scene.title && (
          <h1
            className="text-[48px] leading-[1.15] font-extrabold tracking-tight"
            style={{ color: titleColor }}
          >
            {scene.title}
          </h1>
        )}
      </div>

      {/* Motion Graphics Stage (transparent alpha blends directly with canvas theme) */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-[28px]"
        style={{
          transform: `scale(${stageScale.toFixed(4)})`,
          border: svgAsset || clipId ? 'none' : `2px dashed ${badgeBorder}`,
          backgroundColor: svgAsset || clipId ? 'transparent' : badgeBg,
        }}
      >
        {svgAsset ? (
          <FrictionSvgLayer
            src={svgAsset}
            localSec={localSec}
            loop={loop}
            loopSec={v.svgLoopSec}
            fit="contain"
          />
        ) : clipId ? (
          <SceneClipLayer
            clipId={clipId}
            localFrame={localFrame}
            fps={fps}
            loop={loop}
            fit="contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-3 px-10 text-center">
            <span className="font-mono-lab text-[22px] font-bold" style={{ color: badgeColor }}>
              FRICTION 2D MOTION STAGE
            </span>
            <span className="text-[22px]" style={{ color: isDark ? '#D5CBBF' : '#6E5A4B' }}>
              Chọn hoặc tải file .svg (SMIL) / clip .mp4 / .webm / .zip ở cột Inspector bên phải
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
