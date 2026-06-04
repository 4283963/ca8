import { ScrollText } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EmptyProps {
  message: string;
}

export default function Empty({ message }: EmptyProps) {
  return (
    <div className={cn('flex h-full flex-col items-center justify-center gap-3')}>
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-silk-yellow/20">
        <ScrollText className="h-10 w-10 text-silk-yellow" />
      </div>
      <p className="font-wenkai text-sm text-ink/50">{message}</p>
    </div>
  );
}
