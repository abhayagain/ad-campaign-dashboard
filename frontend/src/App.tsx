import { useEffect, useState } from 'react';
import './App.css';
import { CampaignManagementPage } from './components/CampaignManagementPage';
import { CampaignTable } from './components/CampaignTable';
import { Header } from './components/Header';
import { MetricCard } from './components/MetricCard';
import { NotificationToast } from './components/NotificationToast';
import { PerformanceChart } from './components/PerformanceChart';
import { Sidebar } from './components/Sidebar';
import {
  NAV_ITEMS,
  SAMPLE_ACCOUNT_INFO,
  SAMPLE_CAMPAIGNS,
  SAMPLE_DAILY_PERFORMANCE,
  SAMPLE_METRICS,
} from './data/mockData';
import type {
  ActivePage,
  Campaign,
  CampaignPayload,
  NotificationBanner,
} from './types';
import {
  createCampaignRecord,
  deleteCampaignRecord,
  toggleCampaignPauseResume,
  updateCampaignRecord,
} from './utils/campaignHelpers';

export function App() {
  const [activePage, setActivePage] = useState<ActivePage>('overview');
  const [campaigns, setCampaigns] = useState<Campaign[]>(SAMPLE_CAMPAIGNS);
  const [notification, setNotification] = useState<NotificationBanner | null>(
    null,
  );

  useEffect(() => {
    if (!notification) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setNotification(null);
    }, 4500);

    return () => window.clearTimeout(timerId);
  }, [notification]);

  function showNotification(
    text: string,
    tone: NotificationBanner['tone'] = 'success',
  ) {
    setNotification({
      id: `${Date.now()}`,
      text,
      tone,
    });
  }

  function handleCreateCampaign(payload: CampaignPayload) {
    const newCampaign = createCampaignRecord(payload);
    setCampaigns((prev) => [newCampaign, ...prev]);
    showNotification(
      `Created campaign "${newCampaign.name}" for this browser session.`,
    );
  }

  function handleUpdateCampaign(campaignId: string, payload: CampaignPayload) {
    setCampaigns((prev) => updateCampaignRecord(prev, campaignId, payload));
    showNotification(`Updated campaign "${payload.name}".`);
  }

  function handleToggleCampaignStatus(campaign: Campaign) {
    if (campaign.status === 'Completed') {
      return;
    }

    const nextStatus = campaign.status === 'Active' ? 'Paused' : 'Active';
    setCampaigns((prev) => toggleCampaignPauseResume(prev, campaign.id));
    showNotification(
      `Campaign "${campaign.name}" is now ${nextStatus}.`,
      'info',
    );
  }

  function handleDeleteCampaign(campaign: Campaign) {
    setCampaigns((prev) => deleteCampaignRecord(prev, campaign.id));
    showNotification(`Deleted campaign "${campaign.name}".`, 'info');
  }

  return (
    <div className="dashboard-shell">
      <Sidebar
        items={NAV_ITEMS}
        activePage={activePage}
        onSelectPage={setActivePage}
        accountName={SAMPLE_ACCOUNT_INFO.accountName}
      />

      <main className="dashboard-main">
        <NotificationToast
          notification={notification}
          onDismiss={() => setNotification(null)}
        />

        {activePage === 'overview' ? (
          <div className="dashboard-content">
            <Header accountInfo={SAMPLE_ACCOUNT_INFO} />

            <section
              className="metrics-grid"
              aria-label="Key advertising performance metrics"
            >
              {SAMPLE_METRICS.map((metric) => (
                <MetricCard key={metric.id} metric={metric} />
              ))}
            </section>

            <PerformanceChart data={SAMPLE_DAILY_PERFORMANCE} />

            <CampaignTable campaigns={campaigns} />
          </div>
        ) : (
          <CampaignManagementPage
            campaigns={campaigns}
            accountName={SAMPLE_ACCOUNT_INFO.accountName}
            onCreateCampaign={handleCreateCampaign}
            onUpdateCampaign={handleUpdateCampaign}
            onToggleStatus={handleToggleCampaignStatus}
            onDeleteCampaign={handleDeleteCampaign}
          />
        )}
      </main>
    </div>
  );
}

export default App;
