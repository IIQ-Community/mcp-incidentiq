/**
 * Notification & Email Management Tools for IncidentIQ
 * Communication and alert management for K-12 districts
 */

import type { IncidentIQClient } from '../api/client.js';
import { displayDay, isPresent, lines, segments, shown } from '../api/format.js';
import { formatListPage, iiqServerTotal, normalizePageIndex, normalizePageSize } from '../api/paging.js';
import type { IIQNotification, IIQNotificationEmail, PaginatedResponse } from '../types/common.js';
import { errorResult, textResult, type ToolDefinition, type ToolResult } from './result.js';

/** MCP tool definitions for notifications and ticket emails. */
export const notificationTools: ToolDefinition[] = [
  {
    name: 'notification_get_ticket_emails',
    description: 'Get all email communications for a specific ticket',
    inputSchema: {
      type: 'object',
      required: ['ticket_id'],
      properties: {
        ticket_id: {
          type: 'string',
          description: 'The GUID of the ticket',
        },
      },
    },
  },
  {
    name: 'notification_query',
    description: 'Query and search notifications with filters',
    inputSchema: {
      type: 'object',
      properties: {
        include_read: {
          type: 'boolean',
          description: 'Include read notifications',
          default: true,
        },
        include_archived: {
          type: 'boolean',
          description: 'Include archived notifications',
          default: false,
        },
        include_unarchived: {
          type: 'boolean',
          description: 'Include unarchived notifications',
          default: true,
        },
        pageIndex: {
          type: 'number',
          description: 'Page to return, 0-based (default 0)',
        },
        pageSize: {
          type: 'number',
          description: 'Notifications per page (default 20)',
        },
      },
    },
  },
  {
    name: 'notification_get_unread',
    description: 'Get all unread notifications for the current user',
    inputSchema: {
      type: 'object',
      properties: {
        pageIndex: {
          type: 'number',
          description: 'Page to return, 0-based (default 0)',
        },
        pageSize: {
          type: 'number',
          description: 'Notifications per page (default 20)',
        },
      },
    },
  },
  {
    name: 'notification_get_unarchived',
    description: 'Get all unarchived notifications',
    inputSchema: {
      type: 'object',
      properties: {
        pageIndex: {
          type: 'number',
          description: 'Page to return, 0-based (default 0)',
        },
        pageSize: {
          type: 'number',
          description: 'Notifications per page (default 20)',
        },
      },
    },
  },
  {
    name: 'notification_mark_all_read',
    description: 'Mark all notifications as read',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'notification_mark_read',
    description: 'Mark a specific notification as read',
    inputSchema: {
      type: 'object',
      required: ['notification_id'],
      properties: {
        notification_id: {
          type: 'string',
          description: 'The GUID of the notification to mark as read',
        },
      },
    },
  },
];

const idLine = (id: unknown): string | undefined => (isPresent(id) ? `  ID: ${String(id)}` : undefined);
const daySuffix = (value: unknown): string => {
  const day = displayDay(value);
  return day ? ` — ${day}` : '';
};

function notificationRow(notification: IIQNotification): string {
  const title = shown(notification.Subject) ?? shown(notification.NotificationType) ?? '(no subject)';
  const unread = notification.IsRead === false ? '[Unread] ' : '';
  const attributes = notification.Attributes;
  const ticketNumber = shown(attributes?.TicketNumber);
  const ticketSubject = shown(attributes?.TicketSubject);
  const status = shown(attributes?.StatusName);
  const ticketLine = ticketNumber
    ? `  Ticket #${ticketNumber}${ticketSubject ? `: ${ticketSubject}` : ''}${status ? ` (${status})` : ''}`
    : undefined;
  const details = shown(notification.Details);
  return lines([
    `• ${unread}${title}${daySuffix(notification.CreatedDate)}`,
    ticketLine,
    details && `  Details: ${details}`,
    idLine(notification.NotificationId),
  ]);
}

function emailRow(email: IIQNotificationEmail): string {
  const from = shown(email.From);
  const recipients = Array.isArray(email.To)
    ? email.To.filter((address): address is string => typeof address === 'string' && isPresent(address)).map((a) =>
        a.trim(),
      )
    : [];
  const routing = segments([from && `From: ${from}`, recipients.length ? `To: ${recipients.join(', ')}` : undefined]);
  return lines([
    `• ${shown(email.Subject) ?? '(no subject)'}${daySuffix(email.CreatedDate)}`,
    routing && `  ${routing}`,
    idLine(email.EmailId),
  ]);
}

type Paging = { pageIndex: number; pageSize: number };

/** One server-paged notification list: `read` fetches page `i` with the same filters each time. */
async function notificationPage(
  args: any,
  emptyText: string,
  read: (paging: Paging) => Promise<PaginatedResponse<IIQNotification>>,
): Promise<ToolResult> {
  const pageIndex = normalizePageIndex(args.pageIndex);
  const pageSize = normalizePageSize(args.pageSize || 20);
  const readPage = (i: number) => read({ pageIndex: i, pageSize });
  const response = await readPage(pageIndex);
  return formatListPage({
    rows: response?.Items ?? [],
    total: await iiqServerTotal(response, pageIndex, readPage),
    pageIndex,
    pageSize,
    noun: 'notifications',
    emptyText,
    render: notificationRow,
  });
}

async function notificationResult(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  switch (name) {
    case 'notification_get_ticket_emails': {
      if (!args.ticket_id) throw new Error('ticket_id is required');
      const emails = await client.getTicketEmails(args.ticket_id);
      return textResult(
        emails.length
          ? `Emails for ticket ${args.ticket_id} (${emails.length}):\n\n${emails.map(emailRow).join('\n\n')}`
          : `No emails found for ticket ${args.ticket_id}.`,
      );
    }
    case 'notification_query': {
      const filters = {
        IncludeRead: args.include_read !== false,
        IncludeArchived: args.include_archived === true,
        IncludeUnarchived: args.include_unarchived !== false,
      };
      return notificationPage(args, 'No notifications found.', (paging) => client.queryNotifications(filters, paging));
    }
    case 'notification_get_unread':
      return notificationPage(args, 'No unread notifications.', (paging) => client.getUnreadNotifications(paging));
    case 'notification_get_unarchived':
      return notificationPage(args, 'No unarchived notifications.', (paging) =>
        client.getUnarchivedNotifications(paging),
      );
    case 'notification_mark_all_read':
      return (await client.markAllNotificationsRead())
        ? textResult('All notifications marked as read.')
        : errorResult('Failed to mark notifications as read.');
    case 'notification_mark_read': {
      if (!args.notification_id) throw new Error('notification_id is required');
      const id = args.notification_id;
      return (await client.markNotificationRead(id))
        ? textResult(`Notification ${id} marked as read.`)
        : errorResult(`Failed to mark notification ${id} as read.`);
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export async function handleNotificationTool(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  try {
    return await notificationResult(name, args ?? {}, client);
  } catch (error: any) {
    return errorResult(`Error: ${error.message}`);
  }
}
