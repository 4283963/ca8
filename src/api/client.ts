import type { Project, InpaintTask, OcrResult, SuggestCandidate, SuggestRequest } from '@/types';

const BASE = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, options);
  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function getProjects(): Promise<Project[]> {
  return request<Project[]>('/projects');
}

export async function createProject(formData: FormData): Promise<Project> {
  return request<Project>('/projects', {
    method: 'POST',
    body: formData,
  });
}

export async function getProject(id: string): Promise<Project> {
  return request<Project>(`/projects/${id}`);
}

export async function updateProject(id: string, data: Partial<Project>): Promise<Project> {
  return request<Project>(`/projects/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteProject(id: string): Promise<void> {
  await fetch(`${BASE}/projects/${id}`, { method: 'DELETE' });
}

export async function uploadMask(id: string, formData: FormData): Promise<Project> {
  return request<Project>(`/projects/${id}/mask`, {
    method: 'POST',
    body: formData,
  });
}

export async function startInpaint(
  projectId: string | number,
  params?: Record<string, unknown>
): Promise<InpaintTask> {
  return request<InpaintTask>(`/inpaint?project_id=${projectId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params || {}),
  });
}

export async function startOcr(
  projectId: string | number,
  params?: Record<string, unknown>
): Promise<{ taskId: string }> {
  return request<{ taskId: string }>(`/ocr?project_id=${projectId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params || {}),
  });
}

export function getTaskProgress(
  taskId: string,
  onProgress: (data: { progress: number; status: string; stage: string; message: string; repairedImageUrl?: string; result?: OcrResult }) => void,
  onError: (err: Event) => void
): EventSource {
  const es = new EventSource(`${BASE}/tasks/${taskId}/stream`);
  es.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onProgress(data);
    } catch {
      // ignore parse errors
    }
  };
  es.onerror = (err) => {
    onError(err);
    es.close();
  };
  return es;
}

export async function exportProject(
  id: string,
  format: 'json' | 'txt' | 'tei-xml'
): Promise<Blob> {
  const res = await fetch(`${BASE}/projects/${id}/export?format=${format}`);
  if (!res.ok) {
    throw new Error(`Export error: ${res.status}`);
  }
  return res.blob();
}

export async function suggestCandidates(
  params: SuggestRequest
): Promise<{ candidates: SuggestCandidate[] }> {
  return request<{ candidates: SuggestCandidate[] }>('/suggest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}
