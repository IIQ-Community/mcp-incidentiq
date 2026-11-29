/**
 * Human titles and MCP behaviour hints for every advertised tool (Spec A, D17/D9). Clients show the title
 * and use the hints to decide when to ask before running a tool. tests/unit/tools/metadata.test.ts fails
 * when a tool is added or removed without updating this file.
 */

import type { ToolAnnotations } from './result.js';

/** Tools that change IncidentIQ data. `destructive`: the change ends the ticket (cancel, duplicate). */
export const WRITE_TOOLS: Record<string, { destructive: boolean }> = {
  ticket_update_status: { destructive: false },
  ticket_set_urgency: { destructive: false },
  ticket_set_sensitivity: { destructive: false },
  ticket_confirm_issue: { destructive: false },
  ticket_cancel: { destructive: true },
  ticket_unassign: { destructive: false },
  ticket_mark_duplicate: { destructive: true },
  notification_mark_read: { destructive: false },
  notification_mark_all_read: { destructive: false },
};

/**
 * Tools whose primary request reads one record by ID: the argument holding that ID and the request path before it
 * (no leading slash, so it is not mistaken for a request path).
 * A 404 on exactly that request path is a clean "not found" answer; any other 404 is a failed call (Codex review).
 * Pinned in router.test.ts.
 */
export const RECORD_LOOKUPS: Record<string, { arg: string; path: string }> = {
  customfield_get_details: { arg: 'fieldId', path: 'custom-fields/' },
  customfield_get_type_details: { arg: 'typeId', path: 'custom-fields/types/' },
  customfield_get_options: { arg: 'fieldId', path: 'custom-fields/' },
  issues_get_type_details: { arg: 'typeId', path: 'issues/types/' },
  parts_get_details: { arg: 'partId', path: 'parts/' },
  parts_get_supplier_details: { arg: 'supplierId', path: 'parts/suppliers/' },
  parts_check_stock: { arg: 'partId', path: 'parts/' },
  location_get_details: { arg: 'locationId', path: 'locations/' },
  location_get_room_details: { arg: 'roomId', path: 'locations/rooms/' },
  user_get_details: { arg: 'userId', path: 'users/' },
};

/** The exact path of a record lookup's own request (`/custom-fields/<id>`), or undefined for any other tool. */
export function recordPath(name: string, args: unknown): string | undefined {
  const lookup = RECORD_LOOKUPS[name];
  const id =
    lookup && typeof args === 'object' && args !== null ? (args as Record<string, unknown>)[lookup.arg] : undefined;
  return typeof id === 'string' && id !== '' ? `/${lookup.path}${encodeURIComponent(id)}` : undefined;
}

