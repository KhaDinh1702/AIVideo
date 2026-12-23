import type { SceneRenderProps } from '../../types';
import { clamp, easeInOutQuad, easeOutCubic, interpolate } from '../../lib/easing';

/**
 * Universal Gauge / Temperature / Ratio Meter scene.
 * Animates smoothly from a danger/initial value to the optimal target value (e.g. 100°C -> 85°C for tea).
 */
export function UniversalGaugeScene({ episode, scene, progress }: SceneRenderProps) {
  const v = scene.visual ?? {};
  const isDark = episode.theme === 'dark-studio';
  const minVal = v.gaugeMin ?? 0;
  const maxVal = v.gaugeMax ?? 100;
  const dangerVal = v.gaugeDanger ?? 100;
  const targetVal = v.gaugeTarget ?? 75;
  const unit = v.gaugeUnit ?? '%';

  const ink = isDark ? '#FBF6EE' : '#2E1E16';
  const cardBg = isDark ? '#24201C' : '#F4ECE0';
  const subBg = isDark ? '#1B1815' : '#FBF6EE';
  const muted = isDark ? 'rgba(251,246,238,0.72)' : '#6E5A4B';

  const currentVal = interpolate(progress, [0.18, 0.68], [dangerVal, targetVal], easeInOutQuad);
  const ratio = clamp((currentVal - minVal) / Math.max(1, maxVal - minVal), 0, 1);
  const settledT = easeOutCubic(clamp((progress - 0.56) / 0.24, 0, 1));
  const isOptimal = Math.abs(currentVal - targetVal) <= Math.abs(dangerVal - targetVal) * 0.25;
  const activeColor = isOptimal ? '#6B8E5E' : '#B84A39';

  const radius = 155;
  const semiCirc = Math.PI * radius;
  const dashOffset = semiCirc * (1 - ratio);

  return (
    <div className="flex h-full w-full flex-col justify-between py-2">
      <div>
        <span className="font-mono-lab text-[18px] font-bold tracking-[0.08em] text-[#C68B59]">
          {scene.stepLabel}
        </span>
        <h2
          className="font-sans-lab m-0 mt-1 text-[44px] leading-tight font-extrabold"
          style={{ color: ink }}
        >
          {v.headline || scene.title}
        </h2>
      </div>

      {/* Semi-Circular Lab Dial Gauge */}
      <div
        className="flex flex-col items-center justify-center rounded-3xl border-[3px] px-6 py-8"
        style={{
          backgroundColor: cardBg,
          borderColor: isDark ? 'rgba(251,246,238,0.22)' : '#2E1E16',
        }}
      >
        <div className="relative flex flex-col items-center">
          <svg width="400" height="230" viewBox="0 0 400 230" fill="none">
            <path
              d="M45 200 A155 155 0 0 1 355 200"
              stroke="#E8DFD1"
              strokeWidth="28"
              strokeLinecap="round"
            />
            <path
              d="M45 200 A155 155 0 0 1 355 200"
              stroke={activeColor}
              strokeWidth="28"
              strokeLinecap="round"
              strokeDasharray={semiCirc}
              strokeDashoffset={dashOffset}
            />
            <text x="32" y="226" fill="#6E5A4B" fontSize="18" fontFamily="JetBrains Mono" fontWeight="700">
              {minVal}{unit}
            </text>
            <text x="368" y="226" textAnchor="end" fill="#B84A39" fontSize="18" fontFamily="JetBrains Mono" fontWeight="700">
              {maxVal}{unit}
            </text>
          </svg>

          <div className="absolute bottom-6 flex flex-col items-center">
            <span className="font-mono-lab text-[16px] font-bold tracking-[0.08em] text-[#6E5A4B]">
              {v.badge || 'MỨC TỐI ƯU'}
            </span>
            <span
              className="font-mono-lab text-[76px] leading-none font-bold"
              style={{ color: activeColor }}
            >
              ~{Math.round(currentVal)}{unit}
            </span>
          </div>
        </div>

        <div className="mt-6 grid w-full grid-cols-2 gap-4">
          <div
            className="rounded-2xl border-2 border-[#B84A39]/40 px-4 py-3.5"
            style={{ backgroundColor: subBg }}
          >
            <div className="font-mono-lab text-[18px] font-bold text-[#B84A39]">
              TRÁNH {dangerVal}{unit}
            </div>
            <p className="font-sans-lab mt-1 mb-0 text-[19px] font-medium" style={{ color: muted }}>
              {v.leftNote || 'Vượt ngưỡng hợp lý, dễ phát sinh sai lệch'}
            </p>
          </div>
          <div
            className="rounded-2xl border-2 border-[#6B8E5E] px-4 py-3.5"
            style={{
              backgroundColor: subBg,
              transform: `scale(${(0.97 + settledT * 0.03).toFixed(3)})`,
            }}
          >
            <div className="font-mono-lab text-[18px] font-bold text-[#6B8E5E]">
              CHUẨN ~{targetVal}{unit}
            </div>
            <p className="font-sans-lab mt-1 mb-0 text-[19px] font-semibold" style={{ color: ink }}>
              {v.rightNote || 'Vùng tối ưu giúp kết quả ổn định nhất'}
            </p>
          </div>
        </div>
      </div>

      {scene.imageAsset ? (
        <div
          className="flex h-[200px] items-center justify-center rounded-2xl border-2 p-3"
          style={{
            backgroundColor: subBg,
            borderColor: isDark ? 'rgba(251,246,238,0.2)' : 'rgba(46,30,22,0.25)',
          }}
        >
          <img src={scene.imageAsset} alt={scene.title} className="max-h-full max-w-full object-contain" />
        </div>
      ) : (
        <div
          className="rounded-2xl border-2 px-6 py-4 text-center"
          style={{
            backgroundColor: subBg,
            borderColor: isDark ? 'rgba(251,246,238,0.22)' : '#2E1E16',
          }}
        >
          <span className="font-sans-lab text-[22px] font-bold" style={{ color: ink }}>
            {v.bullets?.[0] || scene.displayText}
          </span>
        </div>
      )}
    </div>
  );
}
