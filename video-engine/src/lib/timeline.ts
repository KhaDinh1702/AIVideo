import type {
  ActiveSceneState,
  EpisodeData,
  EpisodeScene,
  HostBumperConfig,
  HostManifest,
  HostManifestMap,
  VideoMeta,
} from '../types';
import { clamp } from './easing';

export interface SubtitleToken {
  text: string;
  startSec: number;
  endSec: number;
  state: 'past' | 'active' | 'upcoming';
}

export type ResolvedTimelineFrame =
  | {
      kind: 'host-intro';
      config: HostBumperConfig;
      manifest: HostManifest;
      localFrame: number;
      totalBumperFrames: number;
      localSec: number;
      durationSec: number;
    }
  | {
      kind: 'body';
      active: ActiveSceneState;
    }
  | {
      kind: 'host-outro';
      config: HostBumperConfig;
      manifest: HostManifest;
      localFrame: number;
      totalBumperFrames: number;
      localSec: number;
      durationSec: number;
    };

export function resolveHostBumperDurationSec(
  config: HostBumperConfig | undefined,
  manifest: HostManifest | null,
  defaultPaddingSec: number,
): number {
  if (!config?.enabled || !manifest || manifest.frameCount <= 0) {
    return 0;
  }
  const clipDur = manifest.durationSec > 0 ? manifest.durationSec : manifest.frameCount / Math.max(1, manifest.fps);
  const ttsRequired = config.ttsDurationSec && config.ttsDurationSec > 0
    ? config.ttsDurationSec + defaultPaddingSec
    : 0;
  return Math.max(clipDur, ttsRequired, config.durationSec || 0);
}

export function getEnabledScenes(episode: EpisodeData): EpisodeScene[] {
  const active = episode.scenes.filter((s) => s.enabled !== false);
  return active.length > 0 ? active : episode.scenes;
}

/**
 * Recompute sequential startSec offsets from scene durations when live-editing
 * (reordering, adding, toggling enabled) so preview scrubbing never overlaps.
 */
function buildSequencedScenes(
  scenes: EpisodeScene[],
  introDur: number,
  defaultPad: number,
): Array<{ scene: EpisodeScene; startSec: number; spanSec: number }> {
  let cursor = introDur;
  return scenes.map((scene) => {
    const dur = Math.max(0.5, scene.durationSec || 4.5);
    const pad = Math.max(0, scene.paddingAfterSec ?? defaultPad);
    const startSec = cursor;
    cursor += dur + pad;
    return { scene, startSec, spanSec: dur + pad };
  });
}

export function computeTotalDurationSec(
  episode: EpisodeData,
  manifests: HostManifestMap = { intro: null, outro: null },
): number {
  const defaultPad = episode.video.paddingSec ?? 0.35;
  const introDur = resolveHostBumperDurationSec(episode.hostIntro, manifests.intro, defaultPad);
  const outroDur = resolveHostBumperDurationSec(episode.hostOutro, manifests.outro, defaultPad);
  const enabledScenes = getEnabledScenes(episode);
  const sequenced = buildSequencedScenes(enabledScenes, introDur, defaultPad);

  const last = sequenced[sequenced.length - 1];
  const computedFromScenes = last ? last.startSec + last.spanSec + outroDur : introDur + outroDur;

  const hasDisabled = enabledScenes.length !== episode.scenes.length;
  if (!hasDisabled && episode.audio.totalDurationSec > 0) {
    return Math.max(episode.audio.totalDurationSec, computedFromScenes);
  }
  return Math.max(1, computedFromScenes);
}

export function computeTotalFrames(
  episode: EpisodeData,
  manifests: HostManifestMap = { intro: null, outro: null },
): number {
  const durationSec = computeTotalDurationSec(episode, manifests);
  return Math.max(1, Math.ceil(durationSec * episode.video.fps));
}

