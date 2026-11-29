import { describe, expect, it } from 'vitest';
import { createToolRouter } from '../../../src/router';
import { constrainSchema, guidFields, validateArgs } from '../../../src/tools/validate';
import type { ToolDefinition } from '../../../src/tools/result';

const router = createToolRouter();
const tools = router.listTools();
const tool = (name: string) => tools.find((t) => t.name === name)!;
const GUID = '0f8fad5b-d9cb-469f-a165-70867728950e';

// D4: every string property described as a GUID or named *Id, plus *Ids array items, except the three
// customfield entityType fields (they also take Ticket, Asset or User). Pinned so a change is deliberate.
const GUID_FIELDS = [
  'analytics_get_report.reportId',
  'asset_get_by_room.roomId',
  'asset_get_by_storage.locationId',
  'asset_get_favorites.userId',
  'asset_get_history.assetId',
  'asset_get_user_devices.userId',
  'asset_search_advanced.assignedUserId',
  'asset_search_advanced.locationId',
  'asset_search_advanced.roomId',
  'asset_search_advanced.viewId',
  'customfield_get_asset_values.assetId',
  'customfield_get_details.fieldId',
  'customfield_get_options.fieldId',
  'customfield_get_ticket_values.ticketId',
  'customfield_get_type_details.typeId',
  'customfield_get_user_values.userId',
  'customfield_search.fieldType',
  'issues_get_type_details.typeId',
  'location_find_special_rooms.buildingId',
  'location_get_assets.locationId',
  'location_get_building_rooms.buildingId',
  'location_get_details.locationId',
  'location_get_room_details.roomId',
  'notification_get_ticket_emails.ticket_id',
  'notification_mark_read.notification_id',
  'parts_check_stock.partId',
  'parts_get_details.partId',
  'parts_get_supplier_details.supplierId',
  'parts_search.supplierId',
  'purchaseorder_get.purchaseOrderId',
  'sla_get_ticket_status.ticket_id',
  'team_get.teamId',
  'team_get_members.teamId',
  'ticket_cancel.ticketId',
  'ticket_confirm_issue.ticketId',
  'ticket_get.ticketId',
  'ticket_get_assets.ticketId',
  'ticket_get_sla.ticketId',
  'ticket_get_wizards_by_site.siteId',
  'ticket_mark_duplicate.originalTicketId',
  'ticket_mark_duplicate.ticketId',
  'ticket_search.agentIds[]',
  'ticket_search.locationIds[]',
  'ticket_search.statusIds[]',
  'ticket_search.teamIds[]',
  'ticket_set_sensitivity.ticketId',
  'ticket_set_urgency.ticketId',
  'ticket_unassign.ticketId',
  'ticket_update_status.ticketId',
  'user_get_by_location.locationId',
  'user_get_details.userId',
  'user_get_staff.locationId',
  'user_get_students.locationId',
  'user_search_advanced.locationId',
  'user_search_advanced.viewId',
  'user_search_agents.locationId',
  'user_search_agents.teamId',
  'user_statistics_grades.locationId',
];

describe('GUID fields (D4)', () => {
  it('patterns exactly the 58 pinned fields', () => {
    expect(guidFields(tools).sort()).toEqual([...GUID_FIELDS].sort());
    expect(GUID_FIELDS).toHaveLength(58);
  });

  it('leaves user_search_advanced userType free-form: district roles are resolved by name (#96)', () => {
    for (const userType of ['parent', 'Parent / Guardian', 'Janitor']) {
      expect(validateArgs(tool('user_search_advanced'), { userType }), userType).toMatchObject({ ok: true });
    }
  });

  it('leaves the customfield entityType fields free-form', () => {
    for (const name of ['customfield_search', 'customfield_get_all', 'customfield_get_required']) {
      expect(validateArgs(tool(name), { entityType: 'Ticket' })).toMatchObject({ ok: true });
    }
  });

  it('says GUID in every patterned field description', () => {
    for (const t of tools) {
      for (const [key, prop] of Object.entries((t.inputSchema.properties ?? {}) as Record<string, any>)) {
        if (prop.pattern || prop.items?.pattern) expect(prop.description, `${t.name}.${key}`).toMatch(/GUID/);
      }
    }
  });

  it('accepts lowercase and uppercase GUIDs and rejects anything else', () => {
    expect(validateArgs(tool('ticket_get'), { ticketId: GUID })).toMatchObject({ ok: true });
    expect(validateArgs(tool('ticket_get'), { ticketId: GUID.toUpperCase() })).toMatchObject({ ok: true });
    for (const bad of ['not-a-guid', `${GUID}x`, `../${GUID}`, '..', '', `${GUID}\n`]) {
      expect(validateArgs(tool('ticket_get'), { ticketId: bad }), bad).toEqual({
        ok: false,
        message: 'Error: Invalid arguments for ticket_get: ticketId must be a GUID',
      });
    }
    expect(validateArgs(tool('ticket_search'), { statusIds: [GUID, 'open'] })).toEqual({
      ok: false,
      message: 'Error: Invalid arguments for ticket_search: statusIds[1] must be a GUID',
    });
  });
});

