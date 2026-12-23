import { useEffect, useRef, useState } from 'react';
import type { StudioJob } from '../types';
import type { StudioTimelineSummary, TimelineSegment } from '../utils/sceneCatalog';
import type { StoryboardSelection } from './StoryboardRail';
import { TerminalIcon, XIcon } from './Icons';

interface TimelineDrawerProps {
  timeline: StudioTimelineSummary;
  currentFrame: number;
  selection: StoryboardSelection;
  jobs: StudioJob[];
  activeJob: StudioJob | null;
  onSelectSegment: (seg: TimelineSegment) => void;
  onSeekFrame: (frame: number) => void;
  onCancelJob: (jobId: string) => Promise<void>;
}

export function TimelineDrawer({
  timeline,
  currentFrame,
  selection,
  jobs,
  activeJob,
  onSelectSegment,
  onSeekFrame,
  onCancelJob,
}: TimelineDrawerProps) {
  const [showLogs, setShowLogs] = useState(false);
  const lastFailedIdRef = useRef<string | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const displayedJob = activeJob || jobs[0] || null;

  useEffect(() => {
    if (
      displayedJob &&
      displayedJob.status === 'failed' &&
      lastFailedIdRef.current !== displayedJob.id
    ) {
      lastFailedIdRef.current = displayedJob.id;
      setShowLogs(true);
    }
  }, [displayedJob]);

  useEffect(() => {
    if (showLogs) {
      logEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [displayedJob?.logs.length, showLogs]);

  const playheadPct = Math.min(
    100,
    Math.max(0, (currentFrame / Math.max(1, timeline.totalFrames - 1)) * 100),
  );

  return (
    <footer className="relative shrink-0 border-t border-gray-200 bg-white">
      {/* Collapsible Technical Log Drawer */}
      {showLogs && (
        <div className="border-b border-gray-200 bg-zinc-950 text-zinc-200">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-1.5 text-xs">
            <span className="font-mono-studio text-[11px] font-medium text-zinc-400">
              {displayedJob ? displayedJob.commandLabel : 'Log'}
            </span>
            <button
              type="button"
              onClick={() => setShowLogs(false)}
              title="Thu gọn log"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <XIcon size={14} />
            </button>
          </div>
          <div className="font-mono-studio h-40 overflow-y-auto px-4 py-2 text-[11px] leading-relaxed">
            {displayedJob && displayedJob.logs.length > 0 ? (
              displayedJob.logs.map((line, i) => (
                <div key={`tlog-${i}`} className="whitespace-pre-wrap">
                  {line}
                </div>
              ))
            ) : (
              <div className="text-zinc-500">Chưa có log.</div>
            )}
            <div ref={logEndRef} />
          </div>
        </div>
      )}

      {/* Slim Proportional Timeline Bar (~58px) */}
      <div className="flex h-[58px] items-center gap-4 px-4">
        <div
          className="relative flex h-9 min-w-0 flex-1 items-stretch gap-1 overflow-hidden rounded-lg bg-gray-100 p-1"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
            onSeekFrame(Math.round(ratio * (timeline.totalFrames - 1)));
          }}
        >
          {timeline.segments.map((seg) => {
            const isSelected =
              (seg.kind === 'host-intro' && selection.kind === 'host-intro') ||
              (seg.kind === 'scene' &&
                selection.kind === 'scene' &&
                selection.index === seg.sceneIndex);
            const isLong = seg.durationSec > 10;

            return (
              <button
                key={seg.key}
                type="button"
                title={`${seg.label} (${seg.durationSec.toFixed(1)}s)${seg.warning ? ` • ${seg.warning}` : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSegment(seg);
                }}
                style={{ flexGrow: Math.max(0.5, seg.spanSec), flexBasis: 0 }}
                className={`flex min-w-[26px] cursor-pointer items-center justify-between gap-1 overflow-hidden rounded-md border px-2 text-left transition-colors ${
                  isSelected
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : isLong
                      ? 'border-amber-300 bg-amber-50 text-gray-800'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                }`}
              >
                <span className="font-mono-studio truncate text-[10px] font-semibold">
                  {seg.kind === 'host-intro'
                    ? '00'
                    : String(seg.sceneIndex + 1).padStart(2, '0')}
                </span>
                <span
                  className={`font-mono-studio shrink-0 text-[10px] ${
                    isSelected ? 'text-zinc-300' : 'text-gray-400'
                  }`}
                >
                  {seg.durationSec.toFixed(1)}s
                </span>
              </button>
            );
          })}

          {/* Crisp Blue Playhead */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-10 w-[2px] bg-blue-600"
            style={{ left: `${playheadPct.toFixed(2)}%` }}
          />
        </div>

        {/* Compact Progress Pill + Log Icon */}
        <div className="flex w-[220px] shrink-0 items-center justify-end gap-2 border-l border-gray-200 pl-3">
          <div className="min-w-0 flex-1">
            {activeJob ? (
              <>
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="truncate font-medium text-gray-800">{activeJob.stage}</span>
                  <span className="font-mono-studio shrink-0 text-[10px] font-semibold text-blue-600">
                    {Math.round(activeJob.progressPct)}%
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-gray-200">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${activeJob.progressPct}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void onCancelJob(activeJob.id)}
                    title="Hủy tiến trình"
                    className="flex h-4 w-4 cursor-pointer items-center justify-center rounded text-gray-400 hover:text-red-600"
                  >
                    <XIcon size={12} />
                  </button>
                </div>
              </>
            ) : displayedJob && displayedJob.status === 'failed' ? (
              <span className="block truncate text-xs font-medium text-red-600">
                Lỗi: {displayedJob.stage}
              </span>
            ) : displayedJob && displayedJob.status === 'completed' ? (
              <span className="block truncate text-xs text-green-700">Hoàn tất</span>
            ) : (
              <span className="block text-xs text-gray-400">Sẵn sàng</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowLogs((v) => !v)}
            title="Mở / Đóng Log kỹ thuật"
            className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border ${
              showLogs
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            <TerminalIcon size={14} />
          </button>
        </div>
      </div>
    </footer>
  );
}
