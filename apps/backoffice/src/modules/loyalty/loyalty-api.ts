import type { ApiClient } from '@digvation/business-api';

export type LoyaltyEarningBehavior = 'FIXED' | 'EXCLUDED';
/** Exactly one earning mode is authoritative per Sale; modes never stack. */
export type LoyaltyEarningMode = 'PER_ITEM' | 'TRANSACTION_TOTAL';
export type LoyaltyEarnWhileRedeemingPolicy = 'EARN_WHEN_REDEEMING' | 'NO_EARN_WHEN_REDEEMING';

export interface LoyaltyConfiguration {
  configured: boolean;
  earningMode: LoyaltyEarningMode;
  defaultEarningBehavior: LoyaltyEarningBehavior;
  defaultFixedPointsPerUnit: number;
  /** Kept while PER_ITEM is active; Runtime requires it while TRANSACTION_TOTAL is active. */
  transactionAmountPerStep: string | null;
  transactionPointsPerStep: number | null;
  earnWhileRedeemingPolicy: LoyaltyEarnWhileRedeemingPolicy;
  pointValue: string | null;
  currency: string;
  version: number;
}

export interface LoyaltyEarningRule {
  catalogItemId: string;
  behavior: LoyaltyEarningBehavior;
  fixedPointsPerUnit: number;
  version: number;
}

export interface UpdateLoyaltyConfigurationInput {
  expectedVersion: number;
  defaultEarningBehavior: LoyaltyEarningBehavior;
  defaultFixedPointsPerUnit: number;
  pointValue: string;
  earningMode?: LoyaltyEarningMode;
  transactionAmountPerStep?: string;
  transactionPointsPerStep?: number;
  earnWhileRedeemingPolicy?: LoyaltyEarnWhileRedeemingPolicy;
}

export interface UpdateLoyaltyEarningRuleInput {
  expectedVersion: number;
  behavior: LoyaltyEarningBehavior;
  fixedPointsPerUnit: number;
}

export interface LoyaltyResetSchedule {
  resetIntervalMonths: number | null;
  firstResetDate: string | null;
  /** `HH:mm` in the business timezone. */
  resetTime: string | null;
  nextResetDate: string | null;
  businessTimezone: string;
  resetEligible: boolean;
  /** False while Runtime refuses every schedule change and runs nothing. */
  changesAllowed: boolean;
  /** The signed-in user is the Owner, who alone may run an overdue reset. */
  ownerActionAllowed?: boolean;
  revision: number;
}

export interface LoyaltyResetPreview {
  timezone: string;
  pastDue: boolean;
  cutoffs: { cutoffDate: string; resetTime: string; cutoffAt: string }[];
  affectedMemberCount: number;
  totalExpiredPoints: string;
  remainingPoints: string;
  fingerprint: string;
  expiresAt: string;
}

export interface LoyaltyResetRun {
  id: string;
  cutoffDate: string;
  cutoffAt: string;
  timezone: string;
  status: 'PENDING' | 'RUNNING' | 'FAILED' | 'COMPLETED';
  trigger: 'SCHEDULED' | 'MANUAL';
  requestedTime: string;
  resolvedTime: string;
  /** Daylight saving moved the configured time for this occurrence. */
  timeAdjusted: boolean;
  requests: { requestedByName: string; requestedAt: string; recovery: boolean }[];
  completedAt: string | null;
  affectedMemberCount: number | null;
  totalExpiredPoints: string | null;
  members: {
    membershipId: string;
    memberNumber: string;
    displayName: string;
    expiredPoints: string;
  }[];
}

export interface LoyaltyResetScheduleChange {
  id: string;
  changeType: 'ACTIVATED' | 'SCHEDULE_CHANGED' | 'DEACTIVATED' | 'REACTIVATED';
  schedule: { intervalMonths: number; firstResetDate: string; resetTime: string } | null;
  previous: { intervalMonths: number; firstResetDate: string; resetTime: string } | null;
  actorName: string;
  changedAt: string;
}

export interface UpdateLoyaltyResetScheduleInput {
  expectedRevision: number;
  resetIntervalMonths: number | null;
  firstResetDate: string | null;
  resetTime?: string;
  confirmPastCutoff?: boolean;
  previewFingerprint?: string;
  previewExpiresAt?: string;
}

export class LoyaltyApi {
  public constructor(private readonly client: ApiClient) {}

  getConfiguration() {
    return this.client.get<LoyaltyConfiguration>('/api/v1/loyalty/configuration');
  }
  updateConfiguration(input: UpdateLoyaltyConfigurationInput) {
    return this.client.put<LoyaltyConfiguration>('/api/v1/loyalty/configuration', input);
  }
  getResetSchedule() {
    return this.client.get<LoyaltyResetSchedule>('/api/v1/loyalty/reset-schedule');
  }
  listResetScheduleHistory() {
    return this.client.get<LoyaltyResetScheduleChange[]>('/api/v1/loyalty/reset-schedule/history');
  }
  updateResetSchedule(input: UpdateLoyaltyResetScheduleInput) {
    return this.client.put<LoyaltyResetSchedule>('/api/v1/loyalty/reset-schedule', input);
  }
  previewReset(input: {
    resetIntervalMonths?: number;
    firstResetDate?: string;
    resetTime?: string;
  }) {
    return this.client.post<LoyaltyResetPreview>('/api/v1/loyalty/reset-schedule/preview', input);
  }
  runReset(input: {
    idempotencyKey: string;
    previewFingerprint: string;
    expiresAt: string;
    acknowledged: true;
  }) {
    return this.client.post<LoyaltyResetRun[]>('/api/v1/loyalty/reset-schedule/run', input);
  }
  listResetRuns() {
    return this.client.get<LoyaltyResetRun[]>('/api/v1/loyalty/reset-schedule/runs');
  }
  listEarningRules() {
    return this.client.get<LoyaltyEarningRule[]>('/api/v1/loyalty/earning-rules');
  }
  updateEarningRule(catalogItemId: string, input: UpdateLoyaltyEarningRuleInput) {
    return this.client.put<LoyaltyEarningRule>(
      `/api/v1/loyalty/earning-rules/${catalogItemId}`,
      input,
    );
  }
}
