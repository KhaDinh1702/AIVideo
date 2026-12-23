import type { SceneRenderProps } from '../types';
import { getPhinSpec } from '../lib/specResolver';
import { clamp, easeInOutQuad, easeOutCubic } from '../lib/easing';
import { PhinIllustration } from '../components/PhinIllustration';

export function BloomScene({ episode, scene, progress }: SceneRenderProps) {
  const spec = getPhinSpec(episode);
  // Two-stage choreography:
  // Stage 1 (0..0.64): Pour 25ml (0..0.2), bloom swell & 00s->30s timer (0.16..0.64)
  // Stage 2 (0.64..1.0): Pour +70ml (0.66..0.94), fill water chamber
  const isStageTwo = progress >= 0.64;

  const pour1 =
    progress < 0.22
      ? easeOutCubic(clamp(progress / 0.1, 0, 1)) * (1 - clamp((progress - 0.16) / 0.06, 0, 1))
      : 0;
  const pour2 =
    progress >= 0.65
      ? easeOutCubic(clamp((progress - 0.65) / 0.08, 0, 1)) *
        (1 - clamp((progress - 0.88) / 0.08, 0, 1))
      : 0;

  const waterStage1 = easeOutCubic(clamp(progress / 0.2, 0, 1)) * 0.34;
  const waterStage2 = easeInOutQuad(clamp((progress - 0.66) / 0.26, 0, 1)) * 0.56;
  const waterLevel = waterStage1 + waterStage2;

  const bloomTimerProgress = clamp((progress - 0.16) / 0.46, 0, 1);
  const bloomSeconds = Math.round(bloomTimerProgress * spec.bloomSec);
  const bloomBubbles =
    progress < 0.65
      ? easeOutCubic(clamp((progress - 0.12) / 0.22, 0, 1))
      : 1 - clamp((progress - 0.65) / 0.18, 0, 1) * 0.7;

  // Circular timer geometry
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - bloomTimerProgress);

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono-lab text-[18px] font-bold tracking-[0.08em] text-[#C68B59]">
            CON SỐ #03 • Ủ NỞ (BLOOM) 2 NHỊP
          </span>
          <h2 className="font-sans-lab m-0 mt-1 text-[44px] leading-tight font-extrabold text-[#2E1E16]">
            Ủ {spec.bloomWaterMl}ml trong {spec.bloomSec}s → rót +{spec.mainWaterMl}ml
          </h2>
        </div>
      </div>

      {/* Main Illustration + Circular Stopwatch */}
      <div className="relative flex items-center justify-between gap-2">
        <div className="-ml-4 shrink-0">
          <PhinIllustration
            coffeePowderLevel={0.62}
            pressDepth={1}
            pourStream={Math.max(pour1, pour2)}
            waterLevel={waterLevel}
            bloomBubbles={bloomBubbles}
            doseBadge={isStageTwo ? `+${spec.mainWaterMl}ml` : `${spec.bloomWaterMl}ml`}
            imageAsset={scene.imageAsset}
            width={560}
            height={540}
          />
        </div>

        {/* Right Side: Circular Bloom Stopwatch & Gas Release Card */}
        <div className="flex w-[320px] shrink-0 flex-col items-center gap-4 rounded-3xl border-2 border-[#2E1E16] bg-[#F4ECE0] px-5 py-6">
          <span className="font-mono-lab text-[16px] font-bold tracking-[0.08em] text-[#5C3A21]">
            ĐỒNG HỒ Ủ NỞ
          </span>

          <div className="relative flex items-center justify-center">
            <svg width="160" height="160" viewBox="0 0 160 160" fill="none">
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke="#E8DFD1"
                strokeWidth="12"
              />
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke={isStageTwo ? '#6B8E5E' : '#C68B59'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 80 80)"
              />
              {[0, 90, 180, 270].map((deg) => (
                <line
                  key={`clk-${deg}`}
                  x1="80"
                  y1="10"
                  x2="80"
                  y2="16"
                  stroke="#2E1E16"
                  strokeWidth="2.5"
                  transform={`rotate(${deg} 80 80)`}
                />
              ))}
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="font-mono-lab text-[42px] leading-none font-bold text-[#2E1E16]">
                {String(bloomSeconds).padStart(2, '0')}s
              </span>
              <span className="font-mono-lab mt-1 text-[14px] font-bold text-[#6E5A4B]">
                / {spec.bloomSec}s
              </span>
            </div>
          </div>

          <p className="font-sans-lab m-0 text-center text-[18px] leading-snug font-semibold text-[#5C3A21]">
            {isStageTwo
              ? 'Bột đã ngậm nước đều, sẵn sàng chiết xuất đậm!'
              : 'Bọt khí thoát ra giúp nước thấm đều toàn bộ bột'}
          </p>
        </div>
      </div>

      {/* Two-Stage Step Indicators */}
      <div className="grid grid-cols-2 gap-4">
        <div
          className="rounded-2xl border-[3px] px-5 py-4"
          style={{
            backgroundColor: !isStageTwo ? '#F4ECE0' : '#FBF6EE',
            borderColor: !isStageTwo ? '#C68B59' : '#6B8E5E',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-lab text-[16px] font-bold text-[#5C3A21]">NHỊP 01 • Ủ NỞ</span>
            <span
              className="font-mono-lab rounded-md px-2.5 py-0.5 text-[15px] font-bold text-[#FBF6EE]"
              style={{ backgroundColor: isStageTwo ? '#6B8E5E' : '#C68B59' }}
            >
              {isStageTwo ? 'XONG' : 'ĐANG Ủ'}
            </span>
          </div>
          <div className="font-mono-lab mt-1.5 text-[30px] font-bold text-[#2E1E16]">
            {spec.bloomWaterMl}ml • {spec.bloomSec} giây
          </div>
        </div>

        <div
          className="rounded-2xl border-[3px] px-5 py-4"
          style={{
            backgroundColor: isStageTwo ? '#F4ECE0' : '#FBF6EE',
            borderColor: isStageTwo ? '#5C3A21' : 'rgba(46, 30, 22, 0.2)',
            opacity: isStageTwo ? 1 : 0.65,
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-lab text-[16px] font-bold text-[#5C3A21]">NHỊP 02 • CHÂM ĐẦY</span>
            <span
              className="font-mono-lab rounded-md px-2.5 py-0.5 text-[15px] font-bold text-[#FBF6EE]"
              style={{ backgroundColor: isStageTwo ? '#5C3A21' : '#6E5A4B' }}
            >
              {isStageTwo ? 'ĐANG RÓT' : 'CHỜ'}
            </span>
          </div>
          <div className="font-mono-lab mt-1.5 text-[30px] font-bold text-[#2E1E16]">
            Rót tiếp +{spec.mainWaterMl}ml
          </div>
        </div>
      </div>
    </div>
  );
}
