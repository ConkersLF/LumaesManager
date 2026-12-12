import type {
  LabDashboardSummary,
  LabOrderDetail,
  LabOrderSummary,
  LabOrdersPage,
  LabScenarioCatalogItem,
  LabScenarioRun,
  LabTimelineStep,
  OrderQueueFilter,
} from './contracts';

export const DEMO_REFERENCE_CLOCK = '2026-11-28T12:00:00.000Z';
export const DEMO_TIMEZONE = 'America/Mexico_City' as const;
export const DEMO_NEAR_DEADLINE_THRESHOLD_MINUTES = 120;

const MEXICO_DAY_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: DEMO_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function mexicoCalendarDay(isoUtc: string): string {
  return MEXICO_DAY_FORMATTER.format(new Date(isoUtc));
}

/**
 * Conjunto fijo y reproducible de demostración para la bandeja de F4.
 * Mantiene coherencia con infrastructure/mock-mercadolibre/products.json y catalog.json.
 */
export const DEMO_ORDERS: readonly LabOrderDetail[] = [
  {
    id: 'demo-order-ship-overdue',
    externalRef: 'sim-order',
    packRef: null,
    account: { channel: 'fixture', sellerRef: 'DEMO' },
    buyer: { alias: 'Comprador con despacho vencido' },
    soldAt: '2026-11-27T18:15:00.000Z',
    total: '39.90',
    currency: 'MXN',
    commercialStatus: 'paid',
    paymentStatus: 'confirmed',
    instructionStatus: 'awaiting_reply',
    productionStatus: 'pending_release',
    hasUncertainSend: false,
    shipping: {
      status: 'overdue',
      deadlineAt: '2026-11-28T11:00:00.000Z',
      deadlineStatus: 'overdue',
      deadlineSource: 'simulator-fixture',
    },
    units: {
      total: 1,
      personalized: 1,
      standard: 0,
      pendingAssignment: 1,
    },
    linePreviews: [
      {
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 1,
        personalized: true,
      },
    ],
    linePreviewsTruncated: false,
    totalLineCount: 1,
    relatedPackOrders: [],
    lines: [
      {
        id: 'demo-order-ship-overdue-line-1',
        lineRef: '1',
        listingExternalRef: 'sim-listing-1',
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 1,
        unitPrice: '39.90',
        currency: 'MXN',
        personalized: true,
        pendingAssignmentUnits: 1,
      },
    ],
    linesTruncated: false,
    conversation: {
      id: 'demo-thread-ship-overdue',
      externalThreadRef: 'sim-thread',
      eligibility: {
        status: 'allowed',
        reasonLabel: 'Contacto permitido para solicitar instrucciones',
        reasonCode: 'fixture-allowed',
        checkedAt: DEMO_REFERENCE_CLOCK,
      },
      uncertainSend: null,
      messages: [
        {
          id: 'demo-msg-overdue-1',
          externalMessageRef: null,
          sender: 'seller',
          bodyText: 'Confirma los nombres de prueba para el grabado.',
          sentAt: '2026-11-28T10:00:00.000Z',
          deliveryResult: 'accepted',
          attachments: [],
        },
      ],
      messagesTruncated: false,
      totalMessageCount: 1,
    },
    generatedAt: DEMO_REFERENCE_CLOCK,
    isSimulated: true,
  },
  {
    id: 'demo-order-ship-near',
    externalRef: 'sim-order',
    packRef: null,
    account: { channel: 'fixture', sellerRef: 'DEMO' },
    buyer: { alias: 'Comprador de entrega próxima' },
    soldAt: '2026-11-28T10:30:00.000Z',
    total: '79.80',
    currency: 'MXN',
    commercialStatus: 'paid',
    paymentStatus: 'confirmed',
    instructionStatus: 'needs_review',
    productionStatus: 'pending_release',
    hasUncertainSend: false,
    shipping: {
      status: 'near',
      deadlineAt: '2026-11-28T13:00:00.000Z',
      deadlineStatus: 'near_deadline',
      deadlineSource: 'simulator-fixture',
    },
    units: {
      total: 2,
      personalized: 2,
      standard: 0,
      pendingAssignment: 2,
    },
    linePreviews: [
      {
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        personalized: true,
      },
    ],
    linePreviewsTruncated: false,
    totalLineCount: 1,
    relatedPackOrders: [],
    lines: [
      {
        id: 'demo-order-ship-near-line-1',
        lineRef: '1',
        listingExternalRef: 'sim-listing-1',
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        unitPrice: '39.90',
        currency: 'MXN',
        personalized: true,
        pendingAssignmentUnits: 2,
      },
    ],
    linesTruncated: false,
    conversation: {
      id: 'demo-thread-ship-near',
      externalThreadRef: 'sim-thread',
      eligibility: {
        status: 'allowed',
        reasonLabel: 'Contacto permitido para solicitar instrucciones',
        reasonCode: 'fixture-allowed',
        checkedAt: DEMO_REFERENCE_CLOCK,
      },
      uncertainSend: null,
      messages: [
        {
          id: 'demo-msg-ship-near-1',
          externalMessageRef: null,
          sender: 'seller',
          bodyText: 'Confirma los nombres de prueba para el grabado.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: 'accepted',
          attachments: [],
        },
        {
          id: 'demo-msg-ship-near-2',
          externalMessageRef: 'sim-reply-0',
          sender: 'buyer',
          bodyText: 'Alba y Bruno, uno por lapicero, fuente Sol.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: null,
          attachments: [],
        },
      ],
      messagesTruncated: false,
      totalMessageCount: 2,
    },
    generatedAt: DEMO_REFERENCE_CLOCK,
    isSimulated: true,
  },
  {
    id: 'demo-order-g',
    externalRef: 'sim-order',
    packRef: null,
    account: { channel: 'fixture', sellerRef: 'DEMO' },
    buyer: null,
    soldAt: null,
    total: '79.80',
    currency: 'MXN',
    commercialStatus: 'paid',
    paymentStatus: 'confirmed',
    instructionStatus: 'incomplete',
    productionStatus: 'pending_release',
    hasUncertainSend: false,
    shipping: {
      status: null,
      deadlineAt: null,
      deadlineStatus: 'unknown',
      deadlineSource: null,
    },
    units: {
      total: 2,
      personalized: 2,
      standard: 0,
      pendingAssignment: 2,
    },
    linePreviews: [
      {
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        personalized: true,
      },
    ],
    linePreviewsTruncated: false,
    totalLineCount: 1,
    relatedPackOrders: [],
    lines: [
      {
        id: 'demo-order-g-line-1',
        lineRef: '1',
        listingExternalRef: 'sim-listing-1',
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        unitPrice: '39.90',
        currency: 'MXN',
        personalized: true,
        pendingAssignmentUnits: 2,
      },
    ],
    linesTruncated: false,
    conversation: {
      id: 'demo-thread-g',
      externalThreadRef: 'sim-thread',
      eligibility: {
        status: 'allowed',
        reasonLabel: 'Contacto permitido para solicitar instrucciones',
        reasonCode: 'fixture-allowed',
        checkedAt: DEMO_REFERENCE_CLOCK,
      },
      uncertainSend: null,
      messages: [
        {
          id: 'demo-msg-g-1',
          externalMessageRef: null,
          sender: 'seller',
          bodyText: 'Confirma los nombres de prueba para el grabado.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: 'accepted',
          attachments: [],
        },
        {
          id: 'demo-msg-g-2',
          externalMessageRef: 'sim-reply-0',
          sender: 'buyer',
          bodyText: 'Solo tengo el primer nombre: Alba.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: null,
          attachments: [],
        },
      ],
      messagesTruncated: false,
      totalMessageCount: 2,
    },
    generatedAt: DEMO_REFERENCE_CLOCK,
    isSimulated: true,
  },
  {
    id: 'demo-order-b',
    externalRef: 'sim-order',
    packRef: null,
    account: { channel: 'fixture', sellerRef: 'DEMO' },
    buyer: null,
    soldAt: null,
    total: '79.80',
    currency: 'MXN',
    commercialStatus: 'paid',
    paymentStatus: 'confirmed',
    instructionStatus: 'needs_review',
    productionStatus: 'pending_release',
    hasUncertainSend: false,
    shipping: {
      status: null,
      deadlineAt: null,
      deadlineStatus: 'unknown',
      deadlineSource: null,
    },
    units: {
      total: 2,
      personalized: 2,
      standard: 0,
      pendingAssignment: 2,
    },
    linePreviews: [
      {
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        personalized: true,
      },
    ],
    linePreviewsTruncated: false,
    totalLineCount: 1,
    relatedPackOrders: [],
    lines: [
      {
        id: 'demo-order-b-line-1',
        lineRef: '1',
        listingExternalRef: 'sim-listing-1',
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        unitPrice: '39.90',
        currency: 'MXN',
        personalized: true,
        pendingAssignmentUnits: 2,
      },
    ],
    linesTruncated: false,
    conversation: {
      id: 'demo-thread-b',
      externalThreadRef: 'sim-thread',
      eligibility: {
        status: 'allowed',
        reasonLabel: 'Contacto permitido para solicitar instrucciones',
        reasonCode: 'fixture-allowed',
        checkedAt: DEMO_REFERENCE_CLOCK,
      },
      uncertainSend: null,
      messages: [
        {
          id: 'demo-msg-b-1',
          externalMessageRef: null,
          sender: 'seller',
          bodyText: 'Confirma los nombres de prueba para el grabado.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: 'accepted',
          attachments: [],
        },
        {
          id: 'demo-msg-b-2',
          externalMessageRef: 'sim-reply-0',
          sender: 'buyer',
          bodyText: 'Alba y Bruno, uno por lapicero, fuente Sol.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: null,
          attachments: [],
        },
      ],
      messagesTruncated: false,
      totalMessageCount: 2,
    },
    generatedAt: DEMO_REFERENCE_CLOCK,
    isSimulated: true,
  },
  {
    id: 'demo-order-f',
    externalRef: 'sim-order',
    packRef: null,
    account: { channel: 'fixture', sellerRef: 'DEMO' },
    buyer: { alias: 'Comprador pedido mixto' },
    soldAt: '2026-11-28T09:15:00.000Z',
    total: '217.20',
    currency: 'MXN',
    commercialStatus: 'paid',
    paymentStatus: 'confirmed',
    instructionStatus: 'needs_review',
    productionStatus: 'pending_release',
    hasUncertainSend: false,
    shipping: {
      status: 'pending',
      deadlineAt: '2026-11-29T18:00:00.000Z',
      deadlineStatus: 'on_time',
      deadlineSource: 'simulator-fixture',
    },
    units: {
      total: 6,
      personalized: 3,
      standard: 3,
      pendingAssignment: 3,
    },
    linePreviews: [
      {
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        personalized: true,
      },
      {
        sku: 'SIM-4',
        productName: 'Posavasos de bambú',
        variation: 'natural',
        quantity: 3,
        personalized: false,
      },
      {
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'oscuro',
        quantity: 1,
        personalized: true,
      },
    ],
    linePreviewsTruncated: false,
    totalLineCount: 3,
    relatedPackOrders: [],
    lines: [
      {
        id: 'demo-order-f-line-1',
        lineRef: '1',
        listingExternalRef: 'sim-listing-1',
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        unitPrice: '39.90',
        currency: 'MXN',
        personalized: true,
        pendingAssignmentUnits: 2,
      },
      {
        id: 'demo-order-f-line-2',
        lineRef: '2',
        listingExternalRef: 'sim-listing-4',
        sku: 'SIM-4',
        productName: 'Posavasos de bambú',
        variation: 'natural',
        quantity: 3,
        unitPrice: '32.50',
        currency: 'MXN',
        personalized: false,
        pendingAssignmentUnits: 0,
      },
      {
        id: 'demo-order-f-line-3',
        lineRef: '3',
        listingExternalRef: 'sim-listing-1',
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'oscuro',
        quantity: 1,
        unitPrice: '39.90',
        currency: 'MXN',
        personalized: true,
        pendingAssignmentUnits: 1,
      },
    ],
    linesTruncated: false,
    conversation: {
      id: 'demo-thread-f',
      externalThreadRef: 'sim-thread',
      eligibility: {
        status: 'allowed',
        reasonLabel: 'Contacto permitido para solicitar instrucciones',
        reasonCode: 'fixture-allowed',
        checkedAt: DEMO_REFERENCE_CLOCK,
      },
      uncertainSend: null,
      messages: [
        {
          id: 'demo-msg-f-1',
          externalMessageRef: null,
          sender: 'seller',
          bodyText: 'Confirma los nombres de prueba para el grabado.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: 'accepted',
          attachments: [],
        },
        {
          id: 'demo-msg-f-2',
          externalMessageRef: 'sim-reply-0',
          sender: 'buyer',
          bodyText: 'Dos naturales Alba y Bruno; oscuro Cira.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: null,
          attachments: [],
        },
      ],
      messagesTruncated: false,
      totalMessageCount: 2,
    },
    generatedAt: DEMO_REFERENCE_CLOCK,
    isSimulated: true,
  },
  {
    id: 'demo-order-uncertain',
    externalRef: 'sim-order',
    packRef: null,
    account: { channel: 'fixture', sellerRef: 'DEMO' },
    buyer: null,
    soldAt: null,
    total: '79.80',
    currency: 'MXN',
    commercialStatus: 'paid',
    paymentStatus: 'confirmed',
    instructionStatus: 'awaiting_reply',
    productionStatus: 'pending_release',
    hasUncertainSend: true,
    shipping: {
      status: null,
      deadlineAt: null,
      deadlineStatus: 'unknown',
      deadlineSource: null,
    },
    units: {
      total: 2,
      personalized: 2,
      standard: 0,
      pendingAssignment: 2,
    },
    linePreviews: [
      {
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        personalized: true,
      },
    ],
    linePreviewsTruncated: false,
    totalLineCount: 1,
    relatedPackOrders: [],
    lines: [
      {
        id: 'demo-order-uncertain-line-1',
        lineRef: '1',
        listingExternalRef: 'sim-listing-1',
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        unitPrice: '39.90',
        currency: 'MXN',
        personalized: true,
        pendingAssignmentUnits: 2,
      },
    ],
    linesTruncated: false,
    conversation: {
      id: 'demo-thread-uncertain',
      externalThreadRef: 'sim-thread',
      eligibility: {
        status: 'unknown',
        reasonLabel: 'Resultado de envío previo pendiente de conciliación',
        reasonCode: 'accepted-lost',
        checkedAt: DEMO_REFERENCE_CLOCK,
      },
      uncertainSend: {
        id: 'demo-uncertain-1',
        attemptedAt: DEMO_REFERENCE_CLOCK,
        reasonLabel:
          'Se perdió la respuesta HTTP tras enviar la solicitud (accepted-lost). Bloquea reintentos automáticos; las tareas del taller no se bloquean por sí solas.',
        blocksAutomaticRetry: true,
      },
      messages: [
        {
          id: 'demo-msg-uncertain-1',
          externalMessageRef: null,
          sender: 'seller',
          bodyText: 'Confirma los nombres de prueba para el grabado.',
          sentAt: DEMO_REFERENCE_CLOCK,
          deliveryResult: 'uncertain',
          attachments: [],
        },
      ],
      messagesTruncated: false,
      totalMessageCount: 1,
    },
    generatedAt: DEMO_REFERENCE_CLOCK,
    isSimulated: true,
  },
  {
    id: 'demo-order-cancelled',
    externalRef: 'sim-order',
    packRef: null,
    account: { channel: 'fixture', sellerRef: 'DEMO' },
    buyer: null,
    soldAt: null,
    total: '79.80',
    currency: 'MXN',
    commercialStatus: 'cancelled',
    paymentStatus: 'unknown',
    instructionStatus: 'not_required',
    productionStatus: 'not_applicable',
    hasUncertainSend: false,
    shipping: {
      status: 'cancelled',
      deadlineAt: null,
      deadlineStatus: 'unknown',
      deadlineSource: null,
    },
    units: {
      total: 2,
      personalized: 0,
      standard: 2,
      pendingAssignment: 0,
    },
    linePreviews: [
      {
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        personalized: true,
      },
    ],
    linePreviewsTruncated: false,
    totalLineCount: 1,
    relatedPackOrders: [],
    lines: [
      {
        id: 'demo-order-cancelled-line-1',
        lineRef: '1',
        listingExternalRef: 'sim-listing-1',
        sku: 'SIM-1',
        productName: 'Lapicero de bambú',
        variation: 'natural',
        quantity: 2,
        unitPrice: '39.90',
        currency: 'MXN',
        personalized: true,
        pendingAssignmentUnits: 0,
      },
    ],
    linesTruncated: false,
    conversation: {
      id: 'demo-thread-cancelled',
      externalThreadRef: 'sim-thread',
      eligibility: {
        status: 'restricted',
        reasonLabel: 'Contacto restringido porque la venta fue cancelada',
        reasonCode: 'cancelled',
        checkedAt: DEMO_REFERENCE_CLOCK,
      },
      uncertainSend: null,
      messages: [],
      messagesTruncated: false,
      totalMessageCount: 0,
    },
    generatedAt: DEMO_REFERENCE_CLOCK,
    isSimulated: true,
  },
];

