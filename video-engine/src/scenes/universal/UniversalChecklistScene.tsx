import type { SceneRenderProps } from '../../types';
import { clamp, easeOutCubic, spring01 } from '../../lib/easing';

/**
 * Clean Editorial Checklist / Structured Table template — animates 2-5 numbered rows sequentially.
 * Supports optional "Label : Value" split per row (e.g. "Bột cà phê : 25g" or "Bước 1 : Đun nước").
 */
export function UniversalChecklistScene({ episode, scene, progress }: SceneRenderProps) {
  const v = scene.visual ?? {};
  const isDark = episode.theme === 'dark-studio';

  const rawRows =
    v.bullets && v.bullets.length > 0
      ? v.bullets
      : [scene.displayText || scene.title];

  const rows = rawRows.slice(0, 5).map((entry) => {
    const colonIdx = entry.indexOf(':');
    if (colonIdx > 0 && colonIdx < entry.length - 1) {
      return {
        left: entry.slice(0, colonIdx).trim(),
        right: entry.slice(colonIdx + 1).trim(),
      };
    }
    return { left: entry.trim(), right: '' };
  });

  const ink = isDark ? '#FBF6EE' : '#2E1E16';
  const cardBg = isDark ? '#24201C' : '#F4ECE0';
  const rowBg = isDark ? '#1B1815' : '#FBF6EE';
  const borderColor = isDark ? 'rgba(251, 246, 238, 0.16)' : 'rgba(46, 30, 22, 0.18)';

  return (
    <div className="flex h-full w-full flex-col justify-center gap-6 py-4">
      {/* Clean Header */}
      <div>
        {(v.badge || scene.stepLabel) && (
          <span className="font-mono-lab text-[18px] font-bold tracking-[0.14em] text-[#C68B59]">
            {v.badge || scene.stepLabel}
          </span>
        )}
        <h2
          className="font-sans-lab m-0 mt-1.5 text-[48px] leading-[1.16] font-extrabold tracking-[-0.02em]"
          style={{ color: ink }}
        >
          {v.headline || scene.title}
        </h2>
      </div>

      {/* Crisp Structured Table Card */}
      <div
        className="flex flex-col gap-3 rounded-3xl border-2 p-5"
        style={{
          backgroundColor: cardBg,
          borderColor: isDark ? 'rgba(251, 246, 238, 0.22)' : '#2E1E16',
          boxShadow: isDark ? 'none' : '0 10px 0 rgba(46, 30, 22, 0.08)',
        }}
      >
        {rows.map((row, idx) => {
          const delay = 0.08 + idx * 0.11;
          const rowT = spring01(clamp((progress - delay) / 0.24, 0, 1), 8, 10);
          return (
            <div
              key={`row-${idx}`}
              className="flex items-center justify-between gap-4 rounded-2xl border px-5 py-4"
              style={{
                backgroundColor: rowBg,
                borderColor,
                opacity: clamp(rowT * 1.25, 0, 1),
                transform: `translateX(${((1 - rowT) * 24).toFixed(1)}px)`,
              }}
            >
              <div className="flex min-w-0 items-center gap-4">
                <span className="font-mono-lab flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C68B59] text-[19px] font-bold text-[#2E1E16]">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span
                  className="font-sans-lab text-[26px] leading-snug font-bold"
                  style={{ color: ink }}
                >
                  {row.left}
                </span>
              </div>

              {row.right && (
                <span
                  className="font-mono-lab shrink-0 rounded-lg px-3.5 py-1.5 text-[23px] font-bold"
                  style={{
                    backgroundColor: isDark ? '#2E2822' : '#F4ECE0',
                    color: '#C68B59',
                  }}
                >
                  {row.right}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Optional bottom summary pill */}
      {v.highlightValue && (
        <div
          className="flex items-center justify-between rounded-2xl border-2 border-[#6B8E5E] px-6 py-4"
          style={{
            backgroundColor: isDark ? '#1F261D' : '#EEF4EB',
            opacity: easeOutCubic(clamp((progress - 0.5) / 0.25, 0, 1)),
          }}
        >
          <span className="font-sans-lab text-[22px] font-bold text-[#6B8E5E]">
            {v.highlightUnit || 'Điểm mấu chốt'}
          </span>
          <span className="font-mono-lab text-[28px] font-bold text-[#6B8E5E]">
            {v.highlightValue}
          </span>
        </div>
      )}
    </div>
  );
}
