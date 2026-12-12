'use client';

import Link from 'next/link';
import { useState, type RefObject } from 'react';
import type {
  LabDataSource,
  LabListingRule,
  LabOrderDetail,
} from '../lib/contracts';
import {
  buildGuideProxyPath,
  buildOrderActionHistory,
  deliveryResultLabel,
  formatMXN,
  formatMexicoDateTime,
  getCommercialStatusMeta,
  getInstructionStatusMeta,
  getPaymentStatusMeta,
  getProductionStatusMeta,
} from '../lib/format';
import { GuideAttachments } from './GuideAttachments';
import {
  CompactTag,
  ContactStatusBadge,
  DeadlineBadge,
  EligibilityBadge,
  SemanticBadge,
} from './StatusBadges';

interface DraftPiece {
  id: string;
  unitsCovered: number;
  text: string;
  font: string;
  notes: string;
}

type DetailTab = 'all' | 'parts' | 'chat' | 'history';

function summarizeProductHeading(order: LabOrderDetail): string {
  if (order.lines.length === 0) return order.externalRef;
  if (order.lines.length === 1) return order.lines[0].productName;
  return `${order.lines[0].productName} (+${order.lines.length - 1})`;
}

function summarizeSkus(order: LabOrderDetail): string {
  const uniqueSkus = Array.from(new Set(order.lines.map((line) => line.sku)));
  return uniqueSkus.join(', ');
}