export const LAB_SCENARIO_CATALOG: readonly LabScenarioCatalogItem[] = [
  {"id":"guias-mixtas","name":"Lapiceros y USB con guías distintas","category":"personalización","summary":"Lapiceros y USB con guías distintas"},
  {"id":"sin-grabado","name":"Lapicero sin grabado","category":"personalización","summary":"Lapicero sin grabado"},
  {"id":"guia-ausente","name":"Publicación sin guía","category":"personalización","summary":"Publicación sin guía"},
  {"id":"guia-rechazada","name":"Adjunto rechazado","category":"personalización","summary":"Adjunto rechazado"},
  {id:'auto-mixto',name:'Dos lapiceros y un posavasos',category:'personalización',summary:'Aviso repetido de una venta mixta. Se solicitan dos nombres en un solo mensaje.'},
  {
    id: 'B',
    name: 'Dos nombres',
    category: 'personalización',
    summary: 'Venta pagada con 2 lapiceros naturales SIM-1 y respuesta «Alba y Bruno, uno por lapicero, fuente Sol.»',
  },
  {
    id: 'A',
    name: 'Lapicero individual',
    category: 'personalización',
    summary: '1 lapicero SIM-1 con mensaje «Grabar Alba, tipografía Sol.»',
  },
  {
    id: 'B10',
    name: 'Diez nombres',
    category: 'personalización',
    summary: '10 lapiceros SIM-1 con lista de 10 nombres y misma fuente Sol.',
  },
  {
    id: 'C',
    name: 'Destapadores para evento',
    category: 'personalización',
    summary: '50 destapadores SIM-2 con diseño repetido.',
  },
  {
    id: 'D',
    name: 'USB y caja',
    category: 'personalización',
    summary: '1 memoria USB con caja SIM-3 con texto distinto por componente.',
  },
  {
    id: 'E',
    name: 'Producto estándar',
    category: 'personalización',
    summary: '3 posavasos estándar SIM-4 sin solicitud de grabado.',
  },
  {
    id: 'F',
    name: 'Pedido mixto',
    category: 'personalización',
    summary: 'Mezcla de 2 naturales SIM-1, 3 estándar SIM-4 y 1 oscuro SIM-1.',
  },
  {
    id: 'G',
    name: 'Instrucciones incompletas',
    category: 'personalización',
    summary: '2 lapiceros SIM-1 pero el comprador solo indica «Solo tengo el primer nombre: Alba.»',
  },
  {
    id: 'H',
    name: 'Corrección',
    category: 'personalización',
    summary: 'Caja SIM-8 con mensaje inicial «Grabar Alva.» y corrección «Corrección: Alba.»',
  },
  {
    id: 'I',
    name: 'Selección de diseño',
    category: 'personalización',
    summary: 'Combinación de opciones solicitadas en mensaje libre.',
  },
  {
    id: 'J',
    name: 'Lote en varios mensajes',
    category: 'personalización',
    summary: '4 lapiceros divididos en dos mensajes del comprador.',
  },
  {
    id: 'sale-pending',
    name: 'pending',
    category: 'venta',
    summary: 'Venta con estado comercial pending sin autorización de contacto.',
  },
  {
    id: 'sale-cancelled',
    name: 'cancelled',
    category: 'venta',
    summary: 'Venta cancelada; bloquea solicitud y no se presenta como pago.',
  },
  {
    id: 'sale-pack',
    name: 'pack',
    category: 'venta',
    summary: 'Pack sim-pack con dos pedidos agrupados.',
  },
  {
    id: 'chat-silence',
    name: 'silence',
    category: 'conversación',
    summary: 'Vendedor solicita instrucciones sin respuesta del comprador.',
  },
  {
    id: 'chat-blocked',
    name: 'blocked',
    category: 'conversación',
    summary: 'Mensajería bloqueada por restricción del canal (403).',
  },
  {
    id: 'accepted-lost',
    name: 'accepted-lost',
    category: 'resultado ambiguo',
    summary: 'Canal aceptó el envío pero falló la respuesta HTTP; requiere conciliación antes de reintentar.',
  },
  {
    id: 'not-accepted',
    name: 'not-accepted',
    category: 'resultado ambiguo',
    summary: 'Desconexión antes de aceptar el envío; historial del vendedor vacío.',
  },
  {
    id: 'ship-near',
    name: 'near',
    category: 'envío',
    summary: 'Plazo de despacho conocido a +1 h del reloj de referencia.',
  },
  {
    id: 'ship-overdue',
    name: 'overdue',
    category: 'envío',
    summary: 'Plazo de despacho vencido (-1 h respecto al reloj de referencia).',
  },
  {
    id: 'event-duplicate',
    name: 'duplicate',
    category: 'notificación',
    summary: 'Aviso repetido con el mismo eventKey que converge en un solo recibo.',
  },
  {
    id: 'fault-429',
    name: '429',
    category: 'fallo HTTP',
    summary: 'Límite de tasa HTTP 429 con cabecera Retry-After.',
  },
];

