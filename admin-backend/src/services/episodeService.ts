import fs from 'node:fs';
import path from 'node:path';

export interface EpisodePathsConfig {
  dataDir: string;
  publicDir: string;
  outDir: string;
  snapshotsDir: string;
}

export interface EpisodeSummary {
  id: string;
  labCode: string;
  series: string;
  title: string;
  lang: string;
  ttsMode: string;
  voiceId: string;
  totalDurationSec: number;
  sceneCount: number;
  hasAudio: boolean;
  hasMp4: boolean;
  mp4Url: string | null;
  mp4SizeBytes: number;
  mp4UpdatedAt: string | null;
  hasPreviewMp4: boolean;
  previewMp4Url: string | null;
  snapshots: Array<{ name: string; url: string; updatedAt: string }>;
}

const VALID_ID_REGEX = /^[a-z0-9][a-z0-9-]{1,62}$/;

export function sanitizeEpisodeId(raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!VALID_ID_REGEX.test(slug)) {
    throw new Error(
      'Mã tập (episodeId) chỉ gồm chữ thường không dấu, số và dấu gạch ngang (ví dụ: lab-002-tra-dao).',
    );
  }
  return slug;
}

export function assertValidEpisodeId(id: string): string {
  if (!VALID_ID_REGEX.test(id)) {
    throw new Error(`Mã tập không hợp lệ: "${id}"`);
  }
  return id;
}

export function resolveEpisodeJsonPath(dataDir: string, id: string): string {
  const safeId = assertValidEpisodeId(id);
  return path.join(dataDir, `${safeId}.json`);
}

function getSnapshotsForEpisode(
  snapshotsDir: string,
  episodeId: string,
): Array<{ name: string; url: string; updatedAt: string }> {
  const isLegacyLab001 = episodeId === 'lab-001-ca-phe-phin';
  const targetDir = isLegacyLab001 ? snapshotsDir : path.join(snapshotsDir, episodeId);
  if (!fs.existsSync(targetDir)) return [];

  const urlPrefix = isLegacyLab001 ? '/out/snapshots' : `/out/snapshots/${episodeId}`;
  return fs
    .readdirSync(targetDir)
    .filter((f) => f.toLowerCase().endsWith('.png'))
    .sort()
    .map((file) => {
      const stat = fs.statSync(path.join(targetDir, file));
      return {
        name: file,
        url: `${urlPrefix}/${file}?v=${Math.floor(stat.mtimeMs)}`,
        updatedAt: stat.mtime.toISOString(),
      };
    });
}