describe('paging bounds (D11)', () => {
  it.each([
    ['ticket_search', 100],
    ['asset_search_advanced', 1000],
    ['user_search_advanced', 1000],
  ])('%s pageSize is limited to its documented maximum %i', (name, max) => {
    expect(validateArgs(tool(name), { pageSize: max })).toMatchObject({ ok: true });
    expect(validateArgs(tool(name), { pageSize: max + 1 })).toEqual({
      ok: false,
      message: `Error: Invalid arguments for ${name}: pageSize must be between 1 and ${max}`,
    });
  });

  it('requires pageSize >= 1 and pageIndex >= 0 everywhere, with no invented maximum', () => {
    expect(validateArgs(tool('asset_get_by_room'), { roomId: GUID, pageSize: 0 })).toEqual({
      ok: false,
      message: 'Error: Invalid arguments for asset_get_by_room: pageSize must be at least 1',
    });
    expect(validateArgs(tool('asset_get_by_room'), { roomId: GUID, pageIndex: -1 })).toEqual({
      ok: false,
      message: 'Error: Invalid arguments for asset_get_by_room: pageIndex must be at least 0',
    });
    expect(validateArgs(tool('asset_get_by_room'), { roomId: GUID, pageSize: 5000 })).toMatchObject({ ok: true });
    // Codex review: JSON 1e400 parses to Infinity; it is not a number and never reaches IIQ.
    for (const bad of [Infinity, -Infinity, Number.NaN]) {
      expect(validateArgs(tool('ticket_search'), { pageIndex: bad }), String(bad)).toEqual({
        ok: false,
        message: 'Error: Invalid arguments for ticket_search: pageIndex must be number',
      });
    }
    // Fractions stay valid: handlers round them (issue #98, Codex F1).
    expect(validateArgs(tool('asset_search_by_tag'), { tagPattern: 'x', pageIndex: 1.9, pageSize: 2.8 })).toMatchObject(
      { ok: true },
    );
    for (const t of tools) {
      const props = (t.inputSchema.properties ?? {}) as Record<string, any>;
      if (props.pageSize) expect(props.pageSize.minimum, t.name).toBe(1);
      if (props.pageIndex) expect(props.pageIndex.minimum, t.name).toBe(0);
    }
  });
});

describe('validateArgs', () => {
  it('rejects wrong types without coercing them', () => {
    expect(validateArgs(tool('ticket_set_urgency'), { ticketId: GUID, isUrgent: 'false' })).toEqual({
      ok: false,
      message: 'Error: Invalid arguments for ticket_set_urgency: isUrgent must be boolean',
    });
    expect(validateArgs(tool('ticket_search'), { pageSize: '20' })).toEqual({
      ok: false,
      message: 'Error: Invalid arguments for ticket_search: pageSize must be number',
    });
  });

  it('reports missing required fields and enum values, sorted and joined', () => {
    expect(validateArgs(tool('ticket_get'), {})).toEqual({
      ok: false,
      message: 'Error: Invalid arguments for ticket_get: ticketId is required',
    });
    const result = validateArgs(tool('ticket_unassign'), { ticketId: 'x', unassignFrom: 'nobody' });
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ message: expect.stringMatching(/^Error: Invalid arguments for ticket_unassign: /) });
    expect((result as { message: string }).message).toContain('ticketId must be a GUID; unassignFrom must be one of ');
  });

  it('drops undeclared properties and does not touch the caller object', () => {
    const args = { ticketId: GUID, extra: 'x' };
    const result = validateArgs(tool('ticket_get'), args);
    expect(result).toEqual({ ok: true, args: { ticketId: GUID } });
    expect(args).toEqual({ ticketId: GUID, extra: 'x' });
  });

  it('treats missing arguments as an empty object and rejects non-objects', () => {
    expect(validateArgs(tool('sla_list'), undefined)).toEqual({ ok: true, args: {} });
    expect(validateArgs(tool('sla_list'), null)).toEqual({ ok: true, args: {} });
    expect(validateArgs(tool('sla_list'), [1])).toEqual({
      ok: false,
      message: 'Error: Invalid arguments for sla_list: arguments must be an object',
    });
  });

  it('constrains a copy and leaves the module definition unchanged', () => {
    const original: ToolDefinition = {
      name: 'x_get',
      inputSchema: { type: 'object', properties: { thingId: { type: 'string', description: 'Thing GUID' } } },
    };
    const constrained = constrainSchema(original);
    expect((constrained.inputSchema.properties as any).thingId.pattern).toBeDefined();
    expect((original.inputSchema.properties as any).thingId.pattern).toBeUndefined();
  });
});