export function buildVideoMeta(
  episode: EpisodeData,
  manifests: HostManifestMap = { intro: null, outro: null },
): VideoMeta {
  const fps = episode.video.fps;
  const defaultPad = episode.video.paddingSec ?? 0.35;
  const introDur = resolveHostBumperDurationSec(episode.hostIntro, manifests.intro, defaultPad);
  const outroDur = resolveHostBumperDurationSec(episode.hostOutro, manifests.outro, defaultPad);
  const totalDurationSec = computeTotalDurationSec(episode, manifests);
  const totalFrames = computeTotalFrames(episode, manifests);

  const introFrames = introDur > 0 ? Math.round(introDur * fps) : 0;
  const transitionFrames = Math.max(1, episode.hostIntro?.transitionFrames ?? 14);

  const hostIntroMeta =
    introFrames > 0 && episode.hostIntro
      ? {
          enabled: true,
          startFrame: 0,
          endFrame: introFrames - 1,
          midFrame: clamp(
            Math.round(((episode.hostIntro.overlayStartSec + episode.hostIntro.overlayEndSec) / 2) * fps),
            1,
            Math.max(1, introFrames - transitionFrames - 1),
          ),
          transitionFrame: clamp(
            introFrames - Math.max(2, Math.floor(transitionFrames / 2)),
            0,
            introFrames - 1,
          ),
        }
      : {
          enabled: false,
          startFrame: 0,
          endFrame: 0,
          midFrame: 0,
          transitionFrame: 0,
        };

  const enabledScenes = getEnabledScenes(episode);
  const sequenced = buildSequencedScenes(enabledScenes, introDur, defaultPad);
  const scenes = sequenced.map(({ scene, startSec, spanSec }) => {
    const startFrame = Math.round(startSec * fps);
    const endFrame = Math.min(totalFrames - 1, Math.round((startSec + spanSec) * fps) - 1);
    const snapshotTargetSec = startSec + Math.max(0.5, scene.durationSec || 4.5) * 0.65;
    const midFrame = clamp(
      Math.round(snapshotTargetSec * fps),
      startFrame,
      Math.max(startFrame, endFrame),
    );
    return {
      id: scene.id,
      type: scene.type,
      startFrame,
      endFrame: Math.max(startFrame, endFrame),
      midFrame,
    };
  });

  const outroFrames = outroDur > 0 ? Math.round(outroDur * fps) : 0;
  const hostOutroMeta =
    outroFrames > 0
      ? {
          enabled: true,
          startFrame: Math.max(0, totalFrames - outroFrames),
          endFrame: totalFrames - 1,
        }
      : {
          enabled: false,
          startFrame: 0,
          endFrame: 0,
        };

  return {
    episodeId: episode.id,
    width: episode.video.width,
    height: episode.video.height,
    fps,
    totalFrames,
    totalDurationSec,
    hostIntro: hostIntroMeta,
    hostOutro: hostOutroMeta,
    scenes,
  };
}

export function resolveActiveScene(
  episode: EpisodeData,
  frame: number,
  introDurSec = 0,
  totalFramesOverride?: number,
): ActiveSceneState {
  const fps = episode.video.fps;
  const defaultPad = episode.video.paddingSec ?? 0.35;
  const totalFrames = totalFramesOverride ?? computeTotalFrames(episode);
  const safeFrame = clamp(Math.floor(frame), 0, totalFrames - 1);
  const currentSec = safeFrame / fps;

  const enabledScenes = getEnabledScenes(episode);
  const sequenced = buildSequencedScenes(enabledScenes, introDurSec, defaultPad);

  const firstStart = sequenced[0]?.startSec ?? introDurSec;
  let chosenIndex = currentSec < firstStart ? 0 : sequenced.length - 1;
  for (let i = 0; i < sequenced.length; i += 1) {
    const item = sequenced[i];
    const nextStart =
      i + 1 < sequenced.length
        ? sequenced[i + 1].startSec
        : item.startSec + item.spanSec + 10;
    if (currentSec >= item.startSec && currentSec < nextStart) {
      chosenIndex = i;
      break;
    }
  }

  const chosen = sequenced[chosenIndex];
  const scene = chosen.scene;
  const scStart = chosen.startSec;
  const sceneTotalSec = Math.max(0.1, chosen.spanSec);
  const localSec = Math.max(0, currentSec - scStart);
  const localFrame = Math.max(0, safeFrame - Math.round(scStart * fps));
  const progress = clamp(localSec / sceneTotalSec, 0, 1);
  const speechProgress = clamp(localSec / Math.max(0.1, scene.durationSec || 4.5), 0, 1);

  return {
    scene,
    sceneIndex: chosenIndex,
    localSec,
    localFrame,
    sceneTotalSec,
    progress,
    speechProgress,
  };
}

