import type { EpisodeData, EpisodeScene } from '../types';
import { clamp, easeInOutQuad, easeOutCubic, interpolate } from '../lib/easing';

interface CinematicImageSceneProps {
  episode: EpisodeData;
  scene: EpisodeScene;
  sceneIndex: number;
  progress: number;
}

function resolveFocalStat(
  episode: EpisodeData,
  scene: EpisodeScene,
): { value: string; label: string } | null {
  const v = scene.visual;
  if (v?.highlightValue) {
    return {
      value: `${v.highlightValue}${v.highlightUnit ?? ''}`,
      label: v.badge || '',
    };
  }
  if (scene.type === 'metric-gauge' && v?.gaugeTarget !== undefined) {
    return { value: `~${v.gaugeTarget}${v.gaugeUnit ?? '°C'}`, label: v.badge || '' };
  }
  if (scene.type === 'timer-step' && v?.timerSeconds) {
    return { value: `${v.timerSeconds}s`, label: v.timerLabel || '' };
  }
  if (v?.headline && scene.type === 'showcase') {
    return { value: v.headline, label: v.badge || '' };
  }

  // Only read legacy coffee spec for specialized Phin scene types
  const s = episode.spec;
  if (s && ['hook', 'dose-grind', 'temperature', 'bloom', 'extraction'].includes(scene.type)) {
    if (scene.type === 'hook') return { value: `~${s.homeCostK}K`, label: 'TỰ PHA TẠI NHÀ' };
    if (scene.type === 'dose-grind') return { value: `${s.coffeeDoseG}g`, label: 'XAY VỪA THÔ' };
    if (scene.type === 'temperature') return { value: `~${s.waterTempTargetC}°C`, label: 'NHIỆT NƯỚC CHUẨN' };
    if (scene.type === 'bloom') return { value: `${s.bloomWaterMl}ml · ${s.bloomSec}s`, label: 'Ủ NỞ TRƯỚC' };
    if (scene.type === 'extraction') return { value: `${s.extractMinMin}–${s.extractMaxMin} phút`, label: `THU ~${s.yieldMl}ML` };
  }
  return null;
}

/**
 * Full-bleed 1080x1920 editorial image scene with gentle Ken Burns motion,
 * soft cinematic top/bottom scrims, and at most ONE clean focal stat.
 */
export function CinematicImageScene({
  episode,
  scene,
  sceneIndex,
  progress,
}: CinematicImageSceneProps) {
  const p = clamp(progress, 0, 1);
  const eased = easeInOutQuad(p);

  // Support explicit Ken Burns motion mode or alternate gently by scene index
  const mode = scene.visual?.kenBurns ?? 'auto';
  let scale = 1.0;
  let panX = 0;
  if (mode === 'none') {
    scale = 1.0;
    panX = 0;
  } else if (mode === 'zoom-in') {
    scale = 1.02 + eased * 0.08;
    panX = 0;
  } else if (mode === 'zoom-out') {
    scale = 1.1 - eased * 0.08;
    panX = 0;
  } else if (mode === 'pan-left') {
    scale = 1.08;
    panX = 24 - eased * 48;
  } else if (mode === 'pan-right') {
    scale = 1.08;
    panX = -24 + eased * 48;
  } else {
    const zoomIn = sceneIndex % 2 === 0;
    scale = zoomIn ? 1.02 + eased * 0.065 : 1.085 - eased * 0.065;
    panX = zoomIn ? -10 + eased * 20 : 10 - eased * 20;
  }

  const stat = resolveFocalStat(episode, scene);
  const statOpacity = interpolate(p, [0.06, 0.22], [0, 1], easeOutCubic);
  const statY = interpolate(p, [0.06, 0.24], [18, 0], easeOutCubic);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#171310]">
      {scene.imageAsset && (
        <img
          src={scene.imageAsset}
          alt={scene.title}
          className="h-full w-full object-cover"
          style={{
            transform: `translate3d(${panX.toFixed(1)}px, 0, 0) scale(${scale.toFixed(4)})`,
            transformOrigin: 'center center',
          }}
        />
      )}

      {/* Soft cinematic scrims strictly at top & bottom edges (center food subject stays untouched) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(16,12,9,0.62) 0%, rgba(16,12,9,0.12) 26%, rgba(16,12,9,0.0) 50%, rgba(16,12,9,0.28) 72%, rgba(16,12,9,0.82) 100%)',
        }}
      />

      {/* Single Clean Focal Metric tucked inside upper-left safe zone */}
      {stat && (
        <div
          className="pointer-events-none absolute flex flex-col"
          style={{
            top: 230,
            left: 60,
            right: 130,
            opacity: statOpacity,
            transform: `translateY(${statY.toFixed(1)}px)`,
          }}
        >
          <span
            className="font-mono-lab text-[76px] leading-none font-bold tracking-tight text-[#FBF6EE]"
            style={{ textShadow: '0 6px 28px rgba(0,0,0,0.65)' }}
          >
            {stat.value}
          </span>
          {stat.label && (
            <span
              className="font-mono-lab mt-2 text-[19px] font-semibold tracking-[0.16em] text-[#F3BC7A]"
              style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
            >
              {stat.label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
