import type { SceneRenderProps } from '../types';
import { getPhinSpec } from '../lib/specResolver';
import { clamp, easeInOutQuad, easeOutCubic, spring01 } from '../lib/easing';
import { PhinIllustration } from '../components/PhinIllustration';

export function DoseGrindScene({ episode, scene, progress }: SceneRenderProps) {
  const spec = getPhinSpec(episode);
  const powderFall = clamp(progress / 0.45, 0, 1);
  const powderLevel = easeOutCubic(clamp(progress / 0.45, 0, 1)) * 0.65;
  const pressDepth = easeInOutQuad(clamp((progress - 0.5) / 0.32, 0, 1));
  const grindPanelT = easeOutCubic(clamp((progress - 0.16) / 0.26, 0, 1));
  const highlightScale = 0.96 + 0.04 * spring01(clamp((progress - 0.3) / 0.3, 0, 1), 8, 10);

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* Scene Title */}
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono-lab text-[18px] font-bold tracking-[0.08em] text-[#C68B59]">
            CON SỐ #01 • ĐỊNH LƯỢNG &amp; CỠ XAY
          </span>
          <h2 className="font-sans-lab m-0 mt-1 text-[44px] leading-tight font-extrabold text-[#2E1E16]">
            {spec.coffeeDoseG}g bột xay vừa thô
          </h2>
        </div>
        <div className="font-mono-lab rounded-2xl border-2 border-[#2E1E16] bg-[#2E1E16] px-5 py-2.5 text-[34px] font-bold text-[#FBF6EE]">
          {spec.coffeeDoseG}g
        </div>
      </div>

      {/* Center Phin Cross-Section */}
      <div className="flex flex-col items-center justify-center">
        <PhinIllustration
          coffeePowderLevel={powderLevel}
          powderFallProgress={powderFall}
          pressDepth={pressDepth}
          doseBadge={`${spec.coffeeDoseG}g`}
          imageAsset={scene.imageAsset}
          width={520}
          height={520}
        />
        <div
          className="font-sans-lab -mt-2 rounded-full border-2 border-[#5C3A21] bg-[#F4ECE0] px-5 py-1.5 text-[20px] font-bold text-[#5C3A21]"
          style={{ opacity: easeOutCubic(clamp((progress - 0.52) / 0.2, 0, 1)) }}
        >
          Lắc phẳng mặt bột • Đặt nắp gài nhẹ tay (không nén chặt)
        </div>
      </div>

      {/* Bottom 3-Swatch Grind Comparison */}
      <div
        className="grid grid-cols-3 gap-4"
        style={{
          opacity: grindPanelT,
          transform: `translateY(${((1 - grindPanelT) * 20).toFixed(1)}px)`,
        }}
      >
        {/* Too Fine */}
        <div className="flex flex-col items-center rounded-2xl border-2 border-[#B84A39]/50 bg-[#FBF6EE] px-4 py-4">
          <div className="flex w-full items-center justify-between">
            <span className="font-sans-lab text-[20px] font-bold text-[#B84A39]">Quá mịn</span>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="11" fill="#B84A39" />
              <path d="M8.5 8.5L15.5 15.5M15.5 8.5L8.5 15.5" stroke="#FBF6EE" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>
          <svg width="110" height="62" viewBox="0 0 110 62" fill="none" className="my-2">
            <rect x="2" y="2" width="106" height="58" rx="10" fill="#F4ECE0" stroke="#2E1E16" strokeWidth="2" />
            {Array.from({ length: 28 }).map((_, i) => (
              <circle
                key={`fine-${i}`}
                cx={14 + (i % 7) * 13}
                cy={12 + Math.floor(i / 7) * 12}
                r="1.8"
                fill="#5C3A21"
              />
            ))}
          </svg>
          <span className="font-sans-lab text-center text-[16px] font-medium text-[#6E5A4B]">
            Dễ nghẹt phin, đắng chát
          </span>
        </div>

        {/* Medium-Coarse (Recommended) */}
        <div
          className="flex flex-col items-center rounded-2xl border-[3px] border-[#6B8E5E] bg-[#F4ECE0] px-4 py-4"
          style={{
            transform: `scale(${highlightScale.toFixed(3)})`,
            boxShadow: '0 6px 0 rgba(107, 142, 94, 0.2)',
          }}
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-sans-lab text-[21px] font-extrabold text-[#2E1E16]">Vừa thô</span>
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
              <circle cx="13" cy="13" r="12" fill="#6B8E5E" />
              <path d="M7.5 13.5L11.2 17.2L18.8 9.6" stroke="#FBF6EE" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <svg width="110" height="62" viewBox="0 0 110 62" fill="none" className="my-2">
            <rect x="2" y="2" width="106" height="58" rx="10" fill="#FBF6EE" stroke="#6B8E5E" strokeWidth="2.5" />
            {[
              [18, 18], [38, 16], [58, 20], [78, 15], [94, 22],
              [26, 36], [48, 34], [68, 38], [88, 36],
              [18, 48], [40, 48], [62, 49], [84, 48],
            ].map(([cx, cy], i) => (
              <circle key={`med-${i}`} cx={cx} cy={cy} r="3.6" fill="#5C3A21" />
            ))}
          </svg>
          <span className="font-sans-lab text-center text-[16px] font-bold text-[#6B8E5E]">
            Như đường cát lớn
          </span>
        </div>

        {/* Too Coarse */}
        <div className="flex flex-col items-center rounded-2xl border-2 border-[#B84A39]/50 bg-[#FBF6EE] px-4 py-4">
          <div className="flex w-full items-center justify-between">
            <span className="font-sans-lab text-[20px] font-bold text-[#B84A39]">Quá thô</span>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="11" fill="#B84A39" />
              <path d="M8.5 8.5L15.5 15.5M15.5 8.5L8.5 15.5" stroke="#FBF6EE" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>
          <svg width="110" height="62" viewBox="0 0 110 62" fill="none" className="my-2">
            <rect x="2" y="2" width="106" height="58" rx="10" fill="#F4ECE0" stroke="#2E1E16" strokeWidth="2" />
            <rect x="14" y="12" width="16" height="12" rx="3" fill="#5C3A21" />
            <rect x="44" y="16" width="18" height="14" rx="3" fill="#5C3A21" />
            <rect x="76" y="13" width="16" height="13" rx="3" fill="#5C3A21" />
            <rect x="26" y="34" width="18" height="14" rx="3" fill="#5C3A21" />
            <rect x="64" y="36" width="20" height="13" rx="3" fill="#5C3A21" />
          </svg>
          <span className="font-sans-lab text-center text-[16px] font-medium text-[#6E5A4B]">
            Chảy tuột nhanh, vị nhạt
          </span>
        </div>
      </div>
    </div>
  );
}
