export type SceneType =
  | 'title-hero'
  | 'checklist'
  | 'compare'
  | 'step-card'
  | 'metric-gauge'
  | 'timer-step'
  | 'showcase'
  | 'friction-motion'
  | 'summary-card'
  | 'hook'
  | 'dose-grind'
  | 'temperature'
  | 'bloom'
  | 'extraction';

export type EpisodeTheme = 'grid-cream' | 'clean-paper' | 'dark-studio';
export type AccentTone = 'phin' | 'matcha' | 'amber' | 'terracotta';
export type HostFrameStyle = 'full' | 'box4x3';
export type HostTransitionType = 'expand-grid' | 'fade-grid' | 'flash-grid';

export interface SceneClipManifest {
  clipId: string;
  name: string;
  frameCount: number;
  fps: number;
  durationSec: number;
  width: number;
  height: number;
  hasAlpha: boolean;
  fitMode: 'contain' | 'cover';
  format: 'png';
  pattern: string;
}

export interface HostManifest {
  slot: 'intro' | 'outro';
  frameCount: number;
  fps: number;
  durationSec: number;
  width: number;
  height: number;
  fitMode: 'crop' | 'box4x3';
  format: 'png' | 'webp';
  pattern: string;
  isPlaceholder?: boolean;
  sourceFile?: string | null;
}

export interface HostBumperConfig {
  enabled: boolean;
  slot: 'intro' | 'outro';
  frameStyle: HostFrameStyle;
  titleTop: string;
  subtitleEpisode: string;
  ttsText: string;
  normalizedTtsText?: string;
  ttsCacheHash?: string;
  audioFile: string;
  durationSec: number;
  ttsDurationSec?: number;
  startSec?: number;
  sfxFile?: string;
  transitionType: HostTransitionType;
  transitionFrames: number;
  overlayStartSec: number;
  overlayEndSec: number;
  showRetroVignette: boolean;
}

export interface SpecItem {
  label: string;
  value: string;
  note: string;
  accent: AccentTone;
}

export interface CostComparison {
  title: string;
  unitLabel: string;
  homeLabel: string;
  homeCostK: number;
  marketLabel: string;
  marketCostMinK: number;
  marketCostMaxK: number;
  savingsBadge?: string;
}

export interface SummaryCardConfig {
  eyebrow?: string;
  cardTitle?: string;
  badgeText?: string;
  footerText?: string;
  footerBrand?: string;
  showCostChart?: boolean;
}

export type KenBurnsMode = 'auto' | 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'none';

export interface SceneVisualConfig {
  badge?: string;
  headline?: string;
  highlightValue?: string;
  highlightUnit?: string;
  leftTitle?: string;
  leftNote?: string;
  rightTitle?: string;
  rightNote?: string;
  gaugeMin?: number;
  gaugeMax?: number;
  gaugeDanger?: number;
  gaugeTarget?: number;
  gaugeUnit?: string;
  timerSeconds?: number;
  timerLabel?: string;
  bullets?: string[];
  kenBurns?: KenBurnsMode;
  svgAsset?: string | null;
  clipId?: string | null;
  motionFit?: 'contain' | 'cover';
  motionLoop?: boolean;
  svgLoopSec?: number;
}

export interface EpisodeScene {
  id: string;
  type: SceneType;
  enabled?: boolean;
  stepLabel: string;
  title: string;
  displayText: string;
  ttsText: string;
  normalizedTtsText?: string;
  imageAsset?: string | null;
  visual?: SceneVisualConfig;
  audioFile: string;
  startSec: number;
  durationSec: number;
  paddingAfterSec: number;
  wordTimings: Array<{ word: string; startSec: number; endSec: number }>;
  translations?: Record<string, { title: string; displayText: string; ttsText: string }>;
}

export interface EpisodeData {
  id: string;
  labCode: string;
  series: string;
  channel: string;
  lang: string;
  supportedLangs: string[];
  title: string;
  subtitle: string;
  disclaimer: string;
  translations?: Record<string, { title: string; subtitle: string; disclaimer: string }>;
  video: {
    width: number;
    height: number;
    fps: number;
    paddingSec: number;
    tailHoldSec: number;
  };
  audio: {
    fullAudioPath: string;
    bgmPath: string | null;
    bgmVolumeDb?: number;
    voiceId?: string;
    useWhisper?: boolean;
    ttsMode: string;
    totalDurationSec: number;
  };
  topLabel?: string;
  theme?: EpisodeTheme;
  showSubtitles?: boolean;
  hostIntro?: HostBumperConfig;
  hostOutro?: HostBumperConfig;
  summaryCard?: SummaryCardConfig;
  specItems?: SpecItem[];
  costCompare?: CostComparison;
  spec?: Record<string, unknown>;
  scenes: EpisodeScene[];
}

export interface EpisodeSummary {
  id: string;
  labCode: string;
  series: string;
  title: string;
  lang: string;
  ttsMode: string;
  voiceId: string;
  totalDurationSec: number;
  sceneCount: number;
  hasAudio: boolean;
  hasMp4: boolean;
  mp4Url: string | null;
  mp4SizeBytes: number;
  mp4UpdatedAt: string | null;
  hasPreviewMp4: boolean;
  previewMp4Url: string | null;
  snapshots: Array<{ name: string; url: string; updatedAt: string }>;
}

export interface VoicePreset {
  id: string;
  label: string;
  description: string;
  gender: string;
  featuredRank: number | null;
  isDefault: boolean;
}

export interface EnvironmentStatus {
  nodeVersion: string;
  pythonAvailable: boolean;
  ffmpegAvailable: boolean;
  ffprobeAvailable: boolean;
  vieneuInstalled: boolean;
  fasterWhisperInstalled: boolean;
  bgmCount: number;
  imageCount: number;
}

export interface AssetItem {
  name: string;
  path: string;
  sizeBytes: number;
  kind: 'image' | 'svg' | 'audio';
}

export interface StudioJob {
  id: string;
  type: 'audio' | 'snapshots' | 'preview' | 'full' | 'pipeline';
  episodeId: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  stage: string;
  progressPct: number;
  commandLabel: string;
  logs: string[];
  startedAt: string;
  finishedAt: string | null;
  exitCode: number | null;
}
