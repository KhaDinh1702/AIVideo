import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const SVG_TEXT_CACHE = new Map<string, string>();
let svgCacheEpoch = 0;

export function invalidateFrictionSvgCache(targetSrc?: string): void {
  if (targetSrc) {
    SVG_TEXT_CACHE.delete(targetSrc);
  } else {
    SVG_TEXT_CACHE.clear();
  }
  svgCacheEpoch += 1;
}

function sanitizeSvgMarkup(raw: string): string {
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

interface FrictionSvgLayerProps {
  src: string;
  localSec: number;
  loop?: boolean;
  loopSec?: number;
  fit?: 'contain' | 'cover';
}

/**
 * Deterministic Friction 2D SMIL SVG renderer.
 * Fetches the SVG once into memory, mounts it inline, pauses wall-clock playback,
 * and seeks to the exact deterministic `localSec` via `svg.setCurrentTime()`.
 */
export function FrictionSvgLayer({
  src,
  localSec,
  loop = true,
  loopSec,
  fit = 'contain',
}: FrictionSvgLayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [markup, setMarkup] = useState<string | null>(() => SVG_TEXT_CACHE.get(src) ?? null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(() =>
    SVG_TEXT_CACHE.has(src) ? 'ready' : 'loading',
  );

  const [cacheVersion, setCacheVersion] = useState(() => svgCacheEpoch);

  useEffect(() => {
    const onInvalidate = () => setCacheVersion(svgCacheEpoch);
    window.addEventListener('friction-svg-invalidated', onInvalidate);
    return () => window.removeEventListener('friction-svg-invalidated', onInvalidate);
  }, []);

  useEffect(() => {
    if (SVG_TEXT_CACHE.has(src)) {
      setMarkup(SVG_TEXT_CACHE.get(src) ?? null);
      setStatus('ready');
      return undefined;
    }

    let cancelled = false;
    setStatus('loading');

    const loadSvg = async () => {
      try {
        const sep = src.includes('?') ? '&' : '?';
        const res = await fetch(`${src}${sep}v=${svgCacheEpoch}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = sanitizeSvgMarkup(await res.text());
        SVG_TEXT_CACHE.set(src, text);
        if (!cancelled) {
          setMarkup(text);
          setStatus('ready');
        }
      } catch {
        if (!cancelled) {
          setMarkup(null);
          setStatus('error');
        }
      }
    };

    void loadSvg();
    return () => {
      cancelled = true;
    };
  }, [src, cacheVersion]);

  useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root || status !== 'ready') return;
    const svgEl = root.querySelector('svg');
    if (!svgEl) return;

    svgEl.style.width = '100%';
    svgEl.style.height = '100%';
    svgEl.style.display = 'block';
    svgEl.setAttribute(
      'preserveAspectRatio',
      fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet',
    );

    const safeSec = Math.max(0, localSec);
    const effectiveSec =
      loop && loopSec && loopSec > 0 ? safeSec % loopSec : safeSec;

    try {
      if (typeof svgEl.pauseAnimations === 'function') {
        svgEl.pauseAnimations();
      }
      if (typeof svgEl.setCurrentTime === 'function') {
        svgEl.setCurrentTime(effectiveSec);
      }
    } catch {
      // Ignore if SVG contains no SMIL timeline
    }
  }, [markup, status, localSec, loop, loopSec, fit]);

  if (status === 'error') {
    return (
      <div
        data-friction-svg="ready"
        className="flex h-full w-full items-center justify-center text-[22px] font-semibold text-[#B84A39]"
      >
        Không tải được SVG: {src}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-friction-svg={status}
      className="h-full w-full overflow-hidden"
      dangerouslySetInnerHTML={markup ? { __html: markup } : undefined}
    />
  );
}
