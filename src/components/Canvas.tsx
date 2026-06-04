import {
  forwardRef,
  useEffect,
  useRef,
  useImperativeHandle,
  useCallback,
} from 'react';
import { useCanvasStore } from '@/store/useCanvasStore';

interface CanvasProps {
  imageUrl: string;
  repairedImageUrl?: string;
  maskDataUrl?: string;
}

const Canvas = forwardRef<{ maskAsDataUrl: () => string }, CanvasProps>(
  ({ imageUrl, repairedImageUrl, maskDataUrl }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const originalImgRef = useRef<HTMLImageElement | null>(null);
    const repairedImgRef = useRef<HTMLImageElement | null>(null);
    const maskImgRef = useRef<HTMLImageElement | null>(null);
    const isDrawingRef = useRef(false);
    const lastPosRef = useRef<{ x: number; y: number } | null>(null);
    const isPanningRef = useRef(false);
    const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
    const rafRef = useRef<number>(0);

    const {
      activeTool,
      brushSize,
      brushColor,
      layerVisibility,
      layerOpacity,
      zoom,
      panX,
      panY,
      setZoom,
      setPan,
      pushUndo,
      undo,
      redo,
    } = useCanvasStore();

    useImperativeHandle(ref, () => ({
      maskAsDataUrl: () => {
        const canvas = canvasRef.current;
        if (!canvas) return '';
        return canvas.toDataURL('image/png');
      },
    }));

    const render = useCallback(() => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();

      ctx.translate(panX, panY);
      ctx.scale(zoom, zoom);

      if (layerVisibility.original && originalImgRef.current) {
        ctx.globalAlpha = layerOpacity.original;
        const img = originalImgRef.current;
        const cx = (canvas.width / zoom - img.width) / 2;
        const cy = (canvas.height / zoom - img.height) / 2;
        ctx.drawImage(img, cx, cy);
      }

      if (layerVisibility.mask && maskImgRef.current) {
        ctx.globalAlpha = layerOpacity.mask;
        const img = maskImgRef.current;
        const baseImg = originalImgRef.current;
        const cx = baseImg ? (canvas.width / zoom - baseImg.width) / 2 : 0;
        const cy = baseImg ? (canvas.height / zoom - baseImg.height) / 2 : 0;
        ctx.drawImage(img, cx, cy);
      }

      if (layerVisibility.repaired && repairedImgRef.current) {
        ctx.globalAlpha = layerOpacity.repaired;
        const img = repairedImgRef.current;
        const baseImg = originalImgRef.current;
        const cx = baseImg ? (canvas.width / zoom - baseImg.width) / 2 : 0;
        const cy = baseImg ? (canvas.height / zoom - baseImg.height) / 2 : 0;
        ctx.drawImage(img, cx, cy);
      }

      ctx.globalAlpha = 1;
      ctx.restore();
    }, [layerVisibility, layerOpacity, zoom, panX, panY]);

    useEffect(() => {
      const loop = () => {
        render();
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(rafRef.current);
    }, [render]);

    useEffect(() => {
      if (imageUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          originalImgRef.current = img;
        };
        img.src = imageUrl;
      }
    }, [imageUrl]);

    useEffect(() => {
      if (repairedImageUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          repairedImgRef.current = img;
        };
        img.src = repairedImageUrl;
      } else {
        repairedImgRef.current = null;
      }
    }, [repairedImageUrl]);

    useEffect(() => {
      if (maskDataUrl) {
        const img = new Image();
        img.onload = () => {
          maskImgRef.current = img;
        };
        img.src = maskDataUrl;
      } else {
        maskImgRef.current = null;
      }
    }, [maskDataUrl]);

    const getCanvasPos = useCallback(
      (e: React.MouseEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left - panX) / zoom,
          y: (e.clientY - rect.top - panY) / zoom,
        };
      },
      [panX, panY, zoom]
    );

    const drawStroke = useCallback(
      (from: { x: number; y: number }, to: { x: number; y: number }) => {
        const canvas = canvasRef.current;
        const baseImg = originalImgRef.current;
        if (!canvas || !baseImg) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const cx = (canvas.width / zoom - baseImg.width) / 2;
        const cy = (canvas.height / zoom - baseImg.height) / 2;

        ctx.save();
        ctx.translate(panX, panY);
        ctx.scale(zoom, zoom);

        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (activeTool === 'brush') {
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = brushColor;
        } else {
          ctx.globalCompositeOperation = 'destination-out';
          ctx.strokeStyle = 'rgba(0,0,0,1)';
        }

        ctx.stroke();
        ctx.restore();
      },
      [activeTool, brushSize, brushColor, zoom, panX, panY]
    );

    const handleMouseDown = useCallback(
      (e: React.MouseEvent) => {
        if (e.button === 1 || (e.button === 0 && e.altKey)) {
          isPanningRef.current = true;
          panStartRef.current = { x: e.clientX, y: e.clientY, panX, panY };
          return;
        }

        if (e.button === 0) {
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext('2d');
          if (!ctx || !canvas) return;

          pushUndo(ctx.getImageData(0, 0, canvas.width, canvas.height));
          isDrawingRef.current = true;
          const pos = getCanvasPos(e);
          lastPosRef.current = pos;
          drawStroke(pos, pos);
        }
      },
      [getCanvasPos, drawStroke, pushUndo, panX, panY]
    );

    const handleMouseMove = useCallback(
      (e: React.MouseEvent) => {
        if (isPanningRef.current && panStartRef.current) {
          const dx = e.clientX - panStartRef.current.x;
          const dy = e.clientY - panStartRef.current.y;
          setPan(panStartRef.current.panX + dx, panStartRef.current.panY + dy);
          return;
        }

        if (isDrawingRef.current) {
          const pos = getCanvasPos(e);
          if (lastPosRef.current) {
            drawStroke(lastPosRef.current, pos);
          }
          lastPosRef.current = pos;
        }
      },
      [getCanvasPos, drawStroke, setPan]
    );

    const handleMouseUp = useCallback(() => {
      isDrawingRef.current = false;
      isPanningRef.current = false;
      lastPosRef.current = null;
      panStartRef.current = null;
    }, []);

    const handleWheel = useCallback(
      (e: React.WheelEvent) => {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom(zoom + delta);
      },
      [zoom, setZoom]
    );

    useEffect(() => {
      const handleKey = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
          e.preventDefault();
          if (e.shiftKey) {
            redo();
          } else {
            undo();
          }
        }
      };
      window.addEventListener('keydown', handleKey);
      return () => window.removeEventListener('keydown', handleKey);
    }, [undo, redo]);

    return (
      <div
        ref={containerRef}
        className="relative h-full w-full overflow-hidden bg-xuan-paper"
        style={{ cursor: isPanningRef.current ? 'grab' : 'crosshair' }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        />
      </div>
    );
  }
);

Canvas.displayName = 'Canvas';

export default Canvas;
