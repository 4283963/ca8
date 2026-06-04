import { Paintbrush, Eraser, Undo2, Redo2, Trash2 } from 'lucide-react';
import { useCanvasStore } from '@/store/useCanvasStore';
import { cn } from '@/lib/utils';

export default function BrushToolbar() {
  const {
    activeTool,
    brushSize,
    setTool,
    setBrushSize,
    undoStack,
    redoStack,
    clearMask,
  } = useCanvasStore();

  return (
    <div className="flex h-full w-14 flex-col items-center gap-1 border-r border-silk-yellow/40 bg-xuan-paper py-3">
      <button
        onClick={() => setTool('brush')}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded transition-colors',
          activeTool === 'brush'
            ? 'bg-cinnabar/15 text-cinnabar'
            : 'text-ink hover:bg-silk-yellow/30'
        )}
        title="画笔"
      >
        <Paintbrush className="h-5 w-5" />
      </button>

      <button
        onClick={() => setTool('eraser')}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded transition-colors',
          activeTool === 'eraser'
            ? 'bg-cinnabar/15 text-cinnabar'
            : 'text-ink hover:bg-silk-yellow/30'
        )}
        title="橡皮擦"
      >
        <Eraser className="h-5 w-5" />
      </button>

      <div className="my-2 h-px w-8 bg-silk-yellow/60" />

      <div className="flex w-10 flex-col items-center gap-1">
        <span className="text-[10px] text-ink/60 font-wenkai">粗细</span>
        <input
          type="range"
          min={5}
          max={80}
          value={brushSize}
          onChange={(e) => setBrushSize(Number(e.target.value))}
          className="h-20 w-4 appearance-none bg-transparent [&::-webkit-slider-runnable-track]:w-1 [&::-webkit-slider-runnable-track]:bg-silk-yellow [&::-webkit-slider-thumb]:mt-[-4px] [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cinnabar"
          style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
        />
        <span className="text-[10px] text-ink/50">{brushSize}</span>
      </div>

      <div className="my-2 h-px w-8 bg-silk-yellow/60" />

      <button
        onClick={() => {
          const store = useCanvasStore.getState();
          store.undo();
        }}
        disabled={undoStack.length === 0}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded transition-colors',
          undoStack.length === 0
            ? 'text-ink/20'
            : 'text-ink hover:bg-silk-yellow/30'
        )}
        title="撤销"
      >
        <Undo2 className="h-5 w-5" />
      </button>

      <button
        onClick={() => {
          const store = useCanvasStore.getState();
          store.redo();
        }}
        disabled={redoStack.length === 0}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded transition-colors',
          redoStack.length === 0
            ? 'text-ink/20'
            : 'text-ink hover:bg-silk-yellow/30'
        )}
        title="重做"
      >
        <Redo2 className="h-5 w-5" />
      </button>

      <button
        onClick={clearMask}
        className="flex h-10 w-10 items-center justify-center rounded text-ink transition-colors hover:bg-cinnabar/10 hover:text-cinnabar"
        title="清除遮罩"
      >
        <Trash2 className="h-5 w-5" />
      </button>
    </div>
  );
}
