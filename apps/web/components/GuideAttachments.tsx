'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { LabConversationMessage, LabListingRule } from '../lib/contracts';
import { buildGuideProxyPath, resolveImageElementStatus } from '../lib/format';

type MessageAttachment = LabConversationMessage['attachments'][number];

function GuideThumbCard({
  attachment,
  proxyPath,
  rule,
}: {
  attachment: MessageAttachment;
  proxyPath: string;
  rule: LabListingRule | undefined;
}) {
  const [reloadAttempt, setReloadAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [modalOpen, setModalOpen] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const enlargeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const thumbImgRef = useRef<HTMLImageElement | null>(null);
  const modalImgRef = useRef<HTMLImageElement | null>(null);
  const modalTitleId = useId();

  const displayName = attachment.filename ?? `${attachment.id}.png`;
  const title = rule ? `Guía · ${rule.name}` : `Guía · ${displayName}`;
  const altText = rule
    ? `Guía de grabado para ${rule.name} (${displayName})`
    : `Guía de grabado (${displayName})`;
  const imageSrc =
    reloadAttempt > 0 ? `${proxyPath}?reload=${reloadAttempt}` : proxyPath;

  useEffect(() => {
    const resolved = resolveImageElementStatus(thumbImgRef.current);
    if (resolved !== 'loading') {
      setStatus(resolved);
    }
  }, [imageSrc]);

  useEffect(() => {
    if (!modalOpen) return;
    const resolved = resolveImageElementStatus(modalImgRef.current);
    if (resolved !== 'loading') {
      setStatus(resolved);
    }
  }, [modalOpen, imageSrc]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  function closeModal() {
    setModalOpen(false);
    enlargeTriggerRef.current?.focus();
  }

  function reloadPreview() {
    setStatus('loading');
    setReloadAttempt((prev) => prev + 1);
  }

  return (
    <li className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
              {title}
            </p>
            <p className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
              {displayName}
            </p>
          </div>
          <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--text-secondary)]">
            PNG
          </span>
        </div>

        <div className="mt-2.5 overflow-hidden rounded-md border border-[var(--border-subtle)] bg-white p-1.5">
          {status === 'error' ? (
            <div
              role="alert"
              className="flex min-h-[112px] flex-col items-center justify-center gap-2 rounded bg-rose-50 p-3 text-center text-xs text-rose-950"
            >
              <p className="font-medium">
                No se pudo cargar la vista previa de esta guía.
              </p>
              <button
                type="button"
                onClick={reloadPreview}
                className="min-h-[36px] rounded-md bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
              >
                Recargar imagen
              </button>
              <p className="text-[11px] opacity-85">
                Solo recarga la vista previa; no repite el envío al comprador.
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              aria-label={`Ampliar ${altText}`}
              className="block w-full rounded focus-visible:outline-2"
            >
              <img
                ref={thumbImgRef}
                key={imageSrc}
                src={imageSrc}
                alt={altText}
                onLoad={() => setStatus('loaded')}
                onError={() => setStatus('error')}
                className="mx-auto h-28 w-full object-contain"
              />
            </button>
          )}
        </div>

        <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[11px] text-[var(--text-secondary)]">
          {altText}
        </p>
        {rule?.fonts?.length ? (
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Tipografías: {rule.fonts.join(' · ')}
          </p>
        ) : null}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-2">
        <button
          ref={enlargeTriggerRef}
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[38px] flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          Ampliar guía
        </button>
        {status === 'error' ? (
          <button
            type="button"
            onClick={reloadPreview}
            className="min-h-[38px] rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            Reintentar
          </button>
        ) : null}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={modalTitleId}
        onCancel={(event) => {
          event.preventDefault();
          event.stopPropagation();
          closeModal();
        }}
        className="m-auto w-[min(94vw,680px)] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/60"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id={modalTitleId} className="text-base font-semibold">
              {title}
            </h3>
            <p className="break-words [overflow-wrap:anywhere] font-mono text-xs text-[var(--text-secondary)]">
              {displayName}
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
          >
            Cerrar
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-white p-3">
          {status === 'error' ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 p-4 text-center text-sm text-rose-950">
              <p className="font-medium">No se pudo mostrar la imagen ampliada.</p>
              <button
                type="button"
                onClick={reloadPreview}
                className="min-h-[44px] rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800"
              >
                Recargar imagen
              </button>
              <p className="text-xs opacity-85">
                Recarga únicamente la vista previa local sin reenviar al comprador.
              </p>
            </div>
          ) : (
            <img
              ref={modalImgRef}
              key={`modal-${imageSrc}`}
              src={imageSrc}
              alt={altText}
              onLoad={() => setStatus('loaded')}
              onError={() => setStatus('error')}
              className="mx-auto max-h-[68vh] w-auto object-contain"
            />
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span className="break-words [overflow-wrap:anywhere]">{altText}</span>
          {rule?.fonts?.length ? (
            <span className="font-medium text-[var(--text-primary)]">
              Opciones: {rule.fonts.join(' o ')}
            </span>
          ) : null}
        </div>
      </dialog>
    </li>
  );
}

export function GuideAttachments({
  attachments,
  listingRules = [],
}: {
  attachments: MessageAttachment[];
  listingRules?: readonly LabListingRule[];
}) {
  if (attachments.length === 0) return null;

  const guideAttachments: Array<{ att: MessageAttachment; proxyPath: string }> = [];
  const legacyAttachments: MessageAttachment[] = [];

  for (const att of attachments) {
    const proxyPath = buildGuideProxyPath(att);
    if (proxyPath) {
      guideAttachments.push({ att, proxyPath });
    } else {
      legacyAttachments.push(att);
    }
  }

  return (
    <div className="mt-3 space-y-2.5">
      {guideAttachments.length > 0 ? (
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            {guideAttachments.length === 1
              ? 'Guía adjunta (1)'
              : `Guías adjuntas (${guideAttachments.length})`}
          </p>
          <ul
            aria-label="Guías adjuntas del mensaje"
            className={`grid grid-cols-1 gap-3 ${
              guideAttachments.length > 1 ? 'sm:grid-cols-2' : ''
            }`}
          >
            {guideAttachments.map(({ att, proxyPath }) => {
              const rule = listingRules.find((r) => r.guide === att.id);
              return (
                <GuideThumbCard
                  key={att.id}
                  attachment={att}
                  proxyPath={proxyPath}
                  rule={rule}
                />
              );
            })}
          </ul>
        </div>
      ) : null}

      {legacyAttachments.length > 0 ? (
        <ul aria-label="Adjuntos del mensaje" className="flex flex-wrap gap-2">
          {legacyAttachments.map((att) => (
            <li
              key={att.id}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
            >
              <span className="font-medium">{att.filename ?? att.id}</span>
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                {att.mimeType}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
