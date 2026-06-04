export type ProjectStatus = 'pending' | 'masking' | 'repairing' | 'ocr' | 'completed';

export interface Project {
  id: string;
  name: string;
  description: string;
  originalImageUrl: string;
  maskImageUrl?: string;
  repairedImageUrl?: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OcrCharacter {
  char: string;
  bbox: number[];
  confidence: number;
}

export interface OcrColumn {
  columnIndex: number;
  bbox: number[];
  characters: OcrCharacter[];
}

export interface OcrResult {
  id: string;
  projectId: string;
  columns: OcrColumn[];
  rawText: string;
  confidenceAvg: number;
}

export interface InpaintTask {
  id: string;
  projectId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
}

export type Tool = 'brush' | 'eraser';

export interface LayerVisibility {
  original: boolean;
  mask: boolean;
  repaired: boolean;
}

export interface LayerOpacity {
  original: number;
  mask: number;
  repaired: number;
}

export interface SuggestCandidate {
  char: string;
  confidence: number;
  explanation: string;
}

export interface SuggestRequest {
  projectId: string | number;
  columnIndex: number;
  charIndex: number;
  contextBefore: string;
  contextAfter: string;
  columnText: string;
}
