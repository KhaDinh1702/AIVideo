import type { SceneType } from '../types';

interface LayoutMiniThumbProps {
  type: SceneType;
  imageAsset?: string | null;
  className?: string;
}

/**
 * Calm neutral miniature wireframe SVG preview for each layout type.
 */
export function LayoutMiniThumb({ type, imageAsset, className = 'h-12 w-9' }: LayoutMiniThumbProps) {
  if (imageAsset) {
    return (
      <div className={`${className} shrink-0 overflow-hidden rounded border border-gray-200 bg-gray-900`}>
        <img src={imageAsset} alt="" className="h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <div
      className={`${className} flex shrink-0 items-center justify-center overflow-hidden rounded border border-gray-200 bg-gray-50`}
    >
      <svg viewBox="0 0 36 48" className="h-full w-full" aria-hidden="true">
        <rect x="0" y="0" width="36" height="48" fill="#F9FAFB" />
        <line x1="4" y1="6" x2="20" y2="6" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />

        {type === 'title-hero' && (
          <>
            <rect x="4" y="13" width="12" height="3" rx="1" fill="#2563EB" />
            <rect x="4" y="19" width="28" height="4" rx="1" fill="#1F2937" />
            <rect x="4" y="25" width="22" height="4" rx="1" fill="#1F2937" />
            <rect x="4" y="33" width="18" height="5.5" rx="1.5" fill="#EFF6FF" stroke="#2563EB" strokeWidth="0.9" />
          </>
        )}

        {type === 'checklist' && (
          <>
            <rect x="4" y="12" width="28" height="5.5" rx="1.2" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="0.8" />
            <circle cx="8" cy="14.75" r="1.4" fill="#2563EB" />
            <rect x="4" y="20" width="28" height="5.5" rx="1.2" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="0.8" />
            <circle cx="8" cy="22.75" r="1.4" fill="#16A34A" />
            <rect x="4" y="28" width="28" height="5.5" rx="1.2" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="0.8" />
            <circle cx="8" cy="30.75" r="1.4" fill="#6B7280" />
          </>
        )}

        {(type === 'compare' || type === 'hook') && (
          <>
            <rect x="4" y="13" width="13" height="21" rx="2" fill="#FEF2F2" stroke="#DC2626" strokeWidth="0.9" />
            <rect x="19" y="13" width="13" height="21" rx="2" fill="#F0FDF4" stroke="#16A34A" strokeWidth="0.9" />
            <line x1="8" y1="20" x2="13" y2="25" stroke="#DC2626" strokeWidth="1.1" />
            <line x1="13" y1="20" x2="8" y2="25" stroke="#DC2626" strokeWidth="1.1" />
            <path d="M22 23 L24.5 25.5 L29 20" fill="none" stroke="#16A34A" strokeWidth="1.2" />
          </>
        )}

        {(type === 'step-card' || type === 'dose-grind') && (
          <>
            <rect x="4" y="13" width="28" height="22" rx="2.5" fill="#FFFFFF" stroke="#9CA3AF" strokeWidth="1" />
            <rect x="10" y="18" width="16" height="6" rx="1" fill="#1F2937" />
            <rect x="8" y="27" width="20" height="2.5" rx="1" fill="#9CA3AF" />
          </>
        )}

        {(type === 'metric-gauge' || type === 'temperature') && (
          <>
            <rect x="6" y="14" width="24" height="5" rx="2.5" fill="#E5E7EB" />
            <rect x="6" y="14" width="17" height="5" rx="2.5" fill="#16A34A" />
            <circle cx="23" cy="16.5" r="3" fill="#111827" />
            <rect x="8" y="25" width="20" height="7" rx="1.5" fill="#FFFFFF" stroke="#16A34A" strokeWidth="0.9" />
          </>
        )}

        {(type === 'timer-step' || type === 'bloom' || type === 'extraction') && (
          <>
            <circle cx="18" cy="23" r="9.5" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
            <path d="M18 13.5 A9.5 9.5 0 1 1 9.5 27" fill="none" stroke="#2563EB" strokeWidth="2" />
            <line x1="18" y1="23" x2="18" y2="18" stroke="#1F2937" strokeWidth="1.3" strokeLinecap="round" />
            <line x1="18" y1="23" x2="22" y2="23" stroke="#1F2937" strokeWidth="1.3" strokeLinecap="round" />
          </>
        )}

        {type === 'showcase' && (
          <>
            <rect x="4" y="11" width="28" height="26" rx="2" fill="#1F2937" />
            <circle cx="12" cy="18" r="2.5" fill="#93C5FD" />
            <path d="M6 34 L14 24 L20 29 L25 22 L30 34 Z" fill="#60A5FA" opacity="0.75" />
          </>
        )}

        {type === 'friction-motion' && (
          <>
            <circle cx="18" cy="23" r="10" fill="none" stroke="#2563EB" strokeWidth="1.1" strokeDasharray="3 2" />
            <path d="M18 15 L23 23 L18 31 L13 23 Z" fill="#1F2937" />
            <circle cx="26" cy="15" r="2" fill="#16A34A" />
            <circle cx="10" cy="30" r="1.6" fill="#2563EB" />
          </>
        )}

        {type === 'summary-card' && (
          <>
            <rect x="4" y="11" width="28" height="25" rx="2" fill="#FFFFFF" stroke="#6B7280" strokeWidth="1" />
            <rect x="7" y="15" width="10" height="5" rx="1" fill="#F3F4F6" />
            <rect x="19" y="15" width="10" height="5" rx="1" fill="#F3F4F6" />
            <rect x="7" y="22" width="10" height="5" rx="1" fill="#F3F4F6" />
            <rect x="19" y="22" width="10" height="5" rx="1" fill="#F3F4F6" />
            <rect x="7" y="29.5" width="22" height="3" rx="1" fill="#16A34A" />
          </>
        )}

        <rect x="6" y="40.5" width="24" height="2.2" rx="1.1" fill="#9CA3AF" />
      </svg>
    </div>
  );
}
