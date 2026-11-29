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

/** One text block as a failed MCP call (`isError: true`); the text is shown to the client unchanged. */
export function errorResult(body: string): ToolResult {
  return { content: [{ type: 'text', text: body }], isError: true };
}
