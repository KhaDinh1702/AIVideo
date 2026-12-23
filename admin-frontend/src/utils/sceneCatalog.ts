import type { EpisodeData, EpisodeScene, HostManifest, SceneType } from '../types';

export interface LayoutMeta {
  type: SceneType;
  shortTag: string;
  name: string;
  description: string;
  group: 'universal' | 'phin';
}

export const LAYOUT_CATALOG: LayoutMeta[] = [
  {
    type: 'title-hero',
    shortTag: 'Title',
    name: 'Bìa tiêu đề lớn',
    description: 'Khung mở đầu hoặc chuyển chương chữ đậm, nhãn góc trên và số liệu nhấn.',
    group: 'universal',
  },
  {
    type: 'checklist',
    shortTag: 'Table',
    name: 'Bảng danh sách',
    description: 'Bảng đánh số 1–5 dòng gọn gàng, hỗ trợ 2 cột Tên : Giá trị.',
    group: 'universal',
  },
  {
    type: 'compare',
    shortTag: 'Compare',
    name: 'So sánh 2 cột',
    description: 'Đối chiếu trực quan 2 thẻ A vs B (sai/đúng hoặc trước/sau).',
    group: 'universal',
  },
  {
    type: 'step-card',
    shortTag: 'Stat',
    name: 'Con số & Ý chính',
    description: 'Khung số liệu lớn nổi bật kèm đơn vị và giải thích ngắn.',
    group: 'universal',
  },
  {
    type: 'metric-gauge',
    shortTag: 'Gauge',
    name: 'Thang đo thông số',
    description: 'Biểu đồ thanh trượt từ mức tránh về mức chuẩn tối ưu.',
    group: 'universal',
  },
  {
    type: 'timer-step',
    shortTag: 'Timer',
    name: 'Đồng hồ đếm nhịp',
    description: 'Vòng đếm thời gian trực quan cho các bước chờ, ủ hoặc tiến trình.',
    group: 'universal',
  },
  {
    type: 'showcase',
    shortTag: 'Media',
    name: 'Khung ảnh toàn màn',
    description: 'Hiển thị ảnh thật của bạn kèm chuyển động Ken Burns và 1 số nhấn.',
    group: 'universal',
  },
  {
    type: 'friction-motion',
    shortTag: 'Motion',
    name: 'Đồ họa động Friction 2D',
    description: 'Chạy SVG động (SMIL) hoặc Clip / PNG sequence trong suốt khớp từng frame.',
    group: 'universal',
  },
  {
    type: 'summary-card',
    shortTag: 'Card',
    name: 'Thẻ tóm tắt cuối',
    description: 'Bảng tổng kết 2–6 ô để người xem chụp màn hình hoặc bấm Lưu.',
    group: 'universal',
  },
  {
    type: 'hook',
    shortTag: 'Phin',
    name: 'Phin: Mở đầu',
    description: 'Minh họa SVG 2 ly cà phê so sánh đắng/nhạt vs tròn vị.',
    group: 'phin',
  },
  {
    type: 'dose-grind',
    shortTag: 'Phin',
    name: 'Phin: Bột & Cỡ xay',
    description: 'Minh họa SVG cắt lớp phin nhôm và 3 mức cỡ hạt.',
    group: 'phin',
  },
  {
    type: 'temperature',
    shortTag: 'Phin',
    name: 'Phin: Nhiệt kế',
    description: 'Minh họa SVG nhiệt kế 100°C lùi về vùng 90–95°C.',
    group: 'phin',
  },
  {
    type: 'bloom',
    shortTag: 'Phin',
    name: 'Phin: Ủ nở 2 nhịp',
    description: 'Minh họa SVG rót ủ 25ml/30s rồi rót tiếp 70ml.',
    group: 'phin',
  },
  {
    type: 'extraction',
    shortTag: 'Phin',
    name: 'Phin: Chiết xuất',
    description: 'Minh họa SVG giọt cà phê nhỏ vào ly sữa đặc và viên đá.',
    group: 'phin',
  },
];

