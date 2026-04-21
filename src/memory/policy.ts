import { SignalType } from './signals';

export enum SignalAction {
  CURATE = 'curate',
  REJECT = 'reject',
  DIARY = 'diary',
  LOG = 'log',
}

export interface PolicyRule {
  type: SignalType;
  sources: string[];
  defaultAction: SignalAction;
  noveltyThreshold: number;
  confidenceThreshold: number;
  retentionDays: number;
}

export const SIGNAL_POLICY_MATRIX: Record<SignalType, PolicyRule> = {
  [SignalType.ERROR_PATTERN]: {
    type: SignalType.ERROR_PATTERN,
    sources: ['test_runner', 'status'],
    defaultAction: SignalAction.CURATE,
    noveltyThreshold: 0.6,
    confidenceThreshold: 0.7,
    retentionDays: 30, // Insufficient evidence / pattern search
  },
  [SignalType.DECISION_CANDIDATE]: {
    type: SignalType.DECISION_CANDIDATE,
    sources: ['save-plan', 'search', 'reviewer'],
    defaultAction: SignalAction.CURATE,
    noveltyThreshold: 0.3,
    confidenceThreshold: 0.8,
    retentionDays: 14, // Duplicates or outdated decisions
  },
  [SignalType.ARCHITECTURE_FACT]: {
    type: SignalType.ARCHITECTURE_FACT,
    sources: ['repo_map'],
    defaultAction: SignalAction.CURATE,
    noveltyThreshold: 0.8,
    confidenceThreshold: 0.9,
    retentionDays: 7, // High turnover/noise if not significant
  },
  [SignalType.INCIDENT_PATTERN]: {
    type: SignalType.INCIDENT_PATTERN,
    sources: ['test_runner', 'status', 'ops'],
    defaultAction: SignalAction.CURATE,
    noveltyThreshold: 0.5,
    confidenceThreshold: 0.6,
    retentionDays: 30,
  },
  [SignalType.TEST_GUIDANCE]: {
    type: SignalType.TEST_GUIDANCE,
    sources: ['test_runner'],
    defaultAction: SignalAction.DIARY,
    noveltyThreshold: 0.1,
    confidenceThreshold: 0.5,
    retentionDays: 7,
  },
  [SignalType.REVIEW_GUIDANCE]: {
    type: SignalType.REVIEW_GUIDANCE,
    sources: ['reviewer'],
    defaultAction: SignalAction.DIARY,
    noveltyThreshold: 0.1,
    confidenceThreshold: 0.5,
    retentionDays: 7,
  },
  [SignalType.REGRESSION_PATTERN]: {
    type: SignalType.REGRESSION_PATTERN,
    sources: ['test_runner', 'status'],
    defaultAction: SignalAction.CURATE,
    noveltyThreshold: 0.4,
    confidenceThreshold: 0.7,
    retentionDays: 30,
  },
};
