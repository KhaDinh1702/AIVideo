import { describe, expect, it } from 'vitest';
import {
  extractSvgHexColors,
  replaceSvgHexColor,
  sanitizeSvgMarkup,
  scaleSvgSmilDurations,
} from './svgEditorUtils';

describe('svgEditorUtils', () => {
  it('extracts unique normalized hex colors from SVG markup', () => {
    const svg = '<svg><rect fill="#abc" stroke="#2E1E16" /><circle fill="#aabbcc" /></svg>';
    expect(extractSvgHexColors(svg)).toEqual(['#AABBCC', '#2E1E16']);
  });

  it('replaces a target hex color cleanly across attributes', () => {
    const svg = '<svg><rect fill="#5c3a21" stroke="#2E1E16" /><path fill="#5C3A21" /></svg>';
    const updated = replaceSvgHexColor(svg, '#5C3A21', '#6B8E5E');
    expect(updated).toContain('fill="#6B8E5E"');
    expect(updated).not.toContain('#5C3A21');
    expect(updated).toContain('stroke="#2E1E16"');
  });

  it('scales SMIL dur attributes safely', () => {
    const svg = '<animate dur="4s" /><animate dur="1.5s" />';
    expect(scaleSvgSmilDurations(svg, 0.5)).toBe('<animate dur="2s" /><animate dur="0.75s" />');
  });

  it('strips scripts and inline event handlers', () => {
    const dirty = '<svg onload="alert(1)"><script>bad()</script><rect onclick="x()" /></svg>';
    const clean = sanitizeSvgMarkup(dirty);
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('onload');
    expect(clean).not.toContain('onclick');
  });
});
