import { useState } from 'react';
import type {
  AssetItem,
  EpisodeData,
  EpisodeTheme,
  HostBumperConfig,
  HostFrameStyle,
  HostManifest,
  HostTransitionType,
  VoicePreset,
} from '../types';
import { MicIcon, MusicIcon, PlayIcon, UploadIcon, VolumeIcon } from './Icons';
import { AutoResizeTextarea } from './AutoResizeTextarea';

export const ASPECT_PRESETS: Array<{ label: string; ratio: string; width: number; height: number }> = [
  { label: '9:16 Dọc', ratio: '9:16', width: 1080, height: 1920 },
  { label: '3:4 Dọc nhẹ', ratio: '3:4', width: 1080, height: 1440 },
  { label: '1:1 Vuông', ratio: '1:1', width: 1080, height: 1080 },
  { label: '16:9 Ngang', ratio: '16:9', width: 1920, height: 1080 },
];

export function resolveAspectKey(width: number, height: number): string {
  const found = ASPECT_PRESETS.find((p) => p.width === width && p.height === height);
  return found?.ratio ?? '9:16';
}

const INPUT_CLS =
  'w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

interface InspectorHostIntroPanelProps {
  episode: EpisodeData;
  introManifest: HostManifest | null;
  isBusy: boolean;
  onChangeEpisode: (next: EpisodeData) => void;
  onUploadIntroClip: (file: File, fit: 'box4x3' | 'crop') => Promise<void>;
  onRegenerateIntroAudio: () => Promise<void>;
}

export function buildDefaultHostIntro(episode: EpisodeData): HostBumperConfig {
  const audioPrefix = episode.id === 'lab-001-ca-phe-phin' ? 'audio' : `audio/${episode.id}`;
  return {
    enabled: false,
    slot: 'intro',
    frameStyle: 'box4x3',
    titleTop: 'VIET PANTRY LAB',
    subtitleEpisode: `${episode.labCode} · ${episode.title}`,
    ttsText: `Không cần quán, không cần đoán. Viet Pantry Lab — hôm nay là ${episode.title}.`,
    audioFile: `${audioPrefix}/intro_dynamic.wav`,
    durationSec: 4.5,
    sfxFile: 'assets/sfx/intro_tick.wav',
    transitionType: 'expand-grid',
    transitionFrames: 14,
    overlayStartSec: 0.25,
    overlayEndSec: 3.4,
    showRetroVignette: true,
  };
}

