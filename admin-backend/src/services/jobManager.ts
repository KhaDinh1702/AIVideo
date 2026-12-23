import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ASSETS_DIR,
  AUDIO_DIR,
  AUDIO_PIPELINE_DIR,
  DATA_DIR,
  VIDEO_ENGINE_DIR,
} from '../config.js';
import { assertValidEpisodeId, resolveEpisodeJsonPath } from './episodeService.js';

export type JobType = 'audio' | 'snapshots' | 'preview' | 'full' | 'pipeline';
export type JobStatus = 'running' | 'completed' | 'failed' | 'cancelled';

export interface StudioJob {
  id: string;
  type: JobType;
  episodeId: string;
  status: JobStatus;
  stage: string;
  progressPct: number;
  commandLabel: string;
  logs: string[];
  startedAt: string;
  finishedAt: string | null;
  exitCode: number | null;
}

export interface VoicePreset {
  id: string;
  label: string;
  description: string;
  gender: string;
  featuredRank: number | null;
  isDefault: boolean;
}

export interface EnvironmentStatus {
  nodeVersion: string;
  pythonAvailable: boolean;
  ffmpegAvailable: boolean;
  ffprobeAvailable: boolean;
  vieneuInstalled: boolean;
  fasterWhisperInstalled: boolean;
  bgmCount: number;
  imageCount: number;
}

const MAX_LOG_LINES = 600;
let cachedVoices: VoicePreset[] | null = null;

export function parseJobProgress(line: string): { pct: number | null; detail?: string } {
  const frameMatch = line.match(/Frame\s+(\d+)\/(\d+)\s+\((\d+(?:\.\d+)?)%\)/);
  if (frameMatch) {
    const cur = Number(frameMatch[1]);
    const total = Number(frameMatch[2]);
    const pct = Number(frameMatch[3]);
    return {
      pct: Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : null,
      detail: `Đang render ${cur}/${total} · ${Math.round(pct)}%`,
    };
  }
  const ttsDoneMatch = line.match(/\[TTS\]\s+Cảnh\s+(\d+)\/(\d+)\s+xong/);
  if (ttsDoneMatch) {
    const cur = Number(ttsDoneMatch[1]);
    const total = Number(ttsDoneMatch[2]);
    const pct = total > 0 ? Math.min(95, Math.round((cur / total) * 90)) : null;
    return { pct, detail: `Đã tạo giọng ${cur}/${total}` };
  }
  const ttsStartMatch = line.match(/\[TTS\]\s+Cảnh\s+(\d+)\/(\d+)\s+\(/);
  if (ttsStartMatch) {
    const cur = Number(ttsStartMatch[1]);
    const total = Number(ttsStartMatch[2]);
    const pct = total > 0 ? Math.max(5, Math.round(((cur - 0.6) / total) * 90)) : null;
    return { pct, detail: `Đang tạo giọng ${cur}/${total}` };
  }
  const whisperMatch = line.match(/\[WHISPER\]\s+Cảnh\s+(\d+)\/(\d+)/);
  if (whisperMatch) {
    return { pct: null, detail: `Căn chữ karaoke ${whisperMatch[1]}/${whisperMatch[2]}` };
  }
  return { pct: null };
}

export function parseRenderProgressPct(line: string): number | null {
  return parseJobProgress(line).pct;
}

function buildEnhancedEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, PYTHONUTF8: '1' };
  const localAppData = env.LOCALAPPDATA || '';
  if (localAppData) {
    const wingetLinks = path.join(localAppData, 'Microsoft', 'WinGet', 'Links');
    if (fs.existsSync(wingetLinks)) {
      const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH';
      const existingPath = env[pathKey] || '';
      if (!existingPath.toLowerCase().includes(wingetLinks.toLowerCase())) {
        env[pathKey] = existingPath
          ? `${wingetLinks}${path.delimiter}${existingPath}`
          : wingetLinks;
      }
    }
  }
  return env;
}

function checkCommandOk(cmd: string, args: string[], env: NodeJS.ProcessEnv): boolean {
  try {
    const res = spawnSync(cmd, args, { stdio: 'ignore', env, shell: false });
    return res.status === 0;
  } catch {
    return false;
  }
}

