import { clamp, spring01 } from '../lib/easing';

export interface PhinIllustrationProps {
  /** Coffee grounds fill level inside phin chamber (0..1) */
  coffeePowderLevel?: number;
  /** Falling coffee grounds animation (0..1) */
  powderFallProgress?: number;
  /** Gravity press / nap gai lowering depth (0 = raised above, 1 = seated lightly on grounds) */
  pressDepth?: number;
  /** Water pour stream visibility (0..1) */
  pourStream?: number;
  /** Hot water level inside phin chamber (0..1) */
  waterLevel?: number;
  /** Bloom CO2 swelling and micro-bubbles (0..1) */
  bloomBubbles?: number;
  /** Cyclic drip phase in [0, 1] when dripping is active */
  dripPhase?: number;
  /** Show active dripping from phin bottom */
  isDripping?: boolean;
  /** Condensed milk layer inside glass (0..1) */
  condensedMilkLevel?: number;
  /** Extracted dark coffee layer inside glass (0..1) */
  coffeeLiquidLevel?: number;
  /** Ice cubes drop animation (0..1) */
  iceProgress?: number;
  /** Optional callout label next to grounds or glass */
  doseBadge?: string;
  yieldBadge?: string;
  milkBadge?: string;
  /** Optional future raster asset override */
  imageAsset?: string | null;
  width?: number;
  height?: number;
}

const POWDER_PARTICLES = [
  { x: 245, delay: 0.0, r: 3.5 },
  { x: 262, delay: 0.12, r: 4.0 },
  { x: 278, delay: 0.05, r: 3.2 },
  { x: 295, delay: 0.2, r: 3.8 },
  { x: 310, delay: 0.08, r: 3.4 },
  { x: 253, delay: 0.28, r: 3.0 },
  { x: 286, delay: 0.32, r: 4.2 },
  { x: 302, delay: 0.22, r: 3.1 },
  { x: 270, delay: 0.4, r: 3.6 },
];

const BLOOM_BUBBLES = [
  { cx: 238, baseY: 220, r: 5.5, speed: 1.0 },
  { cx: 260, baseY: 215, r: 7.0, speed: 1.2 },
  { cx: 282, baseY: 218, r: 6.0, speed: 0.9 },
  { cx: 306, baseY: 214, r: 6.5, speed: 1.15 },
  { cx: 325, baseY: 221, r: 5.0, speed: 0.85 },
  { cx: 248, baseY: 207, r: 4.2, speed: 1.3 },
  { cx: 295, baseY: 205, r: 4.8, speed: 1.05 },
];

