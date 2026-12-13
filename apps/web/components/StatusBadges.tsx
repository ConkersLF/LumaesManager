import type {
  CommercialStatus,
  DeadlineStatus,
  EligibilityStatus,
  InstructionStatus,
  LabContactStatus,
  PaymentStatus,
  ProductionStatus,
} from '../lib/contracts';
import {
  getCommercialStatusMeta,
  getContactStatusMeta,
  getDeadlineBadgeMeta,
  getEligibilityStatusMeta,
  getInstructionStatusMeta,
  getPaymentStatusMeta,
  getProductionStatusMeta,
  type StatusMeta,
} from '../lib/format';

const TONE_CLASSES: Record<StatusMeta['tone'], string> = {
  success:
    'border-emerald-700/25 bg-[var(--tag-success-bg,#dff5e6)] text-[var(--tag-success-ink,#166534)]',
  warning:
    'border-amber-700/25 bg-[var(--tag-warning-bg,#fff0cf)] text-[var(--tag-warning-ink,#92520b)]',
  danger:
    'border-rose-700/25 bg-[var(--tag-danger-bg,#fce5e8)] text-[var(--tag-danger-ink,#a4262c)]',
  info:
    'border-sky-700/25 bg-[var(--tag-info-bg,#e0f2fe)] text-[var(--tag-info-ink,#155a83)]',
  neutral:
    'border-[var(--border-subtle)] bg-[var(--tag-neutral-bg,#edf0f1)] text-[var(--tag-neutral-ink,#475569)]',
};

const PILL_TONE_CLASSES: Record<StatusMeta['tone'], string> = {
  success:
    'bg-[var(--tag-success-bg,#dff5e6)] text-[var(--tag-success-ink,#166534)]',
  warning:
    'bg-[var(--tag-warning-bg,#fff0cf)] text-[var(--tag-warning-ink,#92520b)]',
  danger:
    'bg-[var(--tag-danger-bg,#fce5e8)] text-[var(--tag-danger-ink,#a4262c)]',
  info:
    'bg-[var(--tag-info-bg,#e0f2fe)] text-[var(--tag-info-ink,#155a83)]',
  neutral:
    'bg-[var(--tag-neutral-bg,#edf0f1)] text-[var(--tag-neutral-ink,#475569)]',
};

function BadgeIcon({ icon }: { icon: StatusMeta['icon'] }) {
  const props = {
    className: 'h-3.5 w-3.5 shrink-0',
    viewBox: '0 0 20 20',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    'aria-hidden': true as const,
  };
  switch (icon) {
    case 'check':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5 8 14l7.5-8" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="7" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6v4l2.5 1.5" />
        </svg>
      );
    case 'alert':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 3.5 17 16H3L10 3.5Z" />
          <path strokeLinecap="round" d="M10 8v4m0 2.5h.01" />
        </svg>
      );
    case 'slash':
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="7" />
          <path strokeLinecap="round" d="m5.5 14.5 9-9" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 10s3-5 7.5-5 7.5 5 7.5 5-3 5-7.5 5-7.5-5-7.5-5Z" />
          <circle cx="10" cy="10" r="2" />
        </svg>
      );
    case 'layers':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m10 3 7 4-7 4-7-4 7-4Zm-7 8 7 4 7-4" />
        </svg>
      );
    case 'message':
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 5h12v8H7l-3 3V5Z" />
        </svg>
      );
    case 'help':
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="7" />
          <path strokeLinecap="round" d="M8.5 8a1.6 1.6 0 0 1 3 .6c0 1.2-1.5 1.4-1.5 2.4m0 2.5h.01" />
        </svg>
      );
    case 'minus':
    default:
      return (
        <svg {...props}>
          <path strokeLinecap="round" d="M5 10h10" />
        </svg>
      );
  }
}

export function CompactTag({
  label,
  tone,
  showDot = false,
  wrap = false,
}: {
  label: string;
  tone: StatusMeta['tone'];
  showDot?: boolean;
  wrap?: boolean;
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium leading-tight ${
        wrap ? 'whitespace-normal break-words [overflow-wrap:anywhere]' : 'whitespace-nowrap'
      } ${PILL_TONE_CLASSES[tone]}`}
    >
      {showDot ? (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"
        />
      ) : null}
      <span>{label}</span>
    </span>
  );
}

export function SemanticBadge({
  meta,
  prefix,
}: {
  meta: StatusMeta;
  prefix?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-xs font-medium leading-tight ${TONE_CLASSES[meta.tone]}`}
    >
      <BadgeIcon icon={meta.icon} />
      <span>
        {prefix ? <span className="opacity-75">{prefix}: </span> : null}
        {meta.label}
      </span>
    </span>
  );
}

export function OrderAxisBadges({
  commercialStatus,
  paymentStatus,
  instructionStatus,
  productionStatus,
  compact = false,
}: {
  commercialStatus: CommercialStatus;
  paymentStatus: PaymentStatus;
  instructionStatus: InstructionStatus;
  productionStatus: ProductionStatus;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <SemanticBadge
        meta={getCommercialStatusMeta(commercialStatus)}
        prefix={compact ? undefined : 'Venta'}
      />
      <SemanticBadge
        meta={getPaymentStatusMeta(paymentStatus)}
        prefix={compact ? undefined : 'Pago'}
      />
      <SemanticBadge
        meta={getInstructionStatusMeta(instructionStatus)}
        prefix={compact ? undefined : 'Grabado'}
      />
      <SemanticBadge
        meta={getProductionStatusMeta(productionStatus)}
        prefix={compact ? undefined : 'Taller'}
      />
    </div>
  );
}

export function DeadlineBadge({
  deadlineStatus,
  deadlineAt,
}: {
  deadlineStatus: DeadlineStatus;
  deadlineAt: string | null;
}) {
  const meta = getDeadlineBadgeMeta(deadlineStatus, deadlineAt);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <SemanticBadge meta={meta} />
      {meta.formattedDate ? (
        <span className="text-xs text-[var(--text-secondary)]">
          {meta.formattedDate}
        </span>
      ) : null}
    </span>
  );
}

export function EligibilityBadge({ status }: { status: EligibilityStatus }) {
  return <SemanticBadge meta={getEligibilityStatusMeta(status)} />;
}

export function ContactStatusBadge({
  status,
  note,
  prefix = 'Contacto',
}: {
  status?: LabContactStatus;
  note?: string;
  prefix?: string;
}) {
  const meta = getContactStatusMeta(status, note);
  if (!meta) return null;
  return <SemanticBadge meta={meta} prefix={prefix} />;
}
