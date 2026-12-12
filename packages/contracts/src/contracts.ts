export type CommercialStatus = 'pending' | 'paid' | 'cancelled';
export type PaymentStatus = 'pending' | 'confirmed' | 'unpaid' | 'unknown';
export type InstructionStatus =
  | 'not_required'
  | 'awaiting_request'
  | 'awaiting_reply'
  | 'needs_review'
  | 'incomplete'
  | 'confirmed';
export type ProductionStatus =
  | 'not_applicable'
  | 'pending_release'
  | 'in_engraving'
  | 'ready';
export type DeadlineStatus = 'unknown' | 'on_time' | 'near_deadline' | 'overdue';
export type EligibilityStatus = 'allowed' | 'restricted' | 'unknown';

export type OrderQueueFilter =
  | 'all'
  | 'today'
  | 'awaiting_reply'
  | 'needs_review'
  | 'incomplete'
  | 'near_deadline'
  | 'overdue'
  | 'exceptions';

export interface LabDashboardSummary {
  referenceClock: string;
  timezone: 'America/Mexico_City';
  nearDeadlineThresholdMinutes: number;
  generatedAt: string;
  counts: {
    all: number;
    today: number;
    awaitingReply: number;
    needsReview: number;
    incomplete: number;
    nearDeadline: number;
    overdue: number;
    exceptions: number;
  };
}

export interface LabOrderLinePreview {
  sku: string;
  productName: string;
  variation: string;
  quantity: number;
  personalized: boolean;
}

export interface LabOrderSummary {
  id: string;
  externalRef: string;
  packRef: string | null;
  account: {
    channel: string;
    sellerRef: string;
  };
  soldAt: string | null;
  total: string;
  currency: 'MXN';
  commercialStatus: CommercialStatus;
  paymentStatus: PaymentStatus;
  instructionStatus: InstructionStatus;
  productionStatus: ProductionStatus;
  hasUncertainSend: boolean;
  shipping: {
    status: string | null;
    deadlineAt: string | null;
    deadlineStatus: DeadlineStatus;
    deadlineSource: string | null;
  };
  units: {
    total: number;
    personalized: number;
    standard: number;
    pendingAssignment: number;
  };
  linePreviews: LabOrderLinePreview[];
  linePreviewsTruncated: boolean;
  totalLineCount: number;
  generatedAt: string;
  isSimulated: true;
}

export interface LabOrdersPage {
  items: LabOrderSummary[];
  nextCursor: string | null;
  generatedAt: string;
}

export interface LabOrderLineDetail {
  id: string;
  lineRef: string;
  listingExternalRef: string;
  sku: string;
  productName: string;
  variation: string;
  quantity: number;
  unitPrice: string;
  currency: 'MXN';
  personalized: boolean;
  pendingAssignmentUnits: number;
}

export interface LabConversationMessage {
  id: string;
  externalMessageRef: string | null;
  sender: 'buyer' | 'seller' | 'system';
  bodyText: string | null;
  sentAt: string;
  deliveryResult: 'accepted' | 'rejected' | 'uncertain' | null;
  attachments: Array<{
    id: string;
    filename: string | null;
    mimeType: string;
    guidePath?: string;
  }>;
}

export interface LabOrderDetail extends LabOrderSummary {
  instructionNote?: string;
  contactNote?: string;
  contactStatus?: 'accepted'|'standard'|'unpaid'|'restricted'|'uncertain'|'rejected'|'prior'|'review'|'guide_missing';
  buyer: {
    alias: string | null;
  } | null;
  relatedPackOrders: Array<{
    id: string;
    externalRef: string;
    commercialStatus: CommercialStatus;
  }>;
  lines: LabOrderLineDetail[];
  linesTruncated: boolean;
  conversation: {
    id: string;
    externalThreadRef: string;
    eligibility: {
      status: EligibilityStatus;
      reasonLabel: string;
      reasonCode: string | null;
      checkedAt: string | null;
    };
    uncertainSend: {
      id: string;
      attemptedAt: string;
      reasonLabel: string;
      blocksAutomaticRetry: true;
    } | null;
    messages: LabConversationMessage[];
    messagesTruncated: boolean;
    totalMessageCount: number;
  } | null;
}

export interface LabScenarioCatalogItem {
  id: string;
  name: string;
  category: string;
  summary: string;
}

export interface LabTimelineStep {
  id: string;
  at: string;
  stage: 'event' | 'receipt' | 'order' | 'eligibility' | 'message' | 'reply' | 'error';
  title: string;
  detail: string;
  status: 'ok' | 'warning' | 'uncertain' | 'error';
}

export interface LabScenarioRun {
  orderId?: string;
  runId: string;
  scenarioId: string;
  scenarioName: string;
  category: string;
  createdAt: string;
  source: 'api' | 'local-preview';
  timeline: LabTimelineStep[];
}

export type LabDataSource = 'api' | 'demo-projection';

export interface LabEnvelope<T> {
  data: T;
  source: LabDataSource;
  requestId: string | null;
}

export interface LabFetchError {
  message: string;
  statusCode: number;
  requestId: string | null;
  lastUpdatedAt: string | null;
}
