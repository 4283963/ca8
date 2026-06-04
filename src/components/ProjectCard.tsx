import { cn } from '@/lib/utils';
import type { Project, ProjectStatus } from '@/types';

const statusConfig: Record<ProjectStatus, { label: string; color: string }> = {
  pending: { label: '待处理', color: 'bg-silk-yellow text-ink' },
  masking: { label: '标注中', color: 'bg-stone-blue text-xuan-paper' },
  repairing: { label: '修复中', color: 'bg-stone-blue text-xuan-paper' },
  ocr: { label: '识别中', color: 'bg-bronze text-xuan-paper' },
  completed: { label: '已完成', color: 'bg-cinnabar text-xuan-paper' },
};

interface ProjectCardProps {
  project: Project;
  onClick: (project: Project) => void;
}

export default function ProjectCard({ project, onClick }: ProjectCardProps) {
  const config = statusConfig[project.status];

  return (
    <div
      onClick={() => onClick(project)}
      className="group cursor-pointer overflow-hidden rounded-lg border border-silk-yellow/40 bg-xuan-paper transition-shadow hover:shadow-lg hover:shadow-ink/10"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-silk-yellow/10">
        {project.originalImageUrl ? (
          <img
            src={project.originalImageUrl}
            alt={project.name}
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-ink/20">
            <span className="font-serif text-3xl">卷</span>
          </div>
        )}
        <span
          className={cn(
            'absolute top-2 right-2 rounded px-2 py-0.5 font-wenkai text-xs',
            config.color
          )}
        >
          {config.label}
        </span>
      </div>

      <div className="p-3">
        <h3 className="truncate font-serif text-sm font-bold text-ink">
          {project.name}
        </h3>
        {project.description && (
          <p className="mt-1 line-clamp-2 font-wenkai text-xs text-ink/50">
            {project.description}
          </p>
        )}
        <p className="mt-2 font-wenkai text-[10px] text-ink/40">
          {new Date(project.createdAt).toLocaleDateString('zh-CN')}
        </p>
      </div>
    </div>
  );
}
