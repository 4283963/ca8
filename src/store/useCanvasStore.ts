import { create } from 'zustand';
import type { Tool, LayerVisibility, LayerOpacity, OcrResult } from '@/types';

interface CanvasStore {
  activeTool: Tool;
  brushSize: number;
  brushColor: string;
  layerVisibility: LayerVisibility;
  layerOpacity: LayerOpacity;
  zoom: number;
  panX: number;
  panY: number;
  undoStack: ImageData[];
  redoStack: ImageData[];
  maskDataUrl: string;
  inpaintStatus: 'idle' | 'running' | 'completed' | 'failed';
  inpaintProgress: number;
  ocrResult: OcrResult | null;

  setTool: (tool: Tool) => void;
  setBrushSize: (size: number) => void;
  setBrushColor: (color: string) => void;
  setLayerVisibility: (layer: keyof LayerVisibility, visible: boolean) => void;
  setLayerOpacity: (layer: keyof LayerOpacity, opacity: number) => void;
  setZoom: (zoom: number) => void;
  setPan: (x: number, y: number) => void;
  pushUndo: (data: ImageData) => void;
  undo: () => ImageData | undefined;
  redo: () => ImageData | undefined;
  clearMask: () => void;
  setInpaintStatus: (status: CanvasStore['inpaintStatus']) => void;
  setInpaintProgress: (progress: number) => void;
  setOcrResult: (result: OcrResult | null) => void;
}

export const useCanvasStore = create<CanvasStore>((set, get) => ({
  activeTool: 'brush',
  brushSize: 20,
  brushColor: '#FFFFFF',
  layerVisibility: { original: true, mask: true, repaired: true },
  layerOpacity: { original: 1, mask: 0.5, repaired: 1 },
  zoom: 1,
  panX: 0,
  panY: 0,
  undoStack: [],
  redoStack: [],
  maskDataUrl: '',
  inpaintStatus: 'idle',
  inpaintProgress: 0,
  ocrResult: null,

  setTool: (tool) => set({ activeTool: tool }),
  setBrushSize: (size) => set({ brushSize: size }),
  setBrushColor: (color) => set({ brushColor: color }),
  setLayerVisibility: (layer, visible) =>
    set((s) => ({
      layerVisibility: { ...s.layerVisibility, [layer]: visible },
    })),
  setLayerOpacity: (layer, opacity) =>
    set((s) => ({
      layerOpacity: { ...s.layerOpacity, [layer]: opacity },
    })),
  setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(10, zoom)) }),
  setPan: (x, y) => set({ panX: x, panY: y }),

  pushUndo: (data) =>
    set((s) => ({
      undoStack: [...s.undoStack.slice(-29), data],
      redoStack: [],
    })),

  undo: () => {
    const { undoStack } = get();
    if (undoStack.length === 0) return undefined;
    const last = undoStack[undoStack.length - 1];
    set((s) => ({
      undoStack: s.undoStack.slice(0, -1),
      redoStack: [...s.redoStack, last],
    }));
    return last;
  },

  redo: () => {
    const { redoStack } = get();
    if (redoStack.length === 0) return undefined;
    const last = redoStack[redoStack.length - 1];
    set((s) => ({
      redoStack: s.redoStack.slice(0, -1),
      undoStack: [...s.undoStack, last],
    }));
    return last;
  },

  clearMask: () => set({ maskDataUrl: '', undoStack: [], redoStack: [] }),
  setInpaintStatus: (status) => set({ inpaintStatus: status }),
  setInpaintProgress: (progress) => set({ inpaintProgress: progress }),
  setOcrResult: (result) => set({ ocrResult: result }),
}));
