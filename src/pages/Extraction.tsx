import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Play, BarChart3 } from 'lucide-react';
import { getProject, startOcr, getTaskProgress, exportProject } from '@/api/client';
import { useCanvasStore } from '@/store/useCanvasStore';
import VerticalTextViewer from '@/components/VerticalTextViewer';
import Empty from '@/components/Empty';
import { cn } from '@/lib/utils';
import type { OcrResult, OcrColumn } from '@/types';

function isUnrecognized(char: string, confidence: number): boolean {
  return char === '?' || char === '？' || char === '' || confidence < 0.2;
}

export default function ExtractionPage() {
  const { id } = useParams<{ id: string }>();
  const { ocrResult, setOcrResult } = useCanvasStore();
  const [projectName, setProjectName] = useState('');
  const [ocrStatus, setOcrStatus] = useState<'idle' | 'running' | 'done' | 'failed'>('idle');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [editColumns, setEditColumns] = useState<OcrColumn[]>([]);

  useEffect(() => {
    if (!id) return;
    getProject(id).then((p) => setProjectName(p.name)).catch(console.error);
  }, [id]);

  const handleStartOcr = useCallback(async () => {
    if (!id) return;
    try {
      setOcrStatus('running');
      const resp = await startOcr(id);

      const es = getTaskProgress(
        resp.taskId,
        (data) => {
          if (data.status === 'completed' && data.result) {
            const ocrData = data.result as OcrResult;
            setOcrResult(ocrData);
            setEditColumns(ocrData.columns);
            setOcrStatus('done');
            es.close();
          } else if (data.stage === 'completed' && (data as Record<string, unknown>).columns) {
            const ocrData = data as unknown as OcrResult;
            setOcrResult(ocrData);
            setEditColumns(ocrData.columns);
            setOcrStatus('done');
            es.close();
          } else if (data.status === 'failed') {
            setOcrStatus('failed');
            es.close();
          }
        },
        () => {
          setOcrStatus('failed');
        }
      );
    } catch {
      setOcrStatus('failed');
    }
  }, [id, setOcrResult]);

  const handleExport = useCallback(
    async (format: 'json' | 'txt' | 'tei-xml') => {
      if (!id) return;
      try {
        const blob = await exportProject(id, format);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${projectName || 'export'}.${format === 'tei-xml' ? 'xml' : format}`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error('导出失败:', err);
      }
      setShowExportMenu(false);
    },
    [id, projectName]
  );

  const handleCharEdit = useCallback(
    (columnIndex: number, charIndex: number, newChar: string) => {
      setEditColumns((prev) =>
        prev.map((col) =>
          col.columnIndex === columnIndex
            ? {
                ...col,
                characters: col.characters.map((ch, i) =>
                  i === charIndex ? { ...ch, char: newChar } : ch
                ),
              }
            : col
        )
      );
    },
    []
  );

  const result = ocrResult;
  const columns = editColumns.length > 0 ? editColumns : result?.columns || [];
  const totalChars = columns.reduce(
    (sum, col) => sum + col.characters.length,
    0
  );
  const avgConfidence =
    totalChars > 0
      ? columns.reduce(
          (sum, col) =>
            sum + col.characters.reduce((s, ch) => s + ch.confidence, 0),
          0
        ) / totalChars
      : 0;

  return (
    <div className="flex h-[calc(100vh-48px)] flex-col bg-xuan-paper">
      <div className="flex h-10 items-center justify-between border-b border-silk-yellow/40 px-6">
        <span className="font-serif text-sm font-bold text-ink">
          {projectName} — 文字提取
        </span>
        <div className="flex items-center gap-2">
          {ocrStatus === 'done' && (
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="flex items-center gap-1 rounded-lg border border-silk-yellow/60 px-3 py-1 font-wenkai text-xs text-ink hover:bg-silk-yellow/10"
              >
                <Download className="h-3.5 w-3.5" />
                导出
              </button>
              {showExportMenu && (
                <div className="absolute right-0 top-full z-10 mt-1 w-28 rounded-lg border border-silk-yellow/40 bg-xuan-paper py-1 shadow-lg">
                  {[
                    { fmt: 'json' as const, label: 'JSON' },
                    { fmt: 'txt' as const, label: '纯文本' },
                    { fmt: 'tei-xml' as const, label: 'TEI-XML' },
                  ].map(({ fmt, label }) => (
                    <button
                      key={fmt}
                      onClick={() => handleExport(fmt)}
                      className="w-full px-3 py-1.5 text-left font-wenkai text-xs text-ink hover:bg-silk-yellow/20"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            onClick={handleStartOcr}
            disabled={ocrStatus === 'running'}
            className={cn(
              'flex items-center gap-1 rounded-lg px-4 py-1 font-wenkai text-xs text-xuan-paper transition-colors',
              ocrStatus === 'running'
                ? 'cursor-not-allowed bg-cinnabar/50'
                : 'bg-cinnabar hover:bg-cinnabar/90'
            )}
          >
            <Play className="h-3.5 w-3.5" />
            {ocrStatus === 'running' ? '识别中...' : '开始识别'}
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto p-6">
          {columns.length > 0 ? (
            <VerticalTextViewer columns={columns} projectId={id} onCharEdit={handleCharEdit} />
          ) : (
            <Empty message="点击「开始识别」提取文字" />
          )}
        </div>

        {columns.length > 0 && (
          <div className="w-48 flex-shrink-0 border-l border-silk-yellow/40 bg-xuan-paper p-4">
            <h3 className="mb-3 flex items-center gap-1 font-serif text-xs font-bold text-ink">
              <BarChart3 className="h-3.5 w-3.5" />
              识别统计
            </h3>
            <div className="space-y-3 font-wenkai text-xs">
              <div>
                <p className="text-ink/50">总字数</p>
                <p className="text-lg font-bold text-ink">{totalChars}</p>
              </div>
              <div>
                <p className="text-ink/50">平均置信度</p>
                <p className="text-lg font-bold text-ink">
                  {(avgConfidence * 100).toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-ink/50">列数</p>
                <p className="text-lg font-bold text-ink">{columns.length}</p>
              </div>
              <div>
                <p className="text-ink/50">低置信度字数</p>
                <p className="text-lg font-bold text-cinnabar">
                  {columns.reduce(
                    (sum, col) =>
                      sum +
                      col.characters.filter((ch) => ch.confidence < 0.7).length,
                    0
                  )}
                </p>
              </div>
              <div>
                <p className="text-ink/50">未识别字</p>
                <p className="text-lg font-bold text-cinnabar">
                  {columns.reduce(
                    (sum, col) =>
                      sum +
                      col.characters.filter((ch) => isUnrecognized(ch.char, ch.confidence)).length,
                    0
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
