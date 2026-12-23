import type { CostComparison } from '../types';
import { clamp, easeOutCubic } from '../lib/easing';

interface CostBarChartProps {
  cost: CostComparison;
  progress: number;
}

export function CostBarChart({ cost, progress }: CostBarChartProps) {
  const eased = easeOutCubic(clamp(progress, 0, 1));
  const marketMid = Math.max(1, (cost.marketCostMinK + cost.marketCostMaxK) / 2);
  const maxRef = Math.max(marketMid * 1.18, cost.homeCostK * 1.25, 10);

  const homePct = clamp((cost.homeCostK / maxRef) * 100, 4, 100) * eased;
  const marketPct = clamp((marketMid / maxRef) * 100, 6, 100) * eased;

  const minSave = Math.max(0, Math.round((1 - cost.homeCostK / Math.max(1, cost.marketCostMinK)) * 100));
  const maxSave = Math.max(0, Math.round((1 - cost.homeCostK / Math.max(1, cost.marketCostMaxK)) * 100));
  const savingsText =
    cost.savingsBadge ||
    (maxSave > minSave
      ? `TIẾT KIỆM ~${minSave}–${maxSave}%`
      : minSave > 0
        ? `TIẾT KIỆM ~${minSave}%`
        : 'TỐI ƯU CHI PHÍ');

  const marketValueText =
    cost.marketCostMinK === cost.marketCostMaxK
      ? `~${cost.marketCostMinK}K`
      : `~${cost.marketCostMinK}K–${cost.marketCostMaxK}K`;

  return (
    <div className="rounded-2xl border-2 border-[#2E1E16] bg-[#FBF6EE] px-6 py-5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-lab text-[17px] font-bold tracking-[0.08em] text-[#5C3A21]">
          {cost.title} {cost.unitLabel}
        </span>
        <span className="font-mono-lab rounded-md bg-[#6B8E5E] px-3 py-1 text-[16px] font-bold text-[#FBF6EE]">
          {savingsText}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <span className="font-sans-lab text-[21px] font-bold text-[#2E1E16]">
              {cost.homeLabel}
            </span>
            <span className="font-mono-lab text-[24px] font-bold text-[#6B8E5E]">
              ~{cost.homeCostK}K
            </span>
          </div>
          <div className="h-[26px] w-full overflow-hidden rounded-lg bg-[#E8DFD1]">
            <div
              className="h-full rounded-lg bg-[#6B8E5E]"
              style={{ width: `${homePct.toFixed(1)}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <span className="font-sans-lab text-[21px] font-semibold text-[#6E5A4B]">
              {cost.marketLabel}
            </span>
            <span className="font-mono-lab text-[24px] font-bold text-[#5C3A21]">
              {marketValueText}
            </span>
          </div>
          <div className="h-[26px] w-full overflow-hidden rounded-lg bg-[#E8DFD1]">
            <div
              className="h-full rounded-lg bg-[#C68B59]"
              style={{ width: `${marketPct.toFixed(1)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
