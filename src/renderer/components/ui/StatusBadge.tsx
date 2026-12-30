import { BILL_STATUS_STYLES, type BillStatus } from '@renderer/styles/status-tokens';

export interface StatusBadgeProps {
  status: BillStatus;
  label?: string;
  className?: string;
}

function StatusIcon({ status }: { status: BillStatus }) {
  switch (status) {
    case 'paid':
      return (
        <svg
          width={14}
          height={14}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0"
        >
          <path d="M5 13l4 4L19 7" />
        </svg>
      );
    case 'due_today':
      return (
        <svg
          width={14}
          height={14}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.1}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'overdue':
      return (
        <svg
          width={14}
          height={14}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.1}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0"
        >
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
      );
    case 'pending':
      return (
        <svg
          width={14}
          height={14}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.1}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const style = BILL_STATUS_STYLES[status];
  const classes = [
    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold',
    style.badge,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes}>
      <StatusIcon status={status} />
      {label ?? style.label}
    </span>
  );
}
