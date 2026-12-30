export interface SegmentedFilterOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export interface SegmentedFilterProps<T extends string> {
  options: readonly SegmentedFilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

export function SegmentedFilter<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: SegmentedFilterProps<T>) {
  const trackClasses = [
    'inline-flex items-center gap-1 rounded-[10px] border border-border-subtle bg-bg-sidebar p-1',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div role="group" aria-label={ariaLabel} className={trackClasses}>
      {options.map((option) => {
        const isSelected = option.value === value;
        const buttonClasses = isSelected
          ? 'inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-border-interactive bg-bg-surface px-3.5 text-sm font-semibold text-text-primary shadow-2xs transition-colors'
          : 'inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-transparent px-3.5 text-sm font-medium text-text-secondary transition-colors hover:bg-bg-subtle-hover hover:text-text-primary';

        const countClasses = isSelected
          ? 'tabular-money text-sm font-semibold text-action-primary'
          : 'tabular-money text-sm text-text-muted';

        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(option.value)}
            className={buttonClasses}
          >
            <span>{option.label}</span>
            {option.count !== undefined ? (
              <span className={countClasses}>{option.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
