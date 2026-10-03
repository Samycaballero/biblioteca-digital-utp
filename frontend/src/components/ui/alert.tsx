import * as React from 'react';
import { cn } from '@/lib/utils';
import { AlertCircle, CheckCircle2, Info, XCircle } from 'lucide-react';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'success' | 'destructive' | 'warning';
  title?: string;
}

export const Alert: React.FC<AlertProps> = ({
  className,
  variant = 'default',
  title,
  children,
  ...props
}) => {
  const variants = {
    default: 'bg-blue-50 text-blue-900 border-blue-200',
    success: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    destructive: 'bg-red-50 text-red-900 border-red-200',
    warning: 'bg-amber-50 text-amber-900 border-amber-200',
  };

  const icons = {
    default: <Info className="h-5 w-5 text-blue-600 flex-shrink-0" />,
    success: <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />,
    destructive: <XCircle className="h-5 w-5 text-red-600 flex-shrink-0" />,
    warning: <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />,
  };

  return (
    <div
      role="alert"
      className={cn('relative w-full rounded-lg border p-4 text-sm flex gap-3', variants[variant], className)}
      {...props}
    >
      {icons[variant]}
      <div className="flex-1">
        {title && <h5 className="mb-1 font-semibold leading-none tracking-tight">{title}</h5>}
        <div className="text-sm opacity-90">{children}</div>
      </div>
    </div>
  );
};
