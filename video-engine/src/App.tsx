import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveSceneState, EpisodeData, HostManifest, HostManifestMap } from './types';
import { clamp, easeInOutQuad } from './lib/easing';
import { buildVideoMeta, resolveTimelineFrame } from './lib/timeline';
import { SpecFrame } from './components/SpecFrame';
import { HostIntroScene } from './scenes/HostIntroScene';
import { CinematicImageScene } from './scenes/CinematicImageScene';
import { invalidateFrictionSvgCache } from './components/FrictionSvgLayer';
import { SCENE_REGISTRY } from './scenes';

const BUNDLED_EPISODES = import.meta.glob('../data/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, EpisodeData>;

const CROSSFADE_FRAMES = 10;

function getBundledEpisode(episodeId: string): EpisodeData {
  const exactKey = `../data/${episodeId}.json`;
  if (BUNDLED_EPISODES[exactKey]) return BUNDLED_EPISODES[exactKey];
  const byId = Object.values(BUNDLED_EPISODES).find((ep) => ep.id === episodeId);
  if (byId) return byId;
  const first = Object.values(BUNDLED_EPISODES)[0];
  if (!first) throw new Error('Không tìm thấy file JSON tập nào trong video-engine/data/.');
  return first;
}

function readInitialParams(): {
  isRenderMode: boolean;
  isEmbedMode: boolean;
  initialFrame: number;
  episodeId: string;
} {
  const params = new URLSearchParams(window.location.search);
  const isRenderMode = params.get('render') === '1';
  const isEmbedMode = params.get('embed') === '1';
  const frameParam = Number(params.get('frame') ?? '0');
  const initialFrame = Number.isFinite(frameParam) && frameParam >= 0 ? Math.floor(frameParam) : 0;
  const episodeId = (params.get('episode') ?? 'lab-001-ca-phe-phin').trim() || 'lab-001-ca-phe-phin';
  return { isRenderMode, isEmbedMode, initialFrame, episodeId };
}

async function fetchManifestSafe(slot: 'intro' | 'outro'): Promise<HostManifest | null> {
  try {
    const res = await fetch(`/assets/host/${slot}_frames/manifest.json`);
    if (!res.ok) return null;
    const data = (await res.json()) as HostManifest;
    if (!data || typeof data.frameCount !== 'number' || data.frameCount <= 0) return null;
    return data;
  } catch {
    return null;
  }
}

function renderBodyStage(
  episode: EpisodeData,
  active: ActiveSceneState,
  fps: number,
  currentSec: number,
  totalDurationSec: number,
  showSafeZoneGuides: boolean,
  showCenterGuides: boolean,
) {
  const isCoverFriction =
    active.scene.type === 'friction-motion' &&
    active.scene.visual?.motionFit === 'cover' &&
    Boolean(active.scene.visual?.svgAsset || active.scene.visual?.clipId);
  const useEditorialImage =
    Boolean(active.scene.imageAsset) &&
    active.scene.type !== 'summary-card' &&
    active.scene.type !== 'friction-motion';
  const isFullBleedStage = useEditorialImage || isCoverFriction;
  const ActiveSceneComponent = SCENE_REGISTRY[active.scene.type];

  return (
    <SpecFrame
      episode={episode}
      scene={active.scene}
      sceneIndex={active.sceneIndex}
      sceneProgress={active.progress}
      localSec={active.localSec}
      currentSec={currentSec}
      totalDurationSec={totalDurationSec}
      isFullBleedImage={isFullBleedStage}
      showSafeZoneGuides={showSafeZoneGuides}
      showCenterGuides={showCenterGuides}
    >
      {useEditorialImage ? (
        <CinematicImageScene
          episode={episode}
          scene={active.scene}
          sceneIndex={active.sceneIndex}
          progress={active.progress}
        />
      ) : (
        <ActiveSceneComponent
          episode={episode}
          scene={active.scene}
          localSec={active.localSec}
          localFrame={active.localFrame}
          fps={fps}
          progress={active.progress}
          speechProgress={active.speechProgress}
        />
      )}
    </SpecFrame>
  );
}

export function App() {
  const { isRenderMode, isEmbedMode, initialFrame, episodeId } = useMemo(() => readInitialParams(), []);
  const [episode, setEpisode] = useState<EpisodeData>(() => getBundledEpisode(episodeId));
  const [manifests, setManifests] = useState<HostManifestMap>({ intro: null, outro: null });
  const [manifestsReady, setManifestsReady] = useState(false);

  const videoMeta = useMemo(() => buildVideoMeta(episode, manifests), [episode, manifests]);
  const [frame, setFrame] = useState<number>(() =>
    clamp(initialFrame, 0, Math.max(0, videoMeta.totalFrames - 1)),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [showSafeZoneGuides, setShowSafeZoneGuides] = useState(false);
  const [showCenterGuides, setShowCenterGuides] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }));

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const frameRef = useRef(frame);
  frameRef.current = frame;

  useEffect(() => {
    let active = true;
    const loadManifests = async () => {
      const introSlot = episode.hostIntro?.slot ?? 'intro';
      const outroSlot = episode.hostOutro?.slot ?? 'outro';
      const [intro, outro] = await Promise.all([
        episode.hostIntro?.enabled ? fetchManifestSafe(introSlot) : Promise.resolve(null),
        episode.hostOutro?.enabled ? fetchManifestSafe(outroSlot) : Promise.resolve(null),
      ]);
      if (active) {
        setManifests({ intro, outro });
        setManifestsReady(true);
      }
    };
    void loadManifests();
    return () => {
      active = false;
    };
  }, [
    episode.hostIntro?.enabled,
    episode.hostIntro?.slot,
    episode.hostOutro?.enabled,
    episode.hostOutro?.slot,
  ]);

  useEffect(() => {
    if (isRenderMode) return undefined;
    let active = true;
    const loadLatest = async () => {
      try {
        const res = await fetch(`/api/episodes/${encodeURIComponent(episodeId)}`);
        if (!res.ok) return;
        const fresh = (await res.json()) as EpisodeData;
        if (active && fresh && Array.isArray(fresh.scenes) && fresh.scenes.length > 0) {
          setEpisode(fresh);
        }
      } catch {
        // Fallback to bundled JSON
      }
    };
    void loadLatest();
    return () => {
      active = false;
    };
  }, [episodeId, isRenderMode]);

  useEffect(() => {
    setFrame((prev) => clamp(prev, 0, Math.max(0, videoMeta.totalFrames - 1)));
  }, [videoMeta.totalFrames]);

  const setDeterministicFrame = useCallback(
    (nextFrame: number) => {
      const clamped = clamp(Math.floor(nextFrame), 0, Math.max(0, videoMeta.totalFrames - 1));
      setFrame(clamped);
    },
    [videoMeta.totalFrames],
  );

  useEffect(() => {
    if (!manifestsReady) return undefined;
    window.__setFrame = setDeterministicFrame;
    window.__videoMeta = videoMeta;
    return () => {
      delete window.__setFrame;
      delete window.__videoMeta;
    };
  }, [manifestsReady, setDeterministicFrame, videoMeta]);

  useEffect(() => {
    if (isRenderMode) return undefined;
    const handleResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isRenderMode]);

  useEffect(() => {
    if (isRenderMode || !isPlaying) return undefined;

    let rafId = 0;
    const startWallMs = performance.now();
    const startFrame = frameRef.current;

    const audioEl = audioRef.current;
    if (audioEl) {
      audioEl.currentTime = startFrame / videoMeta.fps;
      audioEl.play().catch(() => {});
    }

    const tick = (nowMs: number) => {
      const elapsedSec = (nowMs - startWallMs) / 1000;
      const next = startFrame + Math.floor(elapsedSec * videoMeta.fps);
      if (next >= videoMeta.totalFrames - 1) {
        setFrame(videoMeta.totalFrames - 1);
        setIsPlaying(false);
        return;
      }
      setFrame(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (audioEl) audioEl.pause();
    };
  }, [isRenderMode, isPlaying, videoMeta.fps, videoMeta.totalFrames]);

  useEffect(() => {
    if (!isEmbedMode) return undefined;
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data as Record<string, unknown> | null;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'STUDIO_SYNC_EPISODE' && msg.episode && typeof msg.episode === 'object') {
        setEpisode(msg.episode as EpisodeData);
      } else if (msg.type === 'STUDIO_SET_FRAME' && typeof msg.frame === 'number') {
        setIsPlaying(false);
        setFrame(clamp(Math.floor(msg.frame), 0, Math.max(0, videoMeta.totalFrames - 1)));
      } else if (msg.type === 'STUDIO_SET_PLAYING' && typeof msg.playing === 'boolean') {
        if (msg.playing && frameRef.current >= videoMeta.totalFrames - 1) {
          setFrame(0);
        }
        setIsPlaying(msg.playing);
      } else if (msg.type === 'STUDIO_SET_GUIDES') {
        if (typeof msg.safeZone === 'boolean') setShowSafeZoneGuides(msg.safeZone);
        if (typeof msg.centerGrid === 'boolean') setShowCenterGuides(msg.centerGrid);
      } else if (msg.type === 'STUDIO_INVALIDATE_SVG') {
        invalidateFrictionSvgCache(typeof msg.path === 'string' ? msg.path : undefined);
        window.dispatchEvent(new Event('friction-svg-invalidated'));
      }
    };
    window.addEventListener('message', handleMessage);
    window.parent?.postMessage({ type: 'ENGINE_READY', episodeId }, '*');
    return () => window.removeEventListener('message', handleMessage);
  }, [isEmbedMode, episodeId, videoMeta.totalFrames]);

  const resolved = resolveTimelineFrame(episode, frame, manifests);
  const currentSec = frame / videoMeta.fps;
  const showGuides = !isRenderMode && showSafeZoneGuides;
  const showGrid = !isRenderMode && showCenterGuides;

  useEffect(() => {
    if (!isEmbedMode) return;
    window.parent?.postMessage(
      {
        type: 'ENGINE_FRAME_UPDATE',
        frame,
        totalFrames: videoMeta.totalFrames,
        totalDurationSec: videoMeta.totalDurationSec,
        fps: videoMeta.fps,
        isPlaying,
        kind: resolved.kind,
        activeSceneId: resolved.kind === 'body' ? resolved.active.scene.id : null,
      },
      '*',
    );
  }, [
    isEmbedMode,
    frame,
    videoMeta.totalFrames,
    videoMeta.totalDurationSec,
    videoMeta.fps,
    isPlaying,
    resolved.kind,
    resolved.kind === 'body' ? resolved.active.scene.id : null,
  ]);

  let stage: React.ReactNode;
  if (resolved.kind === 'host-intro' || resolved.kind === 'host-outro') {
    stage = (
      <div className="relative" style={{ width: videoMeta.width, height: videoMeta.height }}>
        <HostIntroScene
          config={resolved.config}
          manifest={resolved.manifest}
          localFrame={resolved.localFrame}
          totalBumperFrames={resolved.totalBumperFrames}
          fps={videoMeta.fps}
          isRenderMode={isRenderMode}
        />
        {showGuides && (
          <div
            className="pointer-events-none absolute z-50"
            style={{
              top: 160,
              bottom: 300,
              left: 60,
              right: 130,
              border: '2px dashed rgba(184, 74, 57, 0.75)',
            }}
          />
        )}
        {showGrid && (
          <div className="pointer-events-none absolute inset-0 z-50">
            <div className="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#6B8E5E]/65" />
            <div className="absolute right-0 left-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#6B8E5E]/65" />
          </div>
        )}
      </div>
    );
  } else {
    const active = resolved.active;
    const enabledScenes = episode.scenes.filter((s) => s.enabled !== false);
    const activeList = enabledScenes.length > 0 ? enabledScenes : episode.scenes;
    // Smooth 10-frame crossfade continuity from the previous body scene
    const shouldCrossfade = active.sceneIndex > 0 && active.localFrame < CROSSFADE_FRAMES;
    const prevScene = shouldCrossfade ? activeList[active.sceneIndex - 1] : null;
    const fadeInOpacity = shouldCrossfade
      ? easeInOutQuad(clamp(active.localFrame / CROSSFADE_FRAMES, 0, 1))
      : 1;

    if (shouldCrossfade && prevScene) {
      const prevSpan = Math.max(0.1, prevScene.durationSec + prevScene.paddingAfterSec);
      const prevActive: ActiveSceneState = {
        scene: prevScene,
        sceneIndex: active.sceneIndex - 1,
        localSec: prevSpan,
        localFrame: Math.round(prevSpan * videoMeta.fps),
        sceneTotalSec: prevSpan,
        progress: 1,
        speechProgress: 1,
      };
      stage = (
        <div className="relative overflow-hidden" style={{ width: videoMeta.width, height: videoMeta.height }}>
          <div className="absolute inset-0">
            {renderBodyStage(
              episode,
              prevActive,
              videoMeta.fps,
              currentSec,
              videoMeta.totalDurationSec,
              false,
              false,
            )}
          </div>
          <div className="absolute inset-0" style={{ opacity: fadeInOpacity }}>
            {renderBodyStage(
              episode,
              active,
              videoMeta.fps,
              currentSec,
              videoMeta.totalDurationSec,
              showGuides,
              showGrid,
            )}
          </div>
        </div>
      );
    } else {
      stage = renderBodyStage(
        episode,
        active,
        videoMeta.fps,
        currentSec,
        videoMeta.totalDurationSec,
        showGuides,
        showGrid,
      );
    }
  }

  if (isRenderMode) {
    return (
      <div style={{ width: videoMeta.width, height: videoMeta.height, overflow: 'hidden' }}>
        {stage}
      </div>
    );
  }

  if (isEmbedMode) {
    const embedScale = Math.min(
      Math.max(120, viewport.w - 16) / videoMeta.width,
      Math.max(120, viewport.h - 16) / videoMeta.height,
      1,
    );
    return (
      <div className="flex h-screen w-screen items-center justify-center overflow-hidden bg-transparent">
        <audio ref={audioRef} src={episode.audio.fullAudioPath} preload="auto" />
        <div
          className="overflow-hidden rounded-xl shadow-xl ring-1 ring-black/15"
          style={{
            width: Math.round(videoMeta.width * embedScale),
            height: Math.round(videoMeta.height * embedScale),
          }}
        >
          <div
            style={{
              width: videoMeta.width,
              height: videoMeta.height,
              transform: `scale(${embedScale})`,
              transformOrigin: 'top left',
            }}
          >
            {stage}
          </div>
        </div>
      </div>
    );
  }

  const maxStageW = Math.max(260, viewport.w - 48);
  const maxStageH = Math.max(400, viewport.h - 148);
  const scale = Math.min(maxStageW / videoMeta.width, maxStageH / videoMeta.height, 1);

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-between overflow-hidden bg-[#1C1613] px-4 py-3 text-[#FBF6EE]">
      <audio ref={audioRef} src={episode.audio.fullAudioPath} preload="auto" />

      <div className="flex flex-1 items-center justify-center overflow-hidden">
        <div
          className="overflow-hidden rounded-xl shadow-2xl ring-1 ring-[#FBF6EE]/15"
          style={{
            width: Math.round(videoMeta.width * scale),
            height: Math.round(videoMeta.height * scale),
          }}
        >
          <div
            style={{
              width: videoMeta.width,
              height: videoMeta.height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            {stage}
          </div>
        </div>
      </div>

      <div className="mt-3 flex w-full max-w-[960px] flex-col gap-2 rounded-xl border border-[#FBF6EE]/15 bg-[#2A211C] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!isPlaying && frame >= videoMeta.totalFrames - 1) setFrame(0);
              setIsPlaying((prev) => !prev);
            }}
            className="font-mono-lab cursor-pointer rounded-lg bg-[#C68B59] px-3.5 py-1.5 text-sm font-bold text-[#2E1E16]"
          >
            {isPlaying ? 'PAUSE' : 'PLAY'}
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(0, videoMeta.totalFrames - 1)}
            value={frame}
            onChange={(e) => {
              setIsPlaying(false);
              setDeterministicFrame(Number(e.target.value));
            }}
            className="h-2 flex-1 cursor-pointer accent-[#C68B59]"
          />

          <span className="font-mono-lab min-w-[168px] text-right text-xs text-[#E8DFD1]">
            F {frame}/{videoMeta.totalFrames - 1} ({currentSec.toFixed(2)}s)
          </span>

          <button
            type="button"
            onClick={() => setShowSafeZoneGuides((prev) => !prev)}
            className="font-mono-lab cursor-pointer rounded-lg border border-[#FBF6EE]/25 px-2.5 py-1 text-xs text-[#E8DFD1]"
          >
            {showSafeZoneGuides ? 'HIDE SAFE' : 'SAFE ZONE'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {videoMeta.hostIntro?.enabled && (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setDeterministicFrame(videoMeta.hostIntro?.midFrame ?? 0);
              }}
              className="font-mono-lab cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: resolved.kind === 'host-intro' ? '#C68B59' : '#3B2F28',
                color: resolved.kind === 'host-intro' ? '#2E1E16' : '#E8DFD1',
              }}
            >
              00 host-intro
            </button>
          )}
          {videoMeta.scenes.map((sc, idx) => {
            const isCurrent = resolved.kind === 'body' && idx === resolved.active.sceneIndex;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setDeterministicFrame(sc.midFrame);
                }}
                className="font-mono-lab cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: isCurrent ? '#C68B59' : '#3B2F28',
                  color: isCurrent ? '#2E1E16' : '#E8DFD1',
                }}
              >
                {String(idx + 1).padStart(2, '0')} {sc.type}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
