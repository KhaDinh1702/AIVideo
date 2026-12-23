import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const SNAPSHOTS_DIR = path.join(OUT_DIR, 'snapshots');

function parseCliFlags(argv) {
  const flags = {
    snapshots: argv.includes('--snapshots'),
    preview: argv.includes('--preview'),
    previewSeconds: 6,
    episode: 'lab-001-ca-phe-phin',
  };

  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--preview-seconds' && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        flags.previewSeconds = parsed;
      }
    }
    if (argv[i] === '--episode' && argv[i + 1]) {
      flags.episode = argv[i + 1];
    }
  }
  return flags;
}

function resolveFfmpegPath() {
  const candidates = ['ffmpeg'];
  if (process.env.LOCALAPPDATA) {
    candidates.push(
      path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'),
    );
  }
  candidates.push('C:\\ffmpeg\\bin\\ffmpeg.exe');

  for (const bin of candidates) {
    try {
      const check = spawnSync(bin, ['-version'], { stdio: 'ignore' });
      if (check.status === 0) {
        return bin;
      }
    } catch {
      // Continue trying fallback candidates
    }
  }
  throw new Error(
    'Không tìm thấy FFmpeg. Hãy cài FFmpeg (ví dụ: winget install -e --id Gyan.FFmpeg) và thử lại.',
  );
}

function findCachedChromiumExecutable() {
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const pwRoot = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(pwRoot)) {
      const entries = fs.readdirSync(pwRoot).sort().reverse();
      for (const entry of entries) {
        if (entry.startsWith('chromium_headless_shell-')) {
          const exe = path.join(pwRoot, entry, 'chrome-win', 'headless_shell.exe');
          const exe64 = path.join(pwRoot, entry, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
          if (fs.existsSync(exe64)) return exe64;
          if (fs.existsSync(exe)) return exe;
        }
        if (entry.startsWith('chromium-')) {
          const exe = path.join(pwRoot, entry, 'chrome-win', 'chrome.exe');
          const exe64 = path.join(pwRoot, entry, 'chrome-win64', 'chrome.exe');
          if (fs.existsSync(exe64)) return exe64;
          if (fs.existsSync(exe)) return exe;
        }
      }
    }
  }
  const systemChrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  if (fs.existsSync(systemChrome)) {
    return systemChrome;
  }
  return undefined;
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true });
  } catch {
    const fallbackExe = findCachedChromiumExecutable();
    if (!fallbackExe) {
      throw new Error(
        'Không tìm thấy Chromium cho Playwright. Chạy `npx playwright install chromium` để cài đặt.',
      );
    }
    return chromium.launch({
      headless: true,
      executablePath: fallbackExe,
    });
  }
}

async function setFrameAndWait(page, frameIndex) {
  await page.evaluate(async (f) => {
    window.__setFrame?.(f);
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    // Wait for async Friction SMIL SVG or PNG-sequence clip manifest to finish loading
    const deadline = performance.now() + 8000;
    while (
      (document.querySelector('[data-friction-svg="loading"]') ||
        document.querySelector('[data-scene-clip="loading"]')) &&
      performance.now() < deadline
    ) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    await new Promise((resolve) => requestAnimationFrame(resolve));
    // Wait for every mounted <img> (including Host Intro & Friction Clip frame sequences) to finish loading & decoding
    const imgs = Array.from(document.images);
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) {
          return typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve();
        }
        return new Promise((resolve) => {
          const finish = () => {
            if (typeof img.decode === 'function') {
              img.decode().catch(() => {}).finally(resolve);
            } else {
              resolve();
            }
          };
          img.addEventListener('load', finish, { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        });
      }),
    );
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }, frameIndex);
}

