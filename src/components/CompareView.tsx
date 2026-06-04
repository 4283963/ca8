import { useState, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface CompareViewProps {
  originalUrl: string;
  repairedUrl: string;
}

export default function CompareView({ originalUrl, repairedUrl }: CompareViewProps) {
  const [mode, setMode] = useState<'side' | 'slider'>('slider');
  const [sliderPos, setSliderPos] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  const handleMove = useCallback(
    (clientX: number) => {
      if (!isDraggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setSliderPos(Math.max(0, Math.min(100, pct)));
    },
    []
  );

  const handleMouseDown = useCallback(() => {
    isDraggingRef.current = true;
  }, []);

  const handleMouseUp = useCallback(() => {
    isDraggingRef.current = false;
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => handleMove(e.clientX),
    [handleMove]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => handleMove(e.touches[0].clientX),
    [handleMove]
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button
          onClick={() => setMode('side')}
          className={cn(
            'rounded px-2 py-0.5 text-xs font-wenkai transition-colors',
            mode === 'side'
              ? 'bg-cinnabar text-xuan-paper'
              : 'bg-silk-yellow/30 text-ink'
          )}
        >
          并排
        </button>
        <button
          onClick={() => setMode('slider')}
          className={cn(
            'rounded px-2 py-0.5 text-xs font-wenkai transition-colors',
            mode === 'slider'
              ? 'bg-cinnabar text-xuan-paper'
              : 'bg-silk-yellow/30 text-ink'
          )}
        >
          滑动对比
        </button>
      </div>

      {mode === 'side' ? (
        <div className="flex gap-2">
          <div className="flex-1 overflow-hidden rounded border border-silk-yellow/40">
            <img
              src={originalUrl}
              alt="原图"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex-1 overflow-hidden rounded border border-silk-yellow/40">
            <img
              src={repairedUrl}
              alt="修复图"
              className="h-full w-full object-contain"
            />
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="relative h-64 cursor-col-resize overflow-hidden rounded border border-silk-yellow/40"
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleMouseUp}
        >
          <img
            src={repairedUrl}
            alt="修复图"
            className="absolute inset-0 h-full w-full object-contain"
          />
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ width: `${sliderPos}%` }}
          >
            <img
              src={originalUrl}
              alt="原图"
              className="h-full w-full object-contain"
              style={{ width: containerRef.current?.offsetWidth || '100%' }}
            />
          </div>
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-cinnabar"
            style={{ left: `${sliderPos}%` }}
          >
            <div
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cinnabar bg-xuan-paper p-1"
              onMouseDown={handleMouseDown}
              onTouchStart={handleMouseDown}
            >
              <div className="h-3 w-3 rounded-full bg-cinnabar" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
