import type { SceneRenderProps } from '../../types';
import { clamp, easeOutCubic, spring01 } from '../../lib/easing';

/**
 * 100% topic-agnostic 2-Column Compare scene.
 * Reads strictly from `scene.visual` (zero coupling to episode recipes/costs).
 */
export function UniversalCompareScene({ episode, scene, progress }: SceneRenderProps) {
  const v = scene.visual ?? {};
  const isDark = episode.theme === 'dark-studio';

  const titleT = easeOutCubic(clamp(progress / 0.18, 0, 1));
  const leftT = spring01(clamp((progress - 0.1) / 0.28, 0, 1), 8, 10);
  const rightT = spring01(clamp((progress - 0.22) / 0.28, 0, 1), 8, 10);

  const ink = isDark ? '#FBF6EE' : '#2E1E16';
  const muted = isDark ? 'rgba(251, 246, 238, 0.72)' : '#6E5A4B';
  const leftCardBg = isDark ? '#261C1A' : '#F4ECE0';
  const rightCardBg = isDark ? '#1D251C' : '#FBF6EE';
  const boxBg = isDark ? '#24201C' : '#F4ECE0';
  const subBoxBg = isDark ? '#1A1714' : '#FBF6EE';

  const extraPoints = (v.bullets ?? []).filter((b) => b.trim().length > 0).slice(0, 3);

  return (
    <div className="flex h-full w-full flex-col justify-center gap-7 py-2">
      {/* Clean Topic-Agnostic Header */}
      <div
        className="flex flex-col gap-2.5"
        style={{
          opacity: titleT,
          transform: `translateY(${((1 - titleT) * 18).toFixed(1)}px)`,
        }}
      >
        {(v.badge || scene.stepLabel) && (
          <div className="flex items-center gap-3">
            <span className="inline-block h-[3px] w-8 rounded-full bg-[#C68B59]" />
            <span className="font-mono-lab text-[19px] font-bold tracking-[0.14em] text-[#C68B59]">
              {v.badge || `SO SÁNH ${scene.stepLabel}`}
            </span>
          </div>
        )}

        <h1
          className="font-sans-lab m-0 text-[48px] leading-[1.16] font-extrabold tracking-[-0.02em]"
          style={{ color: ink }}
        >
          {v.headline || scene.title}
        </h1>
      </div>

      {/* 2 Clean Side-by-Side Compare Cards */}
      <div className="grid grid-cols-2 gap-5">
        <div
          className="flex flex-col justify-between rounded-3xl border-[3px] border-[#B84A39] p-6"
          style={{
            backgroundColor: leftCardBg,
            opacity: clamp(leftT * 1.2, 0, 1),
            transform: `translateY(${((1 - leftT) * 26).toFixed(1)}px)`,
            boxShadow: isDark ? 'none' : '0 8px 0 rgba(184, 74, 57, 0.14)',
            minHeight: 430,
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-lab text-[16px] font-bold text-[#B84A39]">TRÁNH</span>
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="16" fill="#B84A39" />
              <path d="M12 12L24 24M24 12L12 24" stroke="#FBF6EE" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </div>

          <div className="my-4 flex flex-col items-center text-center">
            <svg width="116" height="116" viewBox="0 0 120 120" fill="none">
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="#B84A39"
                fillOpacity="0.1"
                stroke="#B84A39"
                strokeWidth="4"
                strokeDasharray="8 6"
              />
              <path d="M40 40L80 80M80 40L40 80" stroke="#B84A39" strokeWidth="7" strokeLinecap="round" />
            </svg>
            <div className="font-sans-lab mt-4 text-[31px] font-extrabold text-[#B84A39]">
              {v.leftTitle || 'Cách cũ'}
            </div>
            <p
              className="font-sans-lab mt-2 mb-0 text-[20px] leading-snug font-medium"
              style={{ color: muted }}
            >
              {v.leftNote || 'Tốn công sức, kết quả thiếu ổn định'}
            </p>
          </div>
        </div>

        <div
          className="flex flex-col justify-between rounded-3xl border-[3px] border-[#6B8E5E] p-6"
          style={{
            backgroundColor: rightCardBg,
            opacity: clamp(rightT * 1.2, 0, 1),
            transform: `translateY(${((1 - rightT) * 26).toFixed(1)}px)`,
            boxShadow: isDark ? 'none' : '0 8px 0 rgba(107, 142, 94, 0.16)',
            minHeight: 430,
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-lab text-[16px] font-bold text-[#6B8E5E]">TỐI ƯU</span>
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="16" fill="#6B8E5E" />
              <path
                d="M10.5 18.5L15.6 23.6L25.8 13.4"
                stroke="#FBF6EE"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="my-4 flex flex-col items-center text-center">
            <svg width="116" height="116" viewBox="0 0 120 120" fill="none">
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="#6B8E5E"
                fillOpacity="0.14"
                stroke="#6B8E5E"
                strokeWidth="4"
              />
              <path
                d="M36 62L53 79L86 44"
                stroke="#6B8E5E"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="font-sans-lab mt-4 text-[31px] font-extrabold text-[#6B8E5E]">
              {v.rightTitle || 'Cách tối ưu'}
            </div>
            <p
              className="font-sans-lab mt-2 mb-0 text-[20px] leading-snug font-medium"
              style={{ color: isDark ? '#E8DFD1' : '#5C3A21' }}
            >
              {v.rightNote || 'Rõ ràng, ổn định và dễ áp dụng'}
            </p>
          </div>
        </div>
      </div>

      {/* Optional Scene-Owned Key Points (ONLY shown when user fills bullets for this scene) */}
      {extraPoints.length > 0 && (
        <div
          className="rounded-2xl border-2 p-4"
          style={{
            backgroundColor: boxBg,
            borderColor: isDark ? 'rgba(251, 246, 238, 0.2)' : '#2E1E16',
          }}
        >
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${extraPoints.length}, minmax(0, 1fr))` }}>
            {extraPoints.map((entry, idx) => {
              const colonIdx = entry.indexOf(':');
              const label = colonIdx > 0 ? entry.slice(0, colonIdx).trim() : `#0${idx + 1}`;
              const val = colonIdx > 0 ? entry.slice(colonIdx + 1).trim() : entry.trim();
              const itemT = spring01(clamp((progress - (0.32 + idx * 0.09)) / 0.24, 0, 1), 8, 11);
              return (
                <div
                  key={`cmp-pt-${idx}`}
                  className="flex flex-col items-center rounded-xl border px-3 py-3 text-center"
                  style={{
                    backgroundColor: subBoxBg,
                    borderColor: isDark ? 'rgba(251, 246, 238, 0.14)' : 'rgba(46, 30, 22, 0.2)',
                    opacity: clamp(itemT * 1.3, 0, 1),
                    transform: `translateY(${((1 - itemT) * 16).toFixed(1)}px)`,
                  }}
                >
                  <span className="font-mono-lab text-[14px] font-bold text-[#C68B59]">{label}</span>
                  <span className="font-sans-lab mt-1 text-[21px] font-bold" style={{ color: ink }}>
                    {val}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