export function getLayoutMeta(type: SceneType): LayoutMeta {
  return (
    LAYOUT_CATALOG.find((item) => item.type === type) ?? {
      type,
      shortTag: 'Card',
      name: type,
      description: '',
      group: 'universal',
    }
  );
}

export interface SceneStatusFlags {
  hasTts: boolean;
  hasMediaOrData: boolean;
  warning: string | null;
}

export function computeSceneStatus(
  scene: EpisodeScene,
  hasAudioOnDisk: boolean,
): SceneStatusFlags {
  const hasText = Boolean((scene.displayText || scene.ttsText || '').trim());
  const hasTts = hasAudioOnDisk;
  const v = scene.visual ?? {};

  const hasMediaOrData = Boolean(
    scene.imageAsset ||
      v.svgAsset ||
      v.clipId ||
      v.highlightValue ||
      v.leftTitle ||
      v.rightTitle ||
      (v.bullets && v.bullets.length > 0) ||
      v.gaugeTarget !== undefined ||
      v.timerSeconds !== undefined ||
      ['hook', 'dose-grind', 'temperature', 'bloom', 'extraction', 'summary-card'].includes(
        scene.type,
      ),
  );

  let warning: string | null = null;
  if (!hasText) {
    warning = 'Thiếu lời thoại / phụ đề';
  } else if (scene.type === 'showcase' && !scene.imageAsset) {
    warning = 'Khung Media chưa gắn ảnh';
  } else if (scene.type === 'friction-motion' && !v.svgAsset && !v.clipId) {
    warning = 'Chưa gắn SVG động hoặc Clip Friction';
  } else if (!hasTts) {
    warning = 'Chưa tạo file giọng đọc TTS';
  } else if (scene.durationSec > 10) {
    warning = `Cảnh hơi dài (${scene.durationSec.toFixed(1)}s)`;
  }

  return { hasTts, hasMediaOrData, warning };
}

export interface TimelineSegment {
  key: string;
  kind: 'host-intro' | 'scene';
  sceneIndex: number;
  sceneId: string;
  label: string;
  shortTag: string;
  startSec: number;
  durationSec: number;
  spanSec: number;
  startFrame: number;
  midFrame: number;
  endFrame: number;
  enabled: boolean;
  warning: string | null;
}

export interface StudioTimelineSummary {
  fps: number;
  totalDurationSec: number;
  totalFrames: number;
  segments: TimelineSegment[];
}

export function computeStudioTimeline(
  episode: EpisodeData,
  introManifest: HostManifest | null,
  audioReadyMap: Record<string, boolean>,
): StudioTimelineSummary {
  const fps = episode.video.fps || 30;
  const defaultPad = episode.video.paddingSec ?? 0.35;
  const segments: TimelineSegment[] = [];
  let cursorSec = 0;

  if (episode.hostIntro?.enabled && introManifest && introManifest.frameCount > 0) {
    const clipDur = introManifest.durationSec || introManifest.frameCount / Math.max(1, introManifest.fps);
    const ttsReq = episode.hostIntro.ttsDurationSec
      ? episode.hostIntro.ttsDurationSec + defaultPad
      : 0;
    const introDur = Math.max(clipDur, ttsReq, episode.hostIntro.durationSec || 4.5);
    const startFrame = 0;
    const endFrame = Math.max(0, Math.round(introDur * fps) - 1);
    const midFrame = Math.min(
      endFrame,
      Math.max(1, Math.round(((episode.hostIntro.overlayStartSec + episode.hostIntro.overlayEndSec) / 2) * fps)),
    );
    segments.push({
      key: '__host_intro__',
      kind: 'host-intro',
      sceneIndex: -1,
      sceneId: '__host_intro__',
      label: 'Intro Host',
      shortTag: 'Intro',
      startSec: 0,
      durationSec: introDur,
      spanSec: introDur,
      startFrame,
      midFrame,
      endFrame,
      enabled: true,
      warning: episode.hostIntro.ttsText.trim() && !audioReadyMap['__host_intro__']
        ? 'Chưa tạo giọng Intro'
        : null,
    });
    cursorSec += introDur;
  }

  const enabledList = episode.scenes.filter((s) => s.enabled !== false);
  const useAll = enabledList.length === 0;

  episode.scenes.forEach((scene, idx) => {
    const isEnabled = useAll || scene.enabled !== false;
    if (!isEnabled) return;

    const dur = Math.max(0.5, scene.durationSec || 4.5);
    const pad = Math.max(0, scene.paddingAfterSec ?? defaultPad);
    const span = dur + pad;
    const startFrame = Math.round(cursorSec * fps);
    const endFrame = Math.max(startFrame, Math.round((cursorSec + span) * fps) - 1);
    const midFrame = Math.min(endFrame, Math.max(startFrame, Math.round((cursorSec + dur * 0.6) * fps)));
    const status = computeSceneStatus(scene, Boolean(audioReadyMap[scene.id]));

    segments.push({
      key: scene.id,
      kind: 'scene',
      sceneIndex: idx,
      sceneId: scene.id,
      label: scene.title || `Cảnh ${idx + 1}`,
      shortTag: getLayoutMeta(scene.type).shortTag,
      startSec: cursorSec,
      durationSec: dur,
      spanSec: span,
      startFrame,
      midFrame,
      endFrame,
      enabled: true,
      warning: status.warning,
    });

    cursorSec += span;
  });

  const totalDurationSec = Math.max(1, cursorSec);
  const totalFrames = Math.max(1, Math.ceil(totalDurationSec * fps));

  return { fps, totalDurationSec, totalFrames, segments };
}