export function resolveTimelineFrame(
  episode: EpisodeData,
  frame: number,
  manifests: HostManifestMap = { intro: null, outro: null },
): ResolvedTimelineFrame {
  const fps = episode.video.fps;
  const defaultPad = episode.video.paddingSec ?? 0.35;
  const totalFrames = computeTotalFrames(episode, manifests);
  const safeFrame = clamp(Math.floor(frame), 0, totalFrames - 1);

  const introDur = resolveHostBumperDurationSec(episode.hostIntro, manifests.intro, defaultPad);
  const introFrames = introDur > 0 ? Math.round(introDur * fps) : 0;

  if (introFrames > 0 && episode.hostIntro && manifests.intro && safeFrame < introFrames) {
    return {
      kind: 'host-intro',
      config: episode.hostIntro,
      manifest: manifests.intro,
      localFrame: safeFrame,
      totalBumperFrames: introFrames,
      localSec: safeFrame / fps,
      durationSec: introDur,
    };
  }

  const outroDur = resolveHostBumperDurationSec(episode.hostOutro, manifests.outro, defaultPad);
  const outroFrames = outroDur > 0 ? Math.round(outroDur * fps) : 0;
  const outroStartFrame = totalFrames - outroFrames;

  if (outroFrames > 0 && episode.hostOutro && manifests.outro && safeFrame >= outroStartFrame) {
    const localFrame = safeFrame - outroStartFrame;
    return {
      kind: 'host-outro',
      config: episode.hostOutro,
      manifest: manifests.outro,
      localFrame,
      totalBumperFrames: outroFrames,
      localSec: localFrame / fps,
      durationSec: outroDur,
    };
  }

  return {
    kind: 'body',
    active: resolveActiveScene(episode, safeFrame, introDur, totalFrames),
  };
}

export function buildSubtitleTokens(scene: EpisodeScene, localSec: number): SubtitleToken[] {
  const displayWords = scene.displayText.trim().split(/\s+/).filter(Boolean);
  if (displayWords.length === 0) {
    return [];
  }

  const hasMatchingWhisper =
    scene.wordTimings.length > 0 &&
    Math.abs(scene.wordTimings.length - displayWords.length) <=
      Math.max(3, Math.floor(displayWords.length * 0.25));

  if (hasMatchingWhisper) {
    return displayWords.map((word, idx) => {
      const mappedIdx = Math.min(
        scene.wordTimings.length - 1,
        Math.floor((idx / displayWords.length) * scene.wordTimings.length),
      );
      const timing = scene.wordTimings[mappedIdx];
      const state: SubtitleToken['state'] =
        localSec < timing.startSec ? 'upcoming' : localSec <= timing.endSec ? 'active' : 'past';
      return {
        text: word,
        startSec: timing.startSec,
        endSec: timing.endSec,
        state,
      };
    });
  }

  const speechDur = Math.max(0.2, scene.durationSec);
  const weights = displayWords.map((w) => {
    const cleanLen = w.replace(/[^A-Za-zÀ-ỹ0-9]/g, '').length;
    const pauseBonus = /[,.;:!?—→]$/.test(w) ? 2.5 : 0;
    return Math.max(2, cleanLen) + pauseBonus;
  });
  const totalWeight = weights.reduce((acc, val) => acc + val, 0);

  let cursor = 0;
  return displayWords.map((word, idx) => {
    const slice = (weights[idx] / totalWeight) * speechDur;
    const startSec = cursor;
    const endSec = cursor + slice;
    cursor = endSec;

    const state: SubtitleToken['state'] =
      localSec < startSec ? 'upcoming' : localSec <= endSec ? 'active' : 'past';

    return {
      text: word,
      startSec,
      endSec,
      state,
    };
  });
}
