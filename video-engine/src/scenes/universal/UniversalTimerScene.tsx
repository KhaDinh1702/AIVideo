import type { SceneRenderProps } from '../../types';
import { clamp, easeOutCubic } from '../../lib/easing';

/**
 * Universal Timer / Steeping / Resting Step scene.
 * Drives an animated circular lab stopwatch (0 -> timerSeconds) for steeping tea, boiling eggs, resting dough, etc.
 */
export function UniversalTimerScene({ scene, progress }: SceneRenderProps) {
  const v = scene.visual ?? {};
  const targetSec = Math.max(1, v.timerSeconds ?? 30);
  const timerT = clamp((progress - 0.1) / 0.72, 0, 1);
  const currentSec = Math.round(timerT * targetSec);

  const radius = 128;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - timerT);

  const formatTimer = (s: number) => {
    if (targetSec >= 120) {
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }
    return `${String(s).padStart(2, '0')}s`;
  };

  return (
    <div className="flex h-full w-full flex-col justify-between py-2">
      <div>
        <span className="font-mono-lab text-[18px] font-bold tracking-[0.08em] text-[#C68B59]">
          {scene.stepLabel}
        </span>
        <h2 className="font-sans-lab m-0 mt-1 text-[44px] leading-tight font-extrabold text-[#2E1E16]">
          {v.headline || scene.title}
        </h2>
      </div>

      {/* Circular Stopwatch Centerpiece */}
      <div className="flex items-center justify-center gap-6 rounded-3xl border-[3px] border-[#2E1E16] bg-[#F4ECE0] px-8 py-10">
        <div className="relative flex items-center justify-center">
          <svg width="310" height="310" viewBox="0 0 310 310" fill="none">
            <circle cx="155" cy="155" r={radius} stroke="#E8DFD1" strokeWidth="22" />
            <circle
              cx="155"
              cy="155"
              r={radius}
              stroke={timerT >= 0.96 ? '#6B8E5E' : '#C68B59'}
              strokeWidth="22"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 155 155)"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="font-mono-lab text-[16px] font-bold tracking-[0.08em] text-[#6E5A4B]">
              {v.timerLabel || 'THỜI GIAN CHUẨN'}
            </span>
            <span className="font-mono-lab mt-1 text-[72px] leading-none font-bold text-[#2E1E16]">
              {formatTimer(currentSec)}
            </span>
            <span className="font-mono-lab mt-1 text-[18px] font-bold text-[#5C3A21]">
              / {formatTimer(targetSec)}
            </span>
          </div>
        </div>

        {scene.imageAsset && (
          <div className="flex h-[310px] w-[320px] items-center justify-center overflow-hidden rounded-2xl border-2 border-[#2E1E16]/25 bg-[#FBF6EE] p-3">
            <img src={scene.imageAsset} alt={scene.title} className="max-h-full max-w-full object-contain" />
          </div>
        )}
      </div>

      {/* Progress Bar & Action Cue */}
      <div className="rounded-2xl border-2 border-[#2E1E16] bg-[#FBF6EE] px-6 py-4">
        <div className="flex items-center justify-between">
          <span className="font-mono-lab text-[16px] font-bold text-[#5C3A21]">
            {v.badge || 'NHỊP THỜI GIAN'}
          </span>
          <span className="font-mono-lab rounded-md bg-[#6B8E5E] px-3 py-1 text-[16px] font-bold text-[#FBF6EE]">
            {timerT >= 0.96 ? 'HOÀN TẤT' : 'ĐANG CHỜ'}
          </span>
        </div>
        <div className="mt-3 h-4 w-full overflow-hidden rounded-full bg-[#E8DFD1]">
          <div
            className="h-full rounded-full bg-[#5C3A21]"
            style={{ width: `${(easeOutCubic(timerT) * 100).toFixed(1)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