export const TOOL_TITLES: Record<string, string> = {
  test_connection: 'Test IncidentIQ connection',
  ticket_search: 'Search tickets',
  ticket_get: 'Get ticket',
  ticket_get_statuses: 'List ticket statuses',
  ticket_get_priorities: 'List ticket priorities',
  ticket_get_assets: 'Get ticket assets',
  ticket_get_sla: 'Get ticket SLA',
  ticket_update_status: 'Update ticket status',
  ticket_set_urgency: 'Set ticket urgency',
  ticket_set_sensitivity: 'Set ticket sensitivity',
  ticket_confirm_issue: 'Confirm ticket issue',
  ticket_cancel: 'Cancel ticket',
  ticket_unassign: 'Unassign ticket',
  ticket_mark_duplicate: 'Mark ticket as duplicate',
  ticket_get_wizards: 'List ticket wizards',
  ticket_get_wizards_by_site: 'List ticket wizards for a site',
  user_search_advanced: 'Search users',
  user_get_students: 'List students by grade',
  user_get_staff: 'List staff',
  user_get_all_agents: 'List IT agents',
  user_search_agents: 'Search IT agents',
  user_get_details: 'Get user',
  user_get_current: 'Get API key user',
  user_statistics_grades: 'Count students by grade',
  user_statistics_locations: 'Count users by location',
  user_get_by_location: 'List users at a location',
  user_quick_search: 'Quick user search',
  asset_search_advanced: 'Search assets',
  asset_find_by_tag: 'Find asset by tag',
  asset_search_by_tag: 'Search assets by tag',
  asset_find_by_serial: 'Find asset by serial number',
  asset_search_by_serial: 'Search assets by serial number',
  asset_get_user_devices: "List a user's devices",
  asset_get_favorites: "List a user's favorite assets",
  asset_get_by_room: 'List assets in a room',
  asset_get_by_storage: 'List assets in a storage unit',
  asset_get_status_types: 'List asset status types',
  asset_get_funding_types: 'List asset funding types',
  asset_get_history: 'Get asset history',
  asset_get_inventory_counts: 'Count assets',
  asset_get_spares: 'List asset spares',
  location_get_all: 'List locations',
  location_search_advanced: 'Search locations',
  location_get_details: 'Get location',
  location_get_all_rooms: 'List rooms',
  location_get_room_details: 'Get room',
  location_get_building_rooms: 'List rooms in a building',
  location_get_buildings: 'List buildings',
  location_get_types: 'List location types',
  location_find_special_rooms: 'Find special-purpose rooms',
  location_get_assets: 'List assets at a location',
  location_find_by_code: 'Find location by code',
  team_get_all: 'List teams',
  team_search: 'Search teams',
  team_get: 'Get team',
  team_get_members: 'List team members',
  parts_get_all: 'List parts',
  parts_search: 'Search parts',
  parts_get_details: 'Get part',
  parts_check_stock: 'Check part stock',
  parts_get_low_stock: 'List low-stock parts',
  parts_get_suppliers: 'List part suppliers',
  parts_get_supplier_details: 'Get part supplier',
  parts_get_orders: 'List part purchase orders',
  parts_get_chromebook_parts: 'List Chromebook parts',
  parts_get_ipad_parts: 'List iPad parts',
  parts_find_by_number: 'Find part by number',
  purchaseorder_get_all: 'List purchase orders',
  purchaseorder_search: 'Search purchase orders',
  purchaseorder_get: 'Get purchase order',
  issues_get_site_issues: 'List site issues',
  issues_get_types: 'List issue types',
  issues_search_types: 'Search issue types',
  issues_get_type_details: 'Get issue type',
  issues_get_classroom_tech: 'List classroom technology issues',
  issues_get_student_devices: 'List student device issues',
  customfield_search: 'Search custom fields',
  customfield_get_all: 'List custom fields',
  customfield_get_details: 'Get custom field',
  customfield_get_types: 'List custom field types',
  customfield_get_type_details: 'Get custom field type',
  customfield_get_ticket_values: 'Get ticket custom field values',
  customfield_get_asset_values: 'Get asset custom field values',
  customfield_get_user_values: 'Get user custom field values',
  customfield_get_student_fields: 'List student custom fields',
  customfield_get_required: 'List required custom fields',
  customfield_get_options: 'List custom field options',
  customfield_find_by_name: 'Find custom field by name',
  sla_list: 'List SLAs',
  sla_get_metrics: 'List SLA metrics',
  sla_get_metric_types: 'List SLA metric types',
  sla_get_ticket_status: 'Get ticket SLA status',
  view_list_all: 'List views',
  view_list_user: 'List my views',
  view_list_tickets: 'List ticket views',
  view_list_assets: 'List asset views',
  view_list_users: 'List user views',
  notification_get_ticket_emails: 'List ticket emails',
  notification_query: 'Search notifications',
  notification_get_unread: 'List unread notifications',
  notification_get_unarchived: 'List unarchived notifications',
  notification_mark_all_read: 'Mark all notifications read',
  notification_mark_read: 'Mark notification read',
  analytics_asset_audit_coverage: 'Asset audit coverage',
  analytics_asset_audit_status: 'Asset audit status',
  analytics_asset_verification_location: 'Asset verification by location',
  analytics_asset_verification_type: 'Asset verification by type',
  analytics_list_reports: 'List analytics reports',
  analytics_get_report: 'Get analytics report',
};

/** D9 hints: every tool reaches IncidentIQ (open world); writes are idempotent; only two are destructive. */
export function annotationsFor(name: string): ToolAnnotations {
  const write = WRITE_TOOLS[name];
  if (!write) return { readOnlyHint: true, openWorldHint: true };
  return { readOnlyHint: false, destructiveHint: write.destructive, idempotentHint: true, openWorldHint: true };
}
