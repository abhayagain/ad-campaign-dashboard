import type { AnalyticsResponse } from '../types';

const FORMULA_INJECTION_PREFIX = /^[ \t]*[=+\-@\t\r]/;

export function sanitizeCsvCell(
  value: string | number | null | undefined,
): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = FORMULA_INJECTION_PREFIX.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildAnalyticsCsv(report: AnalyticsResponse): string {
  const headers = [
    'Campaign Name',
    'Platform',
    'Objective',
    'Status',
    'Budget (USD)',
    'Impressions',
    'Clicks',
    'CTR (%)',
    'CPC (USD)',
    'Spend (USD)',
    'Conversions',
    'CVR (%)',
    'CPA (USD)',
    'Revenue (USD)',
    'ROAS (x)',
  ];

  const rows: string[][] = [headers];

  for (const row of report.perCampaign) {
    rows.push([
      row.name,
      row.platform,
      row.objective,
      row.status,
      row.budget.toFixed(2),
      String(row.impressions),
      String(row.clicks),
      row.ctr.toFixed(2),
      row.cpc.toFixed(2),
      row.spend.toFixed(2),
      String(row.conversions),
      row.conversionRate.toFixed(2),
      row.cpa.toFixed(2),
      row.revenue.toFixed(2),
      row.roas.toFixed(2),
    ]);
  }

  rows.push([
    'TOTALS',
    report.filters.platform ?? 'All',
    'All',
    report.filters.status ?? 'All',
    report.totals.budget.toFixed(2),
    String(report.totals.impressions),
    String(report.totals.clicks),
    report.totals.ctr.toFixed(2),
    report.totals.cpc.toFixed(2),
    report.totals.spend.toFixed(2),
    String(report.totals.conversions),
    report.totals.conversionRate.toFixed(2),
    report.totals.cpa.toFixed(2),
    report.totals.revenue.toFixed(2),
    report.totals.roas.toFixed(2),
  ]);

  return rows
    .map((cells) => cells.map((cell) => sanitizeCsvCell(cell)).join(','))
    .join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
