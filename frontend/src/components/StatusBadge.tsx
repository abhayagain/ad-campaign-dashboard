import type { CampaignStatus } from '../types';

interface StatusBadgeProps {
  status: CampaignStatus;
}

const STATUS_CLASS_MAP: Record<CampaignStatus, string> = {
  Active: 'status-badge status-badge--active',
  Paused: 'status-badge status-badge--paused',
  Completed: 'status-badge status-badge--completed',
  Archived: 'status-badge status-badge--archived',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={STATUS_CLASS_MAP[status]}>
      <span className="status-dot" aria-hidden="true" />
      {status}
    </span>
  );
}
