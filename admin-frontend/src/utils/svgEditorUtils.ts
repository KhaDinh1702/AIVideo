const HEX_COLOR_RE = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;

function normalizeHex6(hex: string): string {
  const clean = hex.trim().toUpperCase();
  if (clean.length === 4) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return clean;
}

/**
 * Extract up to `limit` unique hex colors (#RRGGBB) from an SVG string in order of appearance.
 */
export function extractSvgHexColors(svgMarkup: string, limit = 8): string[] {
  const matches = svgMarkup.match(HEX_COLOR_RE);
  if (!matches) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of matches) {
    const norm = normalizeHex6(raw);
    if (!seen.has(norm)) {
      seen.add(norm);
      result.push(norm);
      if (result.length >= limit) break;
    }
  }
  return result;
}

/**
 * Replace all occurrences of `oldHex` with `newHex` (case-insensitive, supports 3-digit shorthand).
 */
export function replaceSvgHexColor(svgMarkup: string, oldHex: string, newHex: string): string {
  const targetNorm = normalizeHex6(oldHex);
  const replacement = normalizeHex6(newHex);
  if (targetNorm === replacement) return svgMarkup;

  return svgMarkup.replace(HEX_COLOR_RE, (matched) =>
    normalizeHex6(matched) === targetNorm ? replacement : matched,
  );
}

/**
 * Scale all SMIL `dur="<num>s"` attributes inside an SVG by `factor` (e.g. 0.5 makes it 2x faster).
 */
export function scaleSvgSmilDurations(svgMarkup: string, factor: number): string {
  if (!Number.isFinite(factor) || factor <= 0) return svgMarkup;
  return svgMarkup.replace(/\bdur="(\d+(?:\.\d+)?)s"/gi, (_full, numStr: string) => {
    const val = Number(numStr);
    if (!Number.isFinite(val) || val <= 0) return _full;
    const next = Math.max(0.15, Math.min(30, val * factor));
    return `dur="${Number(next.toFixed(2))}s"`;
  });
}

/**
 * Strip <script> blocks and inline JS event handlers from raw SVG strings.
 */
export function sanitizeSvgMarkup(raw: string): string {
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}
