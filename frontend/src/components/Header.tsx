import { Building2, Calendar } from 'lucide-react';
import type { ReactNode } from 'react';

interface HeaderProps {
  title: string;
  subtitle: string;
  badgeLabel: string;
  dateRangeLabel?: string;
  accountName: string;
  actions?: ReactNode;
}

export function Header({
  title,
  subtitle,
  badgeLabel,
  dateRangeLabel,
  accountName,
  actions,
}: HeaderProps) {
  return (
    <header className="dashboard-header">
      <div className="header-title-group">
        <div className="header-kicker-row">
          <span className="sample-pill">{badgeLabel}</span>
        </div>
        <h1 className="header-title">{title}</h1>
        <p className="header-subtitle">{subtitle}</p>
      </div>

      <div className="header-actions-group" aria-label="Workspace context">
        {dateRangeLabel && (
          <div className="header-meta-chip">
            <Calendar
              size={15}
              className="header-meta-icon"
              aria-hidden="true"
            />
            <span className="header-meta-label">Period:</span>
            <span className="header-meta-value">{dateRangeLabel}</span>
          </div>
        )}
        <div className="header-meta-chip">
          <Building2
            size={15}
            className="header-meta-icon"
            aria-hidden="true"
          />
          <span className="header-meta-label">Account:</span>
          <span className="header-meta-value">{accountName}</span>
        </div>
        {actions}
      </div>
    </header>
  );
}
