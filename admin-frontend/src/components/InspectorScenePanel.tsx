import { useState } from 'react';
import type {
  AccentTone,
  AssetItem,
  CostComparison,
  EpisodeData,
  EpisodeScene,
  KenBurnsMode,
  SceneClipManifest,
  SceneVisualConfig,
  SpecItem,
  SummaryCardConfig,
} from '../types';
import { getLayoutMeta } from '../utils/sceneCatalog';
import { LayoutIcon, MicIcon, PenToolIcon, PlusIcon, TrashIcon, UploadIcon } from './Icons';
import { AutoResizeTextarea } from './AutoResizeTextarea';

interface InspectorScenePanelProps {
  episode: EpisodeData;
  sceneIndex: number;
  assets: AssetItem[];
  sceneClips: SceneClipManifest[];
  audioCacheBuster: number;
  isBusy: boolean;
  onChangeEpisode: (next: EpisodeData) => void;
  onChangeScene: (patch: Partial<EpisodeScene>) => void;
  onUploadSceneImage: (file: File) => Promise<void>;
  onUploadSceneSvg: (file: File) => Promise<void>;
  onUploadSceneClip: (file: File, fit: 'contain' | 'cover') => Promise<void>;
  onEditSvgAsset: (svgPath: string) => void;
  onRegenerateSceneAudio: (sceneId: string) => Promise<void>;
  onOpenChangeLayout: () => void;
}

const DEFAULT_COST: CostComparison = {
  title: 'CHI PHÍ',
  unitLabel: '',
  homeLabel: 'Tự làm',
  homeCostK: 10,
  marketLabel: 'Ngoài quán',
  marketCostMinK: 35,
  marketCostMaxK: 45,
};

const KEN_BURNS_OPTIONS: Array<{ value: KenBurnsMode; label: string }> = [
  { value: 'auto', label: 'Tự động' },
  { value: 'zoom-in', label: 'Zoom vào' },
  { value: 'zoom-out', label: 'Kéo lùi' },
  { value: 'pan-left', label: 'Lướt trái' },
  { value: 'pan-right', label: 'Lướt phải' },
  { value: 'none', label: 'Tĩnh' },
];

const INPUT_CLS =
  'w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

