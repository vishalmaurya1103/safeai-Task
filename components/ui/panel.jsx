import { cn } from '@/lib/utils';

export function Panel({ className, ...props }) {
  return (
    <section
      className={cn('overflow-hidden rounded-2xl border border-line bg-surface', className)}
      {...props}
    />
  );
}

export function PanelHeader({ title, caption, children, className }) {
  return (
    <header
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5',
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {caption ? <p className="text-[12.5px] text-muted">{caption}</p> : null}
      </div>
      {children}
    </header>
  );
}
