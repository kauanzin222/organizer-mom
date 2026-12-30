import type { ColorToken } from '@shared/types';

export interface ColorTokenStyle {
  badge: string;
  dot: string;
  icon: string;
  sidebarHover: string;
  sidebarActiveBg: string;
  sidebarActiveBar: string;
  sidebarActiveText: string;
}

export const COLOR_TOKEN_STYLES: Record<ColorToken, ColorTokenStyle> = {
  emerald: {
    badge: 'bg-group-emerald-hover text-[#065F46] border-status-paid-border',
    dot: 'bg-group-emerald',
    icon: 'text-group-emerald',
    sidebarHover: 'hover:bg-group-emerald-hover',
    sidebarActiveBg: 'bg-[#E2F3EC]',
    sidebarActiveBar: 'bg-group-emerald',
    sidebarActiveText: 'text-[#065F46]',
  },
  blue: {
    badge: 'bg-group-blue-hover text-[#075985] border-[#BAE6FD]',
    dot: 'bg-group-blue',
    icon: 'text-group-blue',
    sidebarHover: 'hover:bg-group-blue-hover',
    sidebarActiveBg: 'bg-[#E0F2FE]',
    sidebarActiveBar: 'bg-group-blue',
    sidebarActiveText: 'text-[#075985]',
  },
  amber: {
    badge: 'bg-[#FEF9E7] text-[#854D0E] border-status-due-today-border',
    dot: 'bg-group-amber',
    icon: 'text-group-amber',
    sidebarHover: 'hover:bg-[#FEF9E7]',
    sidebarActiveBg: 'bg-[#FEF3C7]',
    sidebarActiveBar: 'bg-group-amber',
    sidebarActiveText: 'text-[#854D0E]',
  },
  rose: {
    badge: 'bg-[#FDF2F8] text-[#9D174D] border-[#FBCFE8]',
    dot: 'bg-group-rose',
    icon: 'text-group-rose',
    sidebarHover: 'hover:bg-[#FDF2F8]',
    sidebarActiveBg: 'bg-[#FCE7F3]',
    sidebarActiveBar: 'bg-group-rose',
    sidebarActiveText: 'text-[#9D174D]',
  },
  violet: {
    badge: 'bg-[#FDF4FF] text-[#701A75] border-[#F0ABFC]',
    dot: 'bg-group-violet',
    icon: 'text-group-violet',
    sidebarHover: 'hover:bg-[#FDF4FF]',
    sidebarActiveBg: 'bg-[#FAE8FF]',
    sidebarActiveBar: 'bg-group-violet',
    sidebarActiveText: 'text-[#701A75]',
  },
  slate: {
    badge: 'bg-bg-sidebar text-status-pending-text border-status-pending-border',
    dot: 'bg-group-slate',
    icon: 'text-group-slate',
    sidebarHover: 'hover:bg-bg-sidebar',
    sidebarActiveBg: 'bg-bg-subtle-hover',
    sidebarActiveBar: 'bg-group-slate',
    sidebarActiveText: 'text-status-pending-text',
  },
  cyan: {
    badge: 'bg-[#ECFEFF] text-[#155E75] border-[#A5F3FC]',
    dot: 'bg-group-cyan',
    icon: 'text-group-cyan',
    sidebarHover: 'hover:bg-[#ECFEFF]',
    sidebarActiveBg: 'bg-[#CFFAFE]',
    sidebarActiveBar: 'bg-group-cyan',
    sidebarActiveText: 'text-[#155E75]',
  },
  orange: {
    badge: 'bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]',
    dot: 'bg-group-orange',
    icon: 'text-group-orange',
    sidebarHover: 'hover:bg-[#FFF7ED]',
    sidebarActiveBg: 'bg-[#FFEDD5]',
    sidebarActiveBar: 'bg-group-orange',
    sidebarActiveText: 'text-[#9A3412]',
  },
};
