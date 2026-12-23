import type { SceneRenderProps } from '../types';
import { getPhinSpec } from '../lib/specResolver';
import { clamp, easeOutCubic, spring01 } from '../lib/easing';

export function HookScene({ episode, progress }: SceneRenderProps) {
  const spec = getPhinSpec(episode);
  const titleT = easeOutCubic(clamp(progress / 0.18, 0, 1));
  const leftCardT = spring01(clamp((progress - 0.1) / 0.3, 0, 1), 8, 10);
  const rightCardT = spring01(clamp((progress - 0.22) / 0.3, 0, 1), 8, 10);
  const badgeScale = 0.85 + 0.15 * spring01(clamp((progress - 0.05) / 0.28, 0, 1), 7, 11);

  const previewNumbers = [
    { idx: '01', value: `${spec.coffeeDoseG}g`, label: 'Bột vừa thô' },
    { idx: '02', value: `~${spec.waterTempTargetC}°C`, label: 'Nhiệt nước' },
    { idx: '03', value: `${spec.bloomWaterMl}ml / ${spec.bloomSec}s`, label: 'Ủ nở trước' },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between py-2">
      {/* Top Hook Banner */}
      <div
        className="flex flex-col gap-3"
        style={{
          opacity: titleT,
          transform: `translateY(${((1 - titleT) * 20).toFixed(1)}px)`,
        }}
      >
        <div className="flex items-center gap-3">
          <span
            className="font-mono-lab inline-flex items-center rounded-xl border-2 border-[#2E1E16] bg-[#C68B59] px-4 py-1.5 text-[22px] font-bold text-[#2E1E16]"
            style={{ transform: `scale(${badgeScale.toFixed(3)})` }}
          >
            ~{spec.homeCostK}K vs ~40K
          </span>
          <span className="font-mono-lab rounded-xl border-2 border-[#2E1E16]/25 bg-[#F4ECE0] px-3.5 py-1.5 text-[18px] font-bold text-[#5C3A21]">
            {episode.labCode} • PHIN SỮA ĐÁ
          </span>
        </div>

        <h1 className="font-sans-lab m-0 text-[52px] leading-[1.16] font-extrabold tracking-[-0.02em] text-[#2E1E16]">
          Tự pha phin hay bị{' '}
          <span className="text-[#B84A39]">đắng khét</span> hay{' '}
          <span className="text-[#6E5A4B]">nhạt</span>?
        </h1>
      </div>

      {/* Side-by-side Cup Comparison */}
      <div className="grid grid-cols-2 gap-5">
        {/* Left: Failed cup */}
        <div
          className="flex flex-col items-center rounded-3xl border-[3px] border-[#B84A39] bg-[#F4ECE0] px-5 py-6"
          style={{
            opacity: clamp(leftCardT * 1.2, 0, 1),
            transform: `translateY(${((1 - leftCardT) * 28).toFixed(1)}px)`,
            boxShadow: '0 8px 0 rgba(184, 74, 57, 0.14)',
          }}
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-mono-lab text-[16px] font-bold text-[#B84A39]">CASE A</span>
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="16" fill="#B84A39" />
              <path d="M12 12L24 24M24 12L12 24" stroke="#FBF6EE" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </div>

          <svg width="240" height="270" viewBox="0 0 240 270" fill="none" className="my-3">
            {/* Harsh heat wavy lines */}
            <path d="M88 32 Q80 20 88 10" stroke="#B84A39" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M120 28 Q112 16 120 6" stroke="#B84A39" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M152 32 Q144 20 152 10" stroke="#B84A39" strokeWidth="3.5" strokeLinecap="round" />
            {/* Glass body */}
            <path d="M52 58 H188 L172 240 H68 L52 58 Z" fill="#FBF6EE" stroke="#2E1E16" strokeWidth="4.5" strokeLinejoin="round" />
            {/* Unbalanced split liquid (burnt dark & watery pale) */}
            <path d="M62 146 H178 L170 236 H70 L62 146 Z" fill="#8C7A6B" fillOpacity="0.45" />
            <path d="M66 196 H174 L170 236 H70 L66 196 Z" fill="#2E1E16" fillOpacity="0.88" />
            {/* Harsh diagonal warning slash */}
            <line x1="76" y1="168" x2="164" y2="218" stroke="#B84A39" strokeWidth="4" strokeDasharray="6 6" />
          </svg>

          <div className="font-sans-lab text-[30px] font-extrabold text-[#B84A39]">
            Đắng / Nhạt
          </div>
          <div className="font-sans-lab mt-1 text-center text-[19px] font-medium text-[#6E5A4B]">
            Nước quá sôi, không ủ nở, đổ sai cỡ hạt
          </div>
        </div>

        {/* Right: Perfect balanced cup */}
        <div
          className="flex flex-col items-center rounded-3xl border-[3px] border-[#6B8E5E] bg-[#FBF6EE] px-5 py-6"
          style={{
            opacity: clamp(rightCardT * 1.2, 0, 1),
            transform: `translateY(${((1 - rightCardT) * 28).toFixed(1)}px)`,
            boxShadow: '0 8px 0 rgba(107, 142, 94, 0.18)',
          }}
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-mono-lab text-[16px] font-bold text-[#6B8E5E]">CASE B</span>
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="16" fill="#6B8E5E" />
              <path d="M10.5 18.5L15.6 23.6L25.8 13.4" stroke="#FBF6EE" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <svg width="240" height="270" viewBox="0 0 240 270" fill="none" className="my-3">
            {/* Gentle aroma curves */}
            <path d="M96 34 C90 22 102 16 96 6" stroke="#C68B59" strokeWidth="3" strokeLinecap="round" />
            <path d="M124 30 C118 18 130 12 124 2" stroke="#C68B59" strokeWidth="3" strokeLinecap="round" />
            <path d="M150 36 C144 24 156 18 150 8" stroke="#C68B59" strokeWidth="3" strokeLinecap="round" />
            {/* Glass body */}
            <path d="M52 58 H188 L172 240 H68 L52 58 Z" fill="#FBF6EE" stroke="#2E1E16" strokeWidth="4.5" strokeLinejoin="round" />
            {/* Condensed milk bottom */}
            <path d="M66 196 H174 L170 236 H70 L66 196 Z" fill="#EAD6B2" />
            {/* Rich coffee middle */}
            <path d="M58 106 H182 L174 196 H66 L58 106 Z" fill="#5C3A21" />
            {/* Golden crema top */}
            <rect x="59" y="102" width="122" height="10" rx="4" fill="#C68B59" />
            {/* Translucent ice cubes */}
            <rect x="78" y="114" width="38" height="34" rx="7" transform="rotate(-10 78 114)" fill="#FBF6EE" fillOpacity="0.48" stroke="#2E1E16" strokeWidth="2.5" />
            <rect x="122" y="122" width="38" height="34" rx="7" transform="rotate(8 122 122)" fill="#FBF6EE" fillOpacity="0.48" stroke="#2E1E16" strokeWidth="2.5" />
          </svg>

          <div className="font-sans-lab text-[30px] font-extrabold text-[#6B8E5E]">
            Tròn vị
          </div>
          <div className="font-sans-lab mt-1 text-center text-[19px] font-medium text-[#5C3A21]">
            Đậm sánh, thơm béo, cân bằng hậu ngọt
          </div>
        </div>
      </div>

      {/* Bottom 3-Number Preview Strip */}
      <div className="rounded-2xl border-2 border-[#2E1E16] bg-[#F4ECE0] p-4">
        <div className="font-mono-lab mb-3 text-center text-[17px] font-bold tracking-[0.1em] text-[#5C3A21]">
          KHÁC BIỆT NẰM Ở 3 CON SỐ NÀY
        </div>
        <div className="grid grid-cols-3 gap-3">
          {previewNumbers.map((item, idx) => {
            const itemT = spring01(clamp((progress - (0.32 + idx * 0.09)) / 0.24, 0, 1), 8, 11);
            return (
              <div
                key={item.idx}
                className="flex flex-col items-center rounded-xl border-2 border-[#2E1E16]/25 bg-[#FBF6EE] px-3 py-3"
                style={{
                  opacity: clamp(itemT * 1.3, 0, 1),
                  transform: `translateY(${((1 - itemT) * 18).toFixed(1)}px)`,
                }}
              >
                <span className="font-mono-lab text-[14px] font-bold text-[#C68B59]">
                  #{item.idx}
                </span>
                <span className="font-mono-lab mt-0.5 text-[24px] font-bold text-[#2E1E16]">
                  {item.value}
                </span>
                <span className="font-sans-lab mt-0.5 text-[16px] font-semibold text-[#6E5A4B]">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
