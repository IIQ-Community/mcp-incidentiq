/**
 * Tool-argument validation (Spec A, C2). The router checks every call against the tool's advertised
 * `inputSchema` before the handler runs, so a wrong type, a missing required field, a bad enum value, a
 * malformed GUID or an out-of-range page never reaches IncidentIQ. Nothing is coerced: the string "false"
 * is not a boolean. Undeclared properties are dropped.
 */

import Ajv, { type ErrorObject, type ValidateFunction } from 'ajv';
import { GUID_PATTERN } from '../api/lookups.js';
import type { ToolDefinition } from './result.js';

type Property = Record<string, any>;

// strictNumbers: a JSON literal such as 1e400 parses to Infinity, which must not count as a number (Codex review).
const ajv = new Ajv({
  allErrors: true,
  removeAdditional: 'all',
  coerceTypes: false,
  useDefaults: false,
  strict: false,
  strictNumbers: true,
  verbose: true,
});
const compiled = new WeakMap<ToolDefinition, ValidateFunction>();

/**
 * D4: a string property described as a GUID or named `*Id`, except the customfield `entityType` fields,
 * which also take an entity name (Ticket, Asset, User).
 */
function isGuidString(key: string, prop: Property): boolean {
  return prop.type === 'string' && key !== 'entityType' && (/GUID/i.test(prop.description ?? '') || key.endsWith('Id'));
}

/** D4: array items of a property named `*Ids`. */
function isGuidArray(key: string, prop: Property): boolean {
  return prop.type === 'array' && key.endsWith('Ids') && prop.items?.type === 'string';
}

/** D11: the documented page-size maximum, read from the description ("max: 100"). */
function documentedMax(prop: Property): number | undefined {
  const match = /\bmax: (\d+)/.exec(prop.description ?? '');
  return match ? Number(match[1]) : undefined;
}

function constrainProperty(key: string, prop: Property): Property {
  if (isGuidString(key, prop)) return { ...prop, pattern: GUID_PATTERN };
  if (isGuidArray(key, prop)) return { ...prop, items: { ...prop.items, pattern: GUID_PATTERN } };
  if (key === 'pageSize' && prop.type === 'number') {
    const max = documentedMax(prop);
    return { ...prop, minimum: 1, ...(max === undefined ? {} : { maximum: max }) };
  }
  // No whole-number rule: handlers round fractional paging (issue #98, Codex F1), so 1.9 stays valid.
  if (key === 'pageIndex' && prop.type === 'number') return { ...prop, minimum: 0 };
  return prop;
}

/** A copy of `tool` whose schema carries the GUID patterns and paging bounds that are enforced. */
export function constrainSchema(tool: ToolDefinition): ToolDefinition {
  const properties = (tool.inputSchema.properties ?? {}) as Record<string, Property>;
  const constrained = Object.fromEntries(
    Object.entries(properties).map(([key, prop]) => [key, constrainProperty(key, prop)]),
  );
  return { ...tool, inputSchema: { ...tool.inputSchema, properties: constrained } };
}

/** `tool.field` (or `tool.field[]` for arrays) for every D4 GUID field, for the pinned inventory test. */
export function guidFields(tools: ToolDefinition[]): string[] {
  return tools.flatMap((tool) =>
    Object.entries((tool.inputSchema.properties ?? {}) as Record<string, Property>).flatMap(([key, prop]) => {
      if (isGuidString(key, prop)) return [`${tool.name}.${key}`];
      if (isGuidArray(key, prop)) return [`${tool.name}.${key}[]`];
      return [];
    }),
  );
}

function fieldOf(error: ErrorObject): string {
  const path = error.instancePath.split('/').filter(Boolean);
  return path.reduce(
    (field, part) => (/^\d+$/.test(part) ? `${field}[${part}]` : field ? `${field}.${part}` : part),
    '',
  );
}

function bounds(schema: Property): string {
  const { minimum: min, maximum: max } = schema;
  return max === undefined ? `at least ${min}` : `between ${min} and ${max}`;
}

function describe(error: ErrorObject): string {
  const field = fieldOf(error);
  switch (error.keyword) {
    case 'required':
      return `${error.params.missingProperty} is required`;
    case 'type':
      return field ? `${field} must be ${error.params.type}` : 'arguments must be an object';
    case 'pattern':
      return `${field} must be a GUID`;
    case 'enum':
      return `${field} must be one of ${(error.params.allowedValues as unknown[]).join(', ')}`;
    case 'minimum':
    case 'maximum':
      return `${field} must be ${bounds(error.parentSchema as Property)}`;
    default:
      return `${field || 'arguments'} ${error.message ?? 'is invalid'}`;
  }
}

function validatorFor(tool: ToolDefinition): ValidateFunction {
  let validate = compiled.get(tool);
  if (!validate) {
    validate = ajv.compile({ ...constrainSchema(tool).inputSchema, type: 'object' });
    compiled.set(tool, validate);
  }
  return validate;
}

/**
 * Checks `args` against `tool`'s constrained schema. On success, returns a cleaned copy (undeclared
 * properties dropped); otherwise the client-facing `Error: Invalid arguments for <tool>: ...` text.
 */
export function validateArgs(
  tool: ToolDefinition,
  args: unknown,
): { ok: true; args: Record<string, unknown> } | { ok: false; message: string } {
  const copy = args === undefined || args === null ? {} : structuredClone(args);
  const validate = validatorFor(tool);
  if (validate(copy)) return { ok: true, args: copy as Record<string, unknown> };
  const issues = [...new Set((validate.errors ?? []).map(describe))].sort();
  return { ok: false, message: `Error: Invalid arguments for ${tool.name}: ${issues.join('; ')}` };
}
