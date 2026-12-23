import type { AccentTone, CostComparison, EpisodeData, LegacyPhinSpec, SpecItem } from '../types';

export const ACCENT_HEX: Record<AccentTone, string> = {
  phin: '#5C3A21',
  matcha: '#6B8E5E',
  amber: '#C68B59',
  terracotta: '#B84A39',
};

const DEFAULT_LEGACY_SPEC: LegacyPhinSpec = {
  coffeeDoseG: 25,
  grindLabel: 'Vừa thô',
  waterTempMinC: 90,
  waterTempMaxC: 95,
  waterTempTargetC: 92,
  bloomWaterMl: 25,
  bloomSec: 30,
  mainWaterMl: 70,
  extractMinMin: 4,
  extractMaxMin: 5,
  yieldMl: 50,
  condensedMilkG: 25,
  homeCostK: 10,
  cafeCostMinK: 35,
  cafeCostMaxK: 45,
};

export function getPhinSpec(episode: EpisodeData): LegacyPhinSpec {
  return episode.spec ?? DEFAULT_LEGACY_SPEC;
}

export function resolveSpecItems(episode: EpisodeData): SpecItem[] {
  if (Array.isArray(episode.specItems)) {
    return episode.specItems;
  }
  if (!episode.spec) {
    return [];
  }
  const s = getPhinSpec(episode);
  return [
    { label: 'BỘT CÀ PHÊ', value: `${s.coffeeDoseG}g`, note: s.grindLabel || 'Xay vừa thô', accent: 'phin' },
    { label: 'NHIỆT NƯỚC', value: `~${s.waterTempTargetC}°C`, note: `Khoảng ${s.waterTempMinC}–${s.waterTempMaxC}°C`, accent: 'matcha' },
    { label: 'Ủ NỞ (BLOOM)', value: `${s.bloomWaterMl}ml / ${s.bloomSec}s`, note: 'Cho bột nở đều', accent: 'amber' },
    { label: 'RÓT CHIẾT XUẤT', value: `+${s.mainWaterMl}ml`, note: 'Rót nhẹ tay', accent: 'phin' },
    { label: 'THỜI GIAN', value: `${s.extractMinMin}–${s.extractMaxMin} phút`, note: `Thu ~${s.yieldMl}ml đậm`, accent: 'matcha' },
    { label: 'SỮA ĐẶC & ĐÁ', value: `${s.condensedMilkG}g`, note: 'Tùy chỉnh theo gu', accent: 'amber' },
  ];
}

export function resolveCostCompare(episode: EpisodeData): CostComparison {
  if (episode.costCompare) {
    return episode.costCompare;
  }
  const s = getPhinSpec(episode);
  return {
    title: 'CHI PHÍ ƯỚC TÍNH',
    unitLabel: '/ LY',
    homeLabel: 'Tự làm tại nhà',
    homeCostK: s.homeCostK,
    marketLabel: 'Mua ngoài quán (tham khảo)',
    marketCostMinK: s.cafeCostMinK,
    marketCostMaxK: s.cafeCostMaxK,
  };
}
