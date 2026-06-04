import { useState, useCallback, useMemo } from 'react';
import { Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { suggestCandidates as fetchSuggestions } from '@/api/client';
import type { OcrColumn, SuggestCandidate, SuggestRequest } from '@/types';

interface VerticalTextViewerProps {
  columns: OcrColumn[];
  projectId: string | undefined;
  onCharEdit?: (columnIndex: number, charIndex: number, newChar: string) => void;
}

function safeBbox(bbox: number[], colBbox?: number[]): number[] {
  if (!bbox || bbox.length < 4) return [0, 0, 0, 0];
  const [x1, y1, x2, y2] = bbox;
  const clamped = [
    Math.max(0, x1),
    Math.max(0, y1),
    Math.max(0, x2),
    Math.max(0, y2),
  ];
  if (colBbox && colBbox.length >= 4) {
    clamped[0] = Math.max(colBbox[0], clamped[0]);
    clamped[1] = Math.max(colBbox[1], clamped[1]);
    clamped[2] = Math.min(colBbox[2], clamped[2]);
    clamped[3] = Math.min(colBbox[3], clamped[3]);
  }
  return clamped;
}

function isUnrecognized(char: string, confidence: number): boolean {
  return char === '?' || char === '？' || char === '' || confidence < 0.2;
}

export default function VerticalTextViewer({
  columns,
  projectId,
  onCharEdit,
}: VerticalTextViewerProps) {
  const [editTarget, setEditTarget] = useState<{
    col: number;
    idx: number;
  } | null>(null);
  const [editValue, setEditValue] = useState('');

  const [suggestTarget, setSuggestTarget] = useState<{
    col: number;
    idx: number;
    char: string;
  } | null>(null);
  const [suggestCandidates, setSuggestCandidates] = useState<SuggestCandidate[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const sortedColumns = useMemo(() => {
    return [...columns]
      .sort((a, b) => a.columnIndex - b.columnIndex)
      .map((col) => ({
        ...col,
        characters: [...col.characters]
          .map((ch) => ({
            ...ch,
            bbox: safeBbox(ch.bbox, col.bbox),
          }))
          .sort((a, b) => {
            const ay = a.bbox.length >= 2 ? a.bbox[1] : 0;
            const by = b.bbox.length >= 2 ? b.bbox[1] : 0;
            return ay - by;
          }),
      }));
  }, [columns]);

  const handleCharClick = useCallback(
    (colIndex: number, charIndex: number, char: string, confidence: number) => {
      if (isUnrecognized(char, confidence) && projectId) {
        setSuggestTarget({ col: colIndex, idx: charIndex, char });
        setSuggestCandidates([]);
        setSuggestLoading(true);

        const column = sortedColumns.find((c) => c.columnIndex === colIndex);
        const chars = column?.characters || [];
        const before = chars.slice(Math.max(0, charIndex - 4), charIndex).map((c) => c.char).join('');
        const after = chars.slice(charIndex + 1, charIndex + 5).map((c) => c.char).join('');
        const columnText = chars.map((c) => c.char).join('');

        const params: SuggestRequest = {
          projectId,
          columnIndex: colIndex,
          charIndex,
          contextBefore: before,
          contextAfter: after,
          columnText,
        };

        fetchSuggestions(params).then((res) => {
          setSuggestCandidates(res.candidates);
          setSuggestLoading(false);
        }).catch(() => {
          setSuggestCandidates([]);
          setSuggestLoading(false);
        });
      } else if (onCharEdit) {
        setEditTarget({ col: colIndex, idx: charIndex });
        setEditValue(char);
      }
    },
    [onCharEdit, projectId, sortedColumns]
  );

  const handleSuggestSelect = useCallback(
    (candidate: SuggestCandidate) => {
      if (suggestTarget && onCharEdit) {
        onCharEdit(suggestTarget.col, suggestTarget.idx, candidate.char);
      }
      setSuggestTarget(null);
      setSuggestCandidates([]);
    },
    [suggestTarget, onCharEdit]
  );

  const handleEditSubmit = useCallback(() => {
    if (editTarget && onCharEdit && editValue) {
      onCharEdit(editTarget.col, editTarget.idx, editValue);
    }
    setEditTarget(null);
    setEditValue('');
  }, [editTarget, editValue, onCharEdit]);

  return (
    <div className="relative">
      <div className="flex flex-row-reverse gap-6 overflow-x-auto p-4">
        {sortedColumns.map((column) => (
          <div
            key={column.columnIndex}
            className="vertical-text flex-shrink-0 font-wenkai text-lg leading-loose text-ink"
          >
            <div className="mb-1 text-center font-serif text-[10px] text-ink/30">
              {column.columnIndex + 1}
            </div>
            {column.characters.map((ch, idx) => {
              const unrecognized = isUnrecognized(ch.char, ch.confidence);
              return (
                <span
                  key={idx}
                  className={cn(
                    'relative inline-block cursor-pointer transition-colors',
                    unrecognized
                      ? 'text-cinnabar/60 hover:text-cinnabar'
                      : 'hover:text-cinnabar',
                    !unrecognized && ch.confidence < 0.7 && 'underline decoration-cinnabar decoration-2 underline-offset-4',
                    unrecognized && 'animate-pulse'
                  )}
                  onClick={() => handleCharClick(column.columnIndex, idx, ch.char, ch.confidence)}
                >
                  {unrecognized ? (ch.char || '☐') : ch.char}
                  {unrecognized && (
                    <Sparkles className="absolute -right-1 -top-1 h-3 w-3 text-cinnabar" />
                  )}
                  {editTarget?.col === column.columnIndex &&
                    editTarget?.idx === idx && (
                      <input
                        autoFocus
                        className="absolute -top-6 left-1/2 w-8 -translate-x-1/2 rounded border border-cinnabar bg-xuan-paper text-center font-wenkai text-sm text-ink"
                        style={{ writingMode: 'horizontal-tb' }}
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={handleEditSubmit}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleEditSubmit();
                          if (e.key === 'Escape') {
                            setEditTarget(null);
                            setEditValue('');
                          }
                        }}
                      />
                    )}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {suggestTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 backdrop-blur-sm">
          <div className="w-96 animate-ink-wash rounded-xl border border-silk-yellow/40 bg-xuan-paper p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-cinnabar" />
                <h3 className="font-serif text-base font-bold text-ink">
                  智能修辞补全
                </h3>
              </div>
              <button
                onClick={() => {
                  setSuggestTarget(null);
                  setSuggestCandidates([]);
                }}
                className="rounded p-1 text-ink/40 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 rounded-lg border border-silk-yellow/30 bg-ink/5 p-3">
              <p className="mb-1 font-wenkai text-xs text-ink/50">当前位置</p>
              <p className="font-serif text-lg text-ink">
                第{suggestTarget.col + 1}列 · 第{suggestTarget.idx + 1}字
                <span className="ml-2 text-cinnabar">
                  {suggestTarget.char || '☐'}
                </span>
              </p>
            </div>

            {suggestLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-silk-yellow border-t-cinnabar" />
                <span className="ml-2 font-wenkai text-sm text-ink/50">
                  正在推测候选字...
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="font-wenkai text-xs text-ink/50">
                  根据上下文与古籍修辞推测，以下候选字可能性由高到低：
                </p>
                {suggestCandidates.map((candidate, i) => (
                  <button
                    key={i}
                    onClick={() => handleSuggestSelect(candidate)}
                    className="group flex w-full items-start gap-3 rounded-lg border border-silk-yellow/30 p-3 text-left transition-colors hover:border-cinnabar/50 hover:bg-cinnabar/5"
                  >
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-ink font-serif text-xl font-bold text-xuan-paper transition-colors group-hover:bg-cinnabar">
                      {candidate.char}
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-wenkai text-sm font-bold text-ink">
                          {candidate.char}
                        </span>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 font-wenkai text-[10px]',
                            candidate.confidence >= 0.8
                              ? 'bg-stone-blue/10 text-stone-blue'
                              : candidate.confidence >= 0.6
                                ? 'bg-bronze/10 text-bronze'
                                : 'bg-cinnabar/10 text-cinnabar'
                          )}
                        >
                          {Math.round(candidate.confidence * 100)}%
                        </span>
                      </div>
                      <p className="mt-0.5 font-wenkai text-[11px] leading-relaxed text-ink/60">
                        {candidate.explanation}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 border-t border-silk-yellow/30 pt-3">
              <button
                onClick={() => {
                  setSuggestTarget(null);
                  setSuggestCandidates([]);
                  if (onCharEdit && suggestTarget) {
                    setEditTarget({ col: suggestTarget.col, idx: suggestTarget.idx });
                    setEditValue(suggestTarget.char);
                  }
                }}
                className="w-full rounded-lg border border-silk-yellow/50 py-1.5 font-wenkai text-xs text-ink transition-colors hover:bg-silk-yellow/10"
              >
                手动输入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
