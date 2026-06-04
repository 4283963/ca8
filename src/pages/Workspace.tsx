import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ZoomIn, ZoomOut, RotateCcw, Eye, FileText } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useCanvasStore } from '@/store/useCanvasStore';
import { getProject, startInpaint, uploadMask, getTaskProgress } from '@/api/client';
import Canvas from '@/components/Canvas';
import BrushToolbar from '@/components/BrushToolbar';
import LayerControl from '@/components/LayerControl';
import CompareView from '@/components/CompareView';

export default function WorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentProject, setCurrentProject } = useAppStore();
  const {
    zoom,
    setZoom,
    inpaintStatus,
    inpaintProgress,
    setInpaintStatus,
    setInpaintProgress,
  } = useCanvasStore();

  const canvasRef = useRef<{ maskAsDataUrl: () => string }>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [repairedUrl, setRepairedUrl] = useState<string | undefined>(undefined);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!id) return;
    getProject(id).then(setCurrentProject).catch(console.error);
    return () => {
      setCurrentProject(null);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [id, setCurrentProject]);

  const handleInpaint = useCallback(async () => {
    if (!id || !canvasRef.current) return;

    const maskDataUrl = canvasRef.current.maskAsDataUrl();
    if (!maskDataUrl) return;

    try {
      setInpaintStatus('running');
      setInpaintProgress(0);

      const blob = await fetch(maskDataUrl).then((r) => r.blob());
      const formData = new FormData();
      formData.append('file', blob, 'mask.png');
      formData.append('name', 'mask');

      await uploadMask(id, formData);

      const task = await startInpaint(id);

      eventSourceRef.current = getTaskProgress(
        task.id,
        (data) => {
          if (data.progress !== undefined) {
            setInpaintProgress(data.progress * 100);
          }
          if (data.status === 'completed' || data.stage === 'completed') {
            setInpaintStatus('completed');
            if (data.repairedImageUrl) {
              setRepairedUrl(data.repairedImageUrl);
            }
            eventSourceRef.current?.close();
          }
        },
        () => {
          setInpaintStatus('failed');
        }
      );
    } catch (err) {
      console.error('修复失败:', err);
      setInpaintStatus('failed');
    }
  }, [id, setInpaintStatus, setInpaintProgress]);

  const handleExtract = useCallback(() => {
    if (id) {
      navigate(`/extraction/${id}`);
    }
  }, [id, navigate]);

  if (!currentProject) {
    return (
      <div className="flex h-[calc(100vh-48px)] items-center justify-center bg-xuan-paper">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-silk-yellow border-t-cinnabar" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-48px)] flex-col bg-xuan-paper">
      <div className="flex h-10 items-center justify-between border-b border-silk-yellow/40 px-4">
        <span className="font-serif text-sm font-bold text-ink">
          {currentProject.name}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setZoom(zoom - 0.2)}
            className="rounded p-1 text-ink/50 hover:bg-silk-yellow/20 hover:text-ink"
            title="缩小"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="w-12 text-center font-wenkai text-xs text-ink/50">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(zoom + 0.2)}
            className="rounded p-1 text-ink/50 hover:bg-silk-yellow/20 hover:text-ink"
            title="放大"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            onClick={() => setZoom(1)}
            className="rounded p-1 text-ink/50 hover:bg-silk-yellow/20 hover:text-ink"
            title="重置缩放"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <BrushToolbar />

        <div className="flex-1 overflow-hidden">
          <Canvas
            ref={canvasRef}
            imageUrl={currentProject.originalImageUrl}
            repairedImageUrl={currentProject.repairedImageUrl || repairedUrl}
          />
        </div>

        <div className="w-56 flex-shrink-0 overflow-y-auto border-l border-silk-yellow/40 bg-xuan-paper p-4">
          <LayerControl />

          <div className="my-4 h-px bg-silk-yellow/40" />

          <button
            onClick={handleInpaint}
            disabled={inpaintStatus === 'running'}
            className={
              'w-full rounded-lg py-2 font-serif text-sm text-xuan-paper transition-colors ' +
              (inpaintStatus === 'running'
                ? 'cursor-not-allowed bg-cinnabar/50'
                : 'bg-cinnabar hover:bg-cinnabar/90')
            }
          >
            {inpaintStatus === 'running' ? '修复中...' : '发起修复'}
          </button>

          {inpaintStatus === 'running' && (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-silk-yellow/30">
                <div
                  className="h-full rounded-full bg-cinnabar transition-all"
                  style={{ width: `${inpaintProgress}%` }}
                />
              </div>
              <p className="mt-1 text-center font-wenkai text-xs text-ink/50">
                {Math.round(inpaintProgress)}%
              </p>
            </div>
          )}

          {inpaintStatus === 'completed' && (
            <div className="mt-3 space-y-2">
              <button
                onClick={() => setShowCompare(!showCompare)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-silk-yellow/60 py-2 font-wenkai text-xs text-ink transition-colors hover:bg-silk-yellow/10"
              >
                <Eye className="h-3.5 w-3.5" />
                {showCompare ? '关闭对比' : '对比查看'}
              </button>

              <button
                onClick={handleExtract}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-stone-blue py-2 font-wenkai text-xs text-xuan-paper transition-colors hover:bg-stone-blue/90"
              >
                <FileText className="h-3.5 w-3.5" />
                提取文字
              </button>
            </div>
          )}

          {inpaintStatus === 'failed' && (
            <p className="mt-2 text-center font-wenkai text-xs text-cinnabar">
              修复失败，请重试
            </p>
          )}

          {showCompare && currentProject.originalImageUrl && (currentProject.repairedImageUrl || repairedUrl) && (
            <div className="mt-4">
              <CompareView
                originalUrl={currentProject.originalImageUrl}
                repairedUrl={currentProject.repairedImageUrl || repairedUrl || ''}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
