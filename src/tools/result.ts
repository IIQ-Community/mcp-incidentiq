/** MCP tool-call result shape returned to the client. */
export interface ToolResult {
  [key: string]: unknown;
  content: { type: 'text'; text: string }[];
  /** MCP: true when the call failed (the text says why). Set by `errorResult`, never inferred from text. */
  isError?: boolean;
}

/** MCP tool behaviour hints (see src/tools/metadata.ts). */
export interface ToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

/** Tool definition as advertised by ListTools (the modules declare `inputSchema.type` as a plain string). */
export interface ToolDefinition {
  name: string;
  title?: string;
  description?: string;
  inputSchema: Record<string, unknown>;
  annotations?: ToolAnnotations;
}

export type ToolHandler = (name: string, args: any) => Promise<unknown>;

/** One text block as an MCP result. */
export function textResult(body: string): ToolResult {
  return { content: [{ type: 'text', text: body }] };
}

/**
 * A 404 answer. It is a clean "not found" only when the request that failed is exactly the tool's own record
 * request (`recordPath()`); a 404 on a collection, a filtered list or a follow-up request (even one whose path ends
 * in the same ID) means the endpoint is unavailable, which is a failed call (Codex review).
 */
export function notFoundResult(body: string, error: unknown, ownRecordPath: string | undefined): ToolResult {
  const config = (error as { config?: { url?: unknown; redirected?: unknown } } | undefined)?.config;
  const failed = typeof config?.url === 'string' ? config.url.split('?')[0].replace(/\/+$/, '').toLowerCase() : '';
  // A redirected request's 404 came from another path, so it says nothing about the record (Codex review).
  const clean = ownRecordPath !== undefined && config?.redirected !== true && failed === ownRecordPath.toLowerCase();
  return clean ? textResult(body) : errorResult(body);
}

/** One text block as a failed MCP call (`isError: true`); the text is shown to the client unchanged. */
export function errorResult(body: string): ToolResult {
  return { content: [{ type: 'text', text: body }], isError: true };
}