export function InspectorHostIntroPanel({
  episode,
  introManifest,
  isBusy,
  onChangeEpisode,
  onUploadIntroClip,
  onRegenerateIntroAudio,
}: InspectorHostIntroPanelProps) {
  const [uploading, setUploading] = useState(false);
  const cfg = episode.hostIntro ?? buildDefaultHostIntro(episode);

  const updateIntro = (patch: Partial<HostBumperConfig>) => {
    onChangeEpisode({ ...episode, hostIntro: { ...cfg, ...patch } });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
        <div>
          <span className="text-xs font-semibold text-gray-900">Intro Host</span>
          <span className="font-mono-studio ml-2 text-[10px] text-gray-400">
            {introManifest ? `${introManifest.durationSec.toFixed(1)}s` : 'Trống'}
          </span>
        </div>
        <input
          type="checkbox"
          checked={cfg.enabled}
          onChange={(e) => updateIntro({ enabled: e.target.checked })}
          title="Bật / Tắt Intro"
          className="h-4 w-4 cursor-pointer accent-zinc-900"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          value={cfg.frameStyle}
          onChange={(e) => updateIntro({ frameStyle: e.target.value as HostFrameStyle })}
          title="Kiểu khung Intro"
          className={INPUT_CLS}
        >
          <option value="box4x3">Khung 4:3</option>
          <option value="full">Full 9:16</option>
        </select>

        <select
          value={cfg.transitionType}
          onChange={(e) => updateIntro({ transitionType: e.target.value as HostTransitionType })}
          title="Chuyển cảnh"
          className={INPUT_CLS}
        >
          <option value="expand-grid">Mở rộng</option>
          <option value="fade-grid">Hòa mờ</option>
          <option value="flash-grid">Lóe sáng</option>
        </select>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-600">
        <input
          type="checkbox"
          checked={cfg.showRetroVignette}
          onChange={(e) => updateIntro({ showRetroVignette: e.target.checked })}
          className="h-3.5 w-3.5 accent-zinc-900"
        />
        Vignette retro
      </label>

      <input
        type="text"
        spellCheck={false}
        placeholder="Nhãn trên"
        value={cfg.titleTop}
        onChange={(e) => updateIntro({ titleTop: e.target.value })}
        className={`${INPUT_CLS} font-mono-studio`}
      />

      <input
        type="text"
        spellCheck={false}
        placeholder="Tên tập"
        value={cfg.subtitleEpisode}
        onChange={(e) => updateIntro({ subtitleEpisode: e.target.value })}
        className={`${INPUT_CLS} font-medium`}
      />

      <AutoResizeTextarea
        minRows={2}
        spellCheck={false}
        placeholder="Lời chào TTS..."
        value={cfg.ttsText}
        onChange={(e) => updateIntro({ ttsText: e.target.value })}
        className={`${INPUT_CLS} leading-relaxed`}
      />

      <div className="flex items-center gap-2">
        <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
          <UploadIcon size={13} />
          <span>{uploading ? '...' : 'Clip .mp4'}</span>
          <input
            type="file"
            accept=".mp4,.mov,.webm,.mkv"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setUploading(true);
              try {
                await onUploadIntroClip(f, cfg.frameStyle === 'full' ? 'crop' : 'box4x3');
              } finally {
                setUploading(false);
              }
            }}
          />
        </label>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => void onRegenerateIntroAudio()}
          title="Tạo giọng đọc Intro"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
        >
          <MicIcon size={13} />
          <span>Giọng</span>
        </button>
      </div>
    </div>
  );
}

interface InspectorEpisodePanelProps {
  episode: EpisodeData;
  voices: VoicePreset[];
  assets: AssetItem[];
  onChangeEpisode: (next: EpisodeData) => void;
  onPreviewVoice: (voiceId: string) => Promise<string | null>;
  onUploadBgm: (file: File) => Promise<void>;
}

