import { describe, expect, it } from 'vitest';
import type { EpisodeData, EpisodeScene } from '../types';
import {
  computeSceneStatus,
  computeStudioTimeline,
  createStarterScene,
} from './sceneCatalog';

function makeScene(overrides: Partial<EpisodeScene> = {}): EpisodeScene {
  return {
    id: 'scene-01',
    type: 'title-hero',
    enabled: true,
    stepLabel: '01',
    title: 'Mở đầu',
    displayText: 'Nội dung mẫu ngắn gọn',
    ttsText: 'Nội dung mẫu ngắn gọn',
    imageAsset: null,
    visual: { highlightValue: '3 BƯỚC' },
    audioFile: '/audio/scene-01.wav',
    startSec: 0,
    durationSec: 4.5,
    paddingAfterSec: 0.35,
    wordTimings: [],
    ...overrides,
  };
}

describe('sceneCatalog & studio timeline', () => {
  it('flags missing TTS and missing showcase image accurately', () => {
    const okScene = makeScene();
    expect(computeSceneStatus(okScene, true)).toEqual({
      hasTts: true,
      hasMediaOrData: true,
      warning: null,
    });

    const noTts = computeSceneStatus(okScene, false);
    expect(noTts.hasTts).toBe(false);
    expect(noTts.warning).toContain('TTS');

    const emptyMedia = computeSceneStatus(makeScene({ type: 'showcase', imageAsset: null }), true);
    expect(emptyMedia.warning).toContain('chưa gắn ảnh');
  });

  it('skips disabled scenes when computing proportional timeline segments', () => {
    const episode: EpisodeData = {
      id: 'ep-test',
      labCode: 'EP #01',
      series: 'STUDIO',
      channel: 'Viet Pantry Lab',
      lang: 'vi',
      supportedLangs: ['vi'],
      title: 'Test',
      subtitle: '',
      disclaimer: '',
      video: { width: 1080, height: 1920, fps: 30, paddingSec: 0.35, tailHoldSec: 0.4 },
      audio: { fullAudioPath: '/audio/full.wav', bgmPath: null, ttsMode: 'vieneu', totalDurationSec: 10 },
      scenes: [
        makeScene({ id: 's1', durationSec: 4.0, enabled: true }),
        makeScene({ id: 's2', durationSec: 5.0, enabled: false }),
        makeScene({ id: 's3', durationSec: 6.0, enabled: true }),
      ],
    };

    const tl = computeStudioTimeline(episode, null, { s1: true, s3: true });
    expect(tl.segments.map((s) => s.sceneId)).toEqual(['s1', 's3']);
    expect(tl.totalDurationSec).toBeCloseTo(4.35 + 6.35, 2);
  });

  it('creates valid starter scenes with unique ids', () => {
    const s = createStarterScene('ep-002', 'checklist', 1);
    expect(s.type).toBe('checklist');
    expect(s.enabled).toBe(true);
    expect(s.audioFile).toContain('/audio/ep-002/');
    expect(s.visual?.bullets?.length).toBeGreaterThan(0);
  });
});
