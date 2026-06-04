import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import ProjectCard from '@/components/ProjectCard';
import UploadZone from '@/components/UploadZone';
import Empty from '@/components/Empty';
import { cn } from '@/lib/utils';

export default function ProjectsPage() {
  const { projects, loading, fetchProjects, createProject, setCurrentProject } =
    useAppStore();
  const [showUpload, setShowUpload] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleProjectClick = useCallback(
    (project: typeof projects[0]) => {
      setCurrentProject(project);
      navigate(`/workspace/${project.id}`);
    },
    [navigate, setCurrentProject]
  );

  const handleFileSelect = useCallback(
    async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', file.name.replace(/\.[^.]+$/, ''));
      try {
        const project = await createProject(formData);
        setShowUpload(false);
        setCurrentProject(project);
        navigate(`/workspace/${project.id}`);
      } catch (err) {
        console.error('创建项目失败:', err);
      }
    },
    [createProject, navigate, setCurrentProject]
  );

  return (
    <div className="min-h-screen bg-xuan-paper">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="font-serif text-2xl font-bold text-ink animate-fade-in-up">
              残卷档案
            </h1>
            <p className="mt-1 font-wenkai text-sm text-ink/50">
              管理您的古籍修复项目
            </p>
          </div>
          <button
            onClick={() => setShowUpload(true)}
            className="flex items-center gap-1.5 rounded-lg bg-cinnabar px-4 py-2 font-wenkai text-sm text-xuan-paper transition-colors hover:bg-cinnabar/90"
          >
            <Plus className="h-4 w-4" />
            上传残卷
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-silk-yellow border-t-cinnabar" />
          </div>
        ) : projects.length === 0 ? (
          <Empty message="尚无残卷档案，点击上方按钮上传" />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {projects.map((project, i) => (
              <div
                key={project.id}
                className="animate-fade-in-up"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <ProjectCard project={project} onClick={handleProjectClick} />
              </div>
            ))}
          </div>
        )}
      </div>

      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl bg-xuan-paper p-6 shadow-xl animate-ink-wash">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-ink">
                上传残卷
              </h2>
              <button
                onClick={() => setShowUpload(false)}
                className="rounded p-1 text-ink/40 hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <UploadZone onFileSelect={handleFileSelect} />
          </div>
        </div>
      )}
    </div>
  );
}