export function checkEnvironment(): EnvironmentStatus {
  const env = buildEnhancedEnv();
  const pythonAvailable = checkCommandOk('python', ['--version'], env);
  const ffmpegAvailable = checkCommandOk('ffmpeg', ['-version'], env);
  const ffprobeAvailable = checkCommandOk('ffprobe', ['-version'], env);
  const vieneuInstalled =
    pythonAvailable &&
    checkCommandOk(
      'python',
      ['-c', 'import importlib.util, sys; sys.exit(0 if importlib.util.find_spec("vieneu") else 1)'],
      env,
    );
  const fasterWhisperInstalled =
    pythonAvailable &&
    checkCommandOk(
      'python',
      ['-c', 'import importlib.util, sys; sys.exit(0 if importlib.util.find_spec("faster_whisper") else 1)'],
      env,
    );

  let bgmCount = 0;
  let imageCount = 0;
  if (fs.existsSync(ASSETS_DIR)) {
    for (const f of fs.readdirSync(ASSETS_DIR)) {
      if (/\.(mp3|wav)$/i.test(f)) bgmCount += 1;
      if (/\.(png|jpg|jpeg|webp)$/i.test(f)) imageCount += 1;
    }
  }

  return {
    nodeVersion: process.version,
    pythonAvailable,
    ffmpegAvailable,
    ffprobeAvailable,
    vieneuInstalled,
    fasterWhisperInstalled,
    bgmCount,
    imageCount,
  };
}

export interface HostManifest {
  slot: 'intro' | 'outro';
  frameCount: number;
  fps: number;
  durationSec: number;
  width: number;
  height: number;
  fitMode: 'crop' | 'box4x3';
  format: 'png' | 'webp';
  pattern: string;
  isPlaceholder?: boolean;
  sourceFile?: string | null;
}

export interface SceneClipManifest {
  clipId: string;
  name: string;
  frameCount: number;
  fps: number;
  durationSec: number;
  width: number;
  height: number;
  hasAlpha: boolean;
  fitMode: 'contain' | 'cover';
  format: 'png';
  pattern: string;
}

export function listSceneClips(): SceneClipManifest[] {
  const clipsRoot = path.join(ASSETS_DIR, 'clips');
  if (!fs.existsSync(clipsRoot)) return [];
  const clips: SceneClipManifest[] = [];
  for (const entry of fs.readdirSync(clipsRoot)) {
    const manifestPath = path.join(clipsRoot, entry, 'manifest.json');
    if (!fs.existsSync(manifestPath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as SceneClipManifest;
      if (parsed && parsed.clipId && parsed.frameCount > 0) {
        clips.push(parsed);
      }
    } catch {
      // Skip malformed manifest
    }
  }
  return clips.sort((a, b) => a.name.localeCompare(b.name));
}

export async function prepareSceneClipFromFile(options: {
  clipId: string;
  inputPath: string;
  sourceName: string;
  fitMode: 'contain' | 'cover';
  maxSec: number;
}): Promise<SceneClipManifest> {
  const scriptPath = path.join(AUDIO_PIPELINE_DIR, 'prepare_scene_clip.py');
  const clipsRoot = path.join(ASSETS_DIR, 'clips');
  const args = [
    '-u',
    scriptPath,
    '--input',
    options.inputPath,
    '--clip-id',
    options.clipId,
    '--name',
    options.sourceName,
    '--fit',
    options.fitMode,
    '--max-sec',
    String(options.maxSec),
    '--fps',
    '30',
    '--clips-root',
    clipsRoot,
  ];

  await new Promise<void>((resolve, reject) => {
    const child = spawn('python', args, {
      cwd: AUDIO_PIPELINE_DIR,
      env: buildEnhancedEnv(),
      shell: false,
    });
    let stderr = '';
    child.stderr.on('data', (c: Buffer) => {
      stderr += c.toString('utf-8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr.trim() || 'Chuẩn hóa clip Friction thất bại.'));
      }
    });
  });

  const manifestPath = path.join(clipsRoot, options.clipId, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error('Không đọc được manifest.json sau khi tách frame clip Friction.');
  }
  return JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as SceneClipManifest;
}

export function deleteSceneClip(clipId: string): void {
  if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(clipId)) {
    throw new Error('Mã clip không hợp lệ.');
  }
  const target = path.join(ASSETS_DIR, 'clips', clipId);
  if (!fs.existsSync(target)) {
    throw new Error('Không tìm thấy clip này.');
  }
  fs.rmSync(target, { recursive: true, force: true });
}

export function getHostClipsStatus(): { intro: HostManifest | null; outro: HostManifest | null } {
  const readSlot = (slot: 'intro' | 'outro'): HostManifest | null => {
    const p = path.join(ASSETS_DIR, 'host', `${slot}_frames`, 'manifest.json');
    if (!fs.existsSync(p)) return null;
    try {
      return JSON.parse(fs.readFileSync(p, 'utf-8')) as HostManifest;
    } catch {
      return null;
    }
  };
  return {
    intro: readSlot('intro'),
    outro: readSlot('outro'),
  };
}

