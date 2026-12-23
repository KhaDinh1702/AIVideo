import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AssetItem } from '../types';
import {
  DEFAULT_MOTION_CONFIG,
  generateMotionSvg,
  MOTION_COLOR_PALETTES,
  sanitizeSvgSlug,
  type MotionPresetId,
  type MotionSvgConfig,
} from '../utils/motionSvgBuilder';
import {
  extractSvgHexColors,
  replaceSvgHexColor,
  sanitizeSvgMarkup,
  scaleSvgSmilDurations,
} from '../utils/svgEditorUtils';
import { CodeIcon, DownloadIcon, PauseIcon, PlayIcon, SaveIcon, UploadIcon } from './Icons';

interface MotionSvgBuilderProps {
  activeSceneNumber: number | null;
  svgAssets: AssetItem[];
  editSvgPath: string | null;
  onClearEditSvgPath: () => void;
  onSaveSvgFile: (file: File, attachMode: 'none' | 'active' | 'new-scene') => Promise<void>;
}

const PRESET_CARDS: Array<{ id: MotionPresetId; label: string }> = [
  { id: 'drip-glass', label: 'Nhỏ giọt' },
  { id: 'pour-layer', label: 'Rót tầng' },
  { id: 'pot-simmer', label: 'Đun sôi' },
  { id: 'bowl-scale', label: 'Cân đo' },
];

const INPUT_CLS =
  'w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

