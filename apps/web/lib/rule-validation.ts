import type { LabListingRule } from './contracts';

export const MAX_GUIDE_BYTES = 512 * 1024;
export const MAX_RULE_JSON_BYTES = 4096;
export const MAX_VARIANTS = 50;
export const MAX_FONTS = 40;
export const MAX_TEMPLATE_CHARS = 2000;

const RULE_ID_REGEX = /^[A-Za-z0-9_-]{1,80}$/;
const GUIDE_ID_REGEX = /^[a-z0-9-]{1,72}-v[1-9][0-9]{0,5}$/;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export interface VariantDraft {
  id: string;
  key: string;
  personalized: boolean;
}

export interface RuleFormInput {
  id: string;
  sku: string;
  name: string;
  variants: Array<{ key: string; personalized: boolean }>;
  guide?: string | null;
  fonts?: string[];
  template?: string;
}

export type RuleValidationResult =
  | { ok: true; payload: LabListingRule; hasPersonalized: boolean }
  | { ok: false; message: string; field?: string };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isValidPngHeader(bytes: Uint8Array): boolean {
  if (bytes.length < PNG_MAGIC.length) return false;
  return PNG_MAGIC.every((byte, idx) => bytes[idx] === byte);
}

export function validatePngBuffer(bytes: Uint8Array): string | null {
  if (bytes.byteLength === 0) {
    return 'El archivo PNG está vacío.';
  }
  if (bytes.byteLength > MAX_GUIDE_BYTES) {
    return 'La imagen PNG supera el límite máximo de 512 KiB.';
  }
  if (!isValidPngHeader(bytes)) {
    return 'El archivo seleccionado no tiene un encabezado PNG válido.';
  }
  return null;
}

