import { describe, expect, it } from 'vitest';
import { createToolRouter } from '../../../src/router';
import { TOOL_TITLES, WRITE_TOOLS } from '../../../src/tools/metadata';

const tools = createToolRouter().listTools();

// D9 (user-confirmed 2026-11-28): the 9 tools that change IncidentIQ data, and the 2 that end a ticket.
const WRITES = [
  'ticket_update_status',
  'ticket_set_urgency',
  'ticket_set_sensitivity',
  'ticket_confirm_issue',
  'ticket_cancel',
  'ticket_unassign',
  'ticket_mark_duplicate',
  'notification_mark_read',
  'notification_mark_all_read',
];
const DESTRUCTIVE = ['ticket_cancel', 'ticket_mark_duplicate'];

describe('tool titles and annotations (D9)', () => {
  it('has a title for exactly the advertised tools', () => {
    expect(Object.keys(TOOL_TITLES).sort()).toEqual(tools.map((t) => t.name).sort());
    expect(tools).toHaveLength(109);
  });

  it('advertises a non-empty, unique title on every tool', () => {
    const titles = tools.map((t) => t.title);
    for (const [i, title] of titles.entries()) expect(title, tools[i].name).toMatch(/^[A-Z]\S.*\S$/);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('marks exactly the 9 write tools, and only ticket_cancel and ticket_mark_duplicate as destructive', () => {
    expect(Object.keys(WRITE_TOOLS).sort()).toEqual([...WRITES].sort());
    for (const tool of tools) {
      const expected = WRITES.includes(tool.name)
        ? {
            readOnlyHint: false,
            destructiveHint: DESTRUCTIVE.includes(tool.name),
            idempotentHint: true,
            openWorldHint: true,
          }
        : { readOnlyHint: true, openWorldHint: true };
      expect(tool.annotations, tool.name).toEqual(expected);
    }
  });

  it('keeps the validation constraints alongside the metadata', () => {
    const get = tools.find((t) => t.name === 'ticket_get')!;
    expect((get.inputSchema.properties as Record<string, { pattern?: string }>).ticketId.pattern).toBeDefined();
    expect(get.title).toBe(TOOL_TITLES.ticket_get);
  });
});