export function matchesQueueFilter(
  order: LabOrderSummary,
  queue: OrderQueueFilter,
  referenceClock = DEMO_REFERENCE_CLOCK,
): boolean {
  const refDay = mexicoCalendarDay(referenceClock);
  switch (queue) {
    case 'all':
      return true;
    case 'today':
      return order.soldAt !== null && mexicoCalendarDay(order.soldAt) === refDay;
    case 'awaiting_reply':
      return order.instructionStatus === 'awaiting_reply';
    case 'needs_review':
      return order.instructionStatus === 'needs_review';
    case 'incomplete':
      return order.instructionStatus === 'incomplete';
    case 'near_deadline':
      return order.shipping.deadlineStatus === 'near_deadline';
    case 'overdue':
      return order.shipping.deadlineStatus === 'overdue';
    case 'exceptions':
      return (
        order.commercialStatus === 'cancelled' ||
        order.hasUncertainSend ||
        order.instructionStatus === 'incomplete' ||
        order.shipping.deadlineStatus === 'overdue'
      );
  }
}

function orderPriorityRank(order: LabOrderSummary): number {
  if (order.shipping.deadlineStatus === 'overdue') return 0;
  if (order.shipping.deadlineStatus === 'near_deadline') return 1;
  if (order.instructionStatus === 'incomplete') return 2;
  if (order.instructionStatus === 'needs_review') return 3;
  if (order.hasUncertainSend) return 4;
  if (order.instructionStatus === 'awaiting_reply') return 5;
  if (order.commercialStatus === 'cancelled') return 7;
  return 6;
}

