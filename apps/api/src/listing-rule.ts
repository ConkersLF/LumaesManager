import { BadRequestException } from '@nestjs/common';

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function validText(value: unknown, max: number): value is string {
  return typeof value === 'string' && !!value.trim() && value === value.trim() && value.length <= max;
}

export function parseListingRule(value: unknown) {
  if (!record(value)) throw new BadRequestException();
  const {id,sku,name,variants,template,guide,fonts} = value;
  if (Object.keys(value).some(k=>!['id','sku','name','variants','template','guide','fonts'].includes(k)) ||
      typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(id) ||
      !validText(sku,100) || !validText(name,160) || !record(variants)) throw new BadRequestException();
  const entries = Object.entries(variants);
  if (!entries.length || entries.length > 50 || entries.some(([key,enabled])=>
    !validText(key,100) || ['constructor','__proto__','prototype'].includes(key) || typeof enabled !== 'boolean')) throw new BadRequestException();
  const base = {id,sku,name,variants: variants as Record<string,boolean>};
  if (!Object.values(variants).includes(true)) {
    if (guide != null || template != null || fonts != null) throw new BadRequestException();
    return base;
  }
  if (!validText(template,2000) || typeof guide !== 'string' || !/^[a-z0-9-]{1,72}-v[1-9][0-9]{0,5}$/.test(guide) ||
      !Array.isArray(fonts) || !fonts.length || fonts.length > 40 || !fonts.every(f=>validText(f,80)) ||
      new Set(fonts).size !== fonts.length || /[{}]/.test(template.replace(/\{(?:names|units|pieces)\}/g,''))) throw new BadRequestException();
  return {...base, guide, template, fonts:fonts as string[]};
}
