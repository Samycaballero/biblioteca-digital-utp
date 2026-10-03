import * as React from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
}

export const Spinner: React.FC<SpinnerProps> = ({ className, size = 'md', ...props }) => {
  const sizes = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-10 w-10',
  };

  return (
    <div role="status" className={cn('flex items-center justify-center', className)} {...props}>
      <Loader2 className={cn('animate-spin text-indigo-600', sizes[size])} />
      <span className="sr-only">Cargando...</span>
    </div>
  );
};