function compareOrdersStable(a: LabOrderSummary, b: LabOrderSummary): number {
  const rankDiff = orderPriorityRank(a) - orderPriorityRank(b);
  if (rankDiff !== 0) return rankDiff;

  const aDeadline = a.shipping.deadlineAt ? Date.parse(a.shipping.deadlineAt) : Number.POSITIVE_INFINITY;
  const bDeadline = b.shipping.deadlineAt ? Date.parse(b.shipping.deadlineAt) : Number.POSITIVE_INFINITY;
  if (aDeadline !== bDeadline) return aDeadline - bDeadline;

  return a.id.localeCompare(b.id);
}

function toOrderSummary(detail: LabOrderDetail): LabOrderSummary {
  return {
    id: detail.id,
    externalRef: detail.externalRef,
    packRef: detail.packRef,
    account: detail.account,
    soldAt: detail.soldAt,
    total: detail.total,
    currency: detail.currency,
    commercialStatus: detail.commercialStatus,
    paymentStatus: detail.paymentStatus,
    instructionStatus: detail.instructionStatus,
    productionStatus: detail.productionStatus,
    hasUncertainSend: detail.hasUncertainSend,
    shipping: detail.shipping,
    units: detail.units,
    linePreviews: detail.linePreviews,
    linePreviewsTruncated: detail.linePreviewsTruncated,
    totalLineCount: detail.totalLineCount,
    generatedAt: detail.generatedAt,
    isSimulated: detail.isSimulated,
  };
}