export function PhinIllustration({
  coffeePowderLevel = 0.55,
  powderFallProgress = 0,
  pressDepth = 1,
  pourStream = 0,
  waterLevel = 0,
  bloomBubbles = 0,
  dripPhase = 0,
  isDripping = false,
  condensedMilkLevel = 0,
  coffeeLiquidLevel = 0,
  iceProgress = 0,
  doseBadge,
  yieldBadge,
  milkBadge,
  imageAsset,
  width = 560,
  height = 560,
}: PhinIllustrationProps) {
  if (imageAsset) {
    return (
      <div
        className="flex items-center justify-center rounded-2xl border-2 border-[#2E1E16] bg-[#F4ECE0] p-4"
        style={{ width, height }}
      >
        <img
          src={imageAsset}
          alt="Minh họa phin cà phê"
          className="max-h-full max-w-full object-contain"
        />
      </div>
    );
  }

  // Phin chamber coordinates: x in [198..362], y in [98..264]
  const chamberBottomY = 262;
  const maxPowderH = 74;
  const swellExtra = clamp(bloomBubbles, 0, 1) * 14;
  const powderH = clamp(coffeePowderLevel, 0, 1) * maxPowderH + swellExtra;
  const powderTopY = chamberBottomY - powderH;

  // Gravity press (nap gai) position: lowers from y=54 down to powderTopY - 6
  const pressTargetY = Math.min(242, powderTopY - 4);
  const pressY = 58 + clamp(pressDepth, 0, 1) * (pressTargetY - 58);

  // Water level inside phin
  const maxWaterH = 148;
  const waterH = clamp(waterLevel, 0, 1) * maxWaterH;
  const waterTopY = chamberBottomY - waterH;

  // Glass tumbler coordinates: inner bottom y=506, inner top y=296 -> height 210
  const glassBottomY = 504;
  const milkH = clamp(condensedMilkLevel, 0, 1) * 56;
  const milkTopY = glassBottomY - milkH;
  const coffeeH = clamp(coffeeLiquidLevel, 0, 1) * 116;
  const coffeeTopY = milkTopY - coffeeH;

  // Drip droplet y travel from phin base (276) down to liquid surface
  const dripStartY = 278;
  const dripEndY = Math.max(304, coffeeTopY - 4);
  const dripY = dripStartY + clamp(dripPhase, 0, 1) * (dripEndY - dripStartY);
  const dripOpacity = isDripping ? (dripPhase < 0.92 ? 1 : 1 - (dripPhase - 0.92) / 0.08) : 0;

  // Ice cubes spring entrance
  const ice1Spring = spring01(clamp(iceProgress * 1.4, 0, 1), 7, 10);
  const ice2Spring = spring01(clamp((iceProgress - 0.18) * 1.4, 0, 1), 7, 10);
  const ice3Spring = spring01(clamp((iceProgress - 0.34) * 1.4, 0, 1), 7, 10);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 560 560"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Mặt cắt kỹ thuật phin cà phê nhôm và ly thủy tinh"
    >
      <defs>
        <clipPath id="phinChamberClip">
          <path d="M200 100 H360 L352 262 H208 L200 100 Z" />
        </clipPath>
        <clipPath id="glassInnerClip">
          <path d="M188 296 H372 L354 504 H206 L188 296 Z" />
        </clipPath>
        <linearGradient id="coffeeLiquidGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8C5327" />
          <stop offset="30%" stopColor="#5C3A21" />
          <stop offset="100%" stopColor="#2E1E16" />
        </linearGradient>
        <linearGradient id="milkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8EDD6" />
          <stop offset="100%" stopColor="#EAD6B2" />
        </linearGradient>
        <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C68B59" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#5C3A21" stopOpacity="0.65" />
        </linearGradient>
      </defs>

      {/* Subtle architectural baseline shadow */}
      <ellipse cx="280" cy="524" rx="118" ry="12" fill="#2E1E16" fillOpacity="0.1" />

      {/* Technical elevation guide lines */}
      <line x1="56" y1="274" x2="148" y2="274" stroke="#6E5A4B" strokeWidth="1.5" strokeDasharray="5 5" />
      <text x="56" y="266" fill="#6E5A4B" fontSize="13" fontFamily="JetBrains Mono" fontWeight="700">
        PHIN NHÔM
      </text>

      {/* Water pour stream from kettle above */}
      {pourStream > 0.01 && (
        <g opacity={clamp(pourStream, 0, 1)}>
          <path
            d={`M378 14 C332 22, 294 36, 286 ${Math.min(waterTopY + 12, 230)}`}
            stroke="#C68B59"
            strokeWidth={6 + pourStream * 4}
            strokeLinecap="round"
            opacity="0.88"
          />
          <path
            d={`M378 14 C334 23, 296 38, 286 ${Math.min(waterTopY + 12, 230)}`}
            stroke="#FBF6EE"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Kettle spout hint */}
          <path
            d="M372 4 L430 4 L416 28 L372 22 Z"
            fill="#5C3A21"
            stroke="#2E1E16"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Falling coffee powder particles */}
      {powderFallProgress > 0.01 && powderFallProgress < 0.99 && (
        <g>
          {POWDER_PARTICLES.map((p, idx) => {
            const localT = clamp((powderFallProgress - p.delay) / (1 - p.delay), 0, 1);
            if (localT <= 0 || localT >= 1) return null;
            const y = 32 + localT * (powderTopY - 30);
            return (
              <circle
                key={`grain-${idx}`}
                cx={p.x}
                cy={y}
                r={p.r}
                fill="#5C3A21"
                opacity={0.95}
              />
            );
          })}
        </g>
      )}

      {/* GLASS TUMBLER (Lower half) */}
      <g>
        {/* Glass interior fill */}
        <path d="M188 296 H372 L354 504 H206 L188 296 Z" fill="#FBF6EE" fillOpacity="0.7" />

        {/* Clipped layers inside glass */}
        <g clipPath="url(#glassInnerClip)">
          {/* Condensed milk layer */}
          {milkH > 0.5 && (
            <rect
              x="182"
              y={milkTopY}
              width="196"
              height={milkH + 4}
              fill="url(#milkGrad)"
            />
          )}

          {/* Extracted coffee layer */}
          {coffeeH > 0.5 && (
            <g>
              <rect
                x="182"
                y={coffeeTopY}
                width="196"
                height={coffeeH + 2}
                fill="url(#coffeeLiquidGrad)"
              />
              {/* Thin golden crema meniscus */}
              <rect
                x="182"
                y={coffeeTopY}
                width="196"
                height="6"
                fill="#C68B59"
                fillOpacity="0.85"
              />
            </g>
          )}

          {/* Ice cubes */}
          {iceProgress > 0.01 && (
            <g>
              <g
                transform={`translate(216, ${(348 - (1 - ice1Spring) * 120).toFixed(1)}) rotate(-12)`}
                opacity={clamp(iceProgress * 2.5, 0, 1)}
              >
                <rect
                  x="0"
                  y="0"
                  width="54"
                  height="50"
                  rx="9"
                  fill="#FBF6EE"
                  fillOpacity="0.52"
                  stroke="#2E1E16"
                  strokeWidth="2.5"
                />
                <line x1="10" y1="12" x2="34" y2="12" stroke="#FBF6EE" strokeWidth="3" strokeLinecap="round" />
              </g>
              <g
                transform={`translate(278, ${(364 - (1 - ice2Spring) * 130).toFixed(1)}) rotate(10)`}
                opacity={clamp((iceProgress - 0.14) * 2.5, 0, 1)}
              >
                <rect
                  x="0"
                  y="0"
                  width="56"
                  height="52"
                  rx="9"
                  fill="#FBF6EE"
                  fillOpacity="0.52"
                  stroke="#2E1E16"
                  strokeWidth="2.5"
                />
                <line x1="10" y1="14" x2="36" y2="14" stroke="#FBF6EE" strokeWidth="3" strokeLinecap="round" />
              </g>
              <g
                transform={`translate(248, ${(314 - (1 - ice3Spring) * 110).toFixed(1)}) rotate(4)`}
                opacity={clamp((iceProgress - 0.3) * 2.5, 0, 1)}
              >
                <rect
                  x="0"
                  y="0"
                  width="52"
                  height="46"
                  rx="9"
                  fill="#FBF6EE"
                  fillOpacity="0.48"
                  stroke="#2E1E16"
                  strokeWidth="2.5"
                />
                <line x1="10" y1="12" x2="30" y2="12" stroke="#FBF6EE" strokeWidth="3" strokeLinecap="round" />
              </g>
            </g>
          )}
        </g>

        {/* Falling drip droplet */}
        {dripOpacity > 0.02 && (
          <path
            d={`M280 ${dripY - 12} C285 ${dripY - 3}, 288 ${dripY + 2}, 288 ${dripY + 6} A8 8 0 1 1 272 ${dripY + 6} C272 ${dripY + 2}, 275 ${dripY - 3}, 280 ${dripY - 12} Z`}
            fill="#5C3A21"
            stroke="#2E1E16"
            strokeWidth="2"
            opacity={dripOpacity}
          />
        )}

        {/* Glass outer walls & thick base */}
        <path
          d="M180 288 H380 L360 512 C359 518, 354 522, 348 522 H212 C206 522, 201 518, 200 512 L180 288 Z"
          stroke="#2E1E16"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        {/* Glass reflection highlight */}
        <line
          x1="204"
          y1="316"
          x2="216"
          y2="482"
          stroke="#2E1E16"
          strokeOpacity="0.18"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Glass graduation ticks */}
        <line x1="354" y1="360" x2="366" y2="360" stroke="#6E5A4B" strokeWidth="2" />
        <line x1="351" y1="400" x2="363" y2="400" stroke="#6E5A4B" strokeWidth="2" />
        <line x1="348" y1="440" x2="360" y2="440" stroke="#6E5A4B" strokeWidth="2" />
      </g>

      {/* ALUMINUM PHIN BODY (Upper half) */}
      <g>
        {/* Phin interior backdrop */}
        <path d="M200 100 H360 L352 262 H208 L200 100 Z" fill="#F4ECE0" />

        {/* Clipped interior of phin: water + coffee grounds + bloom bubbles */}
        <g clipPath="url(#phinChamberClip)">
          {/* Hot water */}
          {waterH > 0.5 && (
            <rect
              x="196"
              y={waterTopY}
              width="168"
              height={waterH + 4}
              fill="url(#waterGrad)"
            />
          )}

          {/* Coffee powder bed */}
          {powderH > 0.5 && (
            <g>
              <path
                d={`M196 ${powderTopY + 4} Q280 ${powderTopY - (bloomBubbles * 12)} 364 ${powderTopY + 4} L364 266 L196 266 Z`}
                fill="#5C3A21"
              />
              {/* Granular stipple texture */}
              {[220, 240, 260, 280, 300, 320, 340].map((gx, i) => (
                <circle
                  key={`dot-a-${i}`}
                  cx={gx}
                  cy={Math.min(254, powderTopY + 18 + (i % 2) * 14)}
                  r="3"
                  fill="#2E1E16"
                  fillOpacity="0.45"
                />
              ))}
              {[230, 252, 272, 294, 314, 332].map((gx, i) => (
                <circle
                  key={`dot-b-${i}`}
                  cx={gx}
                  cy={Math.min(256, powderTopY + 38 + (i % 2) * 10)}
                  r="2.6"
                  fill="#C68B59"
                  fillOpacity="0.45"
                />
              ))}
            </g>
          )}

          {/* Bloom CO2 micro-bubbles */}
          {bloomBubbles > 0.05 && (
            <g opacity={clamp(bloomBubbles, 0, 1)}>
              {BLOOM_BUBBLES.map((b, i) => (
                <circle
                  key={`bub-${i}`}
                  cx={b.cx}
                  cy={powderTopY - 4 - b.speed * bloomBubbles * 14}
                  r={b.r * (0.7 + bloomBubbles * 0.35)}
                  fill="#C68B59"
                  fillOpacity="0.72"
                  stroke="#2E1E16"
                  strokeWidth="1.5"
                />
              ))}
            </g>
          )}
        </g>

        {/* Gravity Press (Nắp gài) */}
        <g transform={`translate(0, ${pressY.toFixed(1)})`}>
          {/* Center stem */}
          <rect
            x="275"
            y="-40"
            width="10"
            height="42"
            rx="3"
            fill="#E8DFD1"
            stroke="#2E1E16"
            strokeWidth="3"
          />
          {/* Top knob */}
          <rect
            x="264"
            y="-46"
            width="32"
            height="10"
            rx="5"
            fill="#C68B59"
            stroke="#2E1E16"
            strokeWidth="3"
          />
          {/* Perforated disc */}
          <rect
            x="212"
            y="0"
            width="136"
            height="10"
            rx="3"
            fill="#E8DFD1"
            stroke="#2E1E16"
            strokeWidth="3"
          />
        </g>

        {/* Phin rim & walls */}
        <path
          d="M192 98 H368 L354 264 H206 L192 98 Z"
          stroke="#2E1E16"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        {/* Phin side handle */}
        <path
          d="M362 128 H392 C404 128, 408 142, 404 156 L396 184 C393 194, 384 200, 374 200 H358"
          stroke="#2E1E16"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Phin base saucer plate resting on glass */}
        <rect
          x="156"
          y="264"
          width="248"
          height="16"
          rx="8"
          fill="#E8DFD1"
          stroke="#2E1E16"
          strokeWidth="4.5"
        />
        {/* Filter perforations along base */}
        {[226, 244, 262, 280, 298, 316, 334].map((hx) => (
          <line key={`hole-${hx}`} x1={hx} y1="264" x2={hx} y2="278" stroke="#2E1E16" strokeWidth="2.5" />
        ))}
      </g>

      {/* Optional Technical Callout Badges */}
      {doseBadge && (
        <g>
          <line x1="196" y1="224" x2="128" y2="224" stroke="#2E1E16" strokeWidth="2.5" />
          <circle cx="196" cy="224" r="4.5" fill="#2E1E16" />
          <rect
            x="26"
            y="202"
            width="104"
            height="44"
            rx="10"
            fill="#2E1E16"
          />
          <text
            x="78"
            y="230"
            textAnchor="middle"
            fill="#FBF6EE"
            fontSize="20"
            fontFamily="JetBrains Mono"
            fontWeight="700"
          >
            {doseBadge}
          </text>
        </g>
      )}

      {yieldBadge && (
        <g>
          <line x1="366" y1="404" x2="432" y2="404" stroke="#5C3A21" strokeWidth="2.5" />
          <circle cx="366" cy="404" r="4.5" fill="#5C3A21" />
          <rect
            x="432"
            y="382"
            width="112"
            height="44"
            rx="10"
            fill="#5C3A21"
          />
          <text
            x="488"
            y="410"
            textAnchor="middle"
            fill="#FBF6EE"
            fontSize="19"
            fontFamily="JetBrains Mono"
            fontWeight="700"
          >
            {yieldBadge}
          </text>
        </g>
      )}

      {milkBadge && (
        <g>
          <line x1="358" y1="478" x2="432" y2="478" stroke="#C68B59" strokeWidth="2.5" />
          <circle cx="358" cy="478" r="4.5" fill="#C68B59" />
          <rect
            x="432"
            y="456"
            width="112"
            height="44"
            rx="10"
            fill="#F4ECE0"
            stroke="#2E1E16"
            strokeWidth="2.5"
          />
          <text
            x="488"
            y="484"
            textAnchor="middle"
            fill="#2E1E16"
            fontSize="18"
            fontFamily="JetBrains Mono"
            fontWeight="700"
          >
            {milkBadge}
          </text>
        </g>
      )}
    </svg>
  );
}
