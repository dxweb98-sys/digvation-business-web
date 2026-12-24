export type DashboardReportType =
  | 'business-performance'
  | 'transactions'
  | 'catalog-performance'
  | 'employee-performance'
  | 'expenses';

export type DashboardRow = Record<string, string | number | null>;

export interface DashboardAnalyticsPoint {
  label: string;
  value: string;
  count?: number;
}

export interface DashboardDataset {
  summary: DashboardRow;
  analytics: {
    trend: DashboardAnalyticsPoint[];
    breakdown: DashboardAnalyticsPoint[];
    breakdowns?: Record<string, DashboardAnalyticsPoint[]>;
    ranking: DashboardAnalyticsPoint[];
  };
  items: DashboardRow[];
  total: number;
}

export interface DashboardLocationOption {
  id: string;
  code: string;
  name?: string;
  displayName?: string;
}

export interface DashboardOperationalAccess {
  organizationWide: boolean;
  resolution: 'DENIED' | 'AUTO_RESOLVED' | 'SELECTION_REQUIRED';
  selectedLocationId: string | null;
  mainLocationId: string | null;
  locations: DashboardLocationOption[];
}

export interface DashboardFilterState {
  from: string;
  to: string;
  locationId: string;
  status?: 'APPROVED';
}

export type RevenueTrendGranularity = 'day' | 'week' | 'month';
export type RevenueTrendCompare = 'none' | 'previous_period' | 'previous_year';

export interface RevenueTrend {
  granularity: RevenueTrendGranularity;
  compare: RevenueTrendCompare;
  period: { dateFrom: string; dateTo: string };
  comparisonPeriod: { dateFrom: string; dateTo: string } | null;
  points: Array<{ start: string; end: string; current: string; previous: string | null }>;
  totals: {
    current: string;
    previous: string | null;
    difference: string | null;
    percentage: number | null;
  };
  currency: string;
}