export function computeDemoDashboardSummary(
  orders: readonly LabOrderSummary[] = DEMO_ORDERS,
): LabDashboardSummary {
  return {
    referenceClock: DEMO_REFERENCE_CLOCK,
    timezone: DEMO_TIMEZONE,
    nearDeadlineThresholdMinutes: DEMO_NEAR_DEADLINE_THRESHOLD_MINUTES,
    generatedAt: DEMO_REFERENCE_CLOCK,
    counts: {
      all: orders.filter((o) => matchesQueueFilter(o, 'all')).length,
      today: orders.filter((o) => matchesQueueFilter(o, 'today')).length,
      awaitingReply: orders.filter((o) => matchesQueueFilter(o, 'awaiting_reply')).length,
      needsReview: orders.filter((o) => matchesQueueFilter(o, 'needs_review')).length,
      incomplete: orders.filter((o) => matchesQueueFilter(o, 'incomplete')).length,
      nearDeadline: orders.filter((o) => matchesQueueFilter(o, 'near_deadline')).length,
      overdue: orders.filter((o) => matchesQueueFilter(o, 'overdue')).length,
      exceptions: orders.filter((o) => matchesQueueFilter(o, 'exceptions')).length,
    },
  };
}

export interface OrdersQueryParams {
  queue?: OrderQueueFilter;
  q?: string;
  paymentStatus?: string;
  personalized?: boolean;
  cursor?: string;
  limit?: number;
}

