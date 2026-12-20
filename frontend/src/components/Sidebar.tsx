import {
  BarChart3,
  LayoutDashboard,
  Megaphone,
  Settings,
  TrendingUp,
} from 'lucide-react';
import type { NavItem, NavSectionId } from '../types';

interface SidebarProps {
  items: NavItem[];
  accountName: string;
}

function renderNavIcon(id: NavSectionId) {
  switch (id) {
    case 'overview':
      return <LayoutDashboard size={18} aria-hidden="true" />;
    case 'campaigns':
      return <Megaphone size={18} aria-hidden="true" />;
    case 'analytics':
      return <BarChart3 size={18} aria-hidden="true" />;
    case 'settings':
      return <Settings size={18} aria-hidden="true" />;
  }
}

export function Sidebar({ items, accountName }: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar-brand">
        <div className="sidebar-logo" aria-hidden="true">
          <TrendingUp size={20} />
        </div>
        <div>
          <div className="sidebar-app-name">AdMetrics</div>
          <div className="sidebar-app-tag">Campaign Analytics</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-section-label">Workspace</div>
        <ul className="sidebar-nav-list">
          {items.map((item) => (
            <li key={item.id}>
              <div
                className={
                  item.active
                    ? 'sidebar-nav-item sidebar-nav-item--active'
                    : 'sidebar-nav-item sidebar-nav-item--upcoming'
                }
                aria-current={item.active ? 'page' : undefined}
              >
                <span className="sidebar-nav-icon">
                  {renderNavIcon(item.id)}
                </span>
                <span className="sidebar-nav-label">{item.label}</span>
                {!item.active && (
                  <span className="sidebar-nav-soon">Phase 2</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-account-label">Sample Account</div>
        <div className="sidebar-account-name">{accountName}</div>
      </div>
    </aside>
  );
}
