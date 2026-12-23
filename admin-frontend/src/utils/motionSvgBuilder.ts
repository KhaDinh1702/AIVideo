export type MotionPresetId = 'drip-glass' | 'pour-layer' | 'pot-simmer' | 'bowl-scale';

export interface MotionSvgConfig {
  preset: MotionPresetId;
  fileName: string;
  durationSec: number;
  speed: number;
  fillLevel: number; // 0.2 .. 0.95
  baseLayerLevel: number; // 0 .. 0.45
  showBaseLayer: boolean;
  showIceOrTopping: boolean;
  showSteamOrBubbles: boolean;
  liquidColorTop: string;
  liquidColorBottom: string;
  baseLayerColor: string;
  strokeColor: string;
  accentColor: string;
  topCallout: string;
  bottomCallout: string;
  centerBadge: string;
}

export interface MotionColorPalette {
  id: string;
  label: string;
  liquidColorTop: string;
  liquidColorBottom: string;
  baseLayerColor: string;
  accentColor: string;
}

export const MOTION_COLOR_PALETTES: MotionColorPalette[] = [
  {
    id: 'ca-phe-sua',
    label: 'Cà phê sữa đá',
    liquidColorTop: '#8C5327',
    liquidColorBottom: '#2E1E16',
    baseLayerColor: '#F3E3C3',
    accentColor: '#C68B59',
  },
  {
    id: 'matcha-latte',
    label: 'Matcha Latte',
    liquidColorTop: '#7EA368',
    liquidColorBottom: '#4A6B3B',
    baseLayerColor: '#FAF3E6',
    accentColor: '#6B8E5E',
  },
  {
    id: 'tra-dao',
    label: 'Trà đào cam sả',
    liquidColorTop: '#E59A4B',
    liquidColorBottom: '#B8542A',
    baseLayerColor: '#F7D29C',
    accentColor: '#D97B34',
  },
  {
    id: 'nuoc-cham',
    label: 'Nước chấm / Sốt',
    liquidColorTop: '#D46B34',
    liquidColorBottom: '#8C2F18',
    baseLayerColor: '#F6E1B8',
    accentColor: '#B84A39',
  },
  {
    id: 'tra-sua',
    label: 'Trà sữa trân châu',
    liquidColorTop: '#D6A87C',
    liquidColorBottom: '#9A6B45',
    baseLayerColor: '#3B281E',
    accentColor: '#C68B59',
  },
];