export function InspectorEpisodePanel({
  episode,
  voices,
  assets,
  onChangeEpisode,
  onPreviewVoice,
  onUploadBgm,
}: InspectorEpisodePanelProps) {
  const [auditioning, setAuditioning] = useState(false);
  const [auditionUrl, setAuditionUrl] = useState<string | null>(null);

  const bgmFiles = assets.filter((a) => a.kind === 'audio');
  const selectedVoice = episode.audio.voiceId || voices[0]?.id || 'Trúc Ly';
  const useWhisper = episode.audio.useWhisper ?? true;
  const bgmVolumeDb = episode.audio.bgmVolumeDb ?? -20;
  const aspectKey = resolveAspectKey(episode.video.width, episode.video.height);

  const updateAudio = (patch: Partial<EpisodeData['audio']>) => {
    onChangeEpisode({ ...episode, audio: { ...episode.audio, ...patch } });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-2">
        <input
          type="text"
          spellCheck={false}
          placeholder="Tiêu đề tập"
          value={episode.title}
          onChange={(e) => onChangeEpisode({ ...episode, title: e.target.value })}
          className={`${INPUT_CLS} font-medium`}
        />

        <input
          type="text"
          spellCheck={false}
          placeholder="Nhãn góc trên (trống = ẩn)"
          value={episode.topLabel ?? `${episode.labCode} · ${episode.channel.toUpperCase()}`}
          onChange={(e) => onChangeEpisode({ ...episode, topLabel: e.target.value })}
          className={`${INPUT_CLS} font-mono-studio`}
        />

        <div className="grid grid-cols-2 gap-2">
          <select
            value={episode.theme ?? 'grid-cream'}
            onChange={(e) =>
              onChangeEpisode({ ...episode, theme: e.target.value as EpisodeTheme })
            }
            title="Theme nền"
            className={INPUT_CLS}
          >
            <option value="grid-cream">Giấy kẻ ô</option>
            <option value="clean-paper">Trắng sạch</option>
            <option value="dark-studio">Tối Studio</option>
          </select>

          <select
            value={aspectKey}
            onChange={(e) => {
              const preset = ASPECT_PRESETS.find((p) => p.ratio === e.target.value);
              if (!preset) return;
              onChangeEpisode({
                ...episode,
                video: { ...episode.video, width: preset.width, height: preset.height },
              });
            }}
            title="Tỷ lệ khung"
            className={INPUT_CLS}
          >
            {ASPECT_PRESETS.map((p) => (
              <option key={p.ratio} value={p.ratio}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-700">
          <span>Phụ đề Karaoke</span>
          <input
            type="checkbox"
            checked={episode.showSubtitles !== false}
            onChange={(e) => onChangeEpisode({ ...episode, showSubtitles: e.target.checked })}
            className="h-4 w-4 accent-zinc-900"
          />
        </label>
      </div>

      {/* Voice */}
      <div className="space-y-2 border-t border-gray-100 pt-3">
        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
          <MicIcon size={13} />
          <span>VieNeu-TTS</span>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={selectedVoice}
            onChange={(e) => updateAudio({ voiceId: e.target.value })}
            className={`${INPUT_CLS} flex-1`}
          >
            {voices.length === 0 ? (
              <option value={selectedVoice}>{selectedVoice}</option>
            ) : (
              voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            disabled={auditioning}
            onClick={async () => {
              setAuditioning(true);
              try {
                const url = await onPreviewVoice(selectedVoice);
                if (url) setAuditionUrl(url);
              } finally {
                setAuditioning(false);
              }
            }}
            title="Nghe thử giọng"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            <PlayIcon size={12} />
          </button>
        </div>

        {auditionUrl && (
          <audio key={auditionUrl} controls autoPlay src={auditionUrl} className="h-8 w-full" />
        )}

        <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-600">
          <input
            type="checkbox"
            checked={useWhisper}
            onChange={(e) => updateAudio({ useWhisper: e.target.checked })}
            className="h-3.5 w-3.5 accent-zinc-900"
          />
          Căn từ Whisper
        </label>
      </div>

      {/* BGM */}
      <div className="space-y-2 border-t border-gray-100 pt-3">
        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
          <MusicIcon size={13} />
          <span>Nhạc nền</span>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={episode.audio.bgmPath || ''}
            onChange={(e) => updateAudio({ bgmPath: e.target.value || null })}
            className={`${INPUT_CLS} flex-1`}
          >
            <option value="">Không nhạc nền</option>
            {bgmFiles.map((b) => (
              <option key={b.path} value={b.path}>
                {b.name}
              </option>
            ))}
          </select>

          <label
            title="Tải nhạc nền MP3/WAV"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
          >
            <UploadIcon size={14} />
            <input
              type="file"
              accept=".mp3,.wav"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await onUploadBgm(f);
              }}
            />
          </label>
        </div>

        {episode.audio.bgmPath && (
          <div className="flex items-center gap-2">
            <VolumeIcon size={13} className="text-gray-400" />
            <input
              type="range"
              min={-32}
              max={-8}
              value={bgmVolumeDb}
              onChange={(e) => updateAudio({ bgmVolumeDb: Number(e.target.value) })}
              className="flex-1 accent-zinc-900"
            />
            <span className="font-mono-studio text-[11px] text-gray-500">{bgmVolumeDb}dB</span>
          </div>
        )}
      </div>
    </div>
  );
}
