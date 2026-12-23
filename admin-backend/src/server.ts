import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  ASSETS_DIR,
  AUDIO_DIR,
  DATA_DIR,
  OUT_DIR,
  PORT,
  PUBLIC_DIR,
  SNAPSHOTS_DIR,
  VIDEO_ENGINE_DIR,
} from './config.js';
import {
  createEpisode,
  deleteEpisode,
  duplicateEpisode,
  getEpisode,
  listEpisodes,
  saveEpisode,
} from './services/episodeService.js';
import {
  checkEnvironment,
  deleteSceneClip,
  generateVoicePreview,
  getHostClipsStatus,
  jobManager,
  listRealVoices,
  listSceneClips,
  prepareHostClipFromFile,
  prepareSceneClipFromFile,
} from './services/jobManager.js';

const EPISODE_PATHS = {
  dataDir: DATA_DIR,
  publicDir: PUBLIC_DIR,
  outDir: OUT_DIR,
  snapshotsDir: SNAPSHOTS_DIR,
};

const VALID_ASSET_NAME = /^[a-z0-9][a-z0-9._-]{0,120}$/i;

function sanitizeAssetFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const base =
    path
      .basename(originalName, ext)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'asset';
  return `${base}${ext}`;
}

function sanitizeSvgContent(raw: string): string {
  // Strip <script> blocks and inline JS event handlers (onload=, onclick=, etc.) for security
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

export function createApp() {
  const app = express();
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  app.use(
    cors({
      origin: [
        'http://localhost:5174',
        'http://127.0.0.1:5174',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
      ],
    }),
  );
  app.use(express.json({ limit: '5mb' }));

  app.use('/out', express.static(OUT_DIR));
  app.use('/audio', express.static(AUDIO_DIR));
  app.use('/assets', express.static(ASSETS_DIR));
  app.use('/fonts', express.static(path.join(PUBLIC_DIR, 'fonts')));
  app.use('/engine', express.static(path.join(VIDEO_ENGINE_DIR, 'dist')));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 30 * 1024 * 1024 },
  });

  const hostClipUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 150 * 1024 * 1024 },
  });

  app.get('/api/scene-clips', (_req: Request, res: Response) => {
    try {
      res.json({ clips: listSceneClips() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list scene clips' });
    }
  });

  app.post('/api/scene-clips/upload', hostClipUpload.single('file'), async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'Vui lòng chọn file .mp4, .webm, .mov, .mkv hoặc .zip PNG sequence.' });
      return;
    }
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!['.mp4', '.mov', '.webm', '.mkv', '.zip'].includes(ext)) {
      res.status(400).json({ error: 'Chỉ hỗ trợ .mp4, .webm, .mov, .mkv hoặc .zip (chuỗi PNG).' });
      return;
    }
    const fitRaw = String(req.body?.fit || 'contain');
    const fitMode: 'contain' | 'cover' = fitRaw === 'cover' ? 'cover' : 'contain';
    const maxSecRaw = Number(req.body?.maxSec ?? 12.0);
    const maxSec = Number.isFinite(maxSecRaw) && maxSecRaw >= 0.5 && maxSecRaw <= 20 ? maxSecRaw : 12.0;

    const baseSlug = sanitizeAssetFilename(req.file.originalname)
      .replace(/\.[^.]+$/, '')
      .slice(0, 32);
    const clipId = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    const clipsRoot = path.join(ASSETS_DIR, 'clips');
    fs.mkdirSync(clipsRoot, { recursive: true });
    const tempPath = path.join(clipsRoot, `_upload_${clipId}${ext}`);

    try {
      fs.writeFileSync(tempPath, req.file.buffer);
      const clip = await prepareSceneClipFromFile({
        clipId,
        inputPath: tempPath,
        sourceName: req.file.originalname,
        fitMode,
        maxSec,
      });
      res.status(201).json({ ok: true, clip });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Tải clip Friction thất bại.' });
    } finally {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    }
  });

  app.delete('/api/scene-clips/:clipId', (req: Request, res: Response) => {
    try {
      deleteSceneClip(String(req.params.clipId));
      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xóa clip thất bại.' });
    }
  });

  app.get('/api/host-clips', (_req: Request, res: Response) => {
    try {
      res.json(getHostClipsStatus());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to inspect host clips' });
    }
  });

  app.post('/api/host-clips/:slot', hostClipUpload.single('file'), async (req: Request, res: Response) => {
    const slot = String(req.params.slot);
    if (slot !== 'intro' && slot !== 'outro') {
      res.status(400).json({ error: 'slot phải là "intro" hoặc "outro".' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Vui lòng chọn file video .mp4 / .mov / .webm.' });
      return;
    }
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!['.mp4', '.mov', '.webm', '.mkv'].includes(ext)) {
      res.status(400).json({ error: 'Chỉ hỗ trợ video định dạng .mp4, .mov, .webm, .mkv.' });
      return;
    }

    const fitRaw = String(req.body?.fit || 'box4x3');
    const fitMode: 'crop' | 'box4x3' = fitRaw === 'crop' ? 'crop' : 'box4x3';
    const maxSecRaw = Number(req.body?.maxSec ?? 5.0);
    const maxSec = Number.isFinite(maxSecRaw) && maxSecRaw > 0.5 && maxSecRaw <= 15 ? maxSecRaw : 5.0;

    const hostDir = path.join(ASSETS_DIR, 'host');
    fs.mkdirSync(hostDir, { recursive: true });
    const tempVideoPath = path.join(hostDir, `_upload_${slot}${ext}`);

    try {
      fs.writeFileSync(tempVideoPath, req.file.buffer);
      const manifest = await prepareHostClipFromFile({
        slot,
        videoPath: tempVideoPath,
        fitMode,
        maxSec,
      });
      res.status(201).json({ ok: true, manifest });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Host clip upload failed' });
    } finally {
      if (fs.existsSync(tempVideoPath)) {
        fs.unlinkSync(tempVideoPath);
      }
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    try {
      res.json({ ok: true, environment: checkEnvironment() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Health check error' });
    }
  });

  app.get('/api/voices', (req: Request, res: Response) => {
    try {
      const refresh = req.query.refresh === '1';
      const voices = listRealVoices(refresh);
      res.json({ voices });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load voices' });
    }
  });

  app.post('/api/voices/preview', async (req: Request, res: Response) => {
    try {
      const { voiceId } = req.body as { voiceId?: string };
      if (!voiceId?.trim()) {
        res.status(400).json({ error: 'Thiếu voiceId để nghe thử.' });
        return;
      }
      const audioUrl = await generateVoicePreview(voiceId.trim());
      res.json({ voiceId: voiceId.trim(), audioUrl });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Voice preview failed' });
    }
  });

  app.get('/api/episodes', (_req: Request, res: Response) => {
    try {
      res.json({ episodes: listEpisodes(EPISODE_PATHS) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list episodes' });
    }
  });

  app.get('/api/episodes/:id/audio-status', (req: Request, res: Response) => {
    try {
      const ep = getEpisode(EPISODE_PATHS, String(req.params.id));
      const scenes = Array.isArray(ep.scenes) ? (ep.scenes as Array<Record<string, unknown>>) : [];
      const status: Record<string, boolean> = {};
      for (const sc of scenes) {
        const sceneId = String(sc.id || '');
        const audioRel = String(sc.audioFile || '').replace(/^\/+/, '');
        if (sceneId && audioRel) {
          const full = path.join(PUBLIC_DIR, audioRel);
          status[sceneId] = fs.existsSync(full) && fs.statSync(full).size > 256;
        }
      }
      const hostIntro = ep.hostIntro as Record<string, unknown> | undefined;
      if (hostIntro?.audioFile) {
        const introFull = path.join(PUBLIC_DIR, String(hostIntro.audioFile).replace(/^\/+/, ''));
        status['__host_intro__'] = fs.existsSync(introFull) && fs.statSync(introFull).size > 256;
      }
      res.json({ sceneAudioReady: status });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Episode not found' });
    }
  });

  app.get('/api/episodes/:id', (req: Request, res: Response) => {
    try {
      res.json(getEpisode(EPISODE_PATHS, String(req.params.id)));
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Episode not found' });
    }
  });

  app.post('/api/episodes', (req: Request, res: Response) => {
    try {
      const { id, labCode, title, series, voiceId } = req.body as {
        id?: string;
        labCode?: string;
        title?: string;
        series?: string;
        voiceId?: string;
      };
      if (!id || !title) {
        res.status(400).json({ error: 'Cần nhập đầy đủ mã tập (id) và tiêu đề (title).' });
        return;
      }
      const created = createEpisode(EPISODE_PATHS, {
        id,
        labCode: labCode || 'LAB #002',
        title,
        series,
        voiceId,
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create episode' });
    }
  });

  app.put('/api/episodes/:id', (req: Request, res: Response) => {
    try {
      res.json(saveEpisode(EPISODE_PATHS, String(req.params.id), req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save episode' });
    }
  });

  app.post('/api/episodes/:id/duplicate', (req: Request, res: Response) => {
    try {
      const { newId, labCode, title } = req.body as {
        newId?: string;
        labCode?: string;
        title?: string;
      };
      if (!newId) {
        res.status(400).json({ error: 'Cần nhập mã tập mới (newId).' });
        return;
      }
      const duplicated = duplicateEpisode(EPISODE_PATHS, String(req.params.id), {
        id: newId,
        labCode,
        title,
      });
      res.status(201).json(duplicated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to duplicate episode' });
    }
  });

  app.delete('/api/episodes/:id', (req: Request, res: Response) => {
    try {
      deleteEpisode(EPISODE_PATHS, String(req.params.id));
      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete episode' });
    }
  });

  app.get('/api/assets', (_req: Request, res: Response) => {
    try {
      fs.mkdirSync(ASSETS_DIR, { recursive: true });
      const files = fs
        .readdirSync(ASSETS_DIR)
        .filter((f) => /\.(png|jpg|jpeg|webp|svg|mp3|wav)$/i.test(f))
        .sort()
        .map((name) => {
          const stat = fs.statSync(path.join(ASSETS_DIR, name));
          const kind = /\.(mp3|wav)$/i.test(name)
            ? 'audio'
            : /\.svg$/i.test(name)
              ? 'svg'
              : 'image';
          return {
            name,
            path: `/assets/${name}`,
            sizeBytes: stat.size,
            kind,
          };
        });
      res.json({ assets: files });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list assets' });
    }
  });

  app.post('/api/assets/upload', upload.single('file'), (req: Request, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Không có file nào được tải lên.' });
        return;
      }
      const target = String(req.body?.target || 'image');
      const ext = path.extname(req.file.originalname).toLowerCase();

      if (target === 'bgm') {
        if (!['.mp3', '.wav'].includes(ext)) {
          res.status(400).json({ error: 'Nhạc nền BGM chỉ hỗ trợ .mp3 hoặc .wav.' });
          return;
        }
        const safeName = sanitizeAssetFilename(req.file.originalname);
        fs.writeFileSync(path.join(ASSETS_DIR, safeName), req.file.buffer);
        res.status(201).json({
          name: safeName,
          path: `/assets/${safeName}`,
          sizeBytes: req.file.size,
          kind: 'audio',
        });
        return;
      }

      if (target === 'svg' || ext === '.svg') {
        if (ext !== '.svg') {
          res.status(400).json({ error: 'File vector động Friction phải có định dạng .svg.' });
          return;
        }
        const safeName = sanitizeAssetFilename(req.file.originalname);
        const sanitized = sanitizeSvgContent(req.file.buffer.toString('utf-8'));
        fs.writeFileSync(path.join(ASSETS_DIR, safeName), sanitized, 'utf-8');
        res.status(201).json({
          name: safeName,
          path: `/assets/${safeName}`,
          sizeBytes: Buffer.byteLength(sanitized, 'utf-8'),
          kind: 'svg',
        });
        return;
      }

      if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
        res.status(400).json({ error: 'Chỉ hỗ trợ ảnh .png, .jpg, .jpeg, .webp hoặc .svg.' });
        return;
      }
      const safeName = sanitizeAssetFilename(req.file.originalname);
      fs.writeFileSync(path.join(ASSETS_DIR, safeName), req.file.buffer);
      res.status(201).json({
        name: safeName,
        path: `/assets/${safeName}`,
        sizeBytes: req.file.size,
        kind: 'image',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
    }
  });

  app.delete('/api/assets/:name', (req: Request, res: Response) => {
    try {
      const name = String(req.params.name);
      if (!VALID_ASSET_NAME.test(name) || name.includes('..')) {
        res.status(400).json({ error: 'Tên file tài nguyên không hợp lệ.' });
        return;
      }
      const fullPath = path.join(ASSETS_DIR, name);
      if (!fs.existsSync(fullPath)) {
        res.status(404).json({ error: 'Không tìm thấy file tài nguyên.' });
        return;
      }
      fs.unlinkSync(fullPath);
      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Delete asset failed' });
    }
  });

  app.get('/api/jobs', (_req: Request, res: Response) => {
    res.json({ jobs: jobManager.listJobs() });
  });

  app.get('/api/jobs/:jobId', (req: Request, res: Response) => {
    const job = jobManager.getJob(String(req.params.jobId));
    if (!job) {
      res.status(404).json({ error: 'Không tìm thấy job.' });
      return;
    }
    res.json(job);
  });

  app.post('/api/jobs/audio', (req: Request, res: Response) => {
    try {
      const { episodeId, voice, whisper = true, sceneId, missingOnly = false } = req.body as {
        episodeId?: string;
        voice?: string;
        whisper?: boolean;
        sceneId?: string;
        missingOnly?: boolean;
      };
      if (!episodeId) {
        res.status(400).json({ error: 'Thiếu episodeId.' });
        return;
      }
      const job = jobManager.startAudioJob({
        episodeId,
        voice,
        whisper: Boolean(whisper),
        sceneId,
        missingOnly: Boolean(missingOnly),
      });
      res.status(202).json(job);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Cannot start audio job' });
    }
  });

  app.post('/api/jobs/render', (req: Request, res: Response) => {
    try {
      const { episodeId, mode = 'full', previewSeconds } = req.body as {
        episodeId?: string;
        mode?: 'snapshots' | 'preview' | 'full';
        previewSeconds?: number;
      };
      if (!episodeId) {
        res.status(400).json({ error: 'Thiếu episodeId.' });
        return;
      }
      if (!['snapshots', 'preview', 'full'].includes(mode)) {
        res.status(400).json({ error: 'mode phải là snapshots, preview hoặc full.' });
        return;
      }
      const job = jobManager.startRenderJob({ episodeId, mode, previewSeconds });
      res.status(202).json(job);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Cannot start render job' });
    }
  });

  app.post('/api/jobs/pipeline', (req: Request, res: Response) => {
    try {
      const { episodeId, voice, whisper = true } = req.body as {
        episodeId?: string;
        voice?: string;
        whisper?: boolean;
      };
      if (!episodeId) {
        res.status(400).json({ error: 'Thiếu episodeId.' });
        return;
      }
      const job = jobManager.startFullPipelineJob({
        episodeId,
        voice,
        whisper: Boolean(whisper),
      });
      res.status(202).json(job);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Cannot start pipeline job' });
    }
  });

  app.post('/api/jobs/:jobId/cancel', (req: Request, res: Response) => {
    try {
      res.json(jobManager.cancelJob(String(req.params.jobId)));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Cannot cancel job' });
    }
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]).toLowerCase() ===
    path.resolve(fileURLToPath(import.meta.url)).toLowerCase();
if (isMain) {
  const app = createApp();
  app.listen(PORT, '127.0.0.1', () => {
    process.stdout.write(`[ADMIN-BACKEND] Running on http://127.0.0.1:${PORT}\n`);
  });
}
