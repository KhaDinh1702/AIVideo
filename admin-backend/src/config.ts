import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PORT = Number(process.env.ADMIN_BACKEND_PORT || 4000);
export const ROOT_DIR = path.resolve(__dirname, '..', '..');
export const VIDEO_ENGINE_DIR = path.join(ROOT_DIR, 'video-engine');
export const AUDIO_PIPELINE_DIR = path.join(ROOT_DIR, 'audio-pipeline');
export const DATA_DIR = path.join(VIDEO_ENGINE_DIR, 'data');
export const PUBLIC_DIR = path.join(VIDEO_ENGINE_DIR, 'public');
export const ASSETS_DIR = path.join(PUBLIC_DIR, 'assets');
export const AUDIO_DIR = path.join(PUBLIC_DIR, 'audio');
export const OUT_DIR = path.join(ROOT_DIR, 'out');
export const SNAPSHOTS_DIR = path.join(OUT_DIR, 'snapshots');
