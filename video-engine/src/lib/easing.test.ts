import { describe, expect, it } from 'vitest';
import episodeData from '../../data/lab-001-ca-phe-phin.json';
import type { EpisodeData } from '../types';
import { clamp, easeInOutQuad, easeOutCubic, interpolate, spring01 } from './easing';
import {
  buildSubtitleTokens,
  buildVideoMeta,
  computeTotalFrames,
  resolveActiveScene,
  resolveTimelineFrame,
} from './timeline';
import type { HostManifest } from '../types';

const episode = episodeData as EpisodeData;

describe('easing utilities', () => {
  it('clamps values cleanly within bounds', () => {
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
    expect(clamp(5, 0, 1)).toBe(1);
  });

  it('produces deterministic easing and spring endpoints', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeInOutQuad(0.5)).toBe(0.5);
    expect(spring01(0)).toBe(0);
    expect(spring01(1)).toBe(1);
    expect(spring01(0.35)).toBeGreaterThan(0.8);
  });

  it('interpolates between input and output ranges', () => {
    expect(interpolate(15, [0, 30], [100, 92])).toBe(96);
    expect(interpolate(-10, [0, 30], [100, 92])).toBe(100);
    expect(interpolate(45, [0, 30], [100, 92])).toBe(92);
  });
});

describe('timeline resolution', () => {
  it('resolves total frames and all 6 scenes from episode JSON', () => {
    const meta = buildVideoMeta(episode);
    expect(meta.width).toBe(1080);
    expect(meta.height).toBe(1920);
    expect(meta.fps).toBe(30);
    expect(meta.scenes).toHaveLength(6);
    expect(meta.totalFrames).toBe(computeTotalFrames(episode));
    expect(meta.totalDurationSec).toBeGreaterThan(20);
  });

  it('maps frame 0 to hook and final frame to summary-card', () => {
    const startState = resolveActiveScene(episode, 0);
    expect(startState.scene.type).toBe('hook');
    expect(startState.sceneIndex).toBe(0);

    const endState = resolveActiveScene(episode, computeTotalFrames(episode) - 1);
    expect(endState.scene.type).toBe('summary-card');
    expect(endState.sceneIndex).toBe(5);
  });

  it('highlights active subtitle words deterministically', () => {
    const firstScene = episode.scenes[0];
    const midTokens = buildSubtitleTokens(firstScene, firstScene.durationSec * 0.5);
    expect(midTokens.length).toBeGreaterThan(5);
    expect(midTokens.some((t) => t.state === 'active')).toBe(true);
    expect(midTokens.some((t) => t.state === 'past')).toBe(true);
    expect(midTokens.some((t) => t.state === 'upcoming')).toBe(true);
  });

  it('prepends hostIntro deterministically when enabled and manifest exists, and stays backward compatible when disabled', () => {
    const introManifest: HostManifest = {
      slot: 'intro',
      frameCount: 135,
      fps: 30,
      durationSec: 4.5,
      width: 1080,
      height: 810,
      fitMode: 'box4x3',
      format: 'png',
      pattern: 'assets/host/intro_frames/%04d.png',
    };

    const withIntro = resolveTimelineFrame(episode, 10, { intro: introManifest, outro: null });
    expect(withIntro.kind).toBe('host-intro');

    const disabledEpisode: EpisodeData = {
      ...episode,
      hostIntro: episode.hostIntro ? { ...episode.hostIntro, enabled: false } : undefined,
    };
    const withoutIntro = resolveTimelineFrame(disabledEpisode, 0, {
      intro: introManifest,
      outro: null,
    });
    expect(withoutIntro.kind).toBe('body');
  });
});
