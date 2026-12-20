import {
  BarChart3,
  LayoutDashboard,
  Megaphone,
  Settings,
  TrendingUp,
} from 'lucide-react';
import type { ActivePage, NavItem, NavSectionId } from '../types';

interface SidebarProps {
  items: NavItem[];
  activePage: ActivePage;
  onSelectPage: (page: ActivePage) => void;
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

export function Sidebar({
  items,
  activePage,
  onSelectPage,
  accountName,
}: SidebarProps) {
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
          {items.map((item) => {
            if (
              item.available &&
              (item.id === 'overview' || item.id === 'campaigns')
            ) {
              const targetPage: ActivePage = item.id;
              const isActive = activePage === targetPage;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={
                      isActive
                        ? 'sidebar-nav-item sidebar-nav-button sidebar-nav-item--active'
                        : 'sidebar-nav-item sidebar-nav-button'
                    }
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => onSelectPage(targetPage)}
                  >
                    <span className="sidebar-nav-icon">
                      {renderNavIcon(item.id)}
                    </span>
                    <span className="sidebar-nav-label">{item.label}</span>
                  </button>
                </li>
              );
            }

            return (
              <li key={item.id}>
                <div className="sidebar-nav-item sidebar-nav-item--upcoming">
                  <span className="sidebar-nav-icon">
                    {renderNavIcon(item.id)}
                  </span>
                  <span className="sidebar-nav-label">{item.label}</span>
                  <span className="sidebar-nav-soon">Upcoming</span>
                </div>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-account-label">Sample Account</div>
        <div className="sidebar-account-name">{accountName}</div>
      </div>
    </aside>
  );
}