export async function prepareHostClipFromFile(options: {
  slot: 'intro' | 'outro';
  videoPath: string;
  fitMode: 'crop' | 'box4x3';
  maxSec: number;
}): Promise<HostManifest> {
  const scriptPath = path.join(AUDIO_PIPELINE_DIR, 'prepare_host_clip.py');
  const args = [
    '-u',
    scriptPath,
    '--input',
    options.videoPath,
    '--slot',
    options.slot,
    '--fit',
    options.fitMode,
    '--max-sec',
    String(options.maxSec),
    '--fps',
    '30',
    '--format',
    'png',
  ];

  await new Promise<void>((resolve, reject) => {
    const child = spawn('python', args, {
      cwd: AUDIO_PIPELINE_DIR,
      env: buildEnhancedEnv(),
      shell: false,
    });
    let stderr = '';
    child.stderr.on('data', (c: Buffer) => {
      stderr += c.toString('utf-8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr.trim() || 'Chuẩn hóa clip Host thất bại.'));
      }
    });
  });

  const status = getHostClipsStatus();
  const manifest = status[options.slot];
  if (!manifest) {
    throw new Error('Không đọc được manifest.json sau khi tách frame clip Host.');
  }
  return manifest;
}

export function listRealVoices(forceRefresh = false): VoicePreset[] {
  if (cachedVoices && !forceRefresh) {
    return cachedVoices;
  }
  const env = buildEnhancedEnv();
  const scriptPath = path.join(AUDIO_PIPELINE_DIR, 'list_voices.py');
  const proc = spawnSync('python', [scriptPath], {
    cwd: AUDIO_PIPELINE_DIR,
    env,
    encoding: 'utf-8',
    shell: false,
  });

  if (proc.status !== 0) {
    throw new Error(proc.stderr?.trim() || 'Không thể đọc danh sách giọng từ VieNeu-TTS.');
  }
  const parsed = JSON.parse(proc.stdout.trim()) as { voices: VoicePreset[] };
  cachedVoices = parsed.voices || [];
  return cachedVoices;
}

export async function generateVoicePreview(voiceId: string): Promise<string> {
  const safeSlug = voiceId
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'voice';

  const previewDir = path.join(AUDIO_DIR, '_voice_previews');
  fs.mkdirSync(previewDir, { recursive: true });
  const outWav = path.join(previewDir, `${safeSlug}.wav`);
  const webUrl = `/audio/_voice_previews/${safeSlug}.wav`;

  if (fs.existsSync(outWav) && fs.statSync(outWav).size > 2048) {
    return `${webUrl}?v=${Math.floor(fs.statSync(outWav).mtimeMs)}`;
  }

  const scriptPath = path.join(AUDIO_PIPELINE_DIR, 'list_voices.py');
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      'python',
      [scriptPath, '--preview-voice', voiceId, '--output', outWav],
      { cwd: AUDIO_PIPELINE_DIR, env: buildEnhancedEnv(), shell: false },
    );
    let stderr = '';
    child.stderr.on('data', (c: Buffer) => {
      stderr += c.toString('utf-8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0 && fs.existsSync(outWav)) {
        resolve();
      } else {
        reject(new Error(stderr.trim() || `Không tạo được giọng mẫu cho "${voiceId}".`));
      }
    });
  });

  return `${webUrl}?v=${Math.floor(fs.statSync(outWav).mtimeMs)}`;
}

interface CommandStep {
  stageName: string;
  bin: string;
  args: string[];
  cwd: string;
  weightStart: number;
  weightEnd: number;
}

class JobManager {
  private readonly jobs = new Map<string, StudioJob>();
  private readonly activeProcesses = new Map<string, ChildProcess>();

  listJobs(): StudioJob[] {
    return Array.from(this.jobs.values()).sort((a, b) =>
      b.startedAt.localeCompare(a.startedAt),
    );
  }

  getJob(jobId: string): StudioJob | undefined {
    return this.jobs.get(jobId);
  }

  hasRunningJob(): boolean {
    for (const job of this.jobs.values()) {
      if (job.status === 'running') return true;
    }
    return false;
  }

