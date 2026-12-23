import type { SceneRenderProps } from '../types';
import { getPhinSpec } from '../lib/specResolver';
import { clamp, easeInOutQuad, easeOutCubic, interpolate } from '../lib/easing';
import { ThermometerWidget } from '../components/ThermometerWidget';

export function TemperatureScene({ episode, progress }: SceneRenderProps) {
  const spec = getPhinSpec(episode);
  // Hold briefly at 100°C (0..0.24), cool smoothly to 92°C (0.24..0.68), settle cleanly at ~92°C
  const currentTemp = interpolate(
    progress,
    [0.22, 0.68],
    [100, spec.waterTempTargetC],
    easeInOutQuad,
  );
  const lockedT = easeOutCubic(clamp((progress - 0.58) / 0.25, 0, 1));
  const tipOpacity = easeOutCubic(clamp((progress - 0.45) / 0.25, 0, 1));

  return (
    <div className="flex h-full w-full flex-col justify-between py-2">
      {/* Scene Title */}
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono-lab text-[18px] font-bold tracking-[0.08em] text-[#C68B59]">
            CON SỐ #02 • NHIỆT ĐỘ CHIẾT XUẤT
          </span>
          <h2 className="font-sans-lab m-0 mt-1 text-[44px] leading-tight font-extrabold text-[#2E1E16]">
            Tránh 100°C sôi gắt → ~{spec.waterTempTargetC}°C
          </h2>
        </div>
      </div>

      {/* Main Thermometer Visual */}
      <div className="flex items-center justify-center">
        <ThermometerWidget
          temperatureC={currentTemp}
          targetLockedProgress={lockedT}
        />
      </div>

      {/* Practical Kitchen Tip Banner */}
      <div
        className="flex items-center justify-between gap-4 rounded-2xl border-2 border-[#2E1E16] bg-[#F4ECE0] px-6 py-4"
        style={{ opacity: tipOpacity }}
      >
        <div className="flex flex-col">
          <span className="font-mono-lab text-[15px] font-bold tracking-[0.08em] text-[#5C3A21]">
            MẸO NHANH KHÔNG CẦN NHIỆT KẾ
          </span>
          <span className="font-sans-lab mt-0.5 text-[21px] font-bold text-[#2E1E16]">
            Đun sôi xong mở nắp ấm nghỉ 30–60 giây trước khi rót
          </span>
        </div>
        <span className="font-mono-lab shrink-0 rounded-xl bg-[#6B8E5E] px-4 py-2 text-[22px] font-bold text-[#FBF6EE]">
          {spec.waterTempMinC}–{spec.waterTempMaxC}°C
        </span>
      </div>
    </div>
  );
}
