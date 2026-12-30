export type SummaryStripTone = 'default' | 'paid' | 'due_today' | 'overdue';

export interface SummaryStripItem {
  id?: string;
  label: string;
  value: string;
  meta?: string;
  metaTone?: SummaryStripTone;
  valueTone?: SummaryStripTone;
}

export interface SummaryStripProps {
  items: readonly SummaryStripItem[];
  className?: string;
}

const META_TONE_CLASSES: Record<SummaryStripTone, string> = {
  default: 'text-text-muted',
  paid: 'text-status-paid-text font-medium',
  due_today: 'text-status-due-today-text font-medium',
  overdue: 'text-status-overdue-text font-medium',
};

const VALUE_TONE_CLASSES: Record<SummaryStripTone, string> = {
  default: 'text-text-primary',
  paid: 'text-status-paid-text',
  due_today: 'text-status-due-today-text',
  overdue: 'text-status-overdue-text',
};

export function SummaryStrip({ items, className }: SummaryStripProps) {
  const containerClasses = [
    'overflow-hidden rounded-lg border border-border-subtle bg-bg-surface',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={containerClasses}>
      <dl className="flex flex-col divide-y divide-border-subtle sm:flex-row sm:divide-x sm:divide-y-0">
        {items.map((item) => {
          const metaTone = item.metaTone ?? 'default';
          const valueTone = item.valueTone ?? 'default';

          return (
            <div
              key={item.id ?? item.label}
              className="flex min-w-0 flex-1 flex-col gap-1.5 px-6 py-4"
            >
              <div className="flex min-h-6 items-center justify-between gap-2">
                <dt className="text-sm font-medium text-text-secondary">{item.label}</dt>
                {item.meta ? (
                  <span className={`truncate text-sm ${META_TONE_CLASSES[metaTone]}`}>
                    {item.meta}
                  </span>
                ) : null}
              </div>
              <dd
                className={`tabular-money text-2xl font-bold tracking-tight ${VALUE_TONE_CLASSES[valueTone]}`}
              >
                {item.value}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