export function InspectorScenePanel({
  episode,
  sceneIndex,
  assets,
  sceneClips,
  audioCacheBuster,
  isBusy,
  onChangeEpisode,
  onChangeScene,
  onUploadSceneImage,
  onUploadSceneSvg,
  onUploadSceneClip,
  onEditSvgAsset,
  onRegenerateSceneAudio,
  onOpenChangeLayout,
}: InspectorScenePanelProps) {
  const scene = episode.scenes[sceneIndex];
  const [subTab, setSubTab] = useState<'content' | 'media'>('content');
  const [splitTtsMap, setSplitTtsMap] = useState<Record<string, boolean>>({});
  const [uploading, setUploading] = useState(false);

  if (!scene) return null;

  const meta = getLayoutMeta(scene.type);
  const v = scene.visual ?? {};
  const imageAssets = assets.filter((a) => a.kind === 'image');
  const svgAssets = assets.filter((a) => a.kind === 'svg');
  const frictionMode: 'svg' | 'clip' = v.clipId && !v.svgAsset ? 'clip' : 'svg';
  const isSplit =
    splitTtsMap[scene.id] ?? (Boolean(scene.ttsText) && scene.ttsText !== scene.displayText);

  const updateVisual = (patch: Partial<SceneVisualConfig>) => {
    onChangeScene({ visual: { ...v, ...patch } });
  };

  const specItems: SpecItem[] = episode.specItems ?? [];
  const cost: CostComparison = episode.costCompare ?? DEFAULT_COST;
  const cardCfg: SummaryCardConfig = episode.summaryCard ?? {
    eyebrow: `${episode.labCode} • TÓM TẮT`,
    cardTitle: episode.title,
    badgeText: 'LƯU LẠI',
    footerText: 'Lưu lại để xem lại khi cần',
    footerBrand: episode.channel,
    showCostChart: true,
  };

  const updateCardCfg = (patch: Partial<SummaryCardConfig>) => {
    onChangeEpisode({ ...episode, summaryCard: { ...cardCfg, ...patch } });
  };

  const updateSpecItem = (index: number, patch: Partial<SpecItem>) => {
    const next = [...specItems];
    next[index] = { ...next[index], ...patch };
    onChangeEpisode({ ...episode, specItems: next });
  };

  const updateCost = (patch: Partial<CostComparison>) => {
    onChangeEpisode({ ...episode, costCompare: { ...cost, ...patch } });
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Compact Layout Header */}
      <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
        <div className="min-w-0">
          <span className="truncate text-xs font-semibold text-gray-900">{meta.name}</span>
          <span className="font-mono-studio ml-2 text-[11px] text-gray-400">
            {scene.durationSec.toFixed(1)}s
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenChangeLayout}
          title="Đổi bố cục cảnh"
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50"
        >
          <LayoutIcon size={12} />
          <span>Đổi</span>
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-2 rounded-lg bg-gray-100 p-0.5">
        <button
          type="button"
          onClick={() => setSubTab('content')}
          className={`cursor-pointer rounded-md py-1 text-xs font-medium ${
            subTab === 'content' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
          }`}
        >
          Nội dung
        </button>
        <button
          type="button"
          onClick={() => setSubTab('media')}
          className={`cursor-pointer rounded-md py-1 text-xs font-medium ${
            subTab === 'media' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
          }`}
        >
          Ảnh &amp; FX
        </button>
      </div>

      {subTab === 'content' ? (
        <div className="flex flex-col gap-3">
          {scene.type !== 'summary-card' && (
            <input
              type="text"
              spellCheck={false}
              placeholder="Tiêu đề khung"
              value={scene.title}
              onChange={(e) => onChangeScene({ title: e.target.value })}
              className={`${INPUT_CLS} font-medium`}
            />
          )}

          {scene.type === 'title-hero' && (
            <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <input
                type="text"
                spellCheck={false}
                placeholder="Nhãn trên"
                value={v.badge ?? ''}
                onChange={(e) => updateVisual({ badge: e.target.value })}
                className={INPUT_CLS}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Số / Từ nhấn"
                  value={v.highlightValue ?? ''}
                  onChange={(e) => updateVisual({ highlightValue: e.target.value })}
                  className={`${INPUT_CLS} font-mono-studio font-semibold`}
                />
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Giải thích"
                  value={v.highlightUnit ?? ''}
                  onChange={(e) => updateVisual({ highlightUnit: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
            </div>
          )}

          {scene.type === 'checklist' && (
            <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <AutoResizeTextarea
                minRows={3}
                spellCheck={false}
                placeholder={'Tên mục : Giá trị\nMục 2 : Giá trị 2'}
                value={(v.bullets ?? []).join('\n')}
                onChange={(e) =>
                  updateVisual({
                    bullets: e.target.value.split('\n').filter((line) => line.trim().length > 0),
                  })
                }
                className={`${INPUT_CLS} font-mono-studio leading-relaxed`}
              />
              <input
                type="text"
                spellCheck={false}
                placeholder="Nhãn góc bảng"
                value={v.badge ?? ''}
                onChange={(e) => updateVisual({ badge: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
          )}

          {scene.type === 'compare' && (
            <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <input
                type="text"
                spellCheck={false}
                placeholder="Nhãn trên (VD: SO SÁNH)"
                value={v.badge ?? ''}
                onChange={(e) => updateVisual({ badge: e.target.value })}
                className={INPUT_CLS}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Cột trái (Tránh)"
                  value={v.leftTitle ?? ''}
                  onChange={(e) => updateVisual({ leftTitle: e.target.value })}
                  className={`${INPUT_CLS} font-medium`}
                />
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Cột phải (Tối ưu)"
                  value={v.rightTitle ?? ''}
                  onChange={(e) => updateVisual({ rightTitle: e.target.value })}
                  className={`${INPUT_CLS} font-medium`}
                />
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Ghi chú trái"
                  value={v.leftNote ?? ''}
                  onChange={(e) => updateVisual({ leftNote: e.target.value })}
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Ghi chú phải"
                  value={v.rightNote ?? ''}
                  onChange={(e) => updateVisual({ rightNote: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <AutoResizeTextarea
                minRows={2}
                spellCheck={false}
                placeholder="Ý nhấn dưới thẻ (tùy chọn, mỗi dòng 1 ý: Nhãn : Giá trị)"
                value={(v.bullets ?? []).join('\n')}
                onChange={(e) =>
                  updateVisual({
                    bullets: e.target.value.split('\n').filter((line) => line.trim().length > 0),
                  })
                }
                className={`${INPUT_CLS} font-mono-studio leading-relaxed`}
              />
            </div>
          )}

          {scene.type === 'step-card' && (
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <input
                type="text"
                spellCheck={false}
                placeholder="Số lớn"
                value={v.highlightValue ?? ''}
                onChange={(e) => updateVisual({ highlightValue: e.target.value })}
                className={`${INPUT_CLS} font-mono-studio font-semibold`}
              />
              <input
                type="text"
                spellCheck={false}
                placeholder="Đơn vị"
                value={v.highlightUnit ?? ''}
                onChange={(e) => updateVisual({ highlightUnit: e.target.value })}
                className={INPUT_CLS}
              />
              <input
                type="text"
                spellCheck={false}
                placeholder="Nhãn"
                value={v.badge ?? ''}
                onChange={(e) => updateVisual({ badge: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
          )}

          {scene.type === 'metric-gauge' && (
            <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  title="Mức tránh"
                  placeholder="Tránh"
                  value={v.gaugeDanger ?? 100}
                  onChange={(e) => updateVisual({ gaugeDanger: Number(e.target.value) })}
                  className={`${INPUT_CLS} font-mono-studio`}
                />
                <input
                  type="number"
                  title="Mức chuẩn"
                  placeholder="Chuẩn"
                  value={v.gaugeTarget ?? 75}
                  onChange={(e) => updateVisual({ gaugeTarget: Number(e.target.value) })}
                  className={`${INPUT_CLS} font-mono-studio font-semibold text-green-700`}
                />
                <input
                  type="text"
                  spellCheck={false}
                  title="Đơn vị"
                  placeholder="%, °C..."
                  value={v.gaugeUnit ?? '%'}
                  onChange={(e) => updateVisual({ gaugeUnit: e.target.value })}
                  className={`${INPUT_CLS} font-mono-studio`}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Ghi chú mức tránh"
                  value={v.leftNote ?? ''}
                  onChange={(e) => updateVisual({ leftNote: e.target.value })}
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Ghi chú mức chuẩn"
                  value={v.rightNote ?? ''}
                  onChange={(e) => updateVisual({ rightNote: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
            </div>
          )}

          {scene.type === 'timer-step' && (
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <input
                type="number"
                min={1}
                title="Số giây"
                placeholder="Giây"
                value={v.timerSeconds ?? 30}
                onChange={(e) => updateVisual({ timerSeconds: Number(e.target.value) || 30 })}
                className={`${INPUT_CLS} font-mono-studio font-semibold`}
              />
              <input
                type="text"
                spellCheck={false}
                placeholder="Nhãn đồng hồ"
                value={v.timerLabel ?? ''}
                onChange={(e) => updateVisual({ timerLabel: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
          )}

          {scene.type === 'showcase' && (
            <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <div className="flex items-center gap-1.5">
                <select
                  value={scene.imageAsset || ''}
                  onChange={(e) => onChangeScene({ imageAsset: e.target.value || null })}
                  className={`${INPUT_CLS} flex-1`}
                >
                  <option value="">Chọn ảnh...</option>
                  {imageAssets.map((img) => (
                    <option key={img.path} value={img.path}>
                      {img.name}
                    </option>
                  ))}
                </select>
                <label
                  title="Tải ảnh lên"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                >
                  <UploadIcon size={14} />
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploading(true);
                      try {
                        await onUploadSceneImage(f);
                      } finally {
                        setUploading(false);
                      }
                    }}
                  />
                </label>
              </div>
              <select
                value={v.kenBurns ?? 'auto'}
                onChange={(e) => updateVisual({ kenBurns: e.target.value as KenBurnsMode })}
                title="Chuyển động Ken Burns"
                className={INPUT_CLS}
              >
                {KEN_BURNS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Ken Burns: {opt.label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Số nhấn"
                  value={v.highlightValue ?? ''}
                  onChange={(e) => updateVisual({ highlightValue: e.target.value })}
                  className={`${INPUT_CLS} font-mono-studio font-semibold`}
                />
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Nhãn"
                  value={v.badge ?? ''}
                  onChange={(e) => updateVisual({ badge: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
            </div>
          )}

          {scene.type === 'friction-motion' && (
            <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <div className="grid grid-cols-2 rounded-md bg-gray-200/70 p-0.5">
                <button
                  type="button"
                  onClick={() => updateVisual({ clipId: null })}
                  className={`cursor-pointer rounded py-1 text-[11px] font-medium ${
                    frictionMode === 'svg' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                  }`}
                >
                  SVG (SMIL)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateVisual({
                      svgAsset: null,
                      clipId: v.clipId || sceneClips[0]?.clipId || null,
                    })
                  }
                  className={`cursor-pointer rounded py-1 text-[11px] font-medium ${
                    frictionMode === 'clip' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                  }`}
                >
                  Clip / PNG
                </button>
              </div>

              {frictionMode === 'svg' ? (
                <div className="flex items-center gap-1.5">
                  <select
                    value={v.svgAsset || ''}
                    onChange={(e) =>
                      updateVisual({ svgAsset: e.target.value || null, clipId: null })
                    }
                    className={`${INPUT_CLS} flex-1`}
                  >
                    <option value="">Chọn SVG...</option>
                    {svgAssets.map((svg) => (
                      <option key={svg.path} value={svg.path}>
                        {svg.name}
                      </option>
                    ))}
                  </select>
                  {v.svgAsset && (
                    <button
                      type="button"
                      onClick={() => onEditSvgAsset(v.svgAsset as string)}
                      title="Mở & Sửa trực tiếp file SVG này"
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    >
                      <PenToolIcon size={14} />
                    </button>
                  )}
                  <label
                    title="Tải file .svg động (SMIL)"
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  >
                    <UploadIcon size={14} />
                    <input
                      type="file"
                      accept=".svg"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploading(true);
                        try {
                          await onUploadSceneSvg(f);
                        } finally {
                          setUploading(false);
                        }
                      }}
                    />
                  </label>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <select
                    value={v.clipId || ''}
                    onChange={(e) =>
                      updateVisual({ clipId: e.target.value || null, svgAsset: null })
                    }
                    className={`${INPUT_CLS} flex-1`}
                  >
                    <option value="">Chọn Clip...</option>
                    {sceneClips.map((c) => (
                      <option key={c.clipId} value={c.clipId}>
                        {c.name} ({c.durationSec.toFixed(1)}s)
                      </option>
                    ))}
                  </select>
                  <label
                    title="Tải .mp4, .webm (Alpha) hoặc .zip PNG sequence"
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  >
                    <UploadIcon size={14} />
                    <input
                      type="file"
                      accept=".mp4,.webm,.mov,.mkv,.zip"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploading(true);
                        try {
                          await onUploadSceneClip(f, v.motionFit ?? 'contain');
                        } finally {
                          setUploading(false);
                        }
                      }}
                    />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={v.motionFit ?? 'contain'}
                  onChange={(e) =>
                    updateVisual({ motionFit: e.target.value as 'contain' | 'cover' })
                  }
                  className={INPUT_CLS}
                >
                  <option value="contain">Trong khung</option>
                  <option value="cover">Toàn màn hình</option>
                </select>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700">
                  <input
                    type="checkbox"
                    checked={v.motionLoop ?? true}
                    onChange={(e) => updateVisual({ motionLoop: e.target.checked })}
                    className="h-3.5 w-3.5 accent-zinc-900"
                  />
                  Loop
                </label>
              </div>
              {uploading && <span className="text-[11px] text-blue-600">Đang xử lý file...</span>}
            </div>
          )}

          {scene.type === 'summary-card' && (
            <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Nhãn trên"
                  value={cardCfg.eyebrow ?? ''}
                  onChange={(e) => updateCardCfg({ eyebrow: e.target.value })}
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="Nút góc phải"
                  value={cardCfg.badgeText ?? ''}
                  onChange={(e) => updateCardCfg({ badgeText: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>

              <input
                type="text"
                spellCheck={false}
                placeholder="Tiêu đề thẻ"
                value={cardCfg.cardTitle ?? ''}
                onChange={(e) => updateCardCfg({ cardTitle: e.target.value })}
                className={`${INPUT_CLS} font-medium`}
              />

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-gray-500">
                    Ô thông số ({specItems.length}/6)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeEpisode({
                        ...episode,
                        specItems: [
                          ...specItems,
                          { label: '', value: '', note: '', accent: 'phin' as AccentTone },
                        ],
                      })
                    }
                    title="Thêm ô"
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  >
                    <PlusIcon size={12} />
                  </button>
                </div>

                {specItems.map((item, idx) => (
                  <div key={`spec-row-${idx}`} className="space-y-1 rounded-lg border border-gray-200 bg-white p-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        spellCheck={false}
                        placeholder="Nhãn"
                        value={item.label}
                        onChange={(e) => updateSpecItem(idx, { label: e.target.value })}
                        className="min-w-0 flex-1 rounded border border-gray-200 px-2 py-1 text-[11px] font-medium focus:border-blue-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        spellCheck={false}
                        placeholder="Giá trị"
                        value={item.value}
                        onChange={(e) => updateSpecItem(idx, { value: e.target.value })}
                        className="font-mono-studio w-20 rounded border border-gray-200 px-2 py-1 text-[11px] font-semibold focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeEpisode({
                            ...episode,
                            specItems: specItems.filter((_, i) => i !== idx),
                          })
                        }
                        title="Xóa ô"
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-gray-400 hover:text-red-600"
                      >
                        <TrashIcon size={12} />
                      </button>
                    </div>
                    <input
                      type="text"
                      spellCheck={false}
                      placeholder="Ghi chú"
                      value={item.note}
                      onChange={(e) => updateSpecItem(idx, { note: e.target.value })}
                      className="w-full rounded border border-gray-200 px-2 py-1 text-[11px] focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-gray-700">
                <input
                  type="checkbox"
                  checked={cardCfg.showCostChart ?? true}
                  onChange={(e) => updateCardCfg({ showCostChart: e.target.checked })}
                  className="h-3.5 w-3.5 accent-zinc-900"
                />
                Biểu đồ chi phí
              </label>

              {(cardCfg.showCostChart ?? true) && (
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    spellCheck={false}
                    value={cost.homeLabel}
                    onChange={(e) => updateCost({ homeLabel: e.target.value })}
                    className={INPUT_CLS}
                  />
                  <input
                    type="number"
                    min={0}
                    value={cost.homeCostK}
                    onChange={(e) => updateCost({ homeCostK: Number(e.target.value) || 0 })}
                    className={`${INPUT_CLS} font-mono-studio`}
                  />
                  <input
                    type="text"
                    spellCheck={false}
                    value={cost.marketLabel}
                    onChange={(e) => updateCost({ marketLabel: e.target.value })}
                    className={INPUT_CLS}
                  />
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      value={cost.marketCostMinK}
                      onChange={(e) => updateCost({ marketCostMinK: Number(e.target.value) || 0 })}
                      className={`${INPUT_CLS} font-mono-studio`}
                    />
                    <input
                      type="number"
                      min={0}
                      value={cost.marketCostMaxK}
                      onChange={(e) => updateCost({ marketCostMaxK: Number(e.target.value) || 0 })}
                      className={`${INPUT_CLS} font-mono-studio`}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Script & Voice */}
          <div className="space-y-2 border-t border-gray-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-gray-500">
                {isSplit ? 'Phụ đề' : 'Lời thoại & Phụ đề'}
              </span>
              <button
                type="button"
                onClick={() => setSplitTtsMap((prev) => ({ ...prev, [scene.id]: !isSplit }))}
                className="cursor-pointer text-[11px] font-medium text-blue-600 hover:underline"
              >
                {isSplit ? 'Gộp' : 'Tách TTS'}
              </button>
            </div>

            <AutoResizeTextarea
              minRows={2}
              spellCheck={false}
              placeholder="Nhập câu thoại..."
              value={scene.displayText}
              onChange={(e) => {
                const val = e.target.value;
                onChangeScene(
                  isSplit ? { displayText: val } : { displayText: val, ttsText: val },
                );
              }}
              className={`${INPUT_CLS} leading-relaxed`}
            />

            {isSplit && (
              <AutoResizeTextarea
                minRows={2}
                spellCheck={false}
                placeholder="Chữ đọc VieNeu-TTS..."
                value={scene.ttsText}
                onChange={(e) => onChangeScene({ ttsText: e.target.value })}
                className={`${INPUT_CLS} leading-relaxed`}
              />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onRegenerateSceneAudio(scene.id)}
                title="Tạo lại giọng VieNeu-TTS cho cảnh này"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40"
              >
                <MicIcon size={14} />
              </button>
              <audio
                key={`${scene.audioFile}-${audioCacheBuster}`}
                controls
                preload="none"
                src={`${scene.audioFile}?v=${audioCacheBuster}`}
                className="h-8 min-w-0 flex-1"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2.5">
            <div className="flex items-center gap-1.5">
              <select
                value={scene.imageAsset || ''}
                onChange={(e) => onChangeScene({ imageAsset: e.target.value || null })}
                className={`${INPUT_CLS} flex-1`}
              >
                <option value="">Không dùng ảnh nền</option>
                {imageAssets.map((img) => (
                  <option key={img.path} value={img.path}>
                    {img.name}
                  </option>
                ))}
              </select>
              <label
                title="Tải ảnh lên"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
              >
                <UploadIcon size={14} />
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    try {
                      await onUploadSceneImage(f);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            </div>

            {scene.imageAsset && (
              <div className="relative overflow-hidden rounded-lg border border-gray-200">
                <img
                  src={scene.imageAsset}
                  alt={scene.title}
                  className="max-h-36 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => onChangeScene({ imageAsset: null })}
                  title="Gỡ ảnh"
                  className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-black/70 text-white"
                >
                  <TrashIcon size={12} />
                </button>
              </div>
            )}
          </div>

          <select
            value={v.kenBurns ?? 'auto'}
            onChange={(e) => updateVisual({ kenBurns: e.target.value as KenBurnsMode })}
            title="Chuyển động Ken Burns"
            className={INPUT_CLS}
          >
            {KEN_BURNS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Ken Burns: {opt.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2 border-t border-gray-100 pt-3">
            <label className="text-[11px] text-gray-500">
              Nhãn bước
              <input
                type="text"
                spellCheck={false}
                value={scene.stepLabel}
                onChange={(e) => onChangeScene({ stepLabel: e.target.value })}
                className={`${INPUT_CLS} font-mono-studio mt-1`}
              />
            </label>
            <label className="text-[11px] text-gray-500">
              Nghỉ sau (s)
              <input
                type="number"
                step="0.05"
                min="0"
                max="3"
                value={scene.paddingAfterSec}
                onChange={(e) =>
                  onChangeScene({ paddingAfterSec: Number(e.target.value) || 0 })
                }
                className={`${INPUT_CLS} font-mono-studio mt-1`}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
