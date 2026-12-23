import { useState } from 'react';
import type {
  AssetItem,
  EpisodeData,
  EpisodeScene,
  HostManifest,
  SceneClipManifest,
  VoicePreset,
} from '../types';
import type { StoryboardSelection } from './StoryboardRail';
import { InspectorScenePanel } from './InspectorScenePanel';
import { InspectorEpisodePanel, InspectorHostIntroPanel } from './InspectorEpisodePanel';
import { SlidersIcon } from './Icons';

interface DynamicInspectorProps {
  episode: EpisodeData;
  selection: StoryboardSelection;
  introManifest: HostManifest | null;
  voices: VoicePreset[];
  assets: AssetItem[];
  sceneClips: SceneClipManifest[];
  audioCacheBuster: number;
  isBusy: boolean;
  onChangeEpisode: (next: EpisodeData) => void;
  onChangeScene: (sceneIndex: number, patch: Partial<EpisodeScene>) => void;
  onUploadSceneImage: (sceneIndex: number, file: File) => Promise<void>;
  onUploadSceneSvg: (sceneIndex: number, file: File) => Promise<void>;
  onUploadSceneClip: (sceneIndex: number, file: File, fit: 'contain' | 'cover') => Promise<void>;
  onEditSvgAsset: (svgPath: string) => void;
  onUploadIntroClip: (file: File, fit: 'box4x3' | 'crop') => Promise<void>;
  onUploadBgm: (file: File) => Promise<void>;
  onPreviewVoice: (voiceId: string) => Promise<string | null>;
  onRegenerateSceneAudio: (sceneId: string) => Promise<void>;
  onOpenChangeLayout: () => void;
}

export function DynamicInspector({
  episode,
  selection,
  introManifest,
  voices,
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
  onUploadIntroClip,
  onUploadBgm,
  onPreviewVoice,
  onRegenerateSceneAudio,
  onOpenChangeLayout,
}: DynamicInspectorProps) {
  const [rootTab, setRootTab] = useState<'active' | 'episode'>('active');

  return (
    <aside className="flex h-full w-[356px] shrink-0 flex-col border-l border-gray-200 bg-white">
      {/* Clean 2-tab Header */}
      <div className="flex h-11 shrink-0 items-center border-b border-gray-100 px-3">
        <button
          type="button"
          onClick={() => setRootTab('active')}
          className={`flex-1 cursor-pointer border-b-2 py-2.5 text-xs font-semibold transition-colors ${
            rootTab === 'active'
              ? 'border-zinc-900 text-gray-900'
              : 'border-transparent text-gray-400 hover:text-gray-700'
          }`}
        >
          {selection.kind === 'host-intro'
            ? 'Intro'
            : `Cảnh ${String(selection.index + 1).padStart(2, '0')}`}
        </button>

        <button
          type="button"
          onClick={() => setRootTab('episode')}
          className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition-colors ${
            rootTab === 'episode'
              ? 'border-zinc-900 text-gray-900'
              : 'border-transparent text-gray-400 hover:text-gray-700'
          }`}
        >
          <SlidersIcon size={13} />
          <span>Toàn tập</span>
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {rootTab === 'episode' ? (
          <InspectorEpisodePanel
            episode={episode}
            voices={voices}
            assets={assets}
            onChangeEpisode={onChangeEpisode}
            onPreviewVoice={onPreviewVoice}
            onUploadBgm={onUploadBgm}
          />
        ) : selection.kind === 'host-intro' ? (
          <InspectorHostIntroPanel
            episode={episode}
            introManifest={introManifest}
            isBusy={isBusy}
            onChangeEpisode={onChangeEpisode}
            onUploadIntroClip={onUploadIntroClip}
            onRegenerateIntroAudio={() => onRegenerateSceneAudio('host-intro')}
          />
        ) : (
          <InspectorScenePanel
            episode={episode}
            sceneIndex={selection.index}
            assets={assets}
            sceneClips={sceneClips}
            audioCacheBuster={audioCacheBuster}
            isBusy={isBusy}
            onChangeEpisode={onChangeEpisode}
            onChangeScene={(patch) => onChangeScene(selection.index, patch)}
            onUploadSceneImage={(file) => onUploadSceneImage(selection.index, file)}
            onUploadSceneSvg={(file) => onUploadSceneSvg(selection.index, file)}
            onUploadSceneClip={(file, fit) => onUploadSceneClip(selection.index, file, fit)}
            onEditSvgAsset={onEditSvgAsset}
            onRegenerateSceneAudio={onRegenerateSceneAudio}
            onOpenChangeLayout={onOpenChangeLayout}
          />
        )}
      </div>
    </aside>
  );
}