export function createStarterScene(
  episodeId: string,
  type: SceneType,
  nextIndex: number,
): EpisodeScene {
  const numStr = String(nextIndex + 1).padStart(2, '0');
  const uniqueSuffix = Math.random().toString(36).slice(2, 6);
  const id = `scene-${numStr}-${type.replace(/[^a-z0-9]/g, '')}-${uniqueSuffix}`;
  const audioPrefix = episodeId === 'lab-001-ca-phe-phin' ? '/audio' : `/audio/${episodeId}`;
  const meta = getLayoutMeta(type);

  const visualDefaults: Partial<Record<SceneType, EpisodeScene['visual']>> = {
    'title-hero': { badge: `PHẦN ${numStr}`, highlightValue: '3 Ý CHÍNH', highlightUnit: 'Cần nhớ ngay' },
    checklist: { badge: 'TÓM LƯỢC', bullets: ['Mục 1 : Giá trị 1', 'Mục 2 : Giá trị 2', 'Mục 3 : Giá trị 3'] },
    compare: {
      badge: 'SO SÁNH',
      leftTitle: 'Cách cũ',
      leftNote: 'Tốn công sức, thiếu ổn định',
      rightTitle: 'Cách tối ưu',
      rightNote: 'Rõ ràng, dễ áp dụng',
      bullets: [],
    },
    'step-card': { badge: `BƯỚC ${numStr}`, highlightValue: '01', highlightUnit: '' },
    'metric-gauge': { badge: 'THÔNG SỐ', gaugeMin: 0, gaugeMax: 100, gaugeDanger: 100, gaugeTarget: 75, gaugeUnit: '%' },
    'timer-step': { badge: 'THỜI GIAN', timerSeconds: 30, timerLabel: 'GIỮ NHỊP' },
    showcase: { badge: 'CHI TIẾT', highlightValue: '', kenBurns: 'zoom-in' },
    'friction-motion': {
      badge: 'MOTION 2D',
      svgAsset: '/assets/sample-friction-pulse.svg',
      clipId: null,
      motionFit: 'contain',
      motionLoop: true,
    },
    'summary-card': { badge: 'TỔNG KẾT' },
  };

  return {
    id,
    type,
    enabled: true,
    stepLabel: numStr,
    title: meta.name,
    displayText: '',
    ttsText: '',
    imageAsset: null,
    visual: visualDefaults[type] ?? { badge: `BƯỚC ${numStr}` },
    audioFile: `${audioPrefix}/${id}.wav`,
    startSec: 0,
    durationSec: 4.5,
    paddingAfterSec: 0.35,
    wordTimings: [],
  };
}
