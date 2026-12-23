import type { SceneRenderProps } from '../types';
import { getPhinSpec } from '../lib/specResolver';
import { clamp, easeOutCubic } from '../lib/easing';
import { PhinIllustration } from '../components/PhinIllustration';

export function ExtractionScene({ episode, scene, localSec, progress }: SceneRenderProps) {
  const spec = getPhinSpec(episode);
  const extractFill = easeOutCubic(clamp(progress / 0.72, 0, 1));
  const currentYieldMl = Math.round(extractFill * spec.yieldMl);
  const waterRemaining = 0.85 * (1 - extractFill * 0.82);

  // Rhythmic dripping (~1.4 drops per second) while extracting
  const isDripping = progress < 0.76;
  const dripPhase = (localSec * 1.45) % 1;

  // Ice cubes drop in cleanly during final half of scene
  const iceProgress = clamp((progress - 0.5) / 0.3, 0, 1);

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono-lab text-[18px] font-bold tracking-[0.08em] text-[#C68B59]">
            CHIẾT XUẤT &amp; HOÀN THIỆN
          </span>
          <h2 className="font-sans-lab m-0 mt-1 text-[44px] leading-tight font-extrabold text-[#2E1E16]">
            Nhỏ giọt ~{spec.extractMinMin}–{spec.extractMaxMin} phút → ~{spec.yieldMl}ml
          </h2>
        </div>
      </div>

      {/* Main Extraction SVG */}
      <div className="flex items-center justify-center">
        <PhinIllustration
          coffeePowderLevel={0.65}
          pressDepth={1}
          waterLevel={waterRemaining}
          isDripping={isDripping}
          dripPhase={dripPhase}
          condensedMilkLevel={0.95}
          coffeeLiquidLevel={0.08 + extractFill * 0.84}
          iceProgress={iceProgress}
          yieldBadge={`~${currentYieldMl}ml`}
          milkBadge={`${spec.condensedMilkG}g sữa`}
          imageAsset={scene.imageAsset}
          width={540}
          height={540}
        />
      </div>

      {/* Extraction Timeline & Finish Formula */}
      <div className="flex flex-col gap-3.5 rounded-2xl border-2 border-[#2E1E16] bg-[#F4ECE0] px-6 py-4">
        <div className="flex items-center justify-between">
          <span className="font-mono-lab text-[17px] font-bold tracking-[0.06em] text-[#5C3A21]">
            NHỊP CHIẾT XUẤT LÝ TƯỞNG: 1–2 GIỌT / GIÂY
          </span>
          <span className="font-mono-lab rounded-md bg-[#6B8E5E] px-3 py-1 text-[17px] font-bold text-[#FBF6EE]">
            {spec.extractMinMin}–{spec.extractMaxMin} PHÚT
          </span>
        </div>

        {/* Horizontal Progress Scale */}
        <div className="relative h-5 w-full overflow-hidden rounded-full bg-[#E8DFD1]">
          <div
            className="h-full rounded-full bg-[#5C3A21]"
            style={{ width: `${(extractFill * 100).toFixed(1)}%` }}
          />
          <div
            className="absolute top-0 bottom-0 border-l-2 border-dashed border-[#6B8E5E]"
            style={{ left: '78%' }}
          />
        </div>

        <div className="grid grid-cols-3 gap-3 pt-1">
          <div className="rounded-xl border border-[#2E1E16]/20 bg-[#FBF6EE] px-3 py-2 text-center">
            <div className="font-mono-lab text-[22px] font-bold text-[#5C3A21]">
              ~{spec.yieldMl}ml
            </div>
            <div className="font-sans-lab text-[15px] font-semibold text-[#6E5A4B]">
              Cà phê cốt đậm
            </div>
          </div>
          <div className="rounded-xl border border-[#2E1E16]/20 bg-[#FBF6EE] px-3 py-2 text-center">
            <div className="font-mono-lab text-[22px] font-bold text-[#C68B59]">
              +{spec.condensedMilkG}g
            </div>
            <div className="font-sans-lab text-[15px] font-semibold text-[#6E5A4B]">
              Sữa đặc (tùy gu)
            </div>
          </div>
          <div className="rounded-xl border border-[#2E1E16]/20 bg-[#FBF6EE] px-3 py-2 text-center">
            <div className="font-mono-lab text-[22px] font-bold text-[#6B8E5E]">
              + ĐÁ VIÊN
            </div>
            <div className="font-sans-lab text-[15px] font-semibold text-[#6E5A4B]">
              Khuấy đều, tròn vị
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
