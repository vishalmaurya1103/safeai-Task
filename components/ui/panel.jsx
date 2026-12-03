import { cn } from '@/lib/utils';

/** A bordered surface. Used only where a group genuinely needs an edge. */
export function Panel({ className, ...props }) {
  return (
    <section
      className={cn('rounded-[10px] border border-rule bg-panel', className)}
      {...props}
    />
  );
}

export function PanelHeader({ title, caption, children, className }) {
  return (
    <header
      className={cn(
        'flex items-baseline justify-between gap-4 border-b border-rule px-4 py-3',
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
        {caption ? <p className="mt-0.5 text-[12px] text-muted">{caption}</p> : null}
      </div>
      {children}
    </header>
  );
}
