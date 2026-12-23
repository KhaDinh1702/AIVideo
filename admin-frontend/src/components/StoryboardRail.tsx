import { useState } from 'react';
import type { EpisodeData, EpisodeScene, HostManifest } from '../types';
import { computeSceneStatus, getLayoutMeta } from '../utils/sceneCatalog';
import { LayoutMiniThumb } from './LayoutMiniThumb';
import { CopyIcon, EyeIcon, EyeOffIcon, PlusIcon, TrashIcon } from './Icons';

export type StoryboardSelection =
  | { kind: 'host-intro' }
  | { kind: 'scene'; index: number };

interface StoryboardRailProps {
  episode: EpisodeData;
  introManifest: HostManifest | null;
  audioReadyMap: Record<string, boolean>;
  selection: StoryboardSelection;
  onSelect: (next: StoryboardSelection) => void;
  onReorderScene: (fromIdx: number, toIdx: number) => void;
  onDuplicateScene: (idx: number) => void;
  onToggleSceneEnabled: (idx: number) => void;
  onDeleteScene: (idx: number) => void;
  onToggleHostIntro: (enabled: boolean) => void;
  onOpenLayoutPicker: () => void;
}

export function StoryboardRail({
  episode,
  introManifest,
  audioReadyMap,
  selection,
  onSelect,
  onReorderScene,
  onDuplicateScene,
  onToggleSceneEnabled,
  onDeleteScene,
  onToggleHostIntro,
  onOpenLayoutPicker,
}: StoryboardRailProps) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const introEnabled = Boolean(episode.hostIntro?.enabled);
  const introSelected = selection.kind === 'host-intro';
  const introHasAudio = Boolean(audioReadyMap['__host_intro__']);
  const introHasClip = Boolean(introManifest && introManifest.frameCount > 0);

  return (
    <aside className="flex h-full w-[240px] shrink-0 flex-col border-r border-gray-200 bg-white">
      {/* Compact Header */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-gray-100 px-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-gray-800">Cảnh</span>
          <span className="font-mono-studio rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
            {episode.scenes.filter((s) => s.enabled !== false).length}/{episode.scenes.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenLayoutPicker}
          title="Thêm cảnh mới"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-zinc-900 text-white hover:bg-zinc-700"
        >
          <PlusIcon size={14} />
        </button>
      </div>

      {/* Scrollable Scene List */}
      <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
        {/* Pinned Intro Host Row */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelect({ kind: 'host-intro' })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onSelect({ kind: 'host-intro' });
          }}
          className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 transition-colors ${
            introSelected
              ? 'border-blue-500 bg-blue-50/50'
              : 'border-gray-200 bg-gray-50/70 hover:bg-gray-50'
          } ${introEnabled ? 'opacity-100' : 'opacity-55'}`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono-studio text-[10px] font-semibold text-gray-400">00</span>
              <span className="truncate text-xs font-medium text-gray-800">Intro</span>
              <span className="font-mono-studio text-[10px] text-gray-400">
                {introEnabled
                  ? `${(episode.hostIntro?.durationSec ?? introManifest?.durationSec ?? 4.5).toFixed(1)}s`
                  : ''}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span
                title={introHasAudio ? 'Đã có giọng Intro' : 'Chưa có giọng Intro'}
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: introHasAudio ? '#16A34A' : '#D1D5DB' }}
              />
              <span
                title={introHasClip ? 'Đã có clip Intro' : 'Chưa có clip Intro'}
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: introHasClip ? '#2563EB' : '#D1D5DB' }}
              />
              {introEnabled && !introHasClip && (
                <span
                  title="Bật Intro nhưng chưa tải clip"
                  className="h-1.5 w-1.5 rounded-full bg-red-500"
                />
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleHostIntro(!introEnabled);
            }}
            title={introEnabled ? 'Tắt Intro' : 'Bật Intro'}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-gray-500 hover:bg-white hover:text-gray-900"
          >
            {introEnabled ? <EyeIcon size={13} /> : <EyeOffIcon size={13} />}
          </button>
        </div>

        {/* Draggable Scene Cards */}
        {episode.scenes.map((scene: EpisodeScene, idx: number) => {
          const isSelected = selection.kind === 'scene' && selection.index === idx;
          const isEnabled = scene.enabled !== false;
          const meta = getLayoutMeta(scene.type);
          const status = computeSceneStatus(scene, Boolean(audioReadyMap[scene.id]));
          const isDropTarget = overIdx === idx && dragIdx !== null && dragIdx !== idx;

          return (
            <div
              key={`${scene.id}-${idx}`}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                if (overIdx !== idx) setOverIdx(idx);
              }}
              onDragLeave={() => {
                if (overIdx === idx) setOverIdx(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== idx) {
                  onReorderScene(dragIdx, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              onClick={() => onSelect({ kind: 'scene', index: idx })}
              className={`group relative cursor-pointer rounded-lg border p-2 transition-colors ${
                isDropTarget
                  ? 'border-t-2 border-blue-500 bg-blue-50/40'
                  : isSelected
                    ? 'border-blue-500 bg-blue-50/40'
                    : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/60'
              } ${isEnabled ? 'opacity-100' : 'opacity-45'}`}
            >
              <div className="flex items-start gap-2">
                <LayoutMiniThumb type={scene.type} imageAsset={scene.imageAsset} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex min-w-0 items-center gap-1">
                      <span className="font-mono-studio text-[10px] font-semibold text-gray-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                        {meta.shortTag}
                      </span>
                    </div>
                    <span className="font-mono-studio text-[10px] text-gray-400">
                      {scene.durationSec > 0 ? `${scene.durationSec.toFixed(1)}s` : '--'}
                    </span>
                  </div>

                  <p className="mt-1 truncate text-xs font-medium text-gray-800">
                    {scene.title || scene.displayText || 'Chưa có tiêu đề'}
                  </p>

                  {/* 3 Status Dots + Hover Icon Controls */}
                  <div className="mt-1.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span
                        title={status.hasTts ? 'Đã có TTS' : 'Chưa có TTS'}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: status.hasTts ? '#16A34A' : '#D1D5DB' }}
                      />
                      <span
                        title={
                          scene.imageAsset
                            ? 'Đã gắn ảnh'
                            : status.hasMediaOrData
                              ? 'Đã có khung/đồ họa'
                              : 'Trống'
                        }
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: scene.imageAsset
                            ? '#2563EB'
                            : status.hasMediaOrData
                              ? '#6B7280'
                              : '#D1D5DB',
                        }}
                      />
                      <span
                        title={status.warning ?? 'Sẵn sàng'}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: status.warning ? '#DC2626' : '#E5E7EB' }}
                      />
                    </div>

                    <div
                      className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Nhân bản cảnh"
                        onClick={() => onDuplicateScene(idx)}
                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-gray-500 hover:bg-white hover:text-gray-900"
                      >
                        <CopyIcon size={12} />
                      </button>
                      <button
                        type="button"
                        title={isEnabled ? 'Ẩn cảnh' : 'Hiện cảnh'}
                        onClick={() => onToggleSceneEnabled(idx)}
                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-gray-500 hover:bg-white hover:text-gray-900"
                      >
                        {isEnabled ? <EyeIcon size={12} /> : <EyeOffIcon size={12} />}
                      </button>
                      {episode.scenes.length > 1 && (
                        <button
                          type="button"
                          title="Xóa cảnh"
                          onClick={() => onDeleteScene(idx)}
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-gray-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <TrashIcon size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
