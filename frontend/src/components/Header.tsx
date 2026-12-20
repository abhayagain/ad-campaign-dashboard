import { Building2, Calendar } from 'lucide-react';
import type { DashboardAccountInfo } from '../types';

interface HeaderProps {
  accountInfo: DashboardAccountInfo;
}

export function Header({ accountInfo }: HeaderProps) {
  return (
    <header className="dashboard-header">
      <div className="header-title-group">
        <div className="header-kicker-row">
          <span className="sample-pill">Sample Data Preview</span>
        </div>
        <h1 className="header-title">Campaign Overview</h1>
        <p className="header-subtitle">
          Monitor and understand your advertising performance.
        </p>
      </div>

      <div className="header-meta-group" aria-label="Account and date range">
        <div className="header-meta-chip">
          <Calendar size={15} className="header-meta-icon" aria-hidden="true" />
          <span className="header-meta-label">Period:</span>
          <span className="header-meta-value">
            {accountInfo.dateRangeLabel}
          </span>
        </div>
        <div className="header-meta-chip">
          <Building2 size={15} className="header-meta-icon" aria-hidden="true" />
          <span className="header-meta-label">Account:</span>
          <span className="header-meta-value">{accountInfo.accountName}</span>
        </div>
      </div>
    </header>
  );
}
