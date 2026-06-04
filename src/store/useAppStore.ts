import { create } from 'zustand';
import type { Project } from '@/types';
import * as api from '@/api/client';

interface AppStore {
  projects: Project[];
  currentProject: Project | null;
  loading: boolean;
  fetchProjects: () => Promise<void>;
  createProject: (formData: FormData) => Promise<Project>;
  setCurrentProject: (project: Project | null) => void;
  deleteProject: (id: string) => Promise<void>;
}

export const useAppStore = create<AppStore>((set, get) => ({
  projects: [],
  currentProject: null,
  loading: false,

  fetchProjects: async () => {
    set({ loading: true });
    try {
      const projects = await api.getProjects();
      set({ projects });
    } finally {
      set({ loading: false });
    }
  },

  createProject: async (formData: FormData) => {
    const project = await api.createProject(formData);
    set({ projects: [...get().projects, project] });
    return project;
  },

  setCurrentProject: (project) => {
    set({ currentProject: project });
  },

  deleteProject: async (id) => {
    await api.deleteProject(id);
    set({ projects: get().projects.filter((p) => p.id !== id) });
  },
}));