export function MotionSvgBuilder({
  activeSceneNumber,
  svgAssets,
  editSvgPath,
  onClearEditSvgPath,
  onSaveSvgFile,
}: MotionSvgBuilderProps) {
  const [mode, setMode] = useState<'preset' | 'paste'>('preset');
  const [cfg, setCfg] = useState<MotionSvgConfig>(DEFAULT_MOTION_CONFIG);
  const [customSvg, setCustomSvg] = useState<string>('');
  const [editingPath, setEditingPath] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState<boolean>(false);
  const [previewSec, setPreviewSec] = useState<number>(1.8);
  const [playing, setPlaying] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const presetMarkup = useMemo(() => generateMotionSvg(cfg), [cfg]);

  const loadExistingSvg = async (assetPath: string) => {
    setLoadingFile(true);
    try {
      const res = await fetch(`${assetPath}?t=${Date.now()}`);
      if (!res.ok) return;
      const text = await res.text();
      const baseName = assetPath.split('/').pop()?.replace(/\.svg$/i, '') || 'custom-svg';
      setCustomSvg(text);
      setEditingPath(assetPath);
      setCfg((prev) => ({ ...prev, fileName: baseName }));
      setMode('paste');
    } finally {
      setLoadingFile(false);
    }
  };

  // Auto-open when user clicks "Sửa" on an existing SVG in Kho or Inspector
  useEffect(() => {
    if (!editSvgPath) return;
    void loadExistingSvg(editSvgPath);
    onClearEditSvgPath();
  }, [editSvgPath, onClearEditSvgPath]);

  const isCustomValid = customSvg.trim().includes('<svg');
  const svgMarkup =
    mode === 'paste' && isCustomValid ? sanitizeSvgMarkup(customSvg) : presetMarkup;

  const detectedColors = useMemo(
    () => (mode === 'paste' && isCustomValid ? extractSvgHexColors(customSvg, 8) : []),
    [mode, isCustomValid, customSvg],
  );

  useEffect(() => {
    if (!playing) return undefined;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setPreviewSec((prev) => {
        const next = prev + dt;
        return next >= cfg.durationSec ? 0 : next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, cfg.durationSec]);

  useLayoutEffect(() => {
    const root = previewRef.current;
    if (!root) return;
    const svgEl = root.querySelector('svg');
    if (!svgEl) return;

    svgEl.style.width = '100%';
    svgEl.style.height = '100%';
    svgEl.style.display = 'block';

    try {
      if (typeof svgEl.pauseAnimations === 'function') {
        svgEl.pauseAnimations();
      }
      if (typeof svgEl.setCurrentTime === 'function') {
        svgEl.setCurrentTime(Math.max(0, previewSec));
      }
    } catch {
      // Ignore browser SVG SMIL limitations
    }
  }, [svgMarkup, previewSec]);

  const update = (patch: Partial<MotionSvgConfig>) => {
    setCfg((prev) => ({ ...prev, ...patch }));
  };

  const buildSvgFile = (): File => {
    const slug = sanitizeSvgSlug(cfg.fileName || cfg.preset);
    return new File([svgMarkup], `${slug}.svg`, { type: 'image/svg+xml' });
  };

  const handleSave = async (attachMode: 'none' | 'active' | 'new-scene') => {
    setSaving(true);
    try {
      const file = buildSvgFile();
      await onSaveSvgFile(file, attachMode);
      setEditingPath(`/assets/${file.name}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadLocal = () => {
    const file = buildSvgFile();
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const targetPath = `/assets/${sanitizeSvgSlug(cfg.fileName || cfg.preset)}.svg`;
  const isOverwritingExisting = svgAssets.some((a) => a.path === targetPath);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white lg:flex-row">
      {/* Left: Live Deterministic SVG Preview */}
      <div className="flex flex-1 flex-col border-b border-gray-100 bg-gray-50 lg:border-r lg:border-b-0">
        <div className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div
            ref={previewRef}
            className="aspect-square max-h-full w-full max-w-[350px] rounded-2xl border border-gray-200 bg-[#FBF6EE] p-3 shadow-xs"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        </div>

        <div className="flex items-center gap-2.5 border-t border-gray-200 bg-white px-4 py-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            title={playing ? 'Dừng' : 'Chạy'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-zinc-900 text-white hover:bg-zinc-700"
          >
            {playing ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
          </button>
          <input
            type="range"
            min={0}
            max={cfg.durationSec}
            step={0.05}
            value={previewSec}
            onChange={(e) => {
              setPlaying(false);
              setPreviewSec(Number(e.target.value));
            }}
            className="flex-1 cursor-pointer accent-zinc-900"
          />
          <span className="font-mono-studio text-[11px] text-gray-500">
            {previewSec.toFixed(1)}s
          </span>
        </div>
      </div>

      {/* Right: Controls (Preset OR Paste & Edit Saved SVG) */}
      <div className="flex w-full shrink-0 flex-col justify-between overflow-y-auto p-3.5 lg:w-[310px]">
        <div className="space-y-3">
          {/* Mode Switch + Load local .svg */}
          <div className="flex items-center gap-1.5">
            <div className="grid flex-1 grid-cols-2 rounded-lg bg-gray-100 p-0.5">
              <button
                type="button"
                onClick={() => setMode('preset')}
                className={`cursor-pointer rounded-md py-1 text-xs font-medium ${
                  mode === 'preset' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                }`}
              >
                Khuôn sẵn
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!customSvg.trim()) setCustomSvg(presetMarkup);
                  setMode('paste');
                }}
                className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-md py-1 text-xs font-medium ${
                  mode === 'paste' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                }`}
              >
                <CodeIcon size={12} />
                <span>Dán &amp; Sửa</span>
              </button>
            </div>

            <label
              title="Mở file .svg từ máy tính"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
            >
              <UploadIcon size={13} />
              <input
                type="file"
                accept=".svg"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const text = await f.text();
                  setCustomSvg(text);
                  setEditingPath(null);
                  update({ fileName: f.name.replace(/\.svg$/i, '') });
                  setMode('paste');
                }}
              />
            </label>
          </div>

          {mode === 'paste' ? (
            <div className="space-y-2.5">
              {/* Quick Picker to Open & Edit ANY Saved SVG in Kho */}
              {svgAssets.length > 0 && (
                <select
                  value={editingPath || ''}
                  onChange={(e) => {
                    if (e.target.value) void loadExistingSvg(e.target.value);
                  }}
                  title="Chọn ảnh SVG đã lưu để sửa trực tiếp"
                  className={INPUT_CLS}
                >
                  <option value="">
                    {loadingFile ? 'Đang tải...' : 'Mở SVG đã lưu để sửa...'}
                  </option>
                  {svgAssets.map((a) => (
                    <option key={a.path} value={a.path}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}

              {/* Visual Color Swatch Editor extracted automatically from the pasted/loaded SVG */}
              {detectedColors.length > 0 && (
                <div className="rounded-lg bg-gray-50 p-2">
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-medium text-gray-500">
                    <span>Đổi nhanh màu trong SVG</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Làm chậm chuyển động (1.25x thời gian)"
                        onClick={() => setCustomSvg((s) => scaleSvgSmilDurations(s, 1.25))}
                        className="cursor-pointer rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] text-gray-600 hover:bg-gray-100"
                      >
                        Chậm
                      </button>
                      <button
                        type="button"
                        title="Làm nhanh chuyển động (0.8x thời gian)"
                        onClick={() => setCustomSvg((s) => scaleSvgSmilDurations(s, 0.8))}
                        className="cursor-pointer rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] text-gray-600 hover:bg-gray-100"
                      >
                        Nhanh
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detectedColors.map((hex) => (
                      <label
                        key={hex}
                        title={`Đổi màu ${hex}`}
                        className="flex cursor-pointer items-center gap-1 rounded-md border border-gray-200 bg-white px-1.5 py-0.5"
                      >
                        <input
                          type="color"
                          value={hex}
                          onChange={(e) =>
                            setCustomSvg((prev) => replaceSvgHexColor(prev, hex, e.target.value))
                          }
                          className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono-studio text-[10px] text-gray-500">
                          {hex.slice(1)}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Direct XML Code Editor */}
              <textarea
                rows={9}
                spellCheck={false}
                placeholder="Dán mã <svg ...>...</svg> vào đây, chỉnh màu/chữ rồi bấm Lưu..."
                value={customSvg}
                onChange={(e) => setCustomSvg(e.target.value)}
                className="font-mono-studio w-full rounded-lg border border-gray-200 bg-gray-50 p-2.5 text-[11px] leading-relaxed text-gray-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              />

              <div className="flex items-center rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1">
                <input
                  type="text"
                  spellCheck={false}
                  value={cfg.fileName}
                  onChange={(e) => update({ fileName: e.target.value })}
                  className="font-mono-studio min-w-0 flex-1 bg-transparent text-xs font-medium text-gray-900 focus:outline-none"
                />
                <span className="font-mono-studio text-xs text-gray-400">.svg</span>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_CARDS.map((p) => {
                  const active = cfg.preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => update({ preset: p.id, fileName: p.id })}
                      className={`cursor-pointer rounded-lg border py-1.5 text-xs font-medium ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {MOTION_COLOR_PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    title={pal.label}
                    onClick={() =>
                      update({
                        liquidColorTop: pal.liquidColorTop,
                        liquidColorBottom: pal.liquidColorBottom,
                        baseLayerColor: pal.baseLayerColor,
                        accentColor: pal.accentColor,
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-medium text-gray-600 hover:border-gray-400"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: pal.liquidColorTop }}
                    />
                    {pal.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10px] text-gray-500">
                <label className="flex items-center gap-1 rounded-md border border-gray-200 px-1.5 py-1">
                  <input
                    type="color"
                    value={cfg.liquidColorTop}
                    onChange={(e) => update({ liquidColorTop: e.target.value })}
                    className="h-3.5 w-3.5 cursor-pointer border-0 bg-transparent p-0"
                  />
                  Trên
                </label>
                <label className="flex items-center gap-1 rounded-md border border-gray-200 px-1.5 py-1">
                  <input
                    type="color"
                    value={cfg.liquidColorBottom}
                    onChange={(e) => update({ liquidColorBottom: e.target.value })}
                    className="h-3.5 w-3.5 cursor-pointer border-0 bg-transparent p-0"
                  />
                  Dưới
                </label>
                <label className="flex items-center gap-1 rounded-md border border-gray-200 px-1.5 py-1">
                  <input
                    type="color"
                    value={cfg.baseLayerColor}
                    onChange={(e) => update({ baseLayerColor: e.target.value })}
                    className="h-3.5 w-3.5 cursor-pointer border-0 bg-transparent p-0"
                  />
                  Đáy
                </label>
              </div>

              <div className="space-y-2 rounded-lg bg-gray-50 p-2.5 text-[11px] text-gray-600">
                <div className="flex items-center justify-between">
                  <span>Mực đầy</span>
                  <span className="font-mono-studio font-medium text-gray-900">
                    {Math.round(cfg.fillLevel * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={0.92}
                  step={0.02}
                  value={cfg.fillLevel}
                  onChange={(e) => update({ fillLevel: Number(e.target.value) })}
                  className="w-full accent-zinc-900"
                />

                <div className="grid grid-cols-2 gap-2">
                  <label>
                    Tốc độ {cfg.speed.toFixed(1)}x
                    <input
                      type="range"
                      min={0.5}
                      max={2.4}
                      step={0.1}
                      value={cfg.speed}
                      onChange={(e) => update({ speed: Number(e.target.value) })}
                      className="mt-1 w-full accent-zinc-900"
                    />
                  </label>
                  <label>
                    Chu kỳ {cfg.durationSec.toFixed(1)}s
                    <input
                      type="range"
                      min={2}
                      max={8}
                      step={0.5}
                      value={cfg.durationSec}
                      onChange={(e) => update({ durationSec: Number(e.target.value) })}
                      className="mt-1 w-full accent-zinc-900"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-3 pt-0.5 text-xs text-gray-700">
                  {(cfg.preset === 'drip-glass' || cfg.preset === 'pour-layer') && (
                    <>
                      <label className="flex cursor-pointer items-center gap-1">
                        <input
                          type="checkbox"
                          checked={cfg.showBaseLayer}
                          onChange={(e) => update({ showBaseLayer: e.target.checked })}
                          className="h-3.5 w-3.5 accent-zinc-900"
                        />
                        Đáy
                      </label>
                      <label className="flex cursor-pointer items-center gap-1">
                        <input
                          type="checkbox"
                          checked={cfg.showIceOrTopping}
                          onChange={(e) => update({ showIceOrTopping: e.target.checked })}
                          className="h-3.5 w-3.5 accent-zinc-900"
                        />
                        Đá
                      </label>
                    </>
                  )}
                  <label className="flex cursor-pointer items-center gap-1">
                    <input
                      type="checkbox"
                      checked={cfg.showSteamOrBubbles}
                      onChange={(e) => update({ showSteamOrBubbles: e.target.checked })}
                      className="h-3.5 w-3.5 accent-zinc-900"
                    />
                    Hơi/Bọt
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="~50ml"
                  value={cfg.topCallout}
                  onChange={(e) => update({ topCallout: e.target.value })}
                  className={`${INPUT_CLS} font-mono-studio`}
                />
                {cfg.preset === 'pot-simmer' || cfg.preset === 'bowl-scale' ? (
                  <input
                    type="text"
                    spellCheck={false}
                    placeholder="92°C"
                    value={cfg.centerBadge}
                    onChange={(e) => update({ centerBadge: e.target.value })}
                    className={`${INPUT_CLS} font-mono-studio`}
                  />
                ) : (
                  <input
                    type="text"
                    spellCheck={false}
                    placeholder="25g sữa"
                    value={cfg.bottomCallout}
                    onChange={(e) => update({ bottomCallout: e.target.value })}
                    className={`${INPUT_CLS} font-mono-studio`}
                  />
                )}
              </div>

              <div className="flex items-center rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1">
                <input
                  type="text"
                  spellCheck={false}
                  value={cfg.fileName}
                  onChange={(e) => update({ fileName: e.target.value })}
                  className="font-mono-studio min-w-0 flex-1 bg-transparent text-xs font-medium text-gray-900 focus:outline-none"
                />
                <span className="font-mono-studio text-xs text-gray-400">.svg</span>
              </div>
            </>
          )}
        </div>

        {/* Save / Overwrite / Attach Actions */}
        <div className="mt-3 flex flex-col gap-1.5 border-t border-gray-100 pt-3">
          {activeSceneNumber !== null ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('active')}
              className="w-full cursor-pointer rounded-lg bg-zinc-900 py-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-45"
            >
              {saving
                ? '...'
                : isOverwritingExisting
                  ? `Lưu đè & Gắn cảnh ${String(activeSceneNumber).padStart(2, '0')}`
                  : `Lưu & Gắn cảnh ${String(activeSceneNumber).padStart(2, '0')}`}
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('new-scene')}
              className="w-full cursor-pointer rounded-lg bg-zinc-900 py-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-45"
            >
              {saving ? '...' : '+ Lưu & Tạo cảnh mới'}
            </button>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('none')}
              title={isOverwritingExisting ? 'Lưu đè file SVG hiện có trong Kho' : 'Lưu vào Kho'}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-45"
            >
              <SaveIcon size={13} />
              <span>{isOverwritingExisting ? 'Lưu đè' : 'Lưu Kho'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadLocal}
              title="Tải file .svg về máy"
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <DownloadIcon size={13} />
              <span>Tải .svg</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