export const DEFAULT_MOTION_CONFIG: MotionSvgConfig = {
  preset: 'drip-glass',
  fileName: 'ca-phe-nho-giot',
  durationSec: 4.5,
  speed: 1.2,
  fillLevel: 0.78,
  baseLayerLevel: 0.25,
  showBaseLayer: true,
  showIceOrTopping: true,
  showSteamOrBubbles: true,
  liquidColorTop: '#8C5327',
  liquidColorBottom: '#2E1E16',
  baseLayerColor: '#F3E3C3',
  strokeColor: '#2E1E16',
  accentColor: '#C68B59',
  topCallout: '~50ml',
  bottomCallout: '25g sữa',
  centerBadge: '92°C',
};

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function clampNum(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function renderCalloutPill(
  anchorX: number,
  y: number,
  text: string,
  fill: string,
  textColor: string,
  strokeColor: string,
): string {
  const clean = text.trim();
  if (!clean) return '';
  const boxW = Math.max(106, clean.length * 10 + 34);
  return `
  <g>
    <line x1="${anchorX}" y1="${y}" x2="418" y2="${y}" stroke="${strokeColor}" stroke-width="2.2" />
    <circle cx="${anchorX}" cy="${y}" r="4.5" fill="${fill}" stroke="${strokeColor}" stroke-width="2" />
    <rect x="418" y="${y - 18}" width="${boxW}" height="36" rx="10" fill="${fill}" stroke="${strokeColor}" stroke-width="2.2" />
    <text x="${418 + boxW / 2}" y="${y + 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="16" font-weight="700" fill="${textColor}">${escapeXml(clean)}</text>
  </g>`;
}

function buildDripGlassSvg(cfg: MotionSvgConfig): string {
  const dur = clampNum(cfg.durationSec, 1.5, 12);
  const dripDur = clampNum(0.85 / clampNum(cfg.speed, 0.4, 3), 0.25, 2.0);
  const glassBottom = 510;
  const maxInnerH = 200;
  const baseH = cfg.showBaseLayer ? Math.round(clampNum(cfg.baseLayerLevel, 0.08, 0.42) * maxInnerH) : 0;
  const baseTop = glassBottom - baseH;
  const finalLiquidH = Math.round(clampNum(cfg.fillLevel, 0.2, 0.92) * (maxInnerH - baseH - 12));
  const startLiquidH = 10;
  const finalLiquidTop = baseTop - finalLiquidH;
  const startLiquidTop = baseTop - startLiquidH;
  const dripTargetY = Math.max(308, finalLiquidTop + 10);

  const iceMarkup = cfg.showIceOrTopping
    ? `
    <g opacity="0">
      <animate attributeName="opacity" values="0;0;1;1" keyTimes="0;0.48;0.58;1" dur="${dur}s" fill="freeze" />
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 -95;0 6;0 -6;0 0" keyTimes="0;0.62;0.74;0.84" dur="${dur}s" fill="freeze" />
        <rect x="228" y="${Math.max(326, finalLiquidTop + 10)}" width="54" height="46" rx="10" transform="rotate(-11 255 ${Math.max(349, finalLiquidTop + 33)})" fill="#FFFFFF" fill-opacity="0.44" stroke="${cfg.strokeColor}" stroke-width="2.2" stroke-opacity="0.55" />
      </g>
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 -115;0 8;0 -5;0 0" keyTimes="0;0.72;0.84;0.94" dur="${dur}s" fill="freeze" />
        <rect x="282" y="${Math.max(342, finalLiquidTop + 26)}" width="52" height="44" rx="10" transform="rotate(13 308 ${Math.max(364, finalLiquidTop + 48)})" fill="#FFFFFF" fill-opacity="0.38" stroke="${cfg.strokeColor}" stroke-width="2.2" stroke-opacity="0.5" />
      </g>
    </g>`
    : '';

  const steamMarkup = cfg.showSteamOrBubbles
    ? `
    <g opacity="0.55" stroke="${cfg.accentColor}" stroke-width="3" stroke-linecap="round" fill="none">
      <path d="M250 78 Q242 60 252 44">
        <animate attributeName="opacity" values="0.15;0.7;0.15" dur="${(dripDur * 2.4).toFixed(2)}s" repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="translate" values="0 6;0 -8;0 6" dur="${(dripDur * 2.4).toFixed(2)}s" repeatCount="indefinite" />
      </path>
      <path d="M280 72 Q288 54 278 36">
        <animate attributeName="opacity" values="0.65;0.15;0.65" dur="${(dripDur * 2.8).toFixed(2)}s" repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="translate" values="0 4;0 -10;0 4" dur="${(dripDur * 2.8).toFixed(2)}s" repeatCount="indefinite" />
      </path>
      <path d="M310 78 Q302 60 312 44">
        <animate attributeName="opacity" values="0.2;0.75;0.2" dur="${(dripDur * 2.2).toFixed(2)}s" repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="translate" values="0 8;0 -6;0 8" dur="${(dripDur * 2.2).toFixed(2)}s" repeatCount="indefinite" />
      </path>
    </g>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 560" width="580" height="560">
  <defs>
    <clipPath id="phinClip">
      <path d="M204 104 H356 L348 258 H212 Z" />
    </clipPath>
    <clipPath id="glassClip">
      <path d="M192 294 H368 L350 510 H210 Z" />
    </clipPath>
    <linearGradient id="liqGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${cfg.liquidColorTop}" />
      <stop offset="100%" stop-color="${cfg.liquidColorBottom}" />
    </linearGradient>
  </defs>

  <ellipse cx="280" cy="530" rx="116" ry="12" fill="${cfg.strokeColor}" fill-opacity="0.1" />
  ${steamMarkup}

  <!-- Upper Dripper / Phin Chamber -->
  <path d="M204 104 H356 L348 258 H212 Z" fill="#FBF6EE" stroke="${cfg.strokeColor}" stroke-width="4" stroke-linejoin="round" />
  <path d="M354 134 C394 134 394 214 350 214" fill="none" stroke="${cfg.strokeColor}" stroke-width="4" stroke-linecap="round" />

  <g clip-path="url(#phinClip)">
    <!-- Hot water draining down -->
    <rect x="200" y="132" width="160" height="126" fill="${cfg.accentColor}" fill-opacity="0.34">
      <animate attributeName="y" from="132" to="214" dur="${dur}s" fill="freeze" />
      <animate attributeName="height" from="126" to="44" dur="${dur}s" fill="freeze" />
    </rect>
    <!-- Coffee/Tea grounds bed -->
    <rect x="200" y="210" width="160" height="52" fill="#4A2E1B" />
    <!-- Gravity press handle -->
    <line x1="280" y1="168" x2="280" y2="208" stroke="${cfg.strokeColor}" stroke-width="4" stroke-linecap="round" />
    <rect x="264" y="160" width="32" height="10" rx="5" fill="${cfg.accentColor}" stroke="${cfg.strokeColor}" stroke-width="3" />
    <line x1="212" y1="208" x2="348" y2="208" stroke="${cfg.strokeColor}" stroke-width="3.5" />
  </g>

  <!-- Dripper Flange -->
  <rect x="172" y="258" width="216" height="16" rx="8" fill="#F4ECE0" stroke="${cfg.strokeColor}" stroke-width="4" />

  <!-- Falling Droplet (deterministic SMIL loop) -->
  <g>
    <animateTransform attributeName="transform" type="translate" values="0 0;0 ${dripTargetY - 280}" dur="${dripDur.toFixed(2)}s" repeatCount="indefinite" />
    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.86;1" dur="${dripDur.toFixed(2)}s" repeatCount="indefinite" />
    <path d="M280 274 C288 286 291 294 291 300 C291 307 286 312 280 312 C274 312 269 307 269 300 C269 294 272 286 280 274 Z" fill="${cfg.liquidColorBottom}" stroke="${cfg.strokeColor}" stroke-width="2" />
  </g>

  <!-- Glass Tumbler Liquid Layers -->
  <g clip-path="url(#glassClip)">
    ${
      baseH > 0
        ? `<rect x="184" y="${baseTop}" width="192" height="${baseH + 4}" fill="${cfg.baseLayerColor}" />`
        : ''
    }
    <rect x="184" y="${startLiquidTop}" width="192" height="${startLiquidH}" fill="url(#liqGrad)">
      <animate attributeName="y" from="${startLiquidTop}" to="${finalLiquidTop}" dur="${dur}s" fill="freeze" />
      <animate attributeName="height" from="${startLiquidH}" to="${finalLiquidH}" dur="${dur}s" fill="freeze" />
    </rect>
    <!-- Surface Crema Line -->
    <rect x="184" y="${startLiquidTop}" width="192" height="7" fill="${cfg.accentColor}" fill-opacity="0.78">
      <animate attributeName="y" from="${startLiquidTop}" to="${finalLiquidTop}" dur="${dur}s" fill="freeze" />
    </rect>
    ${iceMarkup}
  </g>

  <!-- Glass Outline & Specular Highlight -->
  <path d="M190 292 H370 L352 512 C351 516 347 519 342 519 H218 C213 519 209 516 208 512 Z" fill="none" stroke="${cfg.strokeColor}" stroke-width="4.5" stroke-linejoin="round" />
  <line x1="214" y1="316" x2="225" y2="492" stroke="#FFFFFF" stroke-width="4" stroke-opacity="0.45" stroke-linecap="round" />

  ${renderCalloutPill(358, Math.round((finalLiquidTop + baseTop) / 2), cfg.topCallout, cfg.liquidColorBottom, '#FBF6EE', cfg.strokeColor)}
  ${baseH > 0 ? renderCalloutPill(354, Math.round(baseTop + baseH / 2), cfg.bottomCallout, '#F4ECE0', cfg.strokeColor, cfg.strokeColor) : ''}
</svg>`;
}

function buildPourLayerSvg(cfg: MotionSvgConfig): string {
  const dur = clampNum(cfg.durationSec, 1.5, 12);
  const glassBottom = 505;
  const maxInnerH = 265;
  const baseH = cfg.showBaseLayer ? Math.round(clampNum(cfg.baseLayerLevel, 0.1, 0.42) * maxInnerH) : 0;
  const baseTop = glassBottom - baseH;
  const mainH = Math.round(clampNum(cfg.fillLevel, 0.2, 0.9) * (maxInnerH - baseH - 14));
  const finalTop = baseTop - mainH;
  const streamEnd = Math.max(255, finalTop + 14);
  const pulseDur = clampNum(0.9 / clampNum(cfg.speed, 0.4, 3), 0.3, 1.8);

  const bubbles = cfg.showSteamOrBubbles
    ? `
    <g fill="#FFFFFF" fill-opacity="0.5">
      <circle cx="242" cy="${glassBottom - 20}" r="5">
        <animate attributeName="cy" values="${glassBottom - 16};${finalTop + 14}" dur="${(pulseDur * 2.2).toFixed(2)}s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;0.75;0" dur="${(pulseDur * 2.2).toFixed(2)}s" repeatCount="indefinite" />
      </circle>
      <circle cx="294" cy="${glassBottom - 35}" r="6.5">
        <animate attributeName="cy" values="${glassBottom - 12};${finalTop + 10}" dur="${(pulseDur * 2.7).toFixed(2)}s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;0.7;0" dur="${(pulseDur * 2.7).toFixed(2)}s" repeatCount="indefinite" />
      </circle>
      <circle cx="322" cy="${glassBottom - 18}" r="4.5">
        <animate attributeName="cy" values="${glassBottom - 14};${finalTop + 18}" dur="${(pulseDur * 1.9).toFixed(2)}s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;0.65;0" dur="${(pulseDur * 1.9).toFixed(2)}s" repeatCount="indefinite" />
      </circle>
    </g>`
    : '';

  const topping = cfg.showIceOrTopping
    ? `
    <g opacity="0">
      <animate attributeName="opacity" values="0;0;1;1" keyTimes="0;0.55;0.68;1" dur="${dur}s" fill="freeze" />
      <rect x="226" y="${Math.max(264, finalTop + 12)}" width="54" height="46" rx="10" transform="rotate(-9 253 ${Math.max(287, finalTop + 35)})" fill="#FFFFFF" fill-opacity="0.45" stroke="${cfg.strokeColor}" stroke-width="2.2" stroke-opacity="0.5" />
      <rect x="286" y="${Math.max(280, finalTop + 26)}" width="50" height="44" rx="10" transform="rotate(14 311 ${Math.max(302, finalTop + 48)})" fill="#FFFFFF" fill-opacity="0.4" stroke="${cfg.strokeColor}" stroke-width="2.2" stroke-opacity="0.45" />
    </g>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 560" width="580" height="560">
  <defs>
    <clipPath id="tallGlassClip">
      <path d="M186 232 H374 L354 505 H206 Z" />
    </clipPath>
    <linearGradient id="pourGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${cfg.liquidColorTop}" />
      <stop offset="100%" stop-color="${cfg.liquidColorBottom}" />
    </linearGradient>
  </defs>

  <ellipse cx="280" cy="528" rx="116" ry="12" fill="${cfg.strokeColor}" fill-opacity="0.1" />

  <!-- Tilted Pitcher Spout -->
  <g transform="translate(152 60) rotate(26)">
    <path d="M0 10 H92 L116 42 L90 74 H8 Z" fill="#F4ECE0" stroke="${cfg.strokeColor}" stroke-width="4" stroke-linejoin="round" />
  </g>

  <!-- Continuous Pouring Stream -->
  <path d="M254 114 Q282 146 280 ${streamEnd}" fill="none" stroke="${cfg.liquidColorTop}" stroke-width="14" stroke-linecap="round">
    <animate attributeName="stroke-width" values="11;15;12;15;11" dur="${pulseDur.toFixed(2)}s" repeatCount="indefinite" />
    <animate attributeName="opacity" values="1;1;0" keyTimes="0;0.84;1" dur="${dur}s" fill="freeze" />
  </path>

  <!-- Layered Glass Contents -->
  <g clip-path="url(#tallGlassClip)">
    ${baseH > 0 ? `<rect x="176" y="${baseTop}" width="208" height="${baseH + 4}" fill="${cfg.baseLayerColor}" />` : ''}
    <rect x="176" y="${baseTop - 8}" width="208" height="8" fill="url(#pourGrad)">
      <animate attributeName="y" from="${baseTop - 8}" to="${finalTop}" dur="${dur}s" fill="freeze" />
      <animate attributeName="height" from="8" to="${mainH}" dur="${dur}s" fill="freeze" />
    </rect>
    ${bubbles}
    ${topping}
  </g>

  <!-- Tall Glass Outline -->
  <path d="M184 230 H376 L356 508 C355 513 351 516 346 516 H214 C209 516 205 513 204 508 Z" fill="none" stroke="${cfg.strokeColor}" stroke-width="4.5" stroke-linejoin="round" />
  <line x1="210" y1="256" x2="222" y2="486" stroke="#FFFFFF" stroke-width="4.5" stroke-opacity="0.45" stroke-linecap="round" />

  ${renderCalloutPill(364, Math.round((finalTop + baseTop) / 2), cfg.topCallout, cfg.liquidColorBottom, '#FBF6EE', cfg.strokeColor)}
  ${baseH > 0 ? renderCalloutPill(358, Math.round(baseTop + baseH / 2), cfg.bottomCallout, '#F4ECE0', cfg.strokeColor, cfg.strokeColor) : ''}
</svg>`;
}

function buildPotSimmerSvg(cfg: MotionSvgConfig): string {
  const dur = clampNum(cfg.durationSec, 1.5, 12);
  const bubbleDur = clampNum(1.2 / clampNum(cfg.speed, 0.4, 3), 0.35, 2.2);
  const potBottom = 436;
  const maxLiquidH = 162;
  const liquidH = Math.round(clampNum(cfg.fillLevel, 0.25, 0.9) * maxLiquidH);
  const liquidTop = potBottom - liquidH;

  const steam = cfg.showSteamOrBubbles
    ? `
    <g stroke="${cfg.accentColor}" stroke-width="4" stroke-linecap="round" fill="none">
      <path d="M210 232 Q196 196 212 162 Q226 130 208 98">
        <animate attributeName="opacity" values="0.15;0.85;0.15" dur="${(bubbleDur * 1.9).toFixed(2)}s" repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="translate" values="0 10;0 -14;0 10" dur="${(bubbleDur * 1.9).toFixed(2)}s" repeatCount="indefinite" />
      </path>
      <path d="M280 226 Q296 188 278 152 Q264 118 282 86">
        <animate attributeName="opacity" values="0.8;0.2;0.8" dur="${(bubbleDur * 2.2).toFixed(2)}s" repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="translate" values="0 8;0 -16;0 8" dur="${(bubbleDur * 2.2).toFixed(2)}s" repeatCount="indefinite" />
      </path>
      <path d="M350 232 Q336 196 352 162 Q364 130 348 98">
        <animate attributeName="opacity" values="0.25;0.85;0.25" dur="${(bubbleDur * 1.7).toFixed(2)}s" repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="translate" values="0 12;0 -12;0 12" dur="${(bubbleDur * 1.7).toFixed(2)}s" repeatCount="indefinite" />
      </path>
    </g>`
    : '';

  const bubbles = `
    <g fill="#FFFFFF" fill-opacity="0.65">
      <circle cx="212" cy="${potBottom - 16}" r="7">
        <animate attributeName="cy" values="${potBottom - 12};${liquidTop + 8}" dur="${bubbleDur.toFixed(2)}s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.2;0.85;0" dur="${bubbleDur.toFixed(2)}s" repeatCount="indefinite" />
      </circle>
      <circle cx="268" cy="${potBottom - 20}" r="9">
        <animate attributeName="cy" values="${potBottom - 14};${liquidTop + 6}" dur="${(bubbleDur * 1.25).toFixed(2)}s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.15;0.9;0" dur="${(bubbleDur * 1.25).toFixed(2)}s" repeatCount="indefinite" />
      </circle>
      <circle cx="332" cy="${potBottom - 14}" r="6.5">
        <animate attributeName="cy" values="${potBottom - 10};${liquidTop + 10}" dur="${(bubbleDur * 0.9).toFixed(2)}s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.2;0.85;0" dur="${(bubbleDur * 0.9).toFixed(2)}s" repeatCount="indefinite" />
      </circle>
    </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 560" width="580" height="560">
  <defs>
    <clipPath id="potClip">
      <rect x="148" y="256" width="264" height="184" rx="22" />
    </clipPath>
    <linearGradient id="potLiqGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${cfg.liquidColorTop}" />
      <stop offset="100%" stop-color="${cfg.liquidColorBottom}" />
    </linearGradient>
  </defs>

  ${steam}

  <!-- Pot Handles -->
  <path d="M144 292 H112 C102 292 102 328 112 328 H144" fill="none" stroke="${cfg.strokeColor}" stroke-width="5" stroke-linecap="round" />
  <path d="M416 292 H448 C458 292 458 328 448 328 H416" fill="none" stroke="${cfg.strokeColor}" stroke-width="5" stroke-linecap="round" />

  <!-- Liquid inside Pot -->
  <g clip-path="url(#potClip)">
    <rect x="144" y="${liquidTop}" width="272" height="${liquidH + 10}" fill="url(#potLiqGrad)" />
    <rect x="144" y="${liquidTop}" width="272" height="8" fill="${cfg.accentColor}" fill-opacity="0.7" />
    ${bubbles}
  </g>

  <!-- Pot Outline -->
  <rect x="146" y="254" width="268" height="188" rx="24" fill="none" stroke="${cfg.strokeColor}" stroke-width="5" />

  <!-- Stove Burner Flames -->
  <g>
    <rect x="172" y="458" width="216" height="12" rx="6" fill="${cfg.strokeColor}" />
    <path d="M214 456 Q224 432 234 456 Z M268 456 Q280 426 292 456 Z M326 456 Q336 432 346 456 Z" fill="#B84A39">
      <animate attributeName="opacity" values="0.7;1;0.7" dur="${(bubbleDur * 0.8).toFixed(2)}s" repeatCount="indefinite" />
    </path>
  </g>

  ${
    cfg.centerBadge.trim()
      ? `<g>
          <rect x="220" y="34" width="120" height="44" rx="12" fill="#F4ECE0" stroke="${cfg.strokeColor}" stroke-width="3" />
          <text x="280" y="63" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="22" font-weight="700" fill="${cfg.strokeColor}">${escapeXml(cfg.centerBadge.trim())}</text>
        </g>`
      : ''
  }

  ${renderCalloutPill(414, Math.round(liquidTop + liquidH / 2), cfg.topCallout, cfg.liquidColorBottom, '#FBF6EE', cfg.strokeColor)}
  <!-- Progress pulse bar -->
  <rect x="172" y="492" width="216" height="10" rx="5" fill="#E8DFD1" />
  <rect x="172" y="492" width="12" height="10" rx="5" fill="${cfg.accentColor}">
    <animate attributeName="width" from="12" to="216" dur="${dur}s" fill="freeze" />
  </rect>
</svg>`;
}

function buildBowlScaleSvg(cfg: MotionSvgConfig): string {
  const dur = clampNum(cfg.durationSec, 1.5, 12);
  const fallDur = clampNum(0.75 / clampNum(cfg.speed, 0.4, 3), 0.25, 1.6);
  const bowlBottom = 382;
  const maxH = 112;
  const finalH = Math.round(clampNum(cfg.fillLevel, 0.2, 0.9) * maxH);
  const finalTop = bowlBottom - finalH;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 560" width="580" height="560">
  <defs>
    <clipPath id="bowlClip">
      <path d="M148 258 H412 C406 346 356 384 280 384 C204 384 154 346 148 258 Z" />
    </clipPath>
    <linearGradient id="ingGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${cfg.liquidColorTop}" />
      <stop offset="100%" stop-color="${cfg.liquidColorBottom}" />
    </linearGradient>
  </defs>

  <ellipse cx="280" cy="524" rx="146" ry="12" fill="${cfg.strokeColor}" fill-opacity="0.1" />

  <!-- Falling Granules / Ingredients -->
  <g fill="${cfg.liquidColorTop}" stroke="${cfg.strokeColor}" stroke-width="1.6">
    <circle cx="248" cy="110" r="6">
      <animate attributeName="cy" values="105;${finalTop + 8}" dur="${fallDur.toFixed(2)}s" repeatCount="indefinite" />
      <animate attributeName="opacity" values="0;1;1;0" dur="${fallDur.toFixed(2)}s" repeatCount="indefinite" />
    </circle>
    <circle cx="280" cy="96" r="7.5">
      <animate attributeName="cy" values="92;${finalTop + 6}" dur="${(fallDur * 1.15).toFixed(2)}s" repeatCount="indefinite" />
      <animate attributeName="opacity" values="0;1;1;0" dur="${(fallDur * 1.15).toFixed(2)}s" repeatCount="indefinite" />
    </circle>
    <circle cx="312" cy="116" r="5.5">
      <animate attributeName="cy" values="112;${finalTop + 10}" dur="${(fallDur * 0.9).toFixed(2)}s" repeatCount="indefinite" />
      <animate attributeName="opacity" values="0;1;1;0" dur="${(fallDur * 0.9).toFixed(2)}s" repeatCount="indefinite" />
    </circle>
  </g>

  <!-- Bowl Fill Level -->
  <g clip-path="url(#bowlClip)">
    <rect x="140" y="${bowlBottom - 10}" width="280" height="10" fill="url(#ingGrad)">
      <animate attributeName="y" from="${bowlBottom - 10}" to="${finalTop}" dur="${dur}s" fill="freeze" />
      <animate attributeName="height" from="10" to="${finalH}" dur="${dur}s" fill="freeze" />
    </rect>
  </g>

  <!-- Mixing Bowl Outline -->
  <path d="M144 256 H416 C410 348 358 388 280 388 C202 388 150 348 144 256 Z" fill="none" stroke="${cfg.strokeColor}" stroke-width="5" stroke-linejoin="round" />

  <!-- Digital Kitchen Scale Base -->
  <rect x="134" y="396" width="292" height="16" rx="8" fill="#F4ECE0" stroke="${cfg.strokeColor}" stroke-width="4" />
  <rect x="116" y="416" width="328" height="92" rx="20" fill="#F4ECE0" stroke="${cfg.strokeColor}" stroke-width="4.5" />
  <rect x="190" y="438" width="180" height="48" rx="10" fill="${cfg.strokeColor}" />
  <text x="280" y="470" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="24" font-weight="700" fill="#F3BC7A">${escapeXml(cfg.centerBadge.trim() || cfg.topCallout.trim() || '25g')}</text>

  ${renderCalloutPill(412, 318, cfg.topCallout, cfg.liquidColorBottom, '#FBF6EE', cfg.strokeColor)}
</svg>`;
}

/**
 * Generate a standalone, Friction-compatible SMIL animated SVG string.
 * Deterministic under `svg.pauseAnimations()` + `svg.setCurrentTime(localSec)`.
 */
export function generateMotionSvg(cfg: MotionSvgConfig): string {
  if (cfg.preset === 'pour-layer') return buildPourLayerSvg(cfg);
  if (cfg.preset === 'pot-simmer') return buildPotSimmerSvg(cfg);
  if (cfg.preset === 'bowl-scale') return buildBowlScaleSvg(cfg);
  return buildDripGlassSvg(cfg);
}

export function sanitizeSvgSlug(raw: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || 'motion-svg';
}