export function OrderDetailClient({
  order,
  source,
  backHref,
  listingRules = [],
  mode = 'page',
  appEnv,
  onSelectOrder,
  onCloseDrawer,
  drawerTitleId,
  closeButtonRef,
  prevOrderId,
  nextOrderId,
  fullPageHref,
}: {
  order: LabOrderDetail;
  source: LabDataSource;
  backHref: string;
  listingRules?: readonly LabListingRule[];
  mode?: 'page' | 'drawer';
  appEnv?: string;
  onSelectOrder?: (orderId: string) => void;
  onCloseDrawer?: () => void;
  drawerTitleId?: string;
  closeButtonRef?: RefObject<HTMLButtonElement | null>;
  prevOrderId?: string | null;
  nextOrderId?: string | null;
  fullPageHref?: string;
}) {
  const [activeTab, setActiveTab] = useState<DetailTab>(
    mode === 'drawer' ? 'all' : 'parts',
  );
  const [draftsByLine, setDraftsByLine] = useState<Record<string, DraftPiece[]>>({});
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [ruleGuideOpenByLine, setRuleGuideOpenByLine] = useState<Record<string, boolean>>({});
  const [ruleGuideErrorByLine, setRuleGuideErrorByLine] = useState<Record<string, boolean>>({});

  const isDrawer = mode === 'drawer';

  const latestBuyerMessage =
    order.conversation?.messages
      .slice()
      .reverse()
      .find((m) => m.sender === 'buyer') ?? null;

  const totalMessages = order.conversation?.messages.length ?? 0;
  const totalGuideCount = (order.conversation?.messages ?? []).reduce(
    (sum, msg) =>
      sum + msg.attachments.filter((att) => buildGuideProxyPath(att) !== null).length,
    0,
  );

  const historyEvents = buildOrderActionHistory(order);
  const uniqueSkus = summarizeSkus(order);
  const headingTitle = summarizeProductHeading(order);

  const requiresReviewBanner =
    order.contactStatus === 'uncertain' ||
    order.contactStatus === 'guide_missing' ||
    order.contactStatus === 'rejected' ||
    order.contactStatus === 'prior' ||
    order.contactStatus === 'review';

  function openPreviewForLine(lineId: string, totalUnits: number) {
    setDraftsByLine((prev) => {
      if (prev[lineId]) return prev;
      const defaultPieces: DraftPiece[] =
        totalUnits <= 4
          ? Array.from({ length: totalUnits }, (_, idx) => ({
              id: `${lineId}-piece-${idx + 1}`,
              unitsCovered: 1,
              text: '',
              font: '',
              notes: '',
            }))
          : [
              {
                id: `${lineId}-piece-1`,
                unitsCovered: totalUnits,
                text: '',
                font: '',
                notes: '',
              },
            ];
      return { ...prev, [lineId]: defaultPieces };
    });
  }

  function updateDraftPiece(
    lineId: string,
    pieceId: string,
    patch: Partial<DraftPiece>,
  ) {
    setDraftsByLine((prev) => ({
      ...prev,
      [lineId]: (prev[lineId] ?? []).map((piece) =>
        piece.id === pieceId ? { ...piece, ...patch } : piece,
      ),
    }));
  }

  function addDraftRow(lineId: string) {
    setDraftsByLine((prev) => {
      const current = prev[lineId] ?? [];
      return {
        ...prev,
        [lineId]: [
          ...current,
          {
            id: `${lineId}-piece-${Date.now()}`,
            unitsCovered: 1,
            text: '',
            font: '',
            notes: '',
          },
        ],
      };
    });
  }

  function removeDraftRow(lineId: string, pieceId: string) {
    setDraftsByLine((prev) => ({
      ...prev,
      [lineId]: (prev[lineId] ?? []).filter((p) => p.id !== pieceId),
    }));
  }

  function discardPreviewForLine(lineId: string) {
    setDraftsByLine((prev) => {
      const copy = { ...prev };
      delete copy[lineId];
      return copy;
    });
  }

  const showPartsSection =
    isDrawer ? activeTab === 'all' || activeTab === 'parts' : activeTab === 'parts';
  const showChatSection =
    isDrawer ? activeTab === 'all' || activeTab === 'chat' : activeTab === 'chat';
  const showHistorySection =
    isDrawer ? activeTab === 'all' || activeTab === 'history' : activeTab === 'history';

  const commercialMeta = getCommercialStatusMeta(order.commercialStatus);
  const paymentMeta = getPaymentStatusMeta(order.paymentStatus);
  const instructionMeta = getInstructionStatusMeta(order.instructionStatus);
  const productionMeta = getProductionStatusMeta(order.productionStatus);

  const linesSection = (
    <section aria-label="Partidas e instrucciones por pieza" className="space-y-4">
      {latestBuyerMessage?.bodyText ? (
        <div
          className={`rounded-[9px] border border-[var(--accent)]/35 bg-[var(--accent-soft)]/70 p-3.5 ${
            isDrawer ? '' : 'lg:hidden'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-soft-ink)]">
            Última respuesta del comprador
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm font-medium text-[var(--text-primary)]">
            «{latestBuyerMessage.bodyText}»
          </p>
        </div>
      ) : null}

      {order.linesTruncated ? (
        <p className="rounded-[9px] border border-amber-500/40 bg-[#fff0cf]/70 p-3 text-xs text-[#92520b] dark:bg-amber-950/40 dark:text-amber-100">
          Muestra acotada: se muestran {order.lines.length} de {order.totalLineCount}{' '}
          partidas del pedido.
        </p>
      ) : null}

      {order.lines.map((line) => {
        const drafts = draftsByLine[line.id];
        const coveredUnits = (drafts ?? []).reduce(
          (acc, item) => acc + (Number.isFinite(item.unitsCovered) ? item.unitsCovered : 0),
          0,
        );
        const completeDrafts =
          drafts !== undefined &&
          coveredUnits === line.quantity &&
          drafts.every((p) => p.text.trim().length > 0 && p.font.trim().length > 0);
        const matchedRule =
          listingRules.find(
            (r) => r.id === line.listingExternalRef && r.sku === line.sku,
          ) ?? listingRules.find((r) => r.id === line.listingExternalRef);

        const unitNumeric = Number(line.unitPrice);
        const lineSubtotal = Number.isFinite(unitNumeric)
          ? (unitNumeric * line.quantity).toFixed(2)
          : line.unitPrice;
        const ruleGuideProxy =
          matchedRule?.guide
            ? buildGuideProxyPath({
                id: matchedRule.guide,
                guidePath: `/api/v1/lab/guides/${encodeURIComponent(matchedRule.guide)}`,
              })
            : null;

        return (
          <article
            key={line.id}
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
          >
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                    {line.sku}
                  </span>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {line.productName}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Variante:{' '}
                  <strong className="font-semibold text-[var(--text-primary)]">
                    {line.variation}
                  </strong>{' '}
                  · <strong className="font-semibold text-[var(--text-primary)]">{line.quantity}</strong>{' '}
                  {line.quantity === 1 ? 'pieza' : 'piezas'} · {formatMXN(line.unitPrice)} c/u
                  {line.quantity > 1 ? ` (${formatMXN(lineSubtotal)})` : ''}
                </p>
              </div>

              <CompactTag
                label={line.personalized ? 'Con grabado' : 'Producto estándar'}
                tone={line.personalized ? 'warning' : 'neutral'}
                showDot={line.personalized}
              />
            </div>

            {matchedRule ? (
              <div className="mt-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Regla de publicación: {matchedRule.id}
                  </span>
                  {ruleGuideProxy ? (
                    <button
                      type="button"
                      onClick={() =>
                        setRuleGuideOpenByLine((prev) => ({
                          ...prev,
                          [line.id]: !prev[line.id],
                        }))
                      }
                      className="font-semibold text-[var(--accent)] underline"
                    >
                      {ruleGuideOpenByLine[line.id]
                        ? 'Ocultar guía de diseño'
                        : 'Ver guía de diseño'}
                    </button>
                  ) : null}
                </div>
                {matchedRule.fonts?.length ? (
                  <p className="mt-1.5 text-[var(--text-secondary)]">
                    Tipografías permitidas:{' '}
                    <span className="font-medium text-[var(--text-primary)]">
                      {matchedRule.fonts.join(' · ')}
                    </span>
                  </p>
                ) : null}
                {ruleGuideProxy && ruleGuideOpenByLine[line.id] ? (
                  <div className="mt-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-white p-2">
                    {ruleGuideErrorByLine[line.id] ? (
                      <p className="p-2 text-center text-xs text-rose-700">
                        No se pudo cargar la guía configurada ({matchedRule.guide}).
                      </p>
                    ) : (
                      <img
                        src={ruleGuideProxy}
                        alt={`Guía configurada para ${matchedRule.name}`}
                        onError={() =>
                          setRuleGuideErrorByLine((prev) => ({
                            ...prev,
                            [line.id]: true,
                          }))
                        }
                        className="mx-auto max-h-56 w-auto object-contain"
                      />
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}

            {!line.personalized ? (
              <p className="mt-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                Esta partida es estándar; no requiere solicitud ni asignación de grabado.
              </p>
            ) : (
              <div className="mt-3.5 space-y-3.5">
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                  <p className="font-semibold text-[var(--text-primary)]">
                    {line.pendingAssignmentUnits > 0
                      ? `${line.pendingAssignmentUnits} ${
                          line.pendingAssignmentUnits === 1
                            ? 'pieza pendiente'
                            : 'piezas pendientes'
                        } de asignación`
                      : 'Sin piezas pendientes de asignación en esta vista'}
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    La asociación final de nombres por pieza exige revisión del operador y
                    se distingue de la aprobación del comprador.
                  </p>
                </div>

                {!drafts ? (
                  <button
                    type="button"
                    onClick={() => openPreviewForLine(line.id, line.quantity)}
                    className="min-h-[40px] rounded-[7px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                  >
                    Ensayar asignación por pieza (vista previa local)
                  </button>
                ) : (
                  <div className="space-y-3.5 rounded-[9px] border border-[var(--accent)]/40 bg-[var(--bg-elevated)] p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                          Ensayo local descartable · solo vista previa
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          Se descarta al salir. No modifica el servidor ni libera trabajo al taller.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => discardPreviewForLine(line.id)}
                        className="min-h-[34px] rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium hover:border-[var(--accent)]"
                      >
                        Descartar ensayo
                      </button>
                    </div>

                    <div className="space-y-3">
                      {drafts.map((piece, idx) => (
                        <div
                          key={piece.id}
                          className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                              Especificación {idx + 1}
                            </span>
                            {drafts.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => removeDraftRow(line.id, piece.id)}
                                className="text-xs font-medium text-rose-700 underline dark:text-rose-300"
                              >
                                Quitar
                              </button>
                            ) : null}
                          </div>

                          <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
                            <div>
                              <label
                                htmlFor={`${piece.id}-units`}
                                className="block text-xs font-medium"
                              >
                                Piezas
                              </label>
                              <input
                                id={`${piece.id}-units`}
                                type="number"
                                min={1}
                                max={line.quantity}
                                value={piece.unitsCovered}
                                onChange={(e) =>
                                  updateDraftPiece(line.id, piece.id, {
                                    unitsCovered: Math.max(
                                      1,
                                      Number(e.target.value) || 1,
                                    ),
                                  })
                                }
                                className="mt-1 min-h-[38px] w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-sm"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`${piece.id}-text`}
                                className="block text-xs font-medium"
                              >
                                Texto a grabar
                              </label>
                              <input
                                id={`${piece.id}-text`}
                                type="text"
                                value={piece.text}
                                onChange={(e) =>
                                  updateDraftPiece(line.id, piece.id, {
                                    text: e.target.value,
                                  })
                                }
                                placeholder="Ej. Alba"
                                className="mt-1 min-h-[38px] w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-sm"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`${piece.id}-font`}
                                className="block text-xs font-medium"
                              >
                                Tipografía / fuente
                              </label>
                              <input
                                id={`${piece.id}-font`}
                                type="text"
                                value={piece.font}
                                onChange={(e) =>
                                  updateDraftPiece(line.id, piece.id, {
                                    font: e.target.value,
                                  })
                                }
                                placeholder={matchedRule?.fonts?.[0] ?? 'Ej. 1 · Arial'}
                                className="mt-1 min-h-[38px] w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-sm"
                              />
                            </div>
                          </div>

                          {matchedRule?.fonts?.length ? (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] text-[var(--text-secondary)]">
                                Sugeridas:
                              </span>
                              {matchedRule.fonts.map((fontOption) => (
                                <button
                                  key={fontOption}
                                  type="button"
                                  onClick={() =>
                                    updateDraftPiece(line.id, piece.id, {
                                      font: fontOption,
                                    })
                                  }
                                  className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                    piece.font === fontOption
                                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                                  }`}
                                >
                                  {fontOption}
                                </button>
                              ))}
                            </div>
                          ) : null}

                          <div className="mt-2.5">
                            <label
                              htmlFor={`${piece.id}-notes`}
                              className="block text-xs font-medium"
                            >
                              Observaciones / icono (opcional)
                            </label>
                            <input
                              id={`${piece.id}-notes`}
                              type="text"
                              value={piece.notes}
                              onChange={(e) =>
                                updateDraftPiece(line.id, piece.id, {
                                  notes: e.target.value,
                                })
                              }
                              placeholder="Sin observaciones"
                              className="mt-1 min-h-[38px] w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-sm"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                      <button
                        type="button"
                        onClick={() => addDraftRow(line.id)}
                        className="min-h-[38px] rounded-[7px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        + Agregar bloque
                      </button>

                      <div className="text-xs">
                        <span
                          className={
                            coveredUnits === line.quantity
                              ? 'font-semibold text-emerald-700 dark:text-emerald-300'
                              : 'font-semibold text-amber-800 dark:text-amber-300'
                          }
                        >
                          Cobertura ensayada: {coveredUnits} / {line.quantity} piezas
                        </span>
                        {coveredUnits > line.quantity ? (
                          <span className="ml-2 text-rose-700 dark:text-rose-300">
                            Excede las piezas compradas
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {completeDrafts ? (
                      <div className="rounded-[7px] border border-emerald-600/35 bg-[#dff5e6]/60 p-3 text-xs text-[#166534] dark:bg-emerald-950/40 dark:text-emerald-100">
                        <p className="font-semibold">
                          Vista previa completa (no guardada):
                        </p>
                        <ul className="mt-1.5 list-disc pl-4">
                          {drafts.map((piece, idx) => (
                            <li key={`preview-${piece.id}`}>
                              Bloque {idx + 1} ({piece.unitsCovered}{' '}
                              {piece.unitsCovered === 1 ? 'pza' : 'pzas'}): «
                              {piece.text.trim()}» · fuente {piece.font.trim()}
                              {piece.notes.trim() ? ` · ${piece.notes.trim()}` : ''}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );

  const conversationSection = (
    <section
      aria-label="Conversación y elegibilidad"
      className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          Conversación y guías
        </h3>
        {order.conversation ? (
          <EligibilityBadge status={order.conversation.eligibility.status} />
        ) : null}
      </div>

      {order.conversation ? (
        <div className="mt-3 space-y-3.5">
          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
            {order.contactStatus || order.contactNote ? (
              <div className="mb-2">
                <ContactStatusBadge
                  status={order.contactStatus}
                  note={order.contactNote}
                />
              </div>
            ) : null}
            <p className="text-[var(--text-primary)]">
              {order.conversation.eligibility.reasonLabel}
            </p>
            {order.conversation.eligibility.reasonCode ? (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowTechDetails((prev) => !prev)}
                  className="font-medium text-[var(--text-secondary)] underline hover:text-[var(--accent)]"
                >
                  {showTechDetails
                    ? 'Ocultar referencia técnica'
                    : 'Ver referencia técnica'}
                </button>
                {showTechDetails ? (
                  <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                    hilo: {order.conversation.externalThreadRef} · código:{' '}
                    {order.conversation.eligibility.reasonCode}
                    {order.contactStatus ? ` · contacto: ${order.contactStatus}` : ''}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          {order.conversation.messagesTruncated ? (
            <p className="rounded-[7px] border border-amber-500/40 bg-[#fff0cf]/70 p-2.5 text-xs text-[#92520b] dark:bg-amber-950/40 dark:text-amber-100">
              Muestra acotada: se muestran {order.conversation.messages.length} de{' '}
              {order.conversation.totalMessageCount} mensajes del hilo.
            </p>
          ) : null}

          {order.conversation.messages.length === 0 ? (
            <p className="rounded-[7px] border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
              No hay mensajes registrados en esta conversación.
            </p>
          ) : (
            <ol className="space-y-3">
              {order.conversation.messages.map((msg) => {
                const isSeller = msg.sender === 'seller';
                const deliveryText = deliveryResultLabel(msg.deliveryResult);
                return (
                  <li
                    key={msg.id}
                    className={`rounded-[8px] border p-3.5 text-sm ${
                      isSeller
                        ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--accent)]/35 bg-[var(--accent-soft)]/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                      <strong className="font-semibold text-[var(--text-primary)]">
                        {isSeller
                          ? 'Lumaes (vendedor)'
                          : msg.sender === 'buyer'
                            ? 'Comprador'
                            : 'Sistema'}
                      </strong>
                      <span>{formatMexicoDateTime(msg.sentAt, 'Sin fecha')}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-[var(--text-primary)]">
                      {msg.bodyText ?? '(Mensaje sin texto)'}
                    </p>
                    <GuideAttachments
                      attachments={msg.attachments}
                      listingRules={listingRules}
                    />
                    {deliveryText || msg.externalMessageRef ? (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                        {deliveryText ? (
                          <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 font-medium text-[var(--text-primary)]">
                            {deliveryText}
                          </span>
                        ) : null}
                        {msg.externalMessageRef ? (
                          <span className="font-mono">
                            ref: {msg.externalMessageRef}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Este pedido aún no tiene conversación vinculada.
        </p>
      )}
    </section>
  );

  const historySection = (
    <section
      aria-label="Historial de acciones y trazabilidad"
      className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          Historial de acciones y estados
        </h3>
        <span className="text-xs text-[var(--text-secondary)]">
          {historyEvents.length}{' '}
          {historyEvents.length === 1 ? 'registro' : 'registros'}
        </span>
      </div>

      <ol className="mt-4 space-y-3 border-l-2 border-[var(--border-subtle)] pl-4">
        {historyEvents.map((event) => (
          <li key={event.id} className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)] bg-[var(--accent)]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {event.title}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {formatMexicoDateTime(event.at, 'Sin fecha registrada')}
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {event.detail}
            </p>
            {event.meta ? (
              <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                {event.meta}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );

  return (
    <div className="space-y-4">
      {!isDrawer ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={backHref}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <span aria-hidden="true">←</span>
              <span>Volver a pedidos</span>
            </Link>
            <span className="text-xs text-[var(--text-secondary)]">
              Operación / Pedidos / {order.id}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {appEnv ? (
              <CompactTag label={`Simulación · ${appEnv}`} tone="warning" showDot />
            ) : null}
            <button
              type="button"
              onClick={() => setShowTechDetails((prev) => !prev)}
              className="min-h-[34px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {showTechDetails ? 'Ocultar lectura técnica' : 'Lectura técnica'}
            </button>
          </div>
        </div>
      ) : null}

      {!isDrawer && showTechDetails ? (
        <p className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 font-mono text-xs text-[var(--text-secondary)]">
          origen: {source === 'api' ? '/api/v1/lab' : 'proyección local'} · generado:{' '}
          {formatMexicoDateTime(order.generatedAt, '—')}
        </p>
      ) : null}

      {/* Cabecera / Resumen unificado del pedido */}
      <section
        aria-label="Resumen del pedido"
        className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
              Detalle del pedido
            </p>
            <h2
              id={drawerTitleId}
              className="break-words text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl"
            >
              {headingTitle}
            </h2>
            <p className="break-words text-xs text-[var(--text-secondary)]">
              <span className="font-mono">{order.id}</span>
              {uniqueSkus ? ` · SKU ${uniqueSkus}` : ''}
              {order.externalRef && order.externalRef !== order.id
                ? ` · ref ${order.externalRef}`
                : ''}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Cuenta {order.account.channel}/{order.account.sellerRef}
              {order.buyer?.alias ? ` · ${order.buyer.alias}` : ''} · Compra:{' '}
              <strong className="font-medium text-[var(--text-primary)]">
                {formatMexicoDateTime(order.soldAt, 'Fecha por confirmar')}
              </strong>
            </p>
            {order.packRef ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Pack compartido: <code className="font-mono">{order.packRef}</code>
              </p>
            ) : null}
          </div>

          {isDrawer ? (
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {prevOrderId && onSelectOrder ? (
                <button
                  type="button"
                  onClick={() => onSelectOrder(prevOrderId)}
                  aria-label="Pedido anterior"
                  className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  ← Anterior
                </button>
              ) : null}
              {nextOrderId && onSelectOrder ? (
                <button
                  type="button"
                  onClick={() => onSelectOrder(nextOrderId)}
                  aria-label="Siguiente pedido"
                  className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  Siguiente →
                </button>
              ) : null}
              {fullPageHref ? (
                <Link
                  href={fullPageHref}
                  className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--accent)] hover:border-[var(--accent)]"
                >
                  Vista completa ↗
                </Link>
              ) : null}
              {onCloseDrawer ? (
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={onCloseDrawer}
                  className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  Cerrar ×
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Métricas compactas clave del pedido */}
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-3.5 sm:grid-cols-4">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              Piezas
            </dt>
            <dd className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">
              {order.units.total} {order.units.total === 1 ? 'pieza' : 'piezas'}
              {order.units.pendingAssignment > 0 ? (
                <span className="block text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  {order.units.pendingAssignment} por asignar
                </span>
              ) : null}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              Importe
            </dt>
            <dd className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">
              {formatMXN(order.total)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              Pago
            </dt>
            <dd className="mt-1">
              <SemanticBadge meta={paymentMeta} />
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              Despacho
            </dt>
            <dd className="mt-1">
              <DeadlineBadge
                deadlineStatus={order.shipping.deadlineStatus}
                deadlineAt={order.shipping.deadlineAt}
              />
            </dd>
          </div>
        </dl>

        {/* Estados operativos */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3.5">
          <SemanticBadge meta={commercialMeta} prefix="Venta" />
          <SemanticBadge meta={instructionMeta} prefix="Personalización" />
          <SemanticBadge meta={productionMeta} prefix="Taller" />
          {order.contactStatus || order.contactNote ? (
            <ContactStatusBadge status={order.contactStatus} note={order.contactNote} />
          ) : null}
        </div>

        {order.instructionNote ? (
          <div className="mt-3.5 rounded-[7px] border border-amber-500/40 bg-[#fff0cf]/70 p-3 text-xs font-medium text-[#92520b] dark:bg-amber-950/45 dark:text-amber-100">
            {order.instructionNote}
          </div>
        ) : null}

        {order.relatedPackOrders.length > 0 ? (
          <div className="mt-3.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
            <span className="font-semibold">Pedidos relacionados en el pack: </span>
            {order.relatedPackOrders.map((rel, idx) => (
              <span key={rel.id}>
                {idx > 0 ? ', ' : ''}
                {isDrawer && onSelectOrder ? (
                  <button
                    type="button"
                    onClick={() => onSelectOrder(rel.id)}
                    className="font-medium text-[var(--accent)] underline"
                  >
                    {rel.externalRef}
                  </button>
                ) : (
                  <Link
                    href={`/pedidos/${rel.id}`}
                    className="font-medium text-[var(--accent)] underline"
                  >
                    {rel.externalRef}
                  </Link>
                )}
              </span>
            ))}
          </div>
        ) : null}
      </section>

      {order.conversation?.uncertainSend || order.contactStatus === 'uncertain' ? (
        <section
          role="alert"
          className="rounded-[9px] border border-amber-600/45 bg-[#fff0cf]/75 p-4 text-sm text-[#92520b] dark:bg-amber-950/50 dark:text-amber-100"
        >
          <p className="font-semibold">
            Entrega incierta, requiere revisión · reintento automático bloqueado
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            {order.conversation?.uncertainSend?.reasonLabel ??
              order.contactNote ??
              'La respuesta del envío no fue confirmada. Verifica el historial antes de volver a contactar al comprador.'}
          </p>
        </section>
      ) : requiresReviewBanner ? (
        <section
          role="status"
          className="rounded-[9px] border border-amber-600/40 bg-[#fff0cf]/70 p-4 text-sm text-[#92520b] dark:bg-amber-950/45 dark:text-amber-100"
        >
          <p className="font-semibold">
            {order.contactNote ?? 'Atención manual requerida antes de contactar'}
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            {order.contactStatus === 'guide_missing'
              ? 'No se envió mensaje automático al comprador porque la publicación no tiene guía visual o plantilla completa.'
              : order.contactStatus === 'rejected'
                ? 'El canal rechazó la solicitud con adjunto; revisa la guía y la publicación antes de volver a enviar.'
                : 'Revisa el historial y la configuración de la publicación antes de continuar.'}
          </p>
        </section>
      ) : null}

      {/* Selector de sección unificado */}
      <div
        role="tablist"
        aria-label="Secciones del detalle"
        className={`flex flex-nowrap gap-1.5 overflow-x-auto rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 ${
          isDrawer ? '' : 'lg:hidden'
        }`}
      >
        {isDrawer ? (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => setActiveTab('all')}
            className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-[6px] px-3 text-xs font-semibold transition-colors ${
              activeTab === 'all'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Todo
          </button>
        ) : null}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'parts'}
          onClick={() => setActiveTab('parts')}
          className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-[6px] px-2.5 text-xs font-semibold transition-colors ${
            activeTab === 'parts'
              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Partidas ({order.lines.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'chat'}
          onClick={() => setActiveTab('chat')}
          className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-[6px] px-2.5 text-xs font-semibold transition-colors ${
            activeTab === 'chat'
              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Conversación ({totalMessages}
          {totalGuideCount > 0
            ? ` · ${totalGuideCount} ${totalGuideCount === 1 ? 'guía' : 'guías'}`
            : ''}
          )
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
          className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-[6px] px-2.5 text-xs font-semibold transition-colors ${
            activeTab === 'history'
              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Historial ({historyEvents.length})
        </button>
      </div>

      {isDrawer ? (
        <div className="space-y-4">
          {showPartsSection ? linesSection : null}
          {showChatSection ? conversationSection : null}
          {showHistorySection ? historySection : null}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)]">
          <div className={`space-y-4 ${activeTab === 'chat' || activeTab === 'history' ? 'block' : 'hidden lg:block'}`}>
            <div className={activeTab === 'history' ? 'hidden lg:block' : 'block'}>
              {conversationSection}
            </div>
            <div className={activeTab === 'chat' ? 'hidden lg:block' : 'block'}>
              {historySection}
            </div>
          </div>

          <div className={showPartsSection ? 'block' : 'hidden lg:block'}>
            {linesSection}
          </div>
        </div>
      )}
    </div>
  );
}
