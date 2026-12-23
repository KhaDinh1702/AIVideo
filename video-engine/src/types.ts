export type SceneType =
  // Universal motion-graphic frame & table templates (work for ANY topic)
  | 'title-hero'
  | 'checklist'
  | 'compare'
  | 'step-card'
  | 'metric-gauge'
  | 'timer-step'
  | 'showcase'
  | 'friction-motion'
  | 'summary-card'
  // Specialized Vietnamese Phin SVG scenes (LAB #001)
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

export interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface SceneTranslation {
  title: string;
  displayText: string;
  ttsText: string;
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
  imagePrompt?: string;
  visual?: SceneVisualConfig;
  audioFile: string;
  startSec: number;
  durationSec: number;
  paddingAfterSec: number;
  wordTimings: WordTiming[];
  translations?: Record<string, SceneTranslation>;
}

export interface LegacyPhinSpec {
  coffeeDoseG: number;
  grindLabel: string;
  waterTempMinC: number;
  waterTempMaxC: number;
  waterTempTargetC: number;
  bloomWaterMl: number;
  bloomSec: number;
  mainWaterMl: number;
  extractMinMin: number;
  extractMaxMin: number;
  yieldMl: number;
  condensedMilkG: number;
  homeCostK: number;
  cafeCostMinK: number;
  cafeCostMaxK: number;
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
  translations?: Record<
    string,
    {
      title: string;
      subtitle: string;
      disclaimer: string;
    }
  >;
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
  /** Optional custom top-left watermark/label (empty string hides it completely) */
  topLabel?: string;
  /** Visual canvas theme for frame & table templates */
  theme?: EpisodeTheme;
  /** Show or hide bottom karaoke subtitles globally (default: true) */
  showSubtitles?: boolean;
  /** Optional reusable Host Intro bumper (backward compatible when omitted or disabled) */
  hostIntro?: HostBumperConfig;
  /** Optional reusable Host Outro bumper (disabled by default) */
  hostOutro?: HostBumperConfig;
  /** Customizable summary card labels & cost chart toggle */
  summaryCard?: SummaryCardConfig;
  specItems?: SpecItem[];
  costCompare?: CostComparison;
  spec?: LegacyPhinSpec;
  scenes: EpisodeScene[];
}

export interface ActiveSceneState {
  scene: EpisodeScene;
  sceneIndex: number;
  localSec: number;
  localFrame: number;
  sceneTotalSec: number;
  progress: number;
  speechProgress: number;
}

export interface SceneRenderProps {
  episode: EpisodeData;
  scene: EpisodeScene;
  localSec: number;
  localFrame: number;
  fps: number;
  progress: number;
  speechProgress: number;
}

export interface HostManifestMap {
  intro: HostManifest | null;
  outro: HostManifest | null;
}

export interface VideoMeta {
  episodeId: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  totalDurationSec: number;
  hostIntro?: {
    enabled: boolean;
    startFrame: number;
    endFrame: number;
    midFrame: number;
    transitionFrame: number;
  };
  hostOutro?: {
    enabled: boolean;
    startFrame: number;
    endFrame: number;
  };
  scenes: Array<{
    id: string;
    type: SceneType;
    startFrame: number;
    endFrame: number;
    midFrame: number;
  }>;
}

declare global {
  interface Window {
    __setFrame?: (frame: number) => void;
    __videoMeta?: VideoMeta;
  }
}