function buildFfmpegArgs({ fps, audioPath, bgmPath, bgmVolumeDb, durationSec, outputMp4 }) {
  const args = [
    '-y',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-r',
    String(fps),
    '-i',
    'pipe:0',
  ];

  const hasAudio = fs.existsSync(audioPath);
  const hasBgm = Boolean(bgmPath) && fs.existsSync(bgmPath);
  const safeVolDb = Number.isFinite(bgmVolumeDb) ? Math.min(-4, Math.max(-40, bgmVolumeDb)) : -20;

  if (hasAudio) {
    args.push('-i', audioPath);
  }
  if (hasBgm) {
    args.push('-stream_loop', '-1', '-i', bgmPath);
  }

  if (hasAudio && hasBgm) {
    args.push(
      '-filter_complex',
      `[1:a]aresample=48000[voice];[2:a]aresample=48000,volume=${safeVolDb}dB[bgm];[voice][bgm]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`,
      '-map',
      '0:v:0',
      '-map',
      '[aout]',
    );
  } else if (hasAudio) {
    args.push(
      '-filter_complex',
      '[1:a]aresample=48000,loudnorm=I=-14:TP=-1.5:LRA=11[aout]',
      '-map',
      '0:v:0',
      '-map',
      '[aout]',
    );
  } else {
    args.push('-map', '0:v:0');
  }

  if (durationSec !== null) {
    args.push('-t', durationSec.toFixed(3));
  }

  args.push(
    '-c:v',
    'libx264',
    '-vf',
    'format=yuv420p',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '20',
    '-preset',
    'medium',
    '-r',
    String(fps),
  );

  if (hasAudio) {
    args.push('-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest');
  }

  args.push('-movflags', '+faststart', outputMp4);
  return args;
}

