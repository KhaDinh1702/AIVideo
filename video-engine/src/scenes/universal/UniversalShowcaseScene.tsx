import type { SceneRenderProps } from '../../types';
import { clamp, easeOutCubic, spring01 } from '../../lib/easing';

/**
 * Universal Showcase / Final Plating scene — great for displaying an uploaded real dish/drink photo
 * with Lab Spec callout tags.
 */
export function UniversalShowcaseScene({ episode, scene, progress }: SceneRenderProps) {
  const v = scene.visual ?? {};
  const isDark = episode.theme === 'dark-studio';
  const zoom = 1 + easeOutCubic(progress) * 0.04;
  const badgeT = spring01(clamp((progress - 0.15) / 0.3, 0, 1), 8, 10);

  return (
    <div className="flex h-full w-full flex-col justify-between py-2">
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono-lab text-[18px] font-bold tracking-[0.08em] text-[#C68B59]">
            {scene.stepLabel}
          </span>
          <h2
            className="font-sans-lab m-0 mt-1 text-[44px] leading-tight font-extrabold"
            style={{ color: isDark ? '#FBF6EE' : '#2E1E16' }}
          >
            {v.headline || scene.title}
          </h2>
        </div>
      </div>

      <div className="relative flex h-[640px] w-full items-center justify-center overflow-hidden rounded-3xl border-[3px] border-[#2E1E16] bg-[#F4ECE0] p-6">
        {scene.imageAsset ? (
          <img
            src={scene.imageAsset}
            alt={scene.title}
            className="max-h-full max-w-full rounded-2xl object-contain"
            style={{ transform: `scale(${zoom.toFixed(4)})` }}
          />
        ) : (
          <div className="flex flex-col items-center text-center">
            <span className="font-mono-lab rounded-xl bg-[#2E1E16] px-5 py-2 text-[22px] font-bold text-[#FBF6EE]">
              {v.badge || scene.stepLabel}
            </span>
            <div className="font-sans-lab mt-6 max-w-[680px] text-[44px] leading-snug font-extrabold text-[#5C3A21]">
              {v.highlightValue || scene.title}
            </div>
            <p className="font-sans-lab mt-4 max-w-[640px] text-[24px] font-semibold text-[#6E5A4B]">
              {scene.displayText}
            </p>
          </div>
        )}

        {v.badge && (
          <div
            className="font-mono-lab absolute top-6 right-6 rounded-xl border-2 border-[#2E1E16] bg-[#6B8E5E] px-4 py-2 text-[19px] font-bold text-[#FBF6EE]"
            style={{ transform: `scale(${badgeT.toFixed(3)})` }}
          >
            {v.badge}
          </div>
        )}
      </div>
    </div>
  );
}
