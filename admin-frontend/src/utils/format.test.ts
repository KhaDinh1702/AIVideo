import { describe, expect, it } from 'vitest';
import { estimateSpeechSeconds, formatBytes, slugifyVietnamese } from './format';

describe('admin format utilities', () => {
  it('converts Vietnamese episode titles into clean URL slugs', () => {
    expect(slugifyVietnamese('LAB 002 - Trà Đào Cam Sả')).toBe('lab-002-tra-dao-cam-sa');
    expect(slugifyVietnamese('Đậu phộng rang muối')).toBe('dau-phong-rang-muoi');
  });

  it('formats file sizes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2_097_152)).toBe('2.00 MB');
  });

  it('estimates Vietnamese spoken seconds at 3.6 syllables/sec', () => {
    expect(estimateSpeechSeconds('')).toBe(0);
    expect(estimateSpeechSeconds('Một hai ba bốn năm sáu bảy')).toBe(1.9);
  });
});