async function run() {
  const flags = parseCliFlags(process.argv.slice(2));
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(SNAPSHOTS_DIR, { recursive: true });

  const viteServer = await createServer({
    root: __dirname,
    server: { host: '127.0.0.1', port: 0 },
    logLevel: 'silent',
  });

  let browser;
  try {
    await viteServer.listen();
    const address = viteServer.httpServer?.address();
    if (!address || typeof address === 'string') {
      throw new Error('Không thể khởi động Vite server cục bộ.');
    }
    const baseUrl = `http://127.0.0.1:${address.port}/?render=1&episode=${encodeURIComponent(flags.episode)}`;

    const episodeJsonPath = path.join(__dirname, 'data', `${flags.episode}.json`);
    if (!fs.existsSync(episodeJsonPath)) {
      throw new Error(`Không tìm thấy file kịch bản tập: ${episodeJsonPath}`);
    }
    const episodeData = JSON.parse(fs.readFileSync(episodeJsonPath, 'utf-8'));

    const episodeSnapshotDir =
      flags.episode === 'lab-001-ca-phe-phin'
        ? SNAPSHOTS_DIR
        : path.join(SNAPSHOTS_DIR, flags.episode);
    fs.mkdirSync(episodeSnapshotDir, { recursive: true });

    browser = await launchBrowser();
    const context = await browser.newContext({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.waitForFunction(() => Boolean(window.__setFrame && window.__videoMeta));

    const meta = await page.evaluate(() => window.__videoMeta);
    if (!meta) {
      throw new Error('Không đọc được window.__videoMeta từ ứng dụng.');
    }

    if (episodeData?.hostIntro?.enabled && !meta.hostIntro?.enabled) {
      process.stdout.write(
        '[WARN] hostIntro đang bật nhưng chưa có manifest.json trong public/assets/host/intro_frames/. Bỏ qua Host Intro.\n',
      );
    }

    if (flags.snapshots) {
      if (meta.hostIntro?.enabled) {
        await setFrameAndWait(page, meta.hostIntro.midFrame);
        const introStartPath = path.join(episodeSnapshotDir, 'intro_start.png');
        await page.screenshot({ path: introStartPath, type: 'png' });
        process.stdout.write(`[SNAPSHOT] Saved ${introStartPath} (frame ${meta.hostIntro.midFrame})\n`);

        await setFrameAndWait(page, meta.hostIntro.transitionFrame);
        const introTransPath = path.join(episodeSnapshotDir, 'intro_transition.png');
        await page.screenshot({ path: introTransPath, type: 'png' });
        process.stdout.write(
          `[SNAPSHOT] Saved ${introTransPath} (frame ${meta.hostIntro.transitionFrame})\n`,
        );
      }

      for (let i = 0; i < meta.scenes.length; i += 1) {
        const sc = meta.scenes[i];
        await setFrameAndWait(page, sc.midFrame);
        const snapName = `${String(i + 1).padStart(2, '0')}-${sc.type}.png`;
        const snapPath = path.join(episodeSnapshotDir, snapName);
        await page.screenshot({ path: snapPath, type: 'png' });
        process.stdout.write(`[SNAPSHOT] Saved ${snapPath} (frame ${sc.midFrame})\n`);

        if (i === 0) {
          const bodyFirstPath = path.join(episodeSnapshotDir, 'body_scene_1.png');
          fs.copyFileSync(snapPath, bodyFirstPath);
        }
        if (i === meta.scenes.length - 1) {
          const bodyLastPath = path.join(episodeSnapshotDir, 'body_last.png');
          fs.copyFileSync(snapPath, bodyLastPath);
        }
      }
      return;
    }

    const ffmpegBin = resolveFfmpegPath();
    const totalFramesToRender = flags.preview
      ? Math.min(meta.totalFrames, Math.ceil(flags.previewSeconds * meta.fps))
      : meta.totalFrames;
    const targetDurationSec = flags.preview ? totalFramesToRender / meta.fps : null;

    const audioRel = String(episodeData?.audio?.fullAudioPath || '/audio/episode_full.wav').replace(/^\/+/, '');
    const bgmRaw = episodeData?.audio?.bgmPath;
    const bgmPath = bgmRaw ? path.join(__dirname, 'public', String(bgmRaw).replace(/^\/+/, '')) : '';
    const bgmVolumeDb = Number(episodeData?.audio?.bgmVolumeDb ?? -20);
    const audioPath = path.join(__dirname, 'public', audioRel);
    const outputFileName = flags.preview
      ? `${flags.episode}-preview.mp4`
      : `${flags.episode}.mp4`;
    const outputMp4 = path.join(OUT_DIR, outputFileName);

    const ffmpegArgs = buildFfmpegArgs({
      fps: meta.fps,
      audioPath,
      bgmPath,
      bgmVolumeDb,
      durationSec: targetDurationSec,
      outputMp4,
    });

    process.stdout.write(
      `[RENDER] Starting ${totalFramesToRender} frames @ ${meta.fps}fps (${meta.width}x${meta.height}) -> ${outputMp4}\n`,
    );

    const ffmpegProc = spawn(ffmpegBin, ffmpegArgs, {
      stdio: ['pipe', 'ignore', 'pipe'],
    });

    let stderrLog = '';
    ffmpegProc.stderr.on('data', (chunk) => {
      stderrLog += chunk.toString();
    });

    const startTime = Date.now();
    for (let f = 0; f < totalFramesToRender; f += 1) {
      await setFrameAndWait(page, f);
      const frameBuffer = await page.screenshot({ type: 'jpeg', quality: 94 });
      if (!ffmpegProc.stdin.write(frameBuffer)) {
        await once(ffmpegProc.stdin, 'drain');
      }
      if ((f + 1) % 90 === 0 || f === totalFramesToRender - 1) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        const pct = (((f + 1) / totalFramesToRender) * 100).toFixed(1);
        process.stdout.write(
          `[RENDER] Frame ${f + 1}/${totalFramesToRender} (${pct}%) - ${elapsed}s\n`,
        );
      }
    }

    ffmpegProc.stdin.end();
    const [exitCode] = await once(ffmpegProc, 'close');
    if (exitCode !== 0) {
      throw new Error(`FFmpeg thoát với mã lỗi ${exitCode}:\n${stderrLog}`);
    }

    const totalElapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    process.stdout.write(`[DONE] Video exported cleanly in ${totalElapsed}s: ${outputMp4}\n`);
  } finally {
    if (browser) {
      await browser.close();
    }
    await viteServer.close();
  }
}

run().catch((err) => {
  process.stderr.write(`[ERROR] ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
