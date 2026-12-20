import './App.css';
import { CampaignTable } from './components/CampaignTable';
import { Header } from './components/Header';
import { MetricCard } from './components/MetricCard';
import { PerformanceChart } from './components/PerformanceChart';
import { Sidebar } from './components/Sidebar';
import {
  NAV_ITEMS,
  SAMPLE_ACCOUNT_INFO,
  SAMPLE_CAMPAIGNS,
  SAMPLE_DAILY_PERFORMANCE,
  SAMPLE_METRICS,
} from './data/mockData';

export function App() {
  return (
    <div className="dashboard-shell">
      <Sidebar
        items={NAV_ITEMS}
        accountName={SAMPLE_ACCOUNT_INFO.accountName}
      />

      <main className="dashboard-main">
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

          <CampaignTable campaigns={SAMPLE_CAMPAIGNS} />
        </div>
      </main>
    </div>
  );
}

export default App;
