import type { SceneRenderProps } from '../types';
import { resolveCostCompare, resolveSpecItems } from '../lib/specResolver';
import { SummarySpecCard } from '../components/SummarySpecCard';

export function SummaryCardScene({ episode, scene, progress }: SceneRenderProps) {
  const specItems = resolveSpecItems(episode);
  const costCompare = resolveCostCompare(episode);

  return (
    <div className="relative flex h-full w-full flex-col justify-center">
      {scene.imageAsset && (
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <img
            src={scene.imageAsset}
            alt={episode.title}
            className="h-full w-full scale-105 object-cover opacity-22 blur-[6px]"
          />
          <div className="absolute inset-0 bg-[#FBF6EE]/78" />
        </div>
      )}
      <SummarySpecCard
        labCode={episode.labCode}
        channel={episode.channel}
        title={episode.title}
        specItems={specItems}
        costCompare={costCompare}
        cardConfig={episode.summaryCard}
        progress={progress}
      />
    </div>
  );
}
