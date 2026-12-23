import type { SceneRenderProps } from '../../types';
import { clamp, easeOutCubic, spring01 } from '../../lib/easing';

/**
 * Clean Editorial Title Hero template — works for opening hooks, chapter cards, or key statements
 * on ANY topic without cluttered boxes.
 */
export function UniversalTitleHeroScene({ episode, scene, progress }: SceneRenderProps) {
  const v = scene.visual ?? {};
  const isDark = episode.theme === 'dark-studio';

  const badgeT = easeOutCubic(clamp(progress / 0.2, 0, 1));
  const titleT = easeOutCubic(clamp((progress - 0.08) / 0.26, 0, 1));
  const statT = spring01(clamp((progress - 0.22) / 0.3, 0, 1), 8, 10);
  const lineW = easeOutCubic(clamp((progress - 0.14) / 0.35, 0, 1)) * 100;

  const ink = isDark ? '#FBF6EE' : '#2E1E16';
  const muted = isDark ? 'rgba(251, 246, 238, 0.7)' : '#6E5A4B';
  const cardBg = isDark ? '#24201C' : '#F4ECE0';

  return (
    <div className="flex h-full w-full flex-col justify-center gap-8 py-6">
      {/* Minimal eyebrow tag */}
      {(v.badge || scene.stepLabel) && (
        <div
          className="flex items-center gap-3"
          style={{
            opacity: badgeT,
            transform: `translateY(${((1 - badgeT) * 16).toFixed(1)}px)`,
          }}
        >
          <span className="inline-block h-[3px] w-10 rounded-full bg-[#C68B59]" />
          <span className="font-mono-lab text-[22px] font-bold tracking-[0.16em] text-[#C68B59]">
            {v.badge || scene.stepLabel}
          </span>
        </div>
      )}

      {/* Main bold editorial headline */}
      <h1
        className="font-sans-lab m-0 text-[68px] leading-[1.14] font-extrabold tracking-[-0.025em]"
        style={{
          color: ink,
          opacity: titleT,
          transform: `translateY(${((1 - titleT) * 24).toFixed(1)}px)`,
        }}
      >
        {v.headline || scene.title || episode.title}
      </h1>

      {/* Animated accent divider */}
      <div className="h-[4px] w-full overflow-hidden rounded-full bg-[#C68B59]/20">
        <div
          className="h-full rounded-full bg-[#C68B59]"
          style={{ width: `${lineW.toFixed(1)}%` }}
        />
      </div>

      {/* Optional Highlight Callout Number / Keyword */}
      {v.highlightValue && (
        <div
          className="inline-flex items-baseline gap-4 self-start rounded-2xl border-2 px-7 py-5"
          style={{
            backgroundColor: cardBg,
            borderColor: isDark ? 'rgba(251,246,238,0.18)' : '#2E1E16',
            opacity: clamp(statT * 1.2, 0, 1),
            transform: `scale(${(0.9 + 0.1 * statT).toFixed(3)})`,
          }}
        >
          <span className="font-mono-lab text-[64px] leading-none font-bold text-[#C68B59]">
            {v.highlightValue}
          </span>
          {v.highlightUnit && (
            <span className="font-sans-lab text-[28px] font-bold" style={{ color: ink }}>
              {v.highlightUnit}
            </span>
          )}
        </div>
      )}

      {/* Optional short sub-note */}
      {v.bullets && v.bullets.length > 0 && (
        <p
          className="font-sans-lab m-0 text-[28px] leading-relaxed font-medium"
          style={{ color: muted, opacity: easeOutCubic(clamp((progress - 0.3) / 0.25, 0, 1)) }}
        >
          {v.bullets[0]}
        </p>
      )}
    </div>
  );
}
