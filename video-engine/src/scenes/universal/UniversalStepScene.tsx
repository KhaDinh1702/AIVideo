import type { SceneRenderProps } from '../../types';
import { clamp, easeOutCubic, spring01 } from '../../lib/easing';

/**
 * Universal Step Card scene — highlights a single ingredient dose / technique step,
 * optionally showcasing an uploaded real photo alongside animated Lab Spec notes.
 */
export function UniversalStepScene({ scene, progress }: SceneRenderProps) {
  const v = scene.visual ?? {};
  const cardT = spring01(clamp(progress / 0.28, 0, 1), 8, 10);
  const bullets =
    v.bullets && v.bullets.length > 0
      ? v.bullets
      : [scene.displayText];

  return (
    <div className="flex h-full w-full flex-col justify-between py-2">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <span className="font-mono-lab text-[18px] font-bold tracking-[0.08em] text-[#C68B59]">
            {scene.stepLabel}
          </span>
          <h2 className="font-sans-lab m-0 mt-1 text-[44px] leading-tight font-extrabold text-[#2E1E16]">
            {v.headline || scene.title}
          </h2>
        </div>

        {v.highlightValue && (
          <div
            className="font-mono-lab shrink-0 rounded-2xl border-2 border-[#2E1E16] bg-[#2E1E16] px-5 py-3 text-[34px] font-bold text-[#FBF6EE]"
            style={{ transform: `scale(${(0.88 + 0.12 * cardT).toFixed(3)})` }}
          >
            {v.highlightValue}
            {v.highlightUnit ? <span className="ml-1 text-[22px] text-[#C68B59]">{v.highlightUnit}</span> : null}
          </div>
        )}
      </div>

      {/* Visual Centerpiece: Uploaded Image OR Technical Measurement Card */}
      {scene.imageAsset ? (
        <div
          className="flex h-[510px] w-full items-center justify-center overflow-hidden rounded-3xl border-[3px] border-[#2E1E16] bg-[#F4ECE0] p-5"
          style={{
            opacity: clamp(cardT * 1.2, 0, 1),
            transform: `translateY(${((1 - cardT) * 20).toFixed(1)}px)`,
            boxShadow: '0 10px 0 rgba(46, 30, 22, 0.12)',
          }}
        >
          <img
            src={scene.imageAsset}
            alt={scene.title}
            className="max-h-full max-w-full rounded-2xl object-contain"
          />
        </div>
      ) : (
        <div
          className="flex flex-col items-center justify-center rounded-3xl border-[3px] border-[#2E1E16] bg-[#F4ECE0] px-8 py-12 text-center"
          style={{
            opacity: clamp(cardT * 1.2, 0, 1),
            transform: `translateY(${((1 - cardT) * 20).toFixed(1)}px)`,
            boxShadow: '0 10px 0 rgba(46, 30, 22, 0.12)',
          }}
        >
          <span className="font-mono-lab rounded-full border-2 border-[#5C3A21] bg-[#FBF6EE] px-4 py-1 text-[17px] font-bold text-[#5C3A21]">
            {v.badge || 'THÔNG SỐ CHUẨN'}
          </span>
          <div className="font-mono-lab mt-5 text-[92px] leading-none font-bold tracking-tight text-[#2E1E16]">
            {v.highlightValue || scene.stepLabel}
            {v.highlightUnit ? <span className="text-[48px] text-[#C68B59]">{v.highlightUnit}</span> : null}
          </div>
          <div className="mt-6 h-3 w-full max-w-[540px] overflow-hidden rounded-full bg-[#E8DFD1]">
            <div
              className="h-full rounded-full bg-[#6B8E5E]"
              style={{ width: `${(easeOutCubic(clamp(progress / 0.65, 0, 1)) * 100).toFixed(1)}%` }}
            />
          </div>
        </div>
      )}

      {/* Checklist / Notes */}
      <div className="flex flex-col gap-3">
        {bullets.slice(0, 3).map((text, idx) => {
          const itemT = easeOutCubic(clamp((progress - (0.18 + idx * 0.12)) / 0.25, 0, 1));
          return (
            <div
              key={`bullet-${idx}`}
              className="flex items-center gap-4 rounded-2xl border-2 border-[#2E1E16]/20 bg-[#FBF6EE] px-5 py-4"
              style={{
                opacity: itemT,
                transform: `translateY(${((1 - itemT) * 14).toFixed(1)}px)`,
              }}
            >
              <svg width="28" height="28" viewBox="0 0 26 26" fill="none" className="shrink-0">
                <circle cx="13" cy="13" r="12" fill="#6B8E5E" />
                <path d="M7.5 13.5L11.2 17.2L18.8 9.6" stroke="#FBF6EE" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="font-sans-lab text-[23px] leading-snug font-bold text-[#2E1E16]">
                {text}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
