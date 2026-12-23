import type { CostComparison, SpecItem, SummaryCardConfig } from '../types';
import { ACCENT_HEX } from '../lib/specResolver';
import { clamp, easeOutCubic, spring01 } from '../lib/easing';
import { CostBarChart } from './CostBarChart';

interface SummarySpecCardProps {
  labCode: string;
  channel: string;
  title: string;
  specItems: SpecItem[];
  costCompare: CostComparison;
  cardConfig?: SummaryCardConfig;
  progress: number;
}

export function SummarySpecCard({
  labCode,
  channel,
  title,
  specItems,
  costCompare,
  cardConfig,
  progress,
}: SummarySpecCardProps) {
  const badgeScale = 0.85 + 0.15 * spring01(clamp((progress - 0.35) / 0.35, 0, 1), 7, 10);
  const visibleItems = specItems.filter((item) => item.label.trim() || item.value.trim()).slice(0, 6);

  const eyebrow = cardConfig?.eyebrow ?? `${labCode} • TÓM TẮT`;
  const cardTitle = cardConfig?.cardTitle || title;
  const badgeText = cardConfig?.badgeText ?? 'LƯU LẠI';
  const footerText = cardConfig?.footerText ?? 'Lưu lại để xem lại khi cần';
  const footerBrand = cardConfig?.footerBrand ?? channel;
  const showCostChart = cardConfig?.showCostChart ?? true;

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Customizable Summary Card */}
      <div
        className="rounded-3xl border-[3px] border-[#2E1E16] bg-[#F4ECE0] p-6"
        style={{ boxShadow: '0 10px 0 rgba(46, 30, 22, 0.12)' }}
      >
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#2E1E16]/15 pb-4">
          <div className="min-w-0">
            {eyebrow && (
              <div className="font-mono-lab text-[16px] font-bold tracking-[0.1em] text-[#6E5A4B]">
                {eyebrow}
              </div>
            )}
            <h2 className="font-sans-lab m-0 mt-1 truncate text-[34px] font-extrabold text-[#2E1E16]">
              {cardTitle}
            </h2>
          </div>

          {badgeText && (
            <div
              className="flex shrink-0 items-center gap-2 rounded-xl border-2 border-[#2E1E16] bg-[#2E1E16] px-4 py-2.5 text-[#FBF6EE]"
              style={{ transform: `scale(${badgeScale.toFixed(3)})` }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M6 4H18V20L12 15.5L6 20V4Z"
                  fill="#C68B59"
                  stroke="#FBF6EE"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="font-mono-lab text-[16px] font-bold tracking-[0.04em]">
                {badgeText}
              </span>
            </div>
          )}
        </div>

        {/* Dynamic Key Points / Metrics Grid */}
        {visibleItems.length > 0 && (
          <div className="mt-5 grid grid-cols-2 gap-3.5">
            {visibleItems.map((item, idx) => {
              const tileT = easeOutCubic(clamp((progress - idx * 0.05) / 0.24, 0, 1));
              const accentHex = ACCENT_HEX[item.accent] || '#5C3A21';
              return (
                <div
                  key={`${item.label}-${idx}`}
                  className="flex flex-col justify-between rounded-2xl border-2 border-[#2E1E16]/20 bg-[#FBF6EE] px-4 py-3.5"
                  style={{
                    opacity: tileT,
                    transform: `translateY(${((1 - tileT) * 16).toFixed(1)}px)`,
                  }}
                >
                  {item.label && (
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: accentHex }}
                      />
                      <span className="font-mono-lab truncate text-[15px] font-bold tracking-[0.06em] text-[#6E5A4B]">
                        {item.label}
                      </span>
                    </div>
                  )}
                  <div className="font-mono-lab mt-1.5 text-[30px] leading-tight font-bold text-[#2E1E16]">
                    {item.value}
                  </div>
                  {item.note && (
                    <div className="font-sans-lab mt-0.5 text-[17px] font-medium text-[#6E5A4B]">
                      {item.note}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Optional Cost Comparison Chart (toggleable on/off per episode) */}
      {showCostChart && (
        <CostBarChart
          cost={costCompare}
          progress={clamp((progress - 0.2) / 0.5, 0, 1)}
        />
      )}

      {/* Optional Footer Note */}
      {(footerText || footerBrand) && (
        <div className="flex items-center justify-between rounded-xl border-2 border-dashed border-[#5C3A21]/45 bg-[#F4ECE0]/85 px-5 py-3">
          <span className="font-sans-lab text-[20px] font-bold text-[#5C3A21]">
            {footerText}
          </span>
          <span className="font-mono-lab text-[16px] font-bold text-[#2E1E16]">
            {footerBrand}
          </span>
        </div>
      )}
    </div>
  );
}
