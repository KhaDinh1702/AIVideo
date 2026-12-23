import { clamp } from '../lib/easing';

interface ThermometerWidgetProps {
  /** Current animated water temperature in Celsius (e.g. 100 down to 92) */
  temperatureC: number;
  /** Progress of settling into target zone (0..1) */
  targetLockedProgress: number;
}

export function ThermometerWidget({
  temperatureC,
  targetLockedProgress,
}: ThermometerWidgetProps) {
  // Scale spans 80°C (bottom) to 105°C (top)
  const minScale = 80;
  const maxScale = 105;
  const clampedTemp = clamp(temperatureC, minScale, maxScale);
  const ratio = (clampedTemp - minScale) / (maxScale - minScale);

  // Tube interior y: top = 66 (105°C), bottom = 416 (80°C) -> height = 350
  const tubeTopY = 66;
  const tubeBottomY = 416;
  const tempToY = (c: number) => tubeBottomY - ((c - minScale) / (maxScale - minScale)) * (tubeBottomY - tubeTopY);

  const mercuryTopY = tempToY(clampedTemp);
  const y100 = tempToY(100);
  const y95 = tempToY(95);
  const y92 = tempToY(92);
  const y90 = tempToY(90);

  const isInOptimal = clampedTemp <= 95.5 && clampedTemp >= 89.5;
  const mercuryColor = isInOptimal ? '#6B8E5E' : '#B84A39';

  return (
    <div className="flex w-full items-center justify-between gap-5">
      {/* Left: Lab Thermometer SVG */}
      <svg
        width="395"
        height="540"
        viewBox="0 0 395 540"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Nhiệt kế đo nhiệt độ nước pha cà phê phin"
      >
        {/* Sweet-spot band (90-95°C) */}
        <rect
          x="84"
          y={y95}
          width="302"
          height={y90 - y95}
          rx="10"
          fill="#6B8E5E"
          fillOpacity={0.14 + targetLockedProgress * 0.14}
          stroke="#6B8E5E"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />

        {/* Boiling danger band (98-103°C) */}
        <rect
          x="84"
          y={tempToY(103)}
          width="302"
          height={tempToY(98) - tempToY(103)}
          rx="10"
          fill="#B84A39"
          fillOpacity="0.12"
          stroke="#B84A39"
          strokeWidth="2"
        />

        {/* Thermometer outer body */}
        <rect
          x="104"
          y="46"
          width="54"
          height="392"
          rx="27"
          fill="#FBF6EE"
          stroke="#2E1E16"
          strokeWidth="5"
        />
        {/* Bulb */}
        <circle
          cx="131"
          cy="462"
          r="46"
          fill="#FBF6EE"
          stroke="#2E1E16"
          strokeWidth="5"
        />

        {/* Inner track */}
        <rect x="118" y="62" width="26" height="360" rx="13" fill="#E8DFD1" />

        {/* Mercury column */}
        <rect
          x="118"
          y={mercuryTopY}
          width="26"
          height={462 - mercuryTopY}
          rx="13"
          fill={mercuryColor}
        />
        {/* Mercury bulb */}
        <circle cx="131" cy="462" r="33" fill={mercuryColor} />
        <circle cx="119" cy="450" r="8.5" fill="#FBF6EE" fillOpacity="0.4" />

        {/* Graduation ticks */}
        {[105, 100, 95, 92, 90, 85, 80].map((deg) => {
          const y = tempToY(deg);
          const isMajor = deg % 5 === 0;
          return (
            <g key={`tick-${deg}`}>
              <line
                x1={isMajor ? 76 : 86}
                y1={y}
                x2="102"
                y2={y}
                stroke={deg === 100 ? '#B84A39' : deg === 92 ? '#6B8E5E' : '#2E1E16'}
                strokeWidth={deg === 92 || deg === 100 ? 3.5 : 2}
              />
              {isMajor && (
                <text
                  x="68"
                  y={y + 6}
                  textAnchor="end"
                  fill={deg === 100 ? '#B84A39' : '#6E5A4B'}
                  fontSize="17"
                  fontFamily="JetBrains Mono"
                  fontWeight="700"
                >
                  {deg}°
                </text>
              )}
            </g>
          );
        })}

        {/* 100°C Warning annotation */}
        <g>
          <line x1="164" y1={y100} x2="188" y2={y100} stroke="#B84A39" strokeWidth="3" />
          <text x="194" y={y100 - 4} fill="#B84A39" fontSize="19" fontFamily="JetBrains Mono" fontWeight="700">
            100°C
          </text>
          <text x="194" y={y100 + 18} fill="#B84A39" fontSize="15.5" fontFamily="Be Vietnam Pro" fontWeight="700">
            Sôi gắt • Đắng khét
          </text>
        </g>

        {/* ~92°C Optimal annotation */}
        <g opacity={0.45 + targetLockedProgress * 0.55}>
          <line x1="164" y1={y92} x2="188" y2={y92} stroke="#6B8E5E" strokeWidth="3.5" />
          <text x="194" y={y92 - 4} fill="#2E1E16" fontSize="21" fontFamily="JetBrains Mono" fontWeight="700">
            90–95°C
          </text>
          <text x="194" y={y92 + 19} fill="#6B8E5E" fontSize="16" fontFamily="Be Vietnam Pro" fontWeight="700">
            Vùng ngọt &amp; thơm
          </text>
        </g>

        {/* Live pointer triangle riding along mercury top */}
        <polygon
          points={`168,${mercuryTopY} 184,${mercuryTopY - 9} 184,${mercuryTopY + 9}`}
          fill={mercuryColor}
        />
      </svg>

      {/* Right: Digital Spec Readout & Explanation Cards */}
      <div className="flex flex-1 flex-col gap-5">
        <div
          className="rounded-2xl border-2 px-6 py-5"
          style={{
            backgroundColor: '#F4ECE0',
            borderColor: mercuryColor,
          }}
        >
          <div className="font-mono-lab text-[16px] font-bold tracking-[0.08em] text-[#6E5A4B]">
            NHIỆT ĐỘ NƯỚC RÓT
          </div>
          <div
            className="font-mono-lab mt-1 text-[78px] leading-none font-bold tracking-tight"
            style={{ color: mercuryColor }}
          >
            ~{Math.round(clampedTemp)}°C
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#E8DFD1]">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(ratio * 100).toFixed(1)}%`,
                backgroundColor: mercuryColor,
              }}
            />
          </div>
        </div>

        {/* Warning card */}
        <div className="rounded-xl border-2 border-[#B84A39]/40 bg-[#FBF6EE] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" fill="#B84A39" />
              <path d="M8.5 8.5L15.5 15.5M15.5 8.5L8.5 15.5" stroke="#FBF6EE" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <span className="font-mono-lab text-[19px] font-bold text-[#B84A39]">100°C SÔI SÙNG SỤC</span>
          </div>
          <p className="font-sans-lab mt-1.5 mb-0 text-[21px] leading-snug font-medium text-[#2E1E16]">
            Dễ làm cháy bột cà phê, chiết xuất mạnh vị chát và đắng gắt.
          </p>
        </div>

        {/* Sweet spot card */}
        <div
          className="rounded-xl border-2 px-5 py-4"
          style={{
            backgroundColor: '#F4ECE0',
            borderColor: '#6B8E5E',
            transform: `scale(${(0.97 + targetLockedProgress * 0.03).toFixed(3)})`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" fill="#6B8E5E" />
              <path d="M7.5 12.2L10.7 15.4L16.8 9.2" stroke="#FBF6EE" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-mono-lab text-[19px] font-bold text-[#2E1E16]">
              NGHỈ 30–60s → ~92°C
            </span>
          </div>
          <p className="font-sans-lab mt-1.5 mb-0 text-[21px] leading-snug font-semibold text-[#5C3A21]">
            Tắt ấm, mở nắp nghỉ ngắn để chiết xuất tròn vị và dậy hương.
          </p>
        </div>
      </div>
    </div>
  );
}
