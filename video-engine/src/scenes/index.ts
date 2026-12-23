import type { ComponentType } from 'react';
import type { SceneRenderProps, SceneType } from '../types';
import { HookScene } from './HookScene';
import { DoseGrindScene } from './DoseGrindScene';
import { TemperatureScene } from './TemperatureScene';
import { BloomScene } from './BloomScene';
import { ExtractionScene } from './ExtractionScene';
import { SummaryCardScene } from './SummaryCardScene';
import { UniversalTitleHeroScene } from './universal/UniversalTitleHeroScene';
import { UniversalChecklistScene } from './universal/UniversalChecklistScene';
import { UniversalCompareScene } from './universal/UniversalCompareScene';
import { UniversalStepScene } from './universal/UniversalStepScene';
import { UniversalGaugeScene } from './universal/UniversalGaugeScene';
import { UniversalTimerScene } from './universal/UniversalTimerScene';
import { UniversalShowcaseScene } from './universal/UniversalShowcaseScene';
import { UniversalFrictionMotionScene } from './universal/UniversalFrictionMotionScene';

export const SCENE_REGISTRY: Record<SceneType, ComponentType<SceneRenderProps>> = {
  // Universal Motion-Graphic Frame & Table Templates (for ANY topic)
  'title-hero': UniversalTitleHeroScene,
  checklist: UniversalChecklistScene,
  compare: UniversalCompareScene,
  'step-card': UniversalStepScene,
  'metric-gauge': UniversalGaugeScene,
  'timer-step': UniversalTimerScene,
  showcase: UniversalShowcaseScene,
  'friction-motion': UniversalFrictionMotionScene,
  'summary-card': SummaryCardScene,
  // Specialized Vietnamese Phin Coffee SVG scenes
  hook: HookScene,
  'dose-grind': DoseGrindScene,
  temperature: TemperatureScene,
  bloom: BloomScene,
  extraction: ExtractionScene,
};
