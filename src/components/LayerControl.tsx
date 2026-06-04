import { useCanvasStore } from '@/store/useCanvasStore';
import { cn } from '@/lib/utils';
import type { LayerVisibility, LayerOpacity } from '@/types';

const layers: { key: keyof LayerVisibility & keyof LayerOpacity; label: string }[] = [
  { key: 'original', label: '原图' },
  { key: 'mask', label: '遮罩' },
  { key: 'repaired', label: '修复图' },
];

export default function LayerControl() {
  const { layerVisibility, layerOpacity, setLayerVisibility, setLayerOpacity } =
    useCanvasStore();

  return (
    <div className="space-y-4">
      <h3 className="font-serif text-sm font-bold text-ink">图层控制</h3>

      {layers.map(({ key, label }) => (
        <div key={key} className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-wenkai text-xs text-ink/70">{label}</span>
            <button
              onClick={() => setLayerVisibility(key, !layerVisibility[key])}
              className={cn(
                'relative h-5 w-9 rounded-full transition-colors',
                layerVisibility[key] ? 'bg-cinnabar' : 'bg-silk-yellow/50'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-4 w-4 rounded-full bg-xuan-paper shadow transition-transform',
                  layerVisibility[key] ? 'left-[18px]' : 'left-0.5'
                )}
              />
            </button>
          </div>

          {layerVisibility[key] && (
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(layerOpacity[key] * 100)}
                onChange={(e) =>
                  setLayerOpacity(key, Number(e.target.value) / 100)
                }
                className="h-1 flex-1 appearance-none rounded bg-silk-yellow/50 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cinnabar"
              />
              <span className="w-8 text-right font-wenkai text-[10px] text-ink/50">
                {Math.round(layerOpacity[key] * 100)}%
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
