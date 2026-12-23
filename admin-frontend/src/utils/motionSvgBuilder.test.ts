import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MOTION_CONFIG,
  generateMotionSvg,
  sanitizeSvgSlug,
  type MotionPresetId,
} from './motionSvgBuilder';

describe('motionSvgBuilder', () => {
  it('generates valid standalone SMIL SVG for every preset', () => {
    const presets: MotionPresetId[] = ['drip-glass', 'pour-layer', 'pot-simmer', 'bowl-scale'];
    for (const preset of presets) {
      const svg = generateMotionSvg({ ...DEFAULT_MOTION_CONFIG, preset });
      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).toContain('<animate');
      expect(svg).not.toContain('<script');
    }
  });

  it('escapes XML special characters in callout labels safely', () => {
    const svg = generateMotionSvg({
      ...DEFAULT_MOTION_CONFIG,
      topCallout: '<50ml & đậm>',
    });
    expect(svg).toContain('&lt;50ml &amp; đậm&gt;');
    expect(svg).not.toContain('<50ml');
  });

  it('sanitizes Vietnamese filenames into clean svg slugs', () => {
    expect(sanitizeSvgSlug('Cà phê sữa đá 01!')).toBe('ca-phe-sua-da-01');
    expect(sanitizeSvgSlug('   ')).toBe('motion-svg');
  });
});
