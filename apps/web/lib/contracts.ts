export type * from '@lumaes/contracts/dist/contracts';
import type { InstructionStatus, OrderQueueFilter } from '@lumaes/contracts/dist/contracts';

export interface LabListingRule {
  id: string;
  sku: string;
  name: string;
  variants: Record<string, boolean>;
  guide?: string | null;
  template?: string;
  fonts?: string[];
}

export type LabContactStatus =
  | 'accepted'
  | 'standard'
  | 'unpaid'
  | 'restricted'
  | 'uncertain'
  | 'rejected'
  | 'prior'
  | 'review'
  | 'guide_missing';

export type OrdersViewQueue = OrderQueueFilter | 'urgent';

export type DispatchFilter =
  | 'all'
  | 'urgent'
  | 'overdue'
  | 'near_deadline'
  | 'on_time'
  | 'unknown';

export type PersonalizationFilter =
  | 'all'
  | 'true'
  | 'false'
  | 'awaiting_request'
  | 'confirmed'
  | 'not_required';

export type OptionalInstructionFilter = '' | InstructionStatus;
