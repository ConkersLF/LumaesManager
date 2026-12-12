'use client';

import { useEffect, useRef, useState } from 'react';
import type { LabListingRule } from '../lib/contracts';
import {
  MAX_FONTS,
  MAX_GUIDE_BYTES,
  MAX_TEMPLATE_CHARS,
  MAX_VARIANTS,
  validatePngBuffer,
  validateRuleFormInput,
  type VariantDraft,
} from '../lib/rule-validation';

interface UploadedGuideState {
  id: string;
  guidePath: string;
  fileSignature: string;
}

const DEFAULT_TEMPLATE =
  'Indica {names}, respetando acentos y mayúsculas. Si el grabado es idéntico en todas las piezas, responde «Igual en todas».\n{pieces}';

function uniqueExistingGuides(
  rules: readonly LabListingRule[],
): Array<{ id: string; label: string }> {
  const map = new Map<string, string>();
  for (const rule of rules) {
    if (rule.guide && !map.has(rule.guide)) {
      map.set(rule.guide, `${rule.guide} · ${rule.name} (${rule.sku})`);
    }
  }
  return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
}

export function ListingRuleForm({
  existingRules,
  onCancel,
  onCreated,
}: {
  existingRules: readonly LabListingRule[];
  onCancel: () => void;
  onCreated: (created: LabListingRule) => Promise<void> | void;
}) {
  const existingGuides = uniqueExistingGuides(existingRules);

  const [id, setId] = useState('');
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [variants, setVariants] = useState<VariantDraft[]>([
    { id: 'var-1', key: '', personalized: true },
  ]);

  const [guideMode, setGuideMode] = useState<'upload' | 'existing'>(
    existingGuides.length > 0 ? 'upload' : 'upload',
  );
  const [selectedExistingGuide, setSelectedExistingGuide] = useState<string>(
    existingGuides[0]?.id ?? '',
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadedGuide, setUploadedGuide] = useState<UploadedGuideState | null>(null);

  const [fonts, setFonts] = useState<string[]>(['', '']);
  const [template, setTemplate] = useState<string>(DEFAULT_TEMPLATE);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<string | undefined>(undefined);
  const [requestIdNote, setRequestIdNote] = useState<string | null>(null);

  const idInputRef = useRef<HTMLInputElement | null>(null);
  const templateRef = useRef<HTMLTextAreaElement | null>(null);

  const hasPersonalized = variants.some((v) => v.personalized);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  function handleFileChange(file: File | null) {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setErrorMessage(null);
    setErrorField(undefined);

    if (!file) {
      setSelectedFile(null);
      setUploadedGuide(null);
      return;
    }

    if (file.type && file.type !== 'image/png') {
      setSelectedFile(null);
      setUploadedGuide(null);
      setErrorField('guide');
      setErrorMessage('Selecciona únicamente un archivo PNG válido (image/png).');
      return;
    }
    if (file.size > MAX_GUIDE_BYTES) {
      setSelectedFile(null);
      setUploadedGuide(null);
      setErrorField('guide');
      setErrorMessage('La imagen PNG supera el límite de 512 KiB.');
      return;
    }

    const signature = `${file.name}:${file.size}:${file.lastModified}`;
    if (uploadedGuide && uploadedGuide.fileSignature !== signature) {
      setUploadedGuide(null);
    }

    setSelectedFile(file);
    setLocalPreviewUrl(URL.createObjectURL(file));
  }

  function addVariant() {
    if (variants.length >= MAX_VARIANTS) return;
    setVariants((prev) => [
      ...prev,
      { id: `var-${Date.now()}-${prev.length + 1}`, key: '', personalized: false },
    ]);
  }

  function removeVariant(variantId: string) {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((item) => item.id !== variantId));
  }

  function updateVariant(variantId: string, patch: Partial<VariantDraft>) {
    setVariants((prev) =>
      prev.map((item) => (item.id === variantId ? { ...item, ...patch } : item)),
    );
  }

  function addFontRow() {
    if (fonts.length >= MAX_FONTS) return;
    setFonts((prev) => [...prev, '']);
  }

  function updateFontRow(index: number, value: string) {
    setFonts((prev) => prev.map((f, idx) => (idx === index ? value : f)));
  }

  function removeFontRow(index: number) {
    if (fonts.length <= 1) return;
    setFonts((prev) => prev.filter((_, idx) => idx !== index));
  }

  function insertMarker(marker: '{units}' | '{names}' | '{pieces}') {
    const el = templateRef.current;
    if (!el) {
      setTemplate((prev) => `${prev}${marker}`);
      return;
    }
    const start = el.selectionStart ?? template.length;
    const end = el.selectionEnd ?? template.length;
    const updated = `${template.slice(0, start)}${marker}${template.slice(end)}`;
    setTemplate(updated);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + marker.length;
      el.setSelectionRange(cursor, cursor);
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setErrorField(undefined);
    setRequestIdNote(null);

    const currentSignature = selectedFile
      ? `${selectedFile.name}:${selectedFile.size}:${selectedFile.lastModified}`
      : null;
    const reusableUploadedId =
      guideMode === 'upload' &&
      uploadedGuide &&
      currentSignature === uploadedGuide.fileSignature
        ? uploadedGuide.id
        : null;

    // Validar el resto del formulario antes de subir un PNG nuevo.
    const probeGuideId = !hasPersonalized
      ? undefined
      : guideMode === 'existing'
        ? selectedExistingGuide
        : reusableUploadedId ?? (selectedFile ? 'upload-pending-v1' : '');

    const preCheck = validateRuleFormInput({
      id,
      sku,
      name,
      variants: variants.map((v) => ({ key: v.key, personalized: v.personalized })),
      guide: probeGuideId,
      fonts: hasPersonalized ? fonts : undefined,
      template: hasPersonalized ? template : undefined,
    });

    if (!preCheck.ok) {
      setErrorField(preCheck.field);
      setErrorMessage(preCheck.message);
      if (preCheck.field === 'id') idInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      let resolvedGuideId: string | undefined = preCheck.hasPersonalized
        ? preCheck.payload.guide ?? undefined
        : undefined;

      if (preCheck.hasPersonalized && guideMode === 'upload' && !reusableUploadedId) {
        if (!selectedFile) {
          setErrorField('guide');
          setErrorMessage('Selecciona un archivo PNG para subir la guía.');
          return;
        }
        const rawBytes = new Uint8Array(await selectedFile.arrayBuffer());
        const pngError = validatePngBuffer(rawBytes);
        if (pngError) {
          setErrorField('guide');
          setErrorMessage(pngError);
          return;
        }

        const uploadRes = await fetch('/api/lab/guides', {
          method: 'POST',
          headers: { 'content-type': 'image/png' },
          body: rawBytes,
        });
        const uploadReqId = uploadRes.headers.get('x-request-id');

        if (!uploadRes.ok) {
          const errBody = (await uploadRes.json().catch(() => null)) as {
            message?: string;
          } | null;
          setErrorField('guide');
          setRequestIdNote(uploadReqId);
          setErrorMessage(
            errBody?.message ?? 'No se pudo subir la imagen PNG al laboratorio.',
          );
          return;
        }

        const uploaded = (await uploadRes.json()) as {
          id: string;
          guidePath: string;
        };
        setUploadedGuide({
          id: uploaded.id,
          guidePath: uploaded.guidePath,
          fileSignature: currentSignature ?? '',
        });
        resolvedGuideId = uploaded.id;
      }

      const finalValidation = validateRuleFormInput({
        id,
        sku,
        name,
        variants: variants.map((v) => ({ key: v.key, personalized: v.personalized })),
        guide: preCheck.hasPersonalized ? resolvedGuideId : undefined,
        fonts: preCheck.hasPersonalized ? fonts : undefined,
        template: preCheck.hasPersonalized ? template : undefined,
      });

      if (!finalValidation.ok) {
        setErrorField(finalValidation.field);
        setErrorMessage(finalValidation.message);
        return;
      }

      const ruleRes = await fetch('/api/lab/listing-rules', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(finalValidation.payload),
      });
      const ruleReqId = ruleRes.headers.get('x-request-id');

      if (!ruleRes.ok) {
        const errBody = (await ruleRes.json().catch(() => null)) as {
          message?: string;
        } | null;
        setRequestIdNote(ruleReqId);
        if (ruleRes.status === 409) {
          setErrorField('id');
          setErrorMessage(
            errBody?.message ??
              `La publicación «${finalValidation.payload.id}» ya existe. Cambia el ID para guardar; tus datos y la guía subida se conservaron.`,
          );
          idInputRef.current?.focus();
        } else {
          setErrorMessage(
            errBody?.message ?? 'No se pudo guardar la regla en el servidor.',
          );
        }
        return;
      }

      const created = (await ruleRes.json()) as LabListingRule;
      await onCreated(created);
    } catch {
      setErrorMessage('Error de conexión al guardar la regla. Tus datos siguen en el formulario.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const previewImageSrc =
    guideMode === 'existing' && selectedExistingGuide
      ? `/api/lab/guides/${encodeURIComponent(selectedExistingGuide)}`
      : uploadedGuide
        ? `/api/lab/guides/${encodeURIComponent(uploadedGuide.id)}`
        : localPreviewUrl;

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      aria-label="Alta de regla de personalización"
      className="space-y-5 rounded-xl border border-[var(--accent)]/45 bg-[var(--bg-elevated)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h3 className="text-base font-semibold">Nueva regla de publicación</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Crea una regla en PostgreSQL para probar mensajes y guías sin modificar las
            reglas iniciales.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
        >
          Cancelar
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-600/50 bg-rose-50 p-3.5 text-xs text-rose-950 dark:bg-rose-950/50 dark:text-rose-100"
        >
          <p className="font-semibold">{errorMessage}</p>
          {uploadedGuide ? (
            <p className="mt-1">
              Guía subida conservada (<code className="font-mono">{uploadedGuide.id}</code>
              ): se reutilizará al reintentar.
            </p>
          ) : null}
          {requestIdNote ? (
            <p className="mt-1 font-mono text-[11px] opacity-85">
              Correlación: {requestIdNote}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* 1. Datos de publicación */}
      <fieldset className="grid gap-3 md:grid-cols-3">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
          1. Datos de la publicación
        </legend>

        <div>
          <label htmlFor="rule-id" className="block text-xs font-medium">
            ID de publicación
          </label>
          <input
            ref={idInputRef}
            id="rule-id"
            type="text"
            required
            maxLength={80}
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="Ej. piloto-lapicero"
            aria-invalid={errorField === 'id' ? 'true' : undefined}
            className={`mt-1 w-full min-h-[44px] rounded-lg border bg-[var(--bg-surface)] px-3 text-sm ${
              errorField === 'id'
                ? 'border-rose-600'
                : 'border-[var(--border-strong)]'
            }`}
          />
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Letras, números, guiones y guion bajo (sin espacios).
          </p>
        </div>

        <div>
          <label htmlFor="rule-sku" className="block text-xs font-medium">
            SKU
          </label>
          <input
            id="rule-sku"
            type="text"
            required
            maxLength={100}
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="Ej. LAP-01"
            aria-invalid={errorField === 'sku' ? 'true' : undefined}
            className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="rule-name" className="block text-xs font-medium">
            Nombre del producto
          </label>
          <input
            id="rule-name"
            type="text"
            required
            maxLength={160}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Lapicero piloto"
            aria-invalid={errorField === 'name' ? 'true' : undefined}
            className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
          />
        </div>
      </fieldset>

      {/* 2. Variantes */}
      <fieldset className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              2. Variantes ({variants.length}/{MAX_VARIANTS})
            </legend>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Usa el nombre exacto de cada variante y marca si lleva grabado o es
              estándar.
            </p>
          </div>
          <button
            type="button"
            disabled={variants.length >= MAX_VARIANTS}
            onClick={addVariant}
            className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)] disabled:opacity-50"
          >
            + Agregar variante
          </button>
        </div>

        <div className="space-y-2.5">
          {variants.map((variant, idx) => (
            <div
              key={variant.id}
              className="flex flex-col gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={`${variant.id}-key`}
                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  Nombre exacto de variante {idx + 1}
                </label>
                <input
                  id={`${variant.id}-key`}
                  type="text"
                  maxLength={100}
                  value={variant.key}
                  onChange={(e) => updateVariant(variant.id, { key: e.target.value })}
                  placeholder={idx === 0 ? 'Ej. con-grabado' : 'Ej. sin-grabado'}
                  className="mt-1 w-full min-h-[42px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
                />
              </div>

              <div
                role="group"
                aria-label={`Personalización de variante ${idx + 1}`}
                className="flex gap-1.5"
              >
                <button
                  type="button"
                  aria-pressed={variant.personalized}
                  onClick={() => updateVariant(variant.id, { personalized: true })}
                  className={`min-h-[42px] rounded-md border px-3 text-xs font-semibold ${
                    variant.personalized
                      ? 'border-amber-600 bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  Con grabado
                </button>
                <button
                  type="button"
                  aria-pressed={!variant.personalized}
                  onClick={() => updateVariant(variant.id, { personalized: false })}
                  className={`min-h-[42px] rounded-md border px-3 text-xs font-semibold ${
                    !variant.personalized
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  Sin grabado
                </button>
              </div>

              {variants.length > 1 ? (
                <button
                  type="button"
                  onClick={() => removeVariant(variant.id)}
                  className="min-h-[40px] self-start rounded-md px-2.5 text-xs font-medium text-rose-700 underline hover:bg-rose-50 sm:self-center dark:text-rose-300"
                >
                  Quitar
                </button>
              ) : null}
            </div>
          ))}
        </div>

        {!hasPersonalized ? (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">
              Publicación exclusivamente estándar:
            </strong>{' '}
            como todas las variantes están marcadas como «Sin grabado», se guardará sin
            guía, tipografías ni plantilla.
          </div>
        ) : null}
      </fieldset>

      {/* 3. Guía, tipografías y plantilla (solo si hay al menos una variante con grabado) */}
      {hasPersonalized ? (
        <fieldset className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
          <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            3. Guía visual, tipografías y plantilla
          </legend>

          <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">Guía PNG para el comprador</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={guideMode === 'upload'}
                  onClick={() => setGuideMode('upload')}
                  className={`min-h-[38px] rounded-md border px-3 text-xs font-semibold ${
                    guideMode === 'upload'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  Subir PNG nuevo
                </button>
                <button
                  type="button"
                  disabled={existingGuides.length === 0}
                  aria-pressed={guideMode === 'existing'}
                  onClick={() => setGuideMode('existing')}
                  className={`min-h-[38px] rounded-md border px-3 text-xs font-semibold disabled:opacity-50 ${
                    guideMode === 'existing'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  Usar guía existente ({existingGuides.length})
                </button>
              </div>
            </div>

            {guideMode === 'upload' ? (
              <div className="space-y-2">
                <label htmlFor="rule-guide-file" className="block text-xs font-medium">
                  Archivo PNG (máx. 512 KiB y 8 millones de píxeles)
                </label>
                <input
                  id="rule-guide-file"
                  type="file"
                  accept="image/png"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs file:mr-3 file:min-h-[40px] file:rounded-md file:border file:border-[var(--border-strong)] file:bg-[var(--bg-elevated)] file:px-3 file:text-xs file:font-semibold"
                />
                {uploadedGuide ? (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    PNG subido al servidor (<code className="font-mono">{uploadedGuide.id}</code>
                    ). Si reintentas guardar, se reutilizará sin volver a subirlo.
                  </p>
                ) : null}
              </div>
            ) : (
              <div>
                <label
                  htmlFor="rule-guide-existing"
                  className="block text-xs font-medium"
                >
                  Seleccionar guía existente
                </label>
                <select
                  id="rule-guide-existing"
                  value={selectedExistingGuide}
                  onChange={(e) => setSelectedExistingGuide(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
                >
                  {existingGuides.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {previewImageSrc ? (
              <div className="rounded-md border border-[var(--border-subtle)] bg-white p-2">
                <p className="mb-1 text-[11px] font-medium text-stone-700">
                  Vista previa de la guía
                </p>
                <img
                  src={previewImageSrc}
                  alt="Vista previa de guía seleccionada"
                  className="mx-auto max-h-48 w-auto object-contain"
                />
              </div>
            ) : null}
          </div>

          <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold">
                  Tipografías permitidas ({fonts.length}/{MAX_FONTS})
                </span>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Captúralas exactamente como aparecen en la imagen guía.
                </p>
              </div>
              <button
                type="button"
                disabled={fonts.length >= MAX_FONTS}
                onClick={addFontRow}
                className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)] disabled:opacity-50"
              >
                + Agregar tipografía
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {fonts.map((font, index) => (
                <div key={`font-${index}`} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    aria-label={`Tipografía ${index + 1}`}
                    value={font}
                    onChange={(e) => updateFontRow(index, e.target.value)}
                    placeholder={index === 0 ? 'Ej. 1 · Arial' : 'Ej. 2 · Georgia'}
                    className="w-full min-h-[42px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
                  />
                  {fonts.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeFontRow(index)}
                      className="min-h-[40px] shrink-0 rounded px-2 text-xs text-rose-700 underline dark:text-rose-300"
                    >
                      Quitar
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="rule-template" className="text-xs font-semibold">
                Plantilla del mensaje al comprador
              </label>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {template.length}/{MAX_TEMPLATE_CHARS} caracteres
              </span>
            </div>

            <textarea
              ref={templateRef}
              id="rule-template"
              rows={4}
              maxLength={MAX_TEMPLATE_CHARS}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 text-sm"
            />

            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px] text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                Marcadores admitidos (clic para insertar):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(['{units}', '{names}', '{pieces}'] as const).map((marker) => (
                  <button
                    key={marker}
                    type="button"
                    onClick={() => insertMarker(marker)}
                    className="min-h-[32px] rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 font-mono text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {marker}
                  </button>
                ))}
              </div>
              <ul className="mt-2 space-y-0.5">
                <li>
                  <code className="font-mono">{'{units}'}</code>: total de piezas de la
                  publicación en la venta.
                </li>
                <li>
                  <code className="font-mono">{'{names}'}</code>: «el nombre o texto
                  exacto» o «los N nombres o textos exactos».
                </li>
                <li>
                  <code className="font-mono">{'{pieces}'}</code>: lista numerada por
                  pieza (texto y tipografía).
                </li>
              </ul>
            </div>
          </div>
        </fieldset>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[44px] rounded-lg bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {isSubmitting ? 'Guardando...' : 'Guardar regla'}
        </button>
      </div>
    </form>
  );
}