export function listEpisodes(cfg: EpisodePathsConfig): EpisodeSummary[] {
  if (!fs.existsSync(cfg.dataDir)) return [];
  const files = fs
    .readdirSync(cfg.dataDir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const summaries: EpisodeSummary[] = [];
  for (const file of files) {
    const fullPath = path.join(cfg.dataDir, file);
    try {
      const data = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Record<string, unknown>;
      const id = String(data.id || file.replace(/\.json$/, ''));
      const audioObj = (data.audio as Record<string, unknown>) || {};
      const audioRel = String(audioObj.fullAudioPath || '/audio/episode_full.wav').replace(/^\/+/, '');
      const hasAudio = fs.existsSync(path.join(cfg.publicDir, audioRel));

      const mp4Path = path.join(cfg.outDir, `${id}.mp4`);
      const hasMp4 = fs.existsSync(mp4Path);
      const mp4Stat = hasMp4 ? fs.statSync(mp4Path) : null;

      const previewPath = path.join(cfg.outDir, `${id}-preview.mp4`);
      const hasPreviewMp4 = fs.existsSync(previewPath);
      const previewStat = hasPreviewMp4 ? fs.statSync(previewPath) : null;

      summaries.push({
        id,
        labCode: String(data.labCode || 'LAB #000'),
        series: String(data.series || 'PERFECT RATIO'),
        title: String(data.title || id),
        lang: String(data.lang || 'vi'),
        ttsMode: String(audioObj.ttsMode || 'pending'),
        voiceId: String(audioObj.voiceId || ''),
        totalDurationSec: Number(audioObj.totalDurationSec || 0),
        sceneCount: Array.isArray(data.scenes) ? data.scenes.length : 0,
        hasAudio,
        hasMp4,
        mp4Url: hasMp4 && mp4Stat ? `/out/${id}.mp4?v=${Math.floor(mp4Stat.mtimeMs)}` : null,
        mp4SizeBytes: mp4Stat ? mp4Stat.size : 0,
        mp4UpdatedAt: mp4Stat ? mp4Stat.mtime.toISOString() : null,
        hasPreviewMp4,
        previewMp4Url:
          hasPreviewMp4 && previewStat
            ? `/out/${id}-preview.mp4?v=${Math.floor(previewStat.mtimeMs)}`
            : null,
        snapshots: getSnapshotsForEpisode(cfg.snapshotsDir, id),
      });
    } catch {
      // Skip malformed json files rather than breaking listing
    }
  }
  return summaries;
}

export function getEpisode(cfg: EpisodePathsConfig, id: string): Record<string, unknown> {
  const jsonPath = resolveEpisodeJsonPath(cfg.dataDir, id);
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Không tìm thấy tập "${id}".`);
  }
  return JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as Record<string, unknown>;
}

export function validateEpisodePayload(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Dữ liệu tập phải là object JSON hợp lệ.');
  }
  const obj = payload as Record<string, unknown>;
  if (!Array.isArray(obj.scenes) || obj.scenes.length === 0) {
    throw new Error('Tập video phải có ít nhất 1 cảnh trong mảng scenes.');
  }
  if (!obj.video || typeof obj.video !== 'object') {
    throw new Error('Thiếu cấu hình video trong JSON.');
  }
  return obj;
}

export function saveEpisode(
  cfg: EpisodePathsConfig,
  id: string,
  payload: unknown,
): Record<string, unknown> {
  const safeId = assertValidEpisodeId(id);
  const valid = validateEpisodePayload(payload);
  valid.id = safeId;

  fs.mkdirSync(cfg.dataDir, { recursive: true });
  const jsonPath = resolveEpisodeJsonPath(cfg.dataDir, safeId);
  fs.writeFileSync(jsonPath, `${JSON.stringify(valid, null, 2)}\n`, 'utf-8');
  return valid;
}

/**
 * Universal recipe-agnostic starter structure for ANY Viet Pantry Lab episode
 * (tea, sauce, egg, dessert, spice mix, drink, etc.).
 */
export function buildNewEpisodeTemplate(input: {
  id: string;
  labCode: string;
  title: string;
  series?: string;
  voiceId?: string;
}): Record<string, unknown> {
  const safeId = sanitizeEpisodeId(input.id);
  const audioPrefix = `/audio/${safeId}`;
  const cleanTitle = input.title.trim() || 'Video mới';
  const cleanCode = input.labCode.trim() || 'EP #002';

  return {
    id: safeId,
    labCode: cleanCode,
    series: (input.series || 'STUDIO').trim(),
    channel: 'Viet Pantry Lab',
    topLabel: `${cleanCode} · VIET PANTRY LAB`,
    theme: 'grid-cream',
    lang: 'vi',
    supportedLangs: ['vi', 'en'],
    title: cleanTitle,
    subtitle: '',
    disclaimer: '',
    video: {
      width: 1080,
      height: 1920,
      fps: 30,
      paddingSec: 0.35,
      tailHoldSec: 0.4,
    },
    audio: {
      fullAudioPath: `${audioPrefix}/episode_full.wav`,
      bgmPath: null,
      bgmVolumeDb: -20,
      voiceId: input.voiceId || 'Trúc Ly',
      useWhisper: true,
      ttsMode: 'pending',
      totalDurationSec: 0,
    },
    hostIntro: {
      enabled: false,
      slot: 'intro',
      frameStyle: 'box4x3',
      titleTop: 'VIET PANTRY LAB',
      subtitleEpisode: `${cleanCode} · ${cleanTitle}`,
      ttsText: '',
      audioFile: `${audioPrefix.replace(/^\/+/, '')}/intro_dynamic.wav`,
      durationSec: 4.5,
      sfxFile: 'assets/sfx/intro_tick.wav',
      transitionType: 'expand-grid',
      transitionFrames: 14,
      overlayStartSec: 0.25,
      overlayEndSec: 3.4,
      showRetroVignette: true,
    },
    hostOutro: {
      enabled: false,
      slot: 'outro',
      frameStyle: 'box4x3',
      titleTop: 'VIET PANTRY LAB',
      subtitleEpisode: '',
      ttsText: '',
      audioFile: `${audioPrefix.replace(/^\/+/, '')}/outro_dynamic.wav`,
      durationSec: 3.0,
      transitionType: 'fade-grid',
      transitionFrames: 12,
      overlayStartSec: 0.2,
      overlayEndSec: 2.5,
      showRetroVignette: true,
    },
    summaryCard: {
      eyebrow: `${cleanCode} • TÓM TẮT`,
      cardTitle: cleanTitle,
      badgeText: 'LƯU LẠI',
      footerText: 'Lưu lại để xem lại khi cần',
      footerBrand: 'Viet Pantry Lab',
      showCostChart: false,
    },
    specItems: [],
    costCompare: {
      title: 'SO SÁNH CHI PHÍ',
      unitLabel: '',
      homeLabel: 'Tự làm',
      homeCostK: 0,
      marketLabel: 'Mua ngoài',
      marketCostMinK: 0,
      marketCostMaxK: 0,
    },
    scenes: [
      {
        id: 'scene-01-hero',
        type: 'title-hero',
        stepLabel: 'MỞ ĐẦU',
        title: cleanTitle,
        displayText: '',
        ttsText: '',
        imageAsset: null,
        visual: { badge: cleanCode, headline: cleanTitle, highlightValue: '', highlightUnit: '' },
        audioFile: `${audioPrefix}/scene-01-hero.wav`,
        startSec: 0,
        durationSec: 5,
        paddingAfterSec: 0.35,
        wordTimings: [],
      },
      {
        id: 'scene-02-list',
        type: 'checklist',
        stepLabel: '01 / DANH SÁCH',
        title: 'Những điểm quan trọng',
        displayText: '',
        ttsText: '',
        imageAsset: null,
        visual: {
          badge: 'TÓM LƯỢC',
          bullets: ['Mục 1 : Giá trị 1', 'Mục 2 : Giá trị 2', 'Mục 3 : Giá trị 3'],
        },
        audioFile: `${audioPrefix}/scene-02-list.wav`,
        startSec: 5.35,
        durationSec: 5,
        paddingAfterSec: 0.35,
        wordTimings: [],
      },
      {
        id: 'scene-03-compare',
        type: 'compare',
        stepLabel: '02 / SO SÁNH',
        title: 'Khác biệt cốt lõi',
        displayText: '',
        ttsText: '',
        imageAsset: null,
        visual: {
          leftTitle: 'Cách cũ',
          leftNote: 'Mô tả điểm hạn chế',
          rightTitle: 'Cách tối ưu',
          rightNote: 'Mô tả lợi ích rõ ràng',
        },
        audioFile: `${audioPrefix}/scene-03-compare.wav`,
        startSec: 10.7,
        durationSec: 5,
        paddingAfterSec: 0.35,
        wordTimings: [],
      },
      {
        id: 'scene-04-key',
        type: 'step-card',
        stepLabel: '03 / KẾT LUẬN',
        title: 'Điểm chốt đáng nhớ',
        displayText: '',
        ttsText: '',
        imageAsset: null,
        visual: { badge: 'GHI NHỚ', highlightValue: '', highlightUnit: '', bullets: [] },
        audioFile: `${audioPrefix}/scene-04-key.wav`,
        startSec: 16.05,
        durationSec: 5,
        paddingAfterSec: 0.4,
        wordTimings: [],
      },
    ],
  };
}

export function createEpisode(
  cfg: EpisodePathsConfig,
  input: { id: string; labCode: string; title: string; series?: string; voiceId?: string },
): Record<string, unknown> {
  const safeId = sanitizeEpisodeId(input.id);
  const jsonPath = resolveEpisodeJsonPath(cfg.dataDir, safeId);
  if (fs.existsSync(jsonPath)) {
    throw new Error(`Tập "${safeId}" đã tồn tại.`);
  }
  const template = buildNewEpisodeTemplate({ ...input, id: safeId });
  return saveEpisode(cfg, safeId, template);
}

export function duplicateEpisode(
  cfg: EpisodePathsConfig,
  sourceId: string,
  targetInput: { id: string; labCode?: string; title?: string },
): Record<string, unknown> {
  const source = getEpisode(cfg, sourceId);
  const safeTargetId = sanitizeEpisodeId(targetInput.id);
  const targetPath = resolveEpisodeJsonPath(cfg.dataDir, safeTargetId);
  if (fs.existsSync(targetPath)) {
    throw new Error(`Tập đích "${safeTargetId}" đã tồn tại.`);
  }

  const cloned = JSON.parse(JSON.stringify(source)) as Record<string, unknown>;
  const audioPrefix = `/audio/${safeTargetId}`;
  cloned.id = safeTargetId;
  if (targetInput.labCode?.trim()) cloned.labCode = targetInput.labCode.trim();
  if (targetInput.title?.trim()) cloned.title = targetInput.title.trim();

  const audioObj = (cloned.audio as Record<string, unknown>) || {};
  audioObj.fullAudioPath = `${audioPrefix}/episode_full.wav`;
  audioObj.ttsMode = 'pending';
  cloned.audio = audioObj;

  if (Array.isArray(cloned.scenes)) {
    cloned.scenes = cloned.scenes.map((sc) => {
      const scene = sc as Record<string, unknown>;
      return {
        ...scene,
        audioFile: `${audioPrefix}/${String(scene.id)}.wav`,
        wordTimings: [],
      };
    });
  }

  return saveEpisode(cfg, safeTargetId, cloned);
}

export function deleteEpisode(cfg: EpisodePathsConfig, id: string): void {
  const jsonPath = resolveEpisodeJsonPath(cfg.dataDir, id);
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Không tìm thấy tập "${id}".`);
  }
  fs.unlinkSync(jsonPath);
}
