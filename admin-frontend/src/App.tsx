import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { adminApi } from './api/client';
import type {
  AssetItem,
  EnvironmentStatus,
  EpisodeData,
  EpisodeScene,
  EpisodeSummary,
  EpisodeTheme,
  HostManifest,
  SceneClipManifest,
  SceneType,
  StudioJob,
  VoicePreset,
} from './types';
import {
  computeStudioTimeline,
  createStarterScene,
  type TimelineSegment,
} from './utils/sceneCatalog';
import { TopBar, type ExportAction } from './components/TopBar';
import { StoryboardRail, type StoryboardSelection } from './components/StoryboardRail';
import { LivePreviewStage } from './components/LivePreviewStage';
import { DynamicInspector } from './components/DynamicInspector';
import { TimelineDrawer } from './components/TimelineDrawer';
import { LayoutPickerModal } from './components/LayoutPickerModal';
import { CreateEpisodeModal } from './components/CreateEpisodeModal';
import { StudioGuideModal } from './components/StudioGuideModal';
import { buildDefaultHostIntro } from './components/InspectorEpisodePanel';

export function App() {
  const [episodes, setEpisodes] = useState<EpisodeSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [episode, setEpisode] = useState<EpisodeData | null>(null);
  const [audioReadyMap, setAudioReadyMap] = useState<Record<string, boolean>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [environment, setEnvironment] = useState<EnvironmentStatus | null>(null);
  const [voices, setVoices] = useState<VoicePreset[]>([]);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [sceneClips, setSceneClips] = useState<SceneClipManifest[]>([]);
  const [hostClips, setHostClips] = useState<{ intro: HostManifest | null; outro: HostManifest | null }>({
    intro: null,
    outro: null,
  });
  const [jobs, setJobs] = useState<StudioJob[]>([]);

  const [selection, setSelection] = useState<StoryboardSelection>({ kind: 'scene', index: 0 });
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [layoutPickerMode, setLayoutPickerMode] = useState<'add' | 'change' | null>(null);
  const [modalMode, setModalMode] = useState<'create' | 'duplicate' | null>(null);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [editSvgRequest, setEditSvgRequest] = useState<string | null>(null);
  const [svgCacheBuster, setSvgCacheBuster] = useState<number>(0);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [audioCacheBuster, setAudioCacheBuster] = useState(() => Date.now());

  const prevRunningJobIdRef = useRef<string | null>(null);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshMetadata = useCallback(async () => {
    try {
      const [healthRes, epRes, assetRes, clipsRes, jobsRes, voiceRes, hostRes] = await Promise.all([
        adminApi.getHealth(),
        adminApi.listEpisodes(),
        adminApi.listAssets(),
        adminApi.listSceneClips().catch(() => ({ clips: [] as SceneClipManifest[] })),
        adminApi.listJobs(),
        adminApi.listVoices().catch(() => ({ voices: [] as VoicePreset[] })),
        adminApi.getHostClips().catch(() => ({ intro: null, outro: null })),
      ]);
      setEnvironment(healthRes.environment);
      setEpisodes(epRes.episodes);
      setAssets(assetRes.assets);
      setSceneClips(clipsRes.clips);
      setJobs(jobsRes.jobs);
      setHostClips(hostRes);
      if (voiceRes.voices.length > 0) setVoices(voiceRes.voices);
      return epRes.episodes;
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Lỗi kết nối backend :4000');
      return [];
    }
  }, [showToast]);

  const loadEpisodeDetail = useCallback(
    async (id: string) => {
      try {
        const [data, statusRes] = await Promise.all([
          adminApi.getEpisode(id),
          adminApi.getEpisodeAudioStatus(id).catch(() => ({ sceneAudioReady: {} })),
        ]);
        setEpisode(data);
        setAudioReadyMap(statusRes.sceneAudioReady);
        setSelectedId(id);
        setDirty(false);
        setIsPlaying(false);
        setSelection({ kind: 'scene', index: 0 });
        setCurrentFrame(0);
        setAudioCacheBuster(Date.now());
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : 'Không tải được tập.');
      }
    },
    [showToast],
  );

  useEffect(() => {
    const boot = async () => {
      const list = await refreshMetadata();
      if (list.length > 0) await loadEpisodeDetail(list[0].id);
    };
    void boot();
  }, [refreshMetadata, loadEpisodeDetail]);

  const activeJob = useMemo(() => jobs.find((j) => j.status === 'running') ?? null, [jobs]);

  useEffect(() => {
    const curId = activeJob?.id ?? null;
    if (prevRunningJobIdRef.current && !curId) {
      const finishedJob = jobs.find((j) => j.id === prevRunningJobIdRef.current);
      if (finishedJob?.status === 'completed') {
        showToast('ok', `Hoàn tất: ${finishedJob.commandLabel}`);
      } else if (finishedJob?.status === 'failed') {
        const lastErr = finishedJob.logs[finishedJob.logs.length - 1] || 'Tiến trình thất bại.';
        showToast('err', `${finishedJob.commandLabel} lỗi: ${lastErr}`);
      }
      void refreshMetadata();
      if (selectedId) void loadEpisodeDetail(selectedId);
    }
    prevRunningJobIdRef.current = curId;

    if (!activeJob) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await adminApi.listJobs();
        setJobs(res.jobs);
      } catch {
        // Ignore transient poll error
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [activeJob, jobs, refreshMetadata, loadEpisodeDetail, selectedId, showToast]);

  const timeline = useMemo(() => {
    if (!episode) {
      return { fps: 30, totalDurationSec: 0, totalFrames: 1, segments: [] };
    }
    return computeStudioTimeline(episode, hostClips.intro, audioReadyMap);
  }, [episode, hostClips.intro, audioReadyMap]);

  const jumpToSelection = useCallback(
    (nextSel: StoryboardSelection) => {
      setSelection(nextSel);
      setIsPlaying(false);
      const match = timeline.segments.find((seg) =>
        nextSel.kind === 'host-intro'
          ? seg.kind === 'host-intro'
          : seg.kind === 'scene' && seg.sceneIndex === nextSel.index,
      );
      if (match) {
        setCurrentFrame(match.midFrame);
      }
    },
    [timeline.segments],
  );

  const handleSelectTimelineSegment = useCallback((seg: TimelineSegment) => {
    setIsPlaying(false);
    setCurrentFrame(seg.midFrame);
    if (seg.kind === 'host-intro') {
      setSelection({ kind: 'host-intro' });
    } else {
      setSelection({ kind: 'scene', index: seg.sceneIndex });
    }
  }, []);

  const handleEngineFrameUpdate = useCallback(
    (payload: { frame: number; isPlaying: boolean }) => {
      setCurrentFrame(payload.frame);
      setIsPlaying(payload.isPlaying);
    },
    [],
  );

  const mutateEpisode = (next: EpisodeData) => {
    setEpisode(next);
    setDirty(true);
  };

  const handleSave = async (): Promise<boolean> => {
    if (!episode || !selectedId) return false;
    setSaving(true);
    try {
      const saved = await adminApi.saveEpisode(selectedId, episode);
      setEpisode(saved);
      setDirty(false);
      await refreshMetadata();
      showToast('ok', 'Đã lưu kịch bản.');
      return true;
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Lưu thất bại.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const ensureSaved = async (): Promise<boolean> => (dirty ? handleSave() : true);

  const handleSelectEpisode = async (id: string) => {
    if (id === selectedId) return;
    if (dirty && !window.confirm('Bỏ các thay đổi chưa lưu để chuyển tập?')) return;
    await loadEpisodeDetail(id);
  };

  const handleCreateOrDuplicate = async (payload: {
    id: string;
    labCode: string;
    title: string;
    series: string;
  }) => {
    const defaultVoice = voices[0]?.id || 'Trúc Ly';
    const created =
      modalMode === 'duplicate' && selectedId
        ? await adminApi.duplicateEpisode(selectedId, {
            newId: payload.id,
            labCode: payload.labCode,
            title: payload.title,
          })
        : await adminApi.createEpisode({ ...payload, voiceId: defaultVoice });
    await refreshMetadata();
    await loadEpisodeDetail(created.id);
    showToast('ok', `Đã tạo ${created.labCode}.`);
  };

  const handleDeleteCurrent = async () => {
    if (!selectedId || episodes.length <= 1) return;
    if (!window.confirm(`Xóa tập "${selectedId}"?`)) return;
    try {
      await adminApi.deleteEpisode(selectedId);
      const list = await refreshMetadata();
      if (list.length > 0) await loadEpisodeDetail(list[0].id);
      showToast('ok', 'Đã xóa tập.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Xóa thất bại.');
    }
  };

  // Storyboard Scene Mutations
  const handleChangeScene = (sceneIndex: number, patch: Partial<EpisodeScene>) => {
    if (!episode) return;
    const nextScenes = [...episode.scenes];
    nextScenes[sceneIndex] = { ...nextScenes[sceneIndex], ...patch };
    mutateEpisode({ ...episode, scenes: nextScenes });
  };

  const handleReorderScene = (fromIdx: number, toIdx: number) => {
    if (!episode || fromIdx === toIdx) return;
    const nextScenes = [...episode.scenes];
    const [moved] = nextScenes.splice(fromIdx, 1);
    nextScenes.splice(toIdx, 0, moved);
    mutateEpisode({ ...episode, scenes: nextScenes });
    setSelection({ kind: 'scene', index: toIdx });
  };

  const handleDuplicateScene = (idx: number) => {
    if (!episode) return;
    const src = episode.scenes[idx];
    const suffix = Math.random().toString(36).slice(2, 6);
    const newId = `${src.id.slice(0, 24)}-${suffix}`;
    const audioPrefix = episode.id === 'lab-001-ca-phe-phin' ? '/audio' : `/audio/${episode.id}`;
    const copy: EpisodeScene = {
      ...src,
      id: newId,
      title: `${src.title} (bản sao)`,
      audioFile: `${audioPrefix}/${newId}.wav`,
      wordTimings: [],
    };
    const nextScenes = [...episode.scenes];
    nextScenes.splice(idx + 1, 0, copy);
    mutateEpisode({ ...episode, scenes: nextScenes });
    setSelection({ kind: 'scene', index: idx + 1 });
  };

  const handleToggleSceneEnabled = (idx: number) => {
    if (!episode) return;
    const cur = episode.scenes[idx];
    handleChangeScene(idx, { enabled: cur.enabled === false ? true : false });
  };

  const handleDeleteScene = (idx: number) => {
    if (!episode || episode.scenes.length <= 1) return;
    const nextScenes = episode.scenes.filter((_, i) => i !== idx);
    mutateEpisode({ ...episode, scenes: nextScenes });
    setSelection({ kind: 'scene', index: Math.max(0, idx - 1) });
  };

  const handleLayoutSelected = (type: SceneType) => {
    if (!episode) return;
    if (layoutPickerMode === 'add') {
      const nextScene = createStarterScene(episode.id, type, episode.scenes.length);
      const nextScenes = [...episode.scenes, nextScene];
      mutateEpisode({ ...episode, scenes: nextScenes });
      setSelection({ kind: 'scene', index: nextScenes.length - 1 });
    } else if (layoutPickerMode === 'change' && selection.kind === 'scene') {
      handleChangeScene(selection.index, { type });
    }
    setLayoutPickerMode(null);
  };

  const handleToggleHostIntro = (enabled: boolean) => {
    if (!episode) return;
    const cfg = episode.hostIntro ?? buildDefaultHostIntro(episode);
    mutateEpisode({ ...episode, hostIntro: { ...cfg, enabled } });
  };

  // Asset & Voice Handlers
  const handlePreviewVoice = async (voiceId: string): Promise<string | null> => {
    try {
      const res = await adminApi.previewVoice(voiceId);
      return res.audioUrl;
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Không tạo được giọng mẫu.');
      return null;
    }
  };

  const handleUploadAsset = async (file: File, target: 'image' | 'svg' | 'bgm') => {
    try {
      const uploaded = await adminApi.uploadAsset(file, target);
      await refreshMetadata();
      if (target === 'svg') setSvgCacheBuster(Date.now());
      if (target === 'bgm' && episode) {
        mutateEpisode({ ...episode, audio: { ...episode.audio, bgmPath: uploaded.path } });
      }
      showToast('ok', `Đã tải ${uploaded.name}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Tải file thất bại.');
    }
  };

  const handleUploadSceneSvg = async (sceneIndex: number, file: File) => {
    try {
      const uploaded = await adminApi.uploadAsset(file, 'svg');
      await refreshMetadata();
      setSvgCacheBuster(Date.now());
      if (episode) {
        const cur = episode.scenes[sceneIndex];
        handleChangeScene(sceneIndex, {
          type: 'friction-motion',
          imageAsset: null,
          visual: { ...(cur.visual ?? {}), svgAsset: uploaded.path, clipId: null },
        });
      }
      showToast('ok', `Đã gắn SVG động ${uploaded.name}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Tải SVG thất bại.');
    }
  };

  const handleUploadSceneClip = async (
    sceneIndex: number | null,
    file: File,
    fit: 'contain' | 'cover' = 'contain',
  ) => {
    try {
      const clip = await adminApi.uploadSceneClip(file, fit);
      await refreshMetadata();
      if (sceneIndex !== null && episode) {
        const cur = episode.scenes[sceneIndex];
        handleChangeScene(sceneIndex, {
          type: 'friction-motion',
          imageAsset: null,
          visual: { ...(cur.visual ?? {}), clipId: clip.clipId, svgAsset: null, motionFit: fit },
        });
      }
      showToast('ok', `Đã tách ${clip.frameCount} frame (${clip.durationSec}s) từ ${clip.name}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Tải clip Friction thất bại.');
    }
  };

  const handleDeleteSceneClip = async (clipId: string) => {
    try {
      await adminApi.deleteSceneClip(clipId);
      await refreshMetadata();
      showToast('ok', 'Đã xóa clip Friction.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Xóa clip thất bại.');
    }
  };

  const handleDeleteAsset = async (name: string) => {
    try {
      await adminApi.deleteAsset(name);
      await refreshMetadata();
      showToast('ok', `Đã xóa ${name}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Xóa thất bại.');
    }
  };

  const handleUploadSceneImage = async (sceneIndex: number, file: File) => {
    try {
      const uploaded = await adminApi.uploadAsset(file, 'image');
      await refreshMetadata();
      handleChangeScene(sceneIndex, { imageAsset: uploaded.path });
      showToast('ok', `Đã gắn ${uploaded.name}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Tải ảnh thất bại.');
    }
  };

  const handleUploadIntroClip = async (file: File, fit: 'box4x3' | 'crop') => {
    try {
      const manifest = await adminApi.uploadHostClip('intro', file, fit);
      await refreshMetadata();
      showToast('ok', `Đã tách ${manifest.frameCount} frame Intro (${manifest.durationSec}s).`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Tải clip Intro thất bại.');
    }
  };

  // Job Execution Handlers
  const handleExportAction = async (action: ExportAction) => {
    if (!episode || !selectedId || !(await ensureSaved())) return;
    const voice = episode.audio.voiceId || voices[0]?.id;
    const whisper = episode.audio.useWhisper ?? true;

    try {
      let job: StudioJob;
      if (action === 'pipeline') {
        job = await adminApi.startFullPipelineJob({ episodeId: selectedId, voice, whisper });
      } else if (action === 'audio-missing') {
        job = await adminApi.startAudioJob({
          episodeId: selectedId,
          voice,
          whisper,
          missingOnly: true,
        });
      } else if (action === 'audio-all') {
        job = await adminApi.startAudioJob({ episodeId: selectedId, voice, whisper });
      } else if (action === 'render-preview') {
        job = await adminApi.startRenderJob({
          episodeId: selectedId,
          mode: 'preview',
          previewSeconds: 6,
        });
      } else if (action === 'render-snapshots') {
        job = await adminApi.startRenderJob({ episodeId: selectedId, mode: 'snapshots' });
      } else {
        job = await adminApi.startRenderJob({ episodeId: selectedId, mode: 'full' });
      }
      setJobs((prev) => [job, ...prev]);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Không thể khởi chạy tiến trình.');
    }
  };

  const handleRegenerateSingleAudio = async (sceneId: string) => {
    if (!episode || !selectedId || !(await ensureSaved())) return;
    try {
      const job = await adminApi.startAudioJob({
        episodeId: selectedId,
        voice: episode.audio.voiceId || voices[0]?.id,
        whisper: episode.audio.useWhisper ?? true,
        sceneId,
      });
      setJobs((prev) => [job, ...prev]);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Không tạo được giọng.');
    }
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      await adminApi.cancelJob(jobId);
      const res = await adminApi.listJobs();
      setJobs(res.jobs);
    } catch {
      // Ignore cancel error
    }
  };

  const currentSummary = episodes.find((e) => e.id === selectedId);
  const activeScene =
    episode && selection.kind === 'scene' ? episode.scenes[selection.index] ?? null : null;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F4F5F7] text-gray-900">
      {/* Top Studio Bar */}
      <TopBar
        episodes={episodes}
        episode={episode}
        selectedId={selectedId}
        totalDurationSec={timeline.totalDurationSec}
        environment={environment}
        dirty={dirty}
        saving={saving}
        isBusy={Boolean(activeJob)}
        onSelectEpisode={(id) => void handleSelectEpisode(id)}
        onCreate={() => setModalMode('create')}
        onDuplicate={() => setModalMode('duplicate')}
        onDelete={() => void handleDeleteCurrent()}
        onChangeTheme={(theme: EpisodeTheme) => {
          if (episode) mutateEpisode({ ...episode, theme });
        }}
        onChangeAspect={(width: number, height: number) => {
          if (episode) mutateEpisode({ ...episode, video: { ...episode.video, width, height } });
        }}
        onSave={() => void handleSave()}
        onOpenGuide={() => setShowGuide(true)}
        onExportAction={(action) => void handleExportAction(action)}
      />

      {/* Subtle Floating Toast */}
      {toast && (
        <div
          className={`fixed top-14 left-1/2 z-50 -translate-x-1/2 rounded-lg border px-3.5 py-1.5 text-xs font-medium shadow-md ${
            toast.kind === 'ok'
              ? 'border-green-200 bg-white text-green-700'
              : 'border-red-200 bg-white text-red-600'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Main 3-Column IDE Workspace */}
      {!episode ? (
        <div className="flex flex-1 items-center justify-center p-6 text-xs text-gray-400">
          Đang kết nối...
        </div>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* Left Column: Storyboard Rail (~256px) */}
            <StoryboardRail
              episode={episode}
              introManifest={hostClips.intro}
              audioReadyMap={audioReadyMap}
              selection={selection}
              onSelect={jumpToSelection}
              onReorderScene={handleReorderScene}
              onDuplicateScene={handleDuplicateScene}
              onToggleSceneEnabled={handleToggleSceneEnabled}
              onDeleteScene={handleDeleteScene}
              onToggleHostIntro={handleToggleHostIntro}
              onOpenLayoutPicker={() => setLayoutPickerMode('add')}
            />

            {/* Center Column: Live Preview WYSIWYG (Focus) */}
            <LivePreviewStage
              episode={episode}
              summary={currentSummary}
              assets={assets}
              sceneClips={sceneClips}
              currentFrame={currentFrame}
              totalDurationSec={timeline.totalDurationSec}
              isPlaying={isPlaying}
              isBusy={Boolean(activeJob)}
              activeSceneNumber={selection.kind === 'scene' ? selection.index + 1 : null}
              activeSceneImage={activeScene?.imageAsset ?? null}
              editSvgRequest={editSvgRequest}
              svgCacheBuster={svgCacheBuster}
              onClearEditSvgRequest={() => setEditSvgRequest(null)}
              onEngineFrameUpdate={handleEngineFrameUpdate}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onAttachAssetToScene={(assetPath) => {
                if (selection.kind === 'scene') {
                  handleChangeScene(selection.index, { imageAsset: assetPath });
                  showToast('ok', 'Đã gắn ảnh vào cảnh đang chọn.');
                }
              }}
              onAttachSvgToScene={(svgPath) => {
                if (!episode) return;
                if (selection.kind === 'scene') {
                  const cur = episode.scenes[selection.index];
                  handleChangeScene(selection.index, {
                    type: 'friction-motion',
                    imageAsset: null,
                    visual: { ...(cur.visual ?? {}), svgAsset: svgPath, clipId: null },
                  });
                  showToast('ok', 'Đã gắn SVG động vào cảnh đang chọn.');
                } else {
                  const nextScene = createStarterScene(episode.id, 'friction-motion', episode.scenes.length);
                  nextScene.visual = { ...(nextScene.visual ?? {}), svgAsset: svgPath, clipId: null };
                  const nextScenes = [...episode.scenes, nextScene];
                  mutateEpisode({ ...episode, scenes: nextScenes });
                  setSelection({ kind: 'scene', index: nextScenes.length - 1 });
                  showToast('ok', 'Đã tạo cảnh mới với SVG động.');
                }
              }}
              onAttachClipToScene={(clipId) => {
                if (!episode) return;
                if (selection.kind === 'scene') {
                  const cur = episode.scenes[selection.index];
                  handleChangeScene(selection.index, {
                    type: 'friction-motion',
                    imageAsset: null,
                    visual: { ...(cur.visual ?? {}), clipId, svgAsset: null },
                  });
                  showToast('ok', 'Đã gắn Clip vào cảnh đang chọn.');
                } else {
                  const nextScene = createStarterScene(episode.id, 'friction-motion', episode.scenes.length);
                  nextScene.visual = { ...(nextScene.visual ?? {}), clipId, svgAsset: null };
                  const nextScenes = [...episode.scenes, nextScene];
                  mutateEpisode({ ...episode, scenes: nextScenes });
                  setSelection({ kind: 'scene', index: nextScenes.length - 1 });
                  showToast('ok', 'Đã tạo cảnh mới với Clip.');
                }
              }}
              onUploadImageAsset={(f) => handleUploadAsset(f, 'image')}
              onUploadSvgAsset={(f) => handleUploadAsset(f, 'svg')}
              onSaveBuilderSvg={async (file, attachMode) => {
                if (attachMode === 'active' && selection.kind === 'scene') {
                  await handleUploadSceneSvg(selection.index, file);
                } else if (attachMode === 'new-scene' && episode) {
                  try {
                    const uploaded = await adminApi.uploadAsset(file, 'svg');
                    await refreshMetadata();
                    setSvgCacheBuster(Date.now());
                    const nextScene = createStarterScene(
                      episode.id,
                      'friction-motion',
                      episode.scenes.length,
                    );
                    nextScene.title = file.name.replace(/\.svg$/i, '');
                    nextScene.visual = {
                      ...(nextScene.visual ?? {}),
                      svgAsset: uploaded.path,
                      clipId: null,
                    };
                    const nextScenes = [...episode.scenes, nextScene];
                    mutateEpisode({ ...episode, scenes: nextScenes });
                    setSelection({ kind: 'scene', index: nextScenes.length - 1 });
                    showToast('ok', `Đã tạo cảnh mới với ${uploaded.name}.`);
                  } catch (err) {
                    showToast('err', err instanceof Error ? err.message : 'Lưu SVG thất bại.');
                  }
                } else {
                  await handleUploadAsset(file, 'svg');
                }
              }}
              onUploadClipAsset={(f) => handleUploadSceneClip(null, f, 'contain')}
              onDeleteAsset={handleDeleteAsset}
              onDeleteClip={handleDeleteSceneClip}
              onRunSnapshots={() => handleExportAction('render-snapshots')}
            />

            {/* Right Column: Dynamic Schema-Driven Inspector (~380px) */}
            <DynamicInspector
              episode={episode}
              selection={selection}
              introManifest={hostClips.intro}
              voices={voices}
              assets={assets}
              sceneClips={sceneClips}
              audioCacheBuster={audioCacheBuster}
              isBusy={Boolean(activeJob)}
              onChangeEpisode={mutateEpisode}
              onChangeScene={handleChangeScene}
              onUploadSceneImage={handleUploadSceneImage}
              onUploadSceneSvg={handleUploadSceneSvg}
              onUploadSceneClip={(sceneIdx, f, fit) => handleUploadSceneClip(sceneIdx, f, fit)}
              onEditSvgAsset={(svgPath) => setEditSvgRequest(svgPath)}
              onUploadIntroClip={handleUploadIntroClip}
              onUploadBgm={(f) => handleUploadAsset(f, 'bgm')}
              onPreviewVoice={handlePreviewVoice}
              onRegenerateSceneAudio={handleRegenerateSingleAudio}
              onOpenChangeLayout={() => setLayoutPickerMode('change')}
            />
          </div>

          {/* Bottom Bar: Proportional Timeline Strip & Collapsible Log Drawer */}
          <TimelineDrawer
            timeline={timeline}
            currentFrame={currentFrame}
            selection={selection}
            jobs={jobs}
            activeJob={activeJob}
            onSelectSegment={handleSelectTimelineSegment}
            onSeekFrame={(f) => {
              setIsPlaying(false);
              setCurrentFrame(f);
            }}
            onCancelJob={handleCancelJob}
          />
        </>
      )}

      {/* Visual Layout Picker Modal */}
      {layoutPickerMode && (
        <LayoutPickerModal
          onSelect={handleLayoutSelected}
          onClose={() => setLayoutPickerMode(null)}
        />
      )}

      {/* Create / Duplicate Episode Modal */}
      {modalMode && (
        <CreateEpisodeModal
          mode={modalMode}
          sourceTitle={episode?.title}
          nextEpisodeNumber={episodes.length + 1}
          onClose={() => setModalMode(null)}
          onSubmit={handleCreateOrDuplicate}
        />
      )}
      {showGuide && <StudioGuideModal onClose={() => setShowGuide(false)} />}
    </div>
  );
}
