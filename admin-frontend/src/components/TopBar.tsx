import { useEffect, useRef, useState } from 'react';
import type {
  EnvironmentStatus,
  EpisodeData,
  EpisodeSummary,
  EpisodeTheme,
} from '../types';
import { ASPECT_PRESETS, resolveAspectKey } from './InspectorEpisodePanel';
import {
  ChevronDownIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  InfoIcon,
  PaletteIcon,
  PlusIcon,
  SaveIcon,
  TrashIcon,
} from './Icons';

export type ExportAction =
  | 'pipeline'
  | 'audio-missing'
  | 'audio-all'
  | 'render-full'
  | 'render-preview'
  | 'render-snapshots';

interface TopBarProps {
  episodes: EpisodeSummary[];
  episode: EpisodeData | null;
  selectedId: string | null;
  totalDurationSec: number;
  environment: EnvironmentStatus | null;
  dirty: boolean;
  saving: boolean;
  isBusy: boolean;
  onSelectEpisode: (id: string) => void;
  onCreate: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onChangeTheme: (theme: EpisodeTheme) => void;
  onChangeAspect: (width: number, height: number) => void;
  onSave: () => void;
  onOpenGuide: () => void;
  onExportAction: (action: ExportAction) => void;
}

export function TopBar({
  episodes,
  episode,
  selectedId,
  totalDurationSec,
  environment,
  dirty,
  saving,
  isBusy,
  onSelectEpisode,
  onCreate,
  onDuplicate,
  onDelete,
  onChangeTheme,
  onChangeAspect,
  onSave,
  onOpenGuide,
  onExportAction,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const ready = Boolean(environment?.ffmpegAvailable && environment?.vieneuInstalled);
  const aspectKey = episode
    ? resolveAspectKey(episode.video.width, episode.video.height)
    : '9:16';

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-white px-4">
      {/* Left: Status Dot + Episode Switcher + Icon Actions */}
      <div className="flex min-w-0 items-center gap-2">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: ready ? '#16A34A' : '#DC2626' }}
          title={
            environment
              ? `FFmpeg: ${environment.ffmpegAvailable ? 'OK' : 'Thiếu'} | VieNeu-TTS: ${environment.vieneuInstalled ? 'OK' : 'Thiếu'}`
              : 'Đang kết nối...'
          }
        />

        <select
          value={selectedId || ''}
          onChange={(e) => onSelectEpisode(e.target.value)}
          title="Chọn tập video"
          className="max-w-[260px] truncate rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-900 hover:bg-gray-100 focus:border-blue-500 focus:outline-none"
        >
          {episodes.map((ep) => (
            <option key={ep.id} value={ep.id}>
              {ep.labCode} — {ep.title}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCreate}
            title="Tạo tập mới"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          >
            <PlusIcon size={15} />
          </button>

          <button
            type="button"
            disabled={!selectedId}
            onClick={onDuplicate}
            title="Nhân bản tập đang chọn"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-35"
          >
            <CopyIcon size={14} />
          </button>

          {episodes.length > 1 && selectedId && (
            <button
              type="button"
              onClick={onDelete}
              title="Xóa tập đang chọn"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-gray-500 hover:bg-red-50 hover:text-red-600"
            >
              <TrashIcon size={14} />
            </button>
          )}
        </div>

        {episode && (
          <div className="ml-1 hidden items-center gap-1.5 border-l border-gray-200 pl-3 sm:flex">
            <PaletteIcon size={14} className="text-gray-400" />
            <select
              value={episode.theme ?? 'grid-cream'}
              onChange={(e) => onChangeTheme(e.target.value as EpisodeTheme)}
              title="Giao diện nền video"
              className="rounded-md border border-transparent bg-transparent py-1 text-xs font-medium text-gray-600 hover:text-gray-900 focus:outline-none"
            >
              <option value="grid-cream">Giấy kẻ ô</option>
              <option value="clean-paper">Trắng sạch</option>
              <option value="dark-studio">Tối Studio</option>
            </select>
          </div>
        )}
      </div>

      {/* Right: Aspect + Duration + Save Icon + Split Export */}
      <div className="flex shrink-0 items-center gap-2">
        {episode && (
          <select
            value={aspectKey}
            onChange={(e) => {
              const preset = ASPECT_PRESETS.find((p) => p.ratio === e.target.value);
              if (preset) onChangeAspect(preset.width, preset.height);
            }}
            title="Tỷ lệ khung hình"
            className="font-mono-studio rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-100 focus:outline-none"
          >
            {ASPECT_PRESETS.map((p) => (
              <option key={p.ratio} value={p.ratio}>
                {p.ratio}
              </option>
            ))}
          </select>
        )}

        <span
          title="Tổng thời lượng"
          className="font-mono-studio inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-1 text-[11px] font-medium text-gray-600"
        >
          <ClockIcon size={12} className="text-gray-400" />
          {totalDurationSec.toFixed(1)}s
        </span>

        <button
          type="button"
          onClick={onOpenGuide}
          title="Hướng dẫn sử dụng & Cách thêm SVG động"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900"
        >
          <InfoIcon size={15} />
        </button>

        <button
          type="button"
          disabled={!dirty || saving}
          onClick={onSave}
          title={dirty ? 'Lưu thay đổi' : 'Đã lưu'}
          className="relative flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-default disabled:opacity-45"
        >
          <SaveIcon size={14} />
          <span className="hidden md:inline">{saving ? '...' : 'Lưu'}</span>
          {dirty && <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />}
        </button>

        {/* Split Primary Action */}
        <div ref={exportRef} className="relative flex items-center">
          <button
            type="button"
            disabled={isBusy || !selectedId}
            onClick={() => onExportAction('pipeline')}
            title="Chạy toàn bộ (TTS + Render MP4)"
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-l-lg bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <DownloadIcon size={14} />
            <span>{isBusy ? 'Đang chạy...' : 'Xuất'}</span>
          </button>
          <button
            type="button"
            disabled={isBusy || !selectedId}
            onClick={() => setMenuOpen((v) => !v)}
            title="Tùy chọn chạy lẻ"
            className="flex h-8 cursor-pointer items-center justify-center rounded-r-lg border-l border-white/15 bg-zinc-900 px-2 text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronDownIcon size={14} />
          </button>

          {menuOpen && (
            <div className="absolute top-full right-0 z-50 mt-1.5 w-52 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-lg">
              {(
                [
                  ['pipeline', 'Chạy toàn bộ'],
                  ['audio-missing', 'Chỉ TTS thiếu'],
                  ['audio-all', 'Tạo lại toàn bộ TTS'],
                  ['render-preview', 'Test nhanh 6 giây'],
                  ['render-snapshots', 'Chụp Snapshot'],
                  ['render-full', 'Chỉ Render MP4'],
                ] as Array<[ExportAction, string]>
              ).map(([action, label], i) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportAction(action);
                  }}
                  className={`block w-full cursor-pointer px-3.5 py-2 text-left text-xs hover:bg-gray-50 ${
                    i === 0 ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'
                  } ${i === 1 || i === 3 ? 'border-t border-gray-100' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
