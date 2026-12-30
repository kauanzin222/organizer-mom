export const BILL_STATUSES = ['paid', 'due_today', 'overdue', 'pending'] as const;

export type BillStatus = (typeof BILL_STATUSES)[number];

export interface BillStatusStyle {
  label: string;
  badge: string;
  accentBorder: string;
  amountText: string;
  sidebarHover: string;
  sidebarAccent: string;
  sidebarText: string;
}

export const BILL_STATUS_STYLES: Record<BillStatus, BillStatusStyle> = {
  paid: {
    label: 'Pago',
    badge: 'bg-status-paid-bg text-status-paid-text border-status-paid-border',
    accentBorder: '',
    amountText: 'text-text-secondary',
    sidebarHover: '',
    sidebarAccent: 'text-status-paid-solid',
    sidebarText: 'text-status-paid-text',
  },
  due_today: {
    label: 'Vence hoje',
    badge: 'bg-status-due-today-bg text-status-due-today-text border-status-due-today-border',
    accentBorder: 'border-l-[3px] border-l-status-due-today-accent',
    amountText: 'text-status-due-today-text',
    sidebarHover: 'hover:bg-status-due-today-hover',
    sidebarAccent: 'text-status-due-today-accent',
    sidebarText: 'text-status-due-today-text',
  },
  overdue: {
    label: 'Atrasado',
    badge: 'bg-status-overdue-bg text-status-overdue-text border-status-overdue-border',
    accentBorder: 'border-l-[3px] border-l-status-overdue-accent',
    amountText: 'text-status-overdue-text',
    sidebarHover: 'hover:bg-status-overdue-hover',
    sidebarAccent: 'text-status-overdue-accent',
    sidebarText: 'text-status-overdue-text',
  },
  pending: {
    label: 'Pendente',
    badge: 'bg-status-pending-bg text-status-pending-text border-status-pending-border',
    accentBorder: '',
    amountText: 'text-text-primary',
    sidebarHover: '',
    sidebarAccent: 'text-text-secondary',
    sidebarText: 'text-text-primary',
  },
};
