import type { EpisodeScene } from '../types';
import { buildSubtitleTokens } from '../lib/timeline';
import { easeOutCubic, interpolate } from '../lib/easing';

interface SubtitleBoxProps {
  scene: EpisodeScene;
  localSec: number;
  variant?: 'editorial-dark' | 'paper-light';
}

export function SubtitleBox({
  scene,
  localSec,
  variant = 'editorial-dark',
}: SubtitleBoxProps) {
  const tokens = buildSubtitleTokens(scene, localSec);
  const boxOpacity = interpolate(localSec, [0, 0.22], [0, 1], easeOutCubic);
  const boxTranslateY = interpolate(localSec, [0, 0.28], [10, 0], easeOutCubic);
  const isDark = variant === 'editorial-dark';

  return (
    <div
      className="px-2"
      style={{
        opacity: boxOpacity,
        transform: `translateY(${boxTranslateY.toFixed(2)}px)`,
      }}
    >
      <p
        className="font-sans-lab m-0 text-left text-[36px] leading-[1.36] font-extrabold tracking-[-0.015em]"
        style={{
          textShadow: isDark
            ? '0 4px 20px rgba(0, 0, 0, 0.85), 0 1px 4px rgba(0, 0, 0, 0.95)'
            : 'none',
        }}
      >
        {tokens.map((token, idx) => {
          const isActive = token.state === 'active';
          const isPast = token.state === 'past';

          const color = isDark
            ? isActive
              ? '#F3BC7A'
              : isPast
                ? '#FBF6EE'
                : 'rgba(251, 246, 238, 0.68)'
            : isActive
              ? '#B86A2E'
              : isPast
                ? '#2E1E16'
                : 'rgba(46, 30, 22, 0.45)';

          return (
            <span
              key={`${scene.id}-tok-${idx}`}
              style={{
                display: 'inline-block',
                marginRight: idx < tokens.length - 1 ? 10 : 0,
                color,
                transform: isActive ? 'scale(1.04)' : 'scale(1)',
                transformOrigin: 'left bottom',
              }}
            >
              {token.text}
            </span>
          );
        })}
      </p>
    </div>
  );
}
