import { useEffect, useRef, useState } from 'react';
import type { AssetItem, EpisodeData, EpisodeSummary, SceneClipManifest } from '../types';
import { formatBytes } from '../utils/format';
import { MotionSvgBuilder } from './MotionSvgBuilder';
import {
  CameraIcon,
  DownloadIcon,
  FilmIcon,
  GridIcon,
  ImageIcon,
  MonitorIcon,
  PauseIcon,
  PenToolIcon,
  PlayIcon,
  RefreshIcon,
  SafeZoneIcon,
  TrashIcon,
  UploadIcon,
} from './Icons';

export type CenterViewMode = 'live' | 'mp4' | 'library' | 'snapshots' | 'builder';
type LibraryFilter = 'image' | 'svg' | 'clip';

interface LivePreviewStageProps {
  episode: EpisodeData;
  summary: EpisodeSummary | undefined;
  assets: AssetItem[];
  sceneClips: SceneClipManifest[];
  currentFrame: number;
  totalDurationSec: number;
  isPlaying: boolean;
  isBusy: boolean;
  activeSceneNumber: number | null;
  activeSceneImage: string | null;
  editSvgRequest: string | null;
  svgCacheBuster: number;
  onClearEditSvgRequest: () => void;
  onEngineFrameUpdate: (payload: { frame: number; isPlaying: boolean }) => void;
  onTogglePlay: () => void;
  onAttachAssetToScene: (assetPath: string) => void;
  onAttachSvgToScene: (svgPath: string) => void;
  onAttachClipToScene: (clipId: string) => void;
  onUploadImageAsset: (file: File) => Promise<void>;
  onUploadSvgAsset: (file: File) => Promise<void>;
  onSaveBuilderSvg: (file: File, attachMode: 'none' | 'active' | 'new-scene') => Promise<void>;
  onUploadClipAsset: (file: File) => Promise<void>;
  onDeleteAsset: (name: string) => Promise<void>;
  onDeleteClip: (clipId: string) => Promise<void>;
  onRunSnapshots: () => Promise<void>;
}

function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