export function validateRuleFormInput(input: RuleFormInput): RuleValidationResult {
  const id = input.id.trim();
  if (!RULE_ID_REGEX.test(id)) {
    return {
      ok: false,
      field: 'id',
      message:
        'El ID de publicación debe tener entre 1 y 80 caracteres alfanuméricos, guiones o guiones bajos (sin espacios).',
    };
  }

  const sku = input.sku.trim();
  if (!sku || sku.length > 100) {
    return {
      ok: false,
      field: 'sku',
      message: 'El SKU es obligatorio y debe tener como máximo 100 caracteres.',
    };
  }

  const name = input.name.trim();
  if (!name || name.length > 160) {
    return {
      ok: false,
      field: 'name',
      message:
        'El nombre del producto es obligatorio y debe tener como máximo 160 caracteres.',
    };
  }

  if (input.variants.length === 0) {
    return {
      ok: false,
      field: 'variants',
      message: 'Agrega al menos una variante para la publicación.',
    };
  }
  if (input.variants.length > MAX_VARIANTS) {
    return {
      ok: false,
      field: 'variants',
      message: `Se permiten hasta ${MAX_VARIANTS} variantes por publicación.`,
    };
  }

  const variantsMap: Record<string, boolean> = {};
  for (const variant of input.variants) {
    const key = variant.key.trim();
    if (!key || key.length > 100) {
      return {
        ok: false,
        field: 'variants',
        message:
          'Cada variante debe tener un nombre exacto no vacío de hasta 100 caracteres.',
      };
    }
    if (['constructor', '__proto__', 'prototype'].includes(key)) {
      return {
        ok: false,
        field: 'variants',
        message: `El nombre de variante «${key}» está reservado.`,
      };
    }
    if (Object.hasOwn(variantsMap, key)) {
      return {
        ok: false,
        field: 'variants',
        message: `La variante «${key}» está repetida. Usa nombres exactos únicos.`,
      };
    }
    variantsMap[key] = variant.personalized;
  }

  const hasPersonalized = Object.values(variantsMap).some(Boolean);
  if (!hasPersonalized) {
    return {
      ok: true,
      hasPersonalized: false,
      payload: {
        id,
        sku,
        name,
        variants: variantsMap,
      },
    };
  }

  const guide = (input.guide ?? '').trim();
  if (!GUIDE_ID_REGEX.test(guide)) {
    return {
      ok: false,
      field: 'guide',
      message:
        'Selecciona una guía existente o sube un PNG válido para las variantes con grabado.',
    };
  }

  const rawFonts = (input.fonts ?? []).map((f) => f.trim()).filter(Boolean);
  if (rawFonts.length === 0) {
    return {
      ok: false,
      field: 'fonts',
      message:
        'Captura al menos una tipografía permitida tal como aparece en la guía.',
    };
  }
  if (rawFonts.length > MAX_FONTS) {
    return {
      ok: false,
      field: 'fonts',
      message: `Se permiten hasta ${MAX_FONTS} tipografías por regla.`,
    };
  }
  if (rawFonts.some((f) => f.length > 80)) {
    return {
      ok: false,
      field: 'fonts',
      message: 'Cada tipografía debe tener como máximo 80 caracteres.',
    };
  }
  if (new Set(rawFonts).size !== rawFonts.length) {
    return {
      ok: false,
      field: 'fonts',
      message: 'Hay tipografías duplicadas; elimina las repetidas.',
    };
  }

  const template = (input.template ?? '').trim();
  if (!template || template.length > MAX_TEMPLATE_CHARS) {
    return {
      ok: false,
      field: 'template',
      message:
        'La plantilla del mensaje es obligatoria y debe tener como máximo 2000 caracteres.',
    };
  }
  const strippedPlaceholders = template.replace(/\{(?:names|units|pieces)\}/g, '');
  if (/[{}]/.test(strippedPlaceholders)) {
    return {
      ok: false,
      field: 'template',
      message:
        'La plantilla solo admite los marcadores {units}, {names} y {pieces} sin llaves sueltas.',
    };
  }

  const payload: LabListingRule = {
    id,
    sku,
    name,
    variants: variantsMap,
    guide,
    fonts: rawFonts,
    template,
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
  if (jsonBytes > MAX_RULE_JSON_BYTES) {
    return {
      ok: false,
      field: 'template',
      message: `El cuerpo JSON excede el límite de ${MAX_RULE_JSON_BYTES} bytes.`,
    };
  }

  return { ok: true, hasPersonalized: true, payload };
}

export function parseIncomingListingRulePayload(raw: unknown): RuleValidationResult {
  if (!isPlainRecord(raw)) {
    return { ok: false, message: 'El cuerpo de la regla debe ser un objeto JSON.' };
  }
  const allowedKeys = new Set([
    'id',
    'sku',
    'name',
    'variants',
    'guide',
    'fonts',
    'template',
  ]);
  if (Object.keys(raw).some((k) => !allowedKeys.has(k))) {
    return { ok: false, message: 'El cuerpo contiene propiedades no permitidas.' };
  }
  if (
    typeof raw.id !== 'string' ||
    typeof raw.sku !== 'string' ||
    typeof raw.name !== 'string' ||
    !isPlainRecord(raw.variants)
  ) {
    return {
      ok: false,
      message: 'Faltan campos obligatorios (id, sku, name o variants).',
    };
  }

  const variants: Array<{ key: string; personalized: boolean }> = [];
  for (const [key, val] of Object.entries(raw.variants)) {
    if (typeof val !== 'boolean') {
      return {
        ok: false,
        field: 'variants',
        message: 'Cada variante debe indicar un valor booleano (con/sin grabado).',
      };
    }
    variants.push({ key, personalized: val });
  }

  const hasPersonalized = variants.some((v) => v.personalized);
  if (!hasPersonalized && (raw.guide != null || raw.template != null || raw.fonts != null)) {
    return {
      ok: false,
      message:
        'Una publicación exclusivamente estándar no debe incluir guía, tipografías ni plantilla.',
    };
  }

  const fonts =
    raw.fonts === undefined
      ? undefined
      : Array.isArray(raw.fonts) && raw.fonts.every((f) => typeof f === 'string')
        ? (raw.fonts as string[])
        : null;
  if (fonts === null) {
    return {
      ok: false,
      field: 'fonts',
      message: 'El campo fonts debe ser una lista de textos.',
    };
  }

  return validateRuleFormInput({
    id: raw.id,
    sku: raw.sku,
    name: raw.name,
    variants,
    guide: typeof raw.guide === 'string' ? raw.guide : undefined,
    fonts,
    template: typeof raw.template === 'string' ? raw.template : undefined,
  });
}
