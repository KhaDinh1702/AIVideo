import type {
  AssetItem,
  EnvironmentStatus,
  EpisodeData,
  EpisodeSummary,
  HostManifest,
  SceneClipManifest,
  StudioJob,
  VoicePreset,
} from '../types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  try {
    const res = await fetch(url, init);
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(String(data.error || `HTTP ${res.status}`));
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error('Không thể kết nối tới Admin Backend (port 4000).');
  }
}

export const adminApi = {
  getHealth: () => requestJson<{ ok: boolean; environment: EnvironmentStatus }>('/api/health'),

  listVoices: (refresh = false) =>
    requestJson<{ voices: VoicePreset[] }>(`/api/voices${refresh ? '?refresh=1' : ''}`),

  previewVoice: (voiceId: string) =>
    requestJson<{ voiceId: string; audioUrl: string }>('/api/voices/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voiceId }),
    }),

  listEpisodes: () => requestJson<{ episodes: EpisodeSummary[] }>('/api/episodes'),

  getEpisode: (id: string) => requestJson<EpisodeData>(`/api/episodes/${encodeURIComponent(id)}`),

  getEpisodeAudioStatus: (id: string) =>
    requestJson<{ sceneAudioReady: Record<string, boolean> }>(
      `/api/episodes/${encodeURIComponent(id)}/audio-status`,
    ),

  saveEpisode: (id: string, payload: EpisodeData) =>
    requestJson<EpisodeData>(`/api/episodes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  createEpisode: (input: {
    id: string;
    labCode: string;
    title: string;
    series?: string;
    voiceId?: string;
  }) =>
    requestJson<EpisodeData>('/api/episodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  duplicateEpisode: (
    sourceId: string,
    input: { newId: string; labCode?: string; title?: string },
  ) =>
    requestJson<EpisodeData>(`/api/episodes/${encodeURIComponent(sourceId)}/duplicate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  deleteEpisode: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/episodes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listAssets: () => requestJson<{ assets: AssetItem[] }>('/api/assets'),

  uploadAsset: async (file: File, target: 'image' | 'svg' | 'bgm'): Promise<AssetItem> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('target', target);
    const res = await fetch('/api/assets/upload', {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(String(data.error || `Upload failed (${res.status})`));
    }
    return data as unknown as AssetItem;
  },

  deleteAsset: (name: string) =>
    requestJson<{ deleted: boolean }>(`/api/assets/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    }),

  listSceneClips: () =>
    requestJson<{ clips: SceneClipManifest[] }>('/api/scene-clips'),

  uploadSceneClip: async (
    file: File,
    fit: 'contain' | 'cover' = 'contain',
  ): Promise<SceneClipManifest> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('fit', fit);
    formData.append('maxSec', '12.0');
    const res = await fetch('/api/scene-clips/upload', {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(String(data.error || `Tải clip thất bại (${res.status})`));
    }
    return data.clip as SceneClipManifest;
  },

  deleteSceneClip: (clipId: string) =>
    requestJson<{ deleted: boolean }>(`/api/scene-clips/${encodeURIComponent(clipId)}`, {
      method: 'DELETE',
    }),

  getHostClips: () =>
    requestJson<{ intro: HostManifest | null; outro: HostManifest | null }>('/api/host-clips'),

  uploadHostClip: async (
    slot: 'intro' | 'outro',
    file: File,
    fit: 'box4x3' | 'crop' = 'box4x3',
  ): Promise<HostManifest> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('fit', fit);
    formData.append('maxSec', '5.0');
    const res = await fetch(`/api/host-clips/${slot}`, {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(String(data.error || `Upload clip thất bại (${res.status})`));
    }
    return data.manifest as HostManifest;
  },

  listJobs: () => requestJson<{ jobs: StudioJob[] }>('/api/jobs'),

  startAudioJob: (payload: {
    episodeId: string;
    voice?: string;
    whisper: boolean;
    sceneId?: string;
    missingOnly?: boolean;
  }) =>
    requestJson<StudioJob>('/api/jobs/audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  startRenderJob: (payload: {
    episodeId: string;
    mode: 'snapshots' | 'preview' | 'full';
    previewSeconds?: number;
  }) =>
    requestJson<StudioJob>('/api/jobs/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  startFullPipelineJob: (payload: { episodeId: string; voice?: string; whisper: boolean }) =>
    requestJson<StudioJob>('/api/jobs/pipeline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  cancelJob: (jobId: string) =>
    requestJson<StudioJob>(`/api/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
    }),
};