export function LivePreviewStage({
  episode,
  summary,
  assets,
  sceneClips,
  currentFrame,
  totalDurationSec,
  isPlaying,
  isBusy,
  activeSceneNumber,
  activeSceneImage,
  editSvgRequest,
  svgCacheBuster,
  onClearEditSvgRequest,
  onEngineFrameUpdate,
  onTogglePlay,
  onAttachAssetToScene,
  onAttachSvgToScene,
  onAttachClipToScene,
  onUploadImageAsset,
  onUploadSvgAsset,
  onSaveBuilderSvg,
  onUploadClipAsset,
  onDeleteAsset,
  onDeleteClip,
  onRunSnapshots,
}: LivePreviewStageProps) {
  const [viewMode, setViewMode] = useState<CenterViewMode>('live');
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('image');
  const [pendingBuilderSvg, setPendingBuilderSvg] = useState<string | null>(null);

  useEffect(() => {
    if (!editSvgRequest) return;
    setPendingBuilderSvg(editSvgRequest);
    setViewMode('builder');
    onClearEditSvgRequest();
  }, [editSvgRequest, onClearEditSvgRequest]);

  // Notify video-engine iframe whenever an SVG file is saved/overwritten
  useEffect(() => {
    if (svgCacheBuster <= 0) return;
    postToEngine({ type: 'STUDIO_INVALIDATE_SVG' });
  }, [svgCacheBuster]);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [showCenterGrid, setShowCenterGrid] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [engineReady, setEngineReady] = useState(false);
  const [zoomedImg, setZoomedImg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastEngineFrameRef = useRef<number>(-1);

  const fps = episode.video.fps || 30;
  const currentSec = currentFrame / fps;
  const imageAssets = assets.filter((a) => a.kind === 'image');
  const svgAssets = assets.filter((a) => a.kind === 'svg');

  const postToEngine = (msg: Record<string, unknown>) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(msg, '*');
    } catch {
      // Ignore unmounted iframe error
    }
  };

  useEffect(() => {
    setEngineReady(false);
    lastEngineFrameRef.current = -1;
  }, [episode.id, viewMode]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const msg = event.data as Record<string, unknown> | null;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'ENGINE_READY') {
        setEngineReady(true);
      } else if (msg.type === 'ENGINE_FRAME_UPDATE' && typeof msg.frame === 'number') {
        lastEngineFrameRef.current = msg.frame;
        onEngineFrameUpdate({
          frame: msg.frame,
          isPlaying: Boolean(msg.isPlaying),
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onEngineFrameUpdate]);

  useEffect(() => {
    if (viewMode !== 'live' || !engineReady) return undefined;
    const timer = setTimeout(() => {
      postToEngine({ type: 'STUDIO_SYNC_EPISODE', episode });
    }, 60);
    return () => clearTimeout(timer);
  }, [episode, viewMode, engineReady]);

  useEffect(() => {
    if (viewMode !== 'live' || !engineReady) return;
    postToEngine({
      type: 'STUDIO_SET_GUIDES',
      safeZone: showSafeZone,
      centerGrid: showCenterGrid,
    });
  }, [showSafeZone, showCenterGrid, viewMode, engineReady]);

  useEffect(() => {
    if (viewMode !== 'live' || !engineReady) return;
    if (currentFrame === lastEngineFrameRef.current) return;
    postToEngine({ type: 'STUDIO_SET_FRAME', frame: currentFrame });
  }, [currentFrame, viewMode, engineReady]);

  useEffect(() => {
    if (viewMode !== 'live' || !engineReady) return;
    postToEngine({ type: 'STUDIO_SET_PLAYING', playing: isPlaying });
  }, [isPlaying, viewMode, engineReady]);

  const liveEmbedUrl = `/engine/?episode=${encodeURIComponent(episode.id)}&embed=1`;

  return (
    <section className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#F4F5F7]">
      {/* Center Workspace Stage */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        {viewMode === 'live' && (
          <iframe
            ref={iframeRef}
            key={`${episode.id}-${iframeKey}`}
            src={liveEmbedUrl}
            title="Live Preview"
            onLoad={() => {
              setEngineReady(true);
              postToEngine({ type: 'STUDIO_SYNC_EPISODE', episode });
              postToEngine({ type: 'STUDIO_SET_FRAME', frame: currentFrame });
              postToEngine({
                type: 'STUDIO_SET_GUIDES',
                safeZone: showSafeZone,
                centerGrid: showCenterGrid,
              });
            }}
            className="h-full w-full border-0 bg-transparent"
          />
        )}

        {viewMode === 'mp4' && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            {summary?.mp4Url ? (
              <>
                <video
                  key={summary.mp4Url}
                  src={summary.mp4Url}
                  controls
                  className="max-h-[calc(100%-36px)] w-auto rounded-xl bg-black shadow-lg"
                />
                <a
                  href={summary.mp4Url}
                  download={`${episode.id}.mp4`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  <DownloadIcon size={13} />
                  <span>MP4 ({formatBytes(summary.mp4SizeBytes)})</span>
                </a>
              </>
            ) : (
              <div className="rounded-xl border border-gray-200 bg-white px-5 py-4 text-xs text-gray-500">
                Chưa có MP4. Bấm nút <strong>Xuất</strong> ở góc trên.
              </div>
            )}
          </div>
        )}

        {viewMode === 'library' && (
          <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-2.5">
              <div className="flex rounded-lg bg-gray-100 p-0.5">
                {(
                  [
                    ['image', `Ảnh (${imageAssets.length})`],
                    ['svg', `SVG (${svgAssets.length})`],
                    ['clip', `Clip (${sceneClips.length})`],
                  ] as Array<[LibraryFilter, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLibraryFilter(id)}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                      libraryFilter === id ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label
                title="Tải file lên kho"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
              >
                <UploadIcon size={13} />
                <span>{uploading ? '...' : 'Tải lên'}</span>
                <input
                  type="file"
                  accept={
                    libraryFilter === 'svg'
                      ? '.svg'
                      : libraryFilter === 'clip'
                        ? '.mp4,.webm,.mov,.mkv,.zip'
                        : '.png,.jpg,.jpeg,.webp'
                  }
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    try {
                      if (libraryFilter === 'svg') {
                        await onUploadSvgAsset(f);
                      } else if (libraryFilter === 'clip') {
                        await onUploadClipAsset(f);
                      } else {
                        await onUploadImageAsset(f);
                      }
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {libraryFilter === 'image' &&
                (imageAssets.length === 0 ? (
                  <div className="py-12 text-center text-xs text-gray-400">Chưa có ảnh.</div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {imageAssets.map((img) => {
                      const isUsed = activeSceneImage === img.path;
                      return (
                        <div
                          key={img.path}
                          className={`group overflow-hidden rounded-lg border bg-gray-50 ${
                            isUsed ? 'border-blue-500' : 'border-gray-200'
                          }`}
                        >
                          <div className="relative aspect-[9/12] overflow-hidden bg-gray-900">
                            <img src={img.path} alt={img.name} className="h-full w-full object-cover" />
                            <button
                              type="button"
                              onClick={() => void onDeleteAsset(img.name)}
                              title="Xóa"
                              className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-black/70 text-white opacity-0 group-hover:opacity-100"
                            >
                              <TrashIcon size={12} />
                            </button>
                          </div>
                          <div className="p-2">
                            <p className="truncate text-[11px] text-gray-600">{img.name}</p>
                            {activeSceneNumber !== null && (
                              <button
                                type="button"
                                onClick={() => {
                                  onAttachAssetToScene(img.path);
                                  setViewMode('live');
                                }}
                                className="mt-1.5 w-full cursor-pointer rounded-md border border-gray-200 bg-white py-1 text-[11px] font-medium text-gray-800 hover:bg-gray-50"
                              >
                                {isUsed ? 'Đang dùng' : 'Dùng'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}

              {libraryFilter === 'svg' &&
                (svgAssets.length === 0 ? (
                  <div className="py-12 text-center text-xs text-gray-400">Chưa có file SVG.</div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {svgAssets.map((svg) => (
                      <div
                        key={svg.path}
                        className="group overflow-hidden rounded-lg border border-gray-200 bg-gray-50"
                      >
                        <div className="relative flex aspect-square items-center justify-center bg-white p-3">
                          <img
                            src={`${svg.path}?v=${svgCacheBuster}`}
                            alt={svg.name}
                            className="max-h-full max-w-full object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => void onDeleteAsset(svg.name)}
                            title="Xóa"
                            className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-black/70 text-white opacity-0 group-hover:opacity-100"
                          >
                            <TrashIcon size={12} />
                          </button>
                        </div>
                        <div className="p-2">
                          <p className="truncate text-[11px] text-gray-600">{svg.name}</p>
                          <div className="mt-1.5 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onAttachSvgToScene(svg.path);
                                setViewMode('live');
                              }}
                              className="flex-1 cursor-pointer rounded-md border border-gray-200 bg-white py-1 text-[11px] font-medium text-gray-800 hover:bg-gray-50"
                            >
                              {activeSceneNumber !== null ? 'Gắn' : '+ Cảnh'}
                            </button>
                            <button
                              type="button"
                              title="Sửa màu & mã SVG này"
                              onClick={() => {
                                setPendingBuilderSvg(svg.path);
                                setViewMode('builder');
                              }}
                              className="flex h-6 w-7 cursor-pointer items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                            >
                              <PenToolIcon size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

              {libraryFilter === 'clip' &&
                (sceneClips.length === 0 ? (
                  <div className="py-12 text-center text-xs text-gray-400">Chưa có clip.</div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {sceneClips.map((clip) => (
                      <div
                        key={clip.clipId}
                        className="group overflow-hidden rounded-lg border border-gray-200 bg-gray-50"
                      >
                        <div className="relative flex aspect-square items-center justify-center bg-white p-2">
                          <img
                            src={clip.pattern.replace('%04d', '0001')}
                            alt={clip.name}
                            className="max-h-full max-w-full object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => void onDeleteClip(clip.clipId)}
                            title="Xóa"
                            className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-black/70 text-white opacity-0 group-hover:opacity-100"
                          >
                            <TrashIcon size={12} />
                          </button>
                        </div>
                        <div className="p-2">
                          <p className="truncate text-[11px] font-medium text-gray-800">{clip.name}</p>
                          <p className="font-mono-studio text-[10px] text-gray-400">
                            {clip.durationSec.toFixed(1)}s • {clip.frameCount}f
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              onAttachClipToScene(clip.clipId);
                              setViewMode('live');
                            }}
                            className="mt-1.5 w-full cursor-pointer rounded-md border border-gray-200 bg-white py-1 text-[11px] font-medium text-gray-800 hover:bg-gray-50"
                          >
                            {activeSceneNumber !== null ? 'Gắn vào cảnh' : '+ Tạo cảnh mới'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
            </div>
          </div>
        )}

        {viewMode === 'builder' && (
          <MotionSvgBuilder
            activeSceneNumber={activeSceneNumber}
            svgAssets={svgAssets}
            editSvgPath={pendingBuilderSvg}
            onClearEditSvgPath={() => setPendingBuilderSvg(null)}
            onSaveSvgFile={async (file, attachMode) => {
              await onSaveBuilderSvg(file, attachMode);
              postToEngine({ type: 'STUDIO_INVALIDATE_SVG' });
              if (attachMode !== 'none') {
                setViewMode('live');
              }
            }}
          />
        )}

        {viewMode === 'snapshots' && (
          <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5">
              <span className="text-xs font-semibold text-gray-800">
                Snapshot ({summary?.snapshots.length ?? 0})
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onRunSnapshots()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-45"
              >
                <CameraIcon size={13} />
                <span>Chụp lại</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {summary && summary.snapshots.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {summary.snapshots.map((snap) => (
                    <button
                      key={snap.name}
                      type="button"
                      onClick={() => setZoomedImg(snap.url)}
                      className="cursor-pointer overflow-hidden rounded-lg border border-gray-200 bg-gray-50 text-left hover:border-blue-500"
                    >
                      <img
                        src={snap.url}
                        alt={snap.name}
                        className="aspect-[9/16] w-full object-cover"
                      />
                      <div className="font-mono-studio truncate px-2 py-1 text-[10px] text-gray-500">
                        {snap.name}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-gray-400">Chưa có snapshot.</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Minimal Icon Control Strip */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-t border-gray-200 bg-white px-4">
        {/* Left: Playback & Guide Icon Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={viewMode !== 'live'}
            onClick={onTogglePlay}
            title={isPlaying ? 'Tạm dừng' : 'Phát'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-zinc-900 text-white hover:bg-zinc-700 disabled:opacity-35"
          >
            {isPlaying ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
          </button>

          <span className="font-mono-studio px-1.5 text-[11px] text-gray-600">
            {formatTimecode(currentSec)} / {formatTimecode(totalDurationSec)}
          </span>

          <div className="mx-1 h-4 w-px bg-gray-200" />

          <button
            type="button"
            disabled={viewMode !== 'live'}
            onClick={() => setShowSafeZone((v) => !v)}
            title="Bật / Tắt Vùng an toàn (Safe Zone)"
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border disabled:opacity-35 ${
              showSafeZone
                ? 'border-red-300 bg-red-50 text-red-600'
                : 'border-transparent text-gray-500 hover:bg-gray-100 hover:text-gray-900'
            }`}
          >
            <SafeZoneIcon size={14} />
          </button>

          <button
            type="button"
            disabled={viewMode !== 'live'}
            onClick={() => setShowCenterGrid((v) => !v)}
            title="Bật / Tắt Đường căn giữa"
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border disabled:opacity-35 ${
              showCenterGrid
                ? 'border-blue-300 bg-blue-50 text-blue-600'
                : 'border-transparent text-gray-500 hover:bg-gray-100 hover:text-gray-900'
            }`}
          >
            <GridIcon size={14} />
          </button>

          {viewMode === 'live' && (
            <button
              type="button"
              onClick={() => {
                setEngineReady(false);
                setIframeKey((k) => k + 1);
              }}
              title="Tải lại Live Preview"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            >
              <RefreshIcon size={13} />
            </button>
          )}
        </div>

        {/* Right: Icon Mode Switcher */}
        <div className="flex items-center rounded-lg bg-gray-100 p-0.5">
          {(
            [
              ['live', 'Xem', MonitorIcon],
              ['builder', 'SVG', PenToolIcon],
              ['library', 'Kho', ImageIcon],
              ['snapshots', 'Ảnh', CameraIcon],
              ['mp4', 'MP4', FilmIcon],
            ] as Array<[CenterViewMode, string, typeof MonitorIcon]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              title={label}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                viewMode === id
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <Icon size={13} />
              <span className="hidden xl:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {zoomedImg && (
        <div
          onClick={() => setZoomedImg(null)}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/80 p-6"
        >
          <img src={zoomedImg} alt="Snapshot" className="max-h-full max-w-full rounded-xl" />
        </div>
      )}
    </section>
  );
}