function encodeCursor(lastId: string): string {
  return Buffer.from(JSON.stringify({ id: lastId }), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string | undefined): string | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      id?: unknown;
    };
    return typeof parsed.id === 'string' ? parsed.id : null;
  } catch {
    return null;
  }
}

export function queryDemoOrders(params: OrdersQueryParams = {}, orders: readonly LabOrderDetail[] = DEMO_ORDERS): LabOrdersPage {
  const queue: OrderQueueFilter = params.queue ?? 'all';
  const query = (params.q ?? '').trim().toLowerCase();
  const limit = Math.min(Math.max(Number(params.limit ?? 20) || 20, 1), 50);

  const filtered = orders.filter((order) => {
    if (!matchesQueueFilter(order, queue)) return false;
    if (params.paymentStatus && order.paymentStatus !== params.paymentStatus) {
      return false;
    }
    if (params.personalized === true && order.units.personalized === 0) {
      return false;
    }
    if (params.personalized === false && order.units.personalized > 0) {
      return false;
    }
    if (query) {
      const haystack = [
        order.id,
        order.externalRef,
        order.packRef ?? '',
        ...order.linePreviews.flatMap((line) => [line.sku, line.productName, line.variation]),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  })
    .map(toOrderSummary)
    .sort(compareOrdersStable);

  const afterId = decodeCursor(params.cursor);
  if (params.cursor !== undefined && !afterId) throw new RangeError('Cursor inválido');
  let startIndex = 0;
  if (afterId) {
    const idx = filtered.findIndex((item) => item.id === afterId);
    if (idx < 0) throw new RangeError('Cursor desconocido');
    startIndex = idx + 1;
  }

  const slice = filtered.slice(startIndex, startIndex + limit);
  const hasMore = startIndex + limit < filtered.length;
  const lastItem = slice.at(-1);

  return {
    items: slice,
    nextCursor: hasMore && lastItem ? encodeCursor(lastItem.id) : null,
    generatedAt: DEMO_REFERENCE_CLOCK,
  };
}

export function getDemoOrderDetail(id: string): LabOrderDetail | null {
  return DEMO_ORDERS.find((order) => order.id === id) ?? null;
}

export function buildLocalPreviewRun(
  scenarioId: string,
  runNumber: number,
): LabScenarioRun | null {
  const item = LAB_SCENARIO_CATALOG.find((s) => s.id === scenarioId);
  if (!item) return null;

  const runId = `${item.id}-local-${runNumber.toString().padStart(3, '0')}`;
  const now = new Date().toISOString();

  const timeline: LabTimelineStep[] = [
    {
      id: `${runId}-1`,
      at: DEMO_REFERENCE_CLOCK,
      stage: 'event',
      title: `Aviso sintético sim-${runId}-1`,
      detail: `Evento simulado en vista previa local para escenario ${item.id} (${item.name}).`,
      status: 'ok',
    },
    {
      id: `${runId}-2`,
      at: DEMO_REFERENCE_CLOCK,
      stage: 'order',
      title: 'Consulta de venta simulada (sim-order)',
      detail: item.summary,
      status: item.id === 'sale-cancelled' ? 'warning' : 'ok',
    },
    {
      id: `${runId}-3`,
      at: DEMO_REFERENCE_CLOCK,
      stage: 'eligibility',
      title: 'Evaluación de elegibilidad',
      detail:
        item.id === 'chat-blocked' || item.id === 'sale-cancelled'
          ? 'Contacto restringido en el escenario seleccionado.'
          : item.id === 'accepted-lost'
            ? 'Envío con resultado incierto: bloquea reintento automático.'
            : 'Contacto permitido (fixture-allowed).',
      status:
        item.id === 'chat-blocked' || item.id === 'sale-cancelled'
          ? 'warning'
          : item.id === 'accepted-lost'
            ? 'uncertain'
            : 'ok',
    },
  ];

  if (item.id === 'B') {
    timeline.push(
      {
        id: `${runId}-4`,
        at: DEMO_REFERENCE_CLOCK,
        stage: 'message',
        title: 'Mensaje del vendedor · Aceptado por el simulador',
        detail: '«Confirma los nombres de prueba para el grabado.»',
        status: 'ok',
      },
      {
        id: `${runId}-5`,
        at: DEMO_REFERENCE_CLOCK,
        stage: 'reply',
        title: 'Respuesta del comprador (sim-reply-0)',
        detail: '«Alba y Bruno, uno por lapicero, fuente Sol.»',
        status: 'ok',
      },
    );
  } else if (item.id === 'G') {
    timeline.push({
      id: `${runId}-4`,
      at: DEMO_REFERENCE_CLOCK,
      stage: 'reply',
      title: 'Respuesta incompleta (sim-reply-0)',
      detail: '«Solo tengo el primer nombre: Alba.» — Falta 1 pieza por cubrir.',
      status: 'warning',
    });
  } else if (item.id === 'accepted-lost') {
    timeline.push({
      id: `${runId}-4`,
      at: DEMO_REFERENCE_CLOCK,
      stage: 'error',
      title: 'Fallo de transporte tras aceptación (accepted-lost)',
      detail:
        'WireMock aceptó el mensaje, pero la respuesta HTTP expiró antes de llegar al adaptador. Se suspende reintento automático hasta conciliar historial.',
      status: 'uncertain',
    });
  }

  return {
    runId,
    scenarioId: item.id,
    scenarioName: item.name,
    category: item.category,
    createdAt: now,
    source: 'local-preview',
    timeline,
  };
}