  cancelJob(jobId: string): StudioJob {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new Error(`Không tìm thấy tiến trình "${jobId}".`);
    }
    if (job.status === 'running') {
      job.status = 'cancelled';
      job.stage = 'Đã hủy';
      job.finishedAt = new Date().toISOString();
      this.appendLog(job, '[STUDIO] Đã hủy tiến trình theo yêu cầu.');
      const proc = this.activeProcesses.get(jobId);
      if (proc) {
        proc.kill('SIGTERM');
        this.activeProcesses.delete(jobId);
      }
    }
    return job;
  }

  private buildAudioCommand(
    episodeId: string,
    voice?: string,
    whisper = true,
    sceneId?: string,
    missingOnly = false,
  ): CommandStep {
    const episodeJson = resolveEpisodeJsonPath(DATA_DIR, episodeId);
    const outputAudioDir =
      episodeId === 'lab-001-ca-phe-phin' ? AUDIO_DIR : path.join(AUDIO_DIR, episodeId);

    const args = [
      '-u',
      path.join(AUDIO_PIPELINE_DIR, 'generate_audio.py'),
      '--episode',
      episodeJson,
      '--output-dir',
      outputAudioDir,
    ];
    if (voice?.trim()) {
      args.push('--voice', voice.trim());
    }
    if (whisper) {
      args.push('--whisper');
    }
    if (sceneId?.trim()) {
      args.push('--scene-id', sceneId.trim());
    }
    if (missingOnly) {
      args.push('--missing-only');
    }

    return {
      stageName: sceneId
        ? `Tạo lại giọng cảnh ${sceneId}`
        : missingOnly
          ? `Chỉ tạo giọng còn thiếu${voice ? ` (${voice})` : ''}`
          : `Sinh giọng VieNeu-TTS${voice ? ` (${voice})` : ''}`,
      bin: 'python',
      args,
      cwd: AUDIO_PIPELINE_DIR,
      weightStart: 0,
      weightEnd: 100,
    };
  }

  private buildRenderCommand(
    episodeId: string,
    mode: 'snapshots' | 'preview' | 'full',
    previewSeconds?: number,
  ): CommandStep {
    const args = [path.join(VIDEO_ENGINE_DIR, 'render.mjs'), '--episode', episodeId];
    if (mode === 'snapshots') {
      args.push('--snapshots');
    } else if (mode === 'preview') {
      args.push('--preview');
      if (previewSeconds && previewSeconds > 0) {
        args.push('--preview-seconds', String(previewSeconds));
      }
    }
    const stageMap: Record<'snapshots' | 'preview' | 'full', string> = {
      snapshots: 'Chụp ảnh kiểm tra các cảnh',
      preview: `Render Preview ${previewSeconds ?? 6}s`,
      full: 'Render Full MP4 (1080x1920 30fps)',
    };
    return {
      stageName: stageMap[mode],
      bin: process.execPath,
      args,
      cwd: VIDEO_ENGINE_DIR,
      weightStart: 0,
      weightEnd: 100,
    };
  }

  startAudioJob(options: {
    episodeId: string;
    voice?: string;
    whisper: boolean;
    sceneId?: string;
    missingOnly?: boolean;
  }): StudioJob {
    const episodeId = this.assertReadyForEpisode(options.episodeId);
    const step = this.buildAudioCommand(
      episodeId,
      options.voice,
      options.whisper,
      options.sceneId,
      Boolean(options.missingOnly),
    );
    const label = options.sceneId
      ? `Tạo lại giọng (${options.sceneId})`
      : options.missingOnly
        ? `Chỉ TTS thiếu${options.voice ? ` (${options.voice})` : ''}`
        : `VieNeu-TTS${options.voice ? ` (${options.voice})` : ''}${options.whisper ? ' + Whisper' : ''}`;
    return this.runStepSequence('audio', episodeId, label, [step]);
  }

  startRenderJob(options: {
    episodeId: string;
    mode: 'snapshots' | 'preview' | 'full';
    previewSeconds?: number;
  }): StudioJob {
    const episodeId = this.assertReadyForEpisode(options.episodeId);
    const step = this.buildRenderCommand(episodeId, options.mode, options.previewSeconds);
    return this.runStepSequence(options.mode, episodeId, step.stageName, [step]);
  }

  /**
   * MoneyPrinterTurbo-style 1-click full workflow:
   * Step 1: Real VieNeu-TTS (+ Whisper) -> Step 2: Snapshots -> Step 3: Full 1080x1920 MP4
   */
  startFullPipelineJob(options: {
    episodeId: string;
    voice?: string;
    whisper: boolean;
  }): StudioJob {
    const episodeId = this.assertReadyForEpisode(options.episodeId);
    const audioStep = {
      ...this.buildAudioCommand(episodeId, options.voice, options.whisper),
      weightStart: 0,
      weightEnd: 28,
    };
    const snapStep = {
      ...this.buildRenderCommand(episodeId, 'snapshots'),
      weightStart: 28,
      weightEnd: 35,
    };
    const renderStep = {
      ...this.buildRenderCommand(episodeId, 'full'),
      weightStart: 35,
      weightEnd: 100,
    };

    return this.runStepSequence(
      'pipeline',
      episodeId,
      `Tạo Video Trọn Gói (VieNeu-TTS + Render MP4)`,
      [audioStep, snapStep, renderStep],
    );
  }

  private assertReadyForEpisode(rawId: string): string {
    if (this.hasRunningJob()) {
      throw new Error('Đang có một tiến trình khác chạy. Vui lòng đợi xong hoặc bấm Hủy.');
    }
    const episodeId = assertValidEpisodeId(rawId);
    const episodeJson = resolveEpisodeJsonPath(DATA_DIR, episodeId);
    if (!fs.existsSync(episodeJson)) {
      throw new Error(`Không tìm thấy file kịch bản cho tập "${episodeId}".`);
    }
    return episodeId;
  }

  private runStepSequence(
    type: JobType,
    episodeId: string,
    commandLabel: string,
    steps: CommandStep[],
  ): StudioJob {
    const id = `job-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const job: StudioJob = {
      id,
      type,
      episodeId,
      status: 'running',
      stage: steps[0]?.stageName || 'Khởi tạo',
      progressPct: 1,
      commandLabel,
      logs: [`[START] ${commandLabel} • episode=${episodeId}`],
      startedAt: new Date().toISOString(),
      finishedAt: null,
      exitCode: null,
    };
    this.jobs.set(id, job);

    void (async () => {
      for (let i = 0; i < steps.length; i += 1) {
        if (job.status !== 'running') return;
        const step = steps[i];
        job.stage = `(${i + 1}/${steps.length}) ${step.stageName}`;
        job.progressPct = Math.max(job.progressPct, step.weightStart);
        this.appendLog(job, `\n--- BƯỚC ${i + 1}/${steps.length}: ${step.stageName} ---`);

        const exitCode = await this.executeStep(job, step);
        if (job.status !== 'running') return;

        if (exitCode !== 0) {
          job.exitCode = exitCode;
          job.status = 'failed';
          job.stage = `Lỗi tại bước ${step.stageName}`;
          job.finishedAt = new Date().toISOString();
          this.appendLog(job, `[FAILED] Dừng tại bước "${step.stageName}" (exit=${exitCode}).`);
          return;
        }
        job.progressPct = step.weightEnd;
      }

      if (job.status === 'running') {
        job.exitCode = 0;
        job.status = 'completed';
        job.stage = 'Hoàn tất';
        job.progressPct = 100;
        job.finishedAt = new Date().toISOString();
        this.appendLog(job, '[DONE] Toàn bộ tiến trình hoàn tất thành công.');
      }
    })();

    return job;
  }

  private executeStep(job: StudioJob, step: CommandStep): Promise<number> {
    return new Promise((resolve) => {
      const child = spawn(step.bin, step.args, {
        cwd: step.cwd,
        env: buildEnhancedEnv(),
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.activeProcesses.set(job.id, child);

      const handleChunk = (chunk: Buffer) => {
        const lines = chunk.toString('utf-8').split(/\r?\n/).filter(Boolean);
        for (const line of lines) {
          this.appendLog(job, line);
          const parsed = parseJobProgress(line);
          if (parsed.detail) {
            job.stage = parsed.detail;
          }
          if (parsed.pct !== null) {
            const span = step.weightEnd - step.weightStart;
            job.progressPct = Number((step.weightStart + (parsed.pct / 100) * span).toFixed(1));
          }
        }
      };

      child.stdout.on('data', handleChunk);
      child.stderr.on('data', handleChunk);
      child.on('error', (err) => {
        this.appendLog(job, `[ERROR] ${err.message}`);
        this.activeProcesses.delete(job.id);
        resolve(1);
      });
      child.on('close', (code) => {
        this.activeProcesses.delete(job.id);
        resolve(code ?? 1);
      });
    });
  }

  private appendLog(job: StudioJob, line: string): void {
    job.logs.push(line);
    if (job.logs.length > MAX_LOG_LINES) {
      job.logs.splice(0, job.logs.length - MAX_LOG_LINES);
    }
  }
}

export const jobManager = new JobManager();
