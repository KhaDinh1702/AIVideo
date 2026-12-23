import type { ReactNode } from 'react';
import type { EpisodeData, EpisodeScene } from '../types';
import { clamp } from '../lib/easing';
import { SubtitleBox } from './SubtitleBox';

interface SpecFrameProps {
  episode: EpisodeData;
  scene: EpisodeScene;
  sceneIndex: number;
  sceneProgress: number;
  localSec: number;
  currentSec: number;
  totalDurationSec: number;
  isFullBleedImage?: boolean;
  showSafeZoneGuides?: boolean;
  showCenterGuides?: boolean;
  children: ReactNode;
}

export function SpecFrame({
  episode,
  scene,
  localSec,
  currentSec,
  totalDurationSec,
  isFullBleedImage = false,
  showSafeZoneGuides = false,
  showCenterGuides = false,
  children,
}: SpecFrameProps) {
  const overallProgress = clamp(currentSec / Math.max(0.1, totalDurationSec), 0, 1);
  const topLabelText =
    episode.topLabel !== undefined
      ? episode.topLabel.trim()
      : `${episode.labCode} · ${episode.channel.toUpperCase()}`;

  const theme = episode.theme ?? 'grid-cream';
  const showSubtitles = episode.showSubtitles !== false;
  const canvasW = episode.video.width || 1080;
  const canvasH = episode.video.height || 1920;
  const isVertical = canvasH >= canvasW;
  const padTop = isVertical ? 160 : 72;
  const padBottom = isVertical ? 300 : 110;
  const padLeft = isVertical ? 60 : 80;
  const padRight = isVertical ? 130 : 80;

  const isDarkSurface = isFullBleedImage || theme === 'dark-studio';
  const bgClass = isFullBleedImage
    ? 'bg-[#171310]'
    : theme === 'dark-studio'
      ? 'bg-[#181614]'
      : theme === 'clean-paper'
        ? 'bg-[#FAF8F4]'
        : 'grid-paper-bg';

  return (
    <div
      className={`${bgClass} relative overflow-hidden select-none`}
      style={{ width: canvasW, height: canvasH }}
    >
      {isFullBleedImage && <div className="absolute inset-0">{children}</div>}

      {showSafeZoneGuides && (
        <div
          className="pointer-events-none absolute z-50"
          style={{
            top: padTop,
            bottom: padBottom,
            left: padLeft,
            right: padRight,
            border: '2px dashed rgba(184, 74, 57, 0.8)',
          }}
        />
      )}

      {showCenterGuides && (
        <div className="pointer-events-none absolute inset-0 z-50">
          <div
            className="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2"
            style={{ backgroundColor: 'rgba(107, 142, 94, 0.65)' }}
          />
          <div
            className="absolute right-0 left-0 top-1/2 h-[2px] -translate-y-1/2"
            style={{ backgroundColor: 'rgba(107, 142, 94, 0.65)' }}
          />
          <div
            className="absolute top-0 bottom-0 left-1/3 w-[1px]"
            style={{ backgroundColor: 'rgba(198, 139, 89, 0.3)' }}
          />
          <div
            className="absolute top-0 bottom-0 left-2/3 w-[1px]"
            style={{ backgroundColor: 'rgba(198, 139, 89, 0.3)' }}
          />
        </div>
      )}

      <div
        className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between"
        style={{
          paddingTop: padTop,
          paddingBottom: padBottom,
          paddingLeft: padLeft,
          paddingRight: padRight,
        }}
      >
        <header className="flex flex-col gap-3">
          <div
            className="h-[3px] w-full overflow-hidden rounded-full"
            style={{
              backgroundColor: isDarkSurface
                ? 'rgba(251, 246, 238, 0.22)'
                : 'rgba(46, 30, 22, 0.14)',
            }}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${(overallProgress * 100).toFixed(2)}%`,
                backgroundColor: isDarkSurface ? '#F3BC7A' : '#5C3A21',
              }}
            />
          </div>

          {topLabelText && (
            <div className="flex items-center justify-between">
              <span
                className="font-mono-lab text-[18px] font-bold tracking-[0.18em]"
                style={{
                  color: isDarkSurface ? 'rgba(251, 246, 238, 0.85)' : '#5C3A21',
                  textShadow: isFullBleedImage ? '0 2px 10px rgba(0,0,0,0.6)' : 'none',
                }}
              >
                {topLabelText}
              </span>
            </div>
          )}
        </header>

        {!isFullBleedImage ? (
          <main className="relative flex min-h-0 flex-1 flex-col justify-center py-4">
            {children}
          </main>
        ) : (
          <div className="flex-1" />
        )}

        <footer className="pb-2">
          {showSubtitles && (
            <SubtitleBox
              scene={scene}
              localSec={localSec}
              variant={isDarkSurface ? 'editorial-dark' : 'paper-light'}
            />
          )}
        </footer>
      </div>
    </div>
  );
}
