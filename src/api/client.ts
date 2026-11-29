import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from 'axios';
import { iiqListAll, iiqPagingParams, matchesText } from './paging.js';
import { apiKeyUserId } from './token.js';
import { pathSegment } from './path.js';
import { assertNoProductWidening, assertNotServicesPath } from './request-guard.js';
import { loadSettings, type Settings } from '../config.js';
import { logNetworkError, logRequest, logRequestError, logResponseError } from './log.js';
import {
  IIQApiResponse,
  IIQItemResponse,
  IIQTicket,
  IIQTicketCreate,
  IIQTicketUpdate,
  IIQTicketStatus,
  IIQTicketCategory,
  IIQTicketPriority,
  IIQUser,
  IIQAsset,
  IIQLocation,
  IIQSearchParams,
  IIQPagedResult,
  IIQAnalyticsReport,
  IIQPart,
  IIQNotification,
  IIQNotificationEmail,
  PaginatedResponse,
} from '../types/common.js';

/**
 * IncidentIQ API Client for K-12 Service Management Platform
 * Supports IT Help Desk, Asset Management, Facilities, HR, and more
 */
export class IncidentIQClient {
  private client: AxiosInstance;
  private readonly ownerId: string | undefined;

  /** The validated settings this client was built from (see src/config.ts). */
  readonly settings: Settings;

  /** `baseURL`/`apiKey` override IIQ_API_BASE_URL/IIQ_API_KEY; both are validated like the environment. */
  constructor(baseURL?: string, apiKey?: string) {
    this.settings = loadSettings({ baseUrl: baseURL, apiKey });
    this.ownerId = apiKeyUserId(this.settings.apiKey);

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${this.settings.apiKey}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (this.settings.siteId) {
      headers['SiteId'] = this.settings.siteId;
    }
    // Optional ProductId header. Verified 2026-11-24: it does not change search scope. Scope comes from the
    // body (omit FilterByProduct = the key's product; or FilterByProduct: true + ProductId), never this header.
    if (this.settings.productIdTickets) {
      headers['ProductId'] = this.settings.productIdTickets;
    }

    this.client = axios.create({
      baseURL: this.settings.baseUrl,
      headers,
      timeout: this.settings.timeoutMs,
    });

    // Add request interceptor for logging
    this.client.interceptors.request.use(
      (config) => {
        // Every request passes here, including tool handlers that call request() directly.
        assertNotServicesPath(this.client.getUri(config));
        assertNoProductWidening(config.data);
        // Redirects are followed inside the adapter, after this interceptor: check each target, then run any
        // caller-supplied hook (wrapping it so a per-request beforeRedirect cannot drop the check).
        const callerBeforeRedirect = config.beforeRedirect;
        config.beforeRedirect = (options, responseDetails, requestDetails) => {
          assertNotServicesPath(String(options.href ?? `${options.protocol}//${options.hostname}${options.path}`));
          // Marks the request so a 404 after a redirect is never read as a clean record miss (notFoundResult).
          Object.assign(config, { redirected: true });
          callerBeforeRedirect?.(options, responseDetails, requestDetails);
        };
        if (this.settings.debugApi) {
          logRequest(config.method, config.url, config.params);
        }
        return config;
      },
      (error) => {
        logRequestError();
        return Promise.reject(error);
      }
    );

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        // Status or error code only: bodies, status text and messages can carry student data or the host.
        if (error.response) {
          logResponseError(error.response.status);
        } else if (error.request) {
          logNetworkError(error.code);
        } else {
          logRequestError();
        }
        return Promise.reject(error);
      }
    );
  }

  /** UserId of the API key's owner (its JWT `sub`), or undefined when the key does not carry one. */
  keyOwnerId(): string | undefined {
    return this.ownerId;
  }

  // Generic request method
  async request<T>(config: AxiosRequestConfig): Promise<T> {
    const response = await this.client.request<T>(config);
    return response.data;
  }

  // Test connection
  async testConnection(): Promise<{ connected: boolean; districtName?: string; error?: string }> {
    try {
      // Try to get ticket statuses as a simple test
      await this.client.get<IIQApiResponse<IIQTicketStatus[]>>('/tickets/statuses');
      return { 
        connected: true,
        districtName: this.client.defaults.baseURL?.split('.')[0]?.split('//')[1]
      };
    } catch (error) {
      const axiosError = error as AxiosError;
      return { 
        connected: false,
        error: axiosError.response?.status === 401 
          ? 'Invalid API key' 
          : `Connection failed: ${axiosError.message}`
      };
    }
  }

  // IT Help Desk - Ticket operations
  async searchTickets(params: IIQSearchParams): Promise<IIQPagedResult<IIQTicket>> {
    // Use the simple /tickets endpoint which we know works
    // This matches the PowerShell module pattern
    const payload = {
      OnlyShowDeleted: false,
      FilterByViewPermission: false,
      ...params
    };
    
    const response = await this.request<IIQPagedResult<IIQTicket>>({
      method: 'POST',
      url: '/tickets',
      data: payload
    });
    
    // API returns paginated data directly, not wrapped in Data property
    return response || { Items: [], TotalCount: 0, PageIndex: 0, PageSize: 0 };
  }

  async getTicket(ticketId: string): Promise<IIQTicket | null> {
    const response = await this.request<IIQItemResponse<IIQTicket>>({
      method: 'GET',
      url: `/tickets/${pathSegment(ticketId)}`
    });
    return response?.Item || null;
  }

  async createTicket(data: IIQTicketCreate): Promise<IIQTicket | null> {
    const response = await this.request<IIQApiResponse<IIQTicket>>({
      method: 'POST',
      url: '/tickets/new',
      data
    });
    return response.Data || null;
  }

  async updateTicket(ticketId: string, data: IIQTicketUpdate): Promise<IIQTicket | null> {
    const response = await this.request<IIQApiResponse<IIQTicket>>({
      method: 'PUT',
      url: `/tickets/${pathSegment(ticketId)}`,
      data
    });
    return response.Data || null;
  }

  async closeTicket(ticketId: string, resolution?: string): Promise<boolean> {
    const response = await this.request<IIQApiResponse<any>>({
      method: 'PUT',
      url: `/tickets/${pathSegment(ticketId)}/close`,
      data: { Resolution: resolution }
    });
    return response.Success;
  }

  async getTicketStatuses(): Promise<IIQTicketStatus[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/tickets/statuses'
    });
    return response?.Items || [];
  }

  async getTicketCategories(): Promise<IIQTicketCategory[]> {
    // This endpoint doesn't exist (404 in production)
    const response = await this.request<any>({
      method: 'GET',
      url: '/tickets/categories'
    });
    return response?.Items || [];
  }

  async getTicketPriorities(): Promise<IIQTicketPriority[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/tickets/priorities'
    });
    return response?.Items || [];
  }

  // User operations (Students, Staff, Parents)
  async searchUsers(params: IIQSearchParams): Promise<IIQPagedResult<IIQUser>> {
    // PowerShell module shows users endpoint uses POST with specific payload format
    const payload = {
      OnlyShowDeleted: false,
      FilterByViewPermission: false,
      ...params
    };
    
    const response = await this.request<IIQPagedResult<IIQUser>>({
      method: 'POST',
      url: '/users',
      data: payload
    });
    
    // API returns paginated data directly, not wrapped in Data property
    return response || { Items: [], TotalCount: 0, PageIndex: 0, PageSize: 0 };
  }

  async getUser(userId: string): Promise<IIQUser | null> {
    const response = await this.request<IIQApiResponse<IIQUser>>({
      method: 'GET',
      url: `/users/${pathSegment(userId)}`
    });
    return response.Data || null;
  }

  async getAgents(): Promise<IIQUser[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/users/agents'
    });
    return response?.Items || [];
  }

  // IT Asset Management operations (Chromebooks, iPads, etc.)
  async searchAssets(params: IIQSearchParams): Promise<IIQPagedResult<IIQAsset>> {
    // PowerShell module shows assets endpoint uses POST with specific payload format
    const payload = {
      OnlyShowDeleted: false,
      FilterByViewPermission: false,
      ...params
    };
    
    const response = await this.request<IIQPagedResult<IIQAsset>>({
      method: 'POST',
      url: '/assets',
      data: payload
    });
    
    // API returns paginated data directly, not wrapped in Data property
    return response || { Items: [], TotalCount: 0, PageIndex: 0, PageSize: 0 };
  }

  async getAsset(assetId: string): Promise<IIQAsset | null> {
    const response = await this.request<IIQApiResponse<IIQAsset>>({
      method: 'GET',
      url: `/assets/${pathSegment(assetId)}`
    });
    return response.Data || null;
  }

  async searchAssetByTag(assetTag: string): Promise<IIQAsset | null> {
    // IIQ ignores a body SearchText on POST /assets; the `keyword` facet does the text match.
    // Keyword matches are fuzzy (several assets can match), so return only an exact tag match.
    const searchParams = {
      Filters: [{ Facet: 'keyword', Value: assetTag }],
      OnlyShowDeleted: false,
      FilterByViewPermission: false
    };

    const response = await this.request<IIQPagedResult<IIQAsset>>({
      method: 'POST',
      url: '/assets',
      params: { $s: 50 },
      data: searchParams
    });

    const wanted = assetTag.trim().toLowerCase();
    return response?.Items?.find((asset) => asset.AssetTag?.toLowerCase() === wanted) ?? null;
  }

  async getAssetCounts(): Promise<Record<string, number>> {
    // This endpoint doesn't exist (404 in production)
    const response = await this.request<Record<string, number>>({
      method: 'GET',
      url: '/assets/counts'
    });
    return response || {};
  }

  // Location operations (Buildings, Rooms)
  async getAllLocations(): Promise<IIQLocation[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/locations/all'
    });
    return response?.Items || [];
  }

  async getLocation(locationId: string): Promise<IIQLocation | null> {
    const response = await this.request<IIQApiResponse<IIQLocation>>({
      method: 'GET',
      url: `/locations/${pathSegment(locationId)}`
    });
    return response.Data || null;
  }

  async searchLocations(params: IIQSearchParams): Promise<IIQPagedResult<IIQLocation>> {
    // IIQ has no location search (POST /locations returns 400, verified 2026-11-06): read the
    // full location list and match SearchText against name/abbreviation client-side.
    const { items, truncated } = await iiqListAll<IIQLocation>(this, '/locations/all');
    const matched = items.filter((loc) => matchesText(params.SearchText, loc.Name, loc.LocationName, loc.Abbreviation));
    const pageIndex = params.PageIndex ?? 0;
    const pageSize = params.PageSize ?? 20;
    return {
      Items: matched.slice(pageIndex * pageSize, pageIndex * pageSize + pageSize),
      TotalCount: matched.length,
      PageIndex: pageIndex,
      PageSize: pageSize,
      ...(truncated ? { Truncated: true } : {}),
    };
  }

  // Parts inventory for repairs
  async getParts(): Promise<IIQPart[]> {
    // PowerShell module shows this uses GET with pagination
    const response = await this.request<IIQPagedResult<IIQPart> | IIQPart[]>({
      method: 'GET',
      url: '/parts'
    });
    
    // Handle both paginated and array responses
    if (Array.isArray(response)) {
      return response;
    }
    return response?.Items || [];
  }

  async getPart(partId: string): Promise<IIQPart | null> {
    const response = await this.request<IIQApiResponse<IIQPart>>({
      method: 'GET',
      url: `/parts/${pathSegment(partId)}`
    });
    return response.Data || null;
  }
  
  async getPartsSuppliers(): Promise<any[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/parts/suppliers'
    });
    return response?.Items || [];
  }

  // Teams (IT support teams)
  async getAllTeams(): Promise<any[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/teams/all'
    });
    return response?.Items || [];
  }

  // Categories (Asset categories)
  async searchCategories(params?: IIQSearchParams): Promise<IIQPagedResult<any>> {
    // PowerShell module: POST /categories
    const payload = {
      OnlyShowDeleted: false,
      FilterByViewPermission: false,
      ...params
    };
    
    const response = await this.request<IIQPagedResult<any>>({
      method: 'POST',
      url: '/categories',
      data: payload
    });
    
    return response || { Items: [], TotalCount: 0, PageIndex: 0, PageSize: 0 };
  }

  // Custom Fields
  async searchCustomFields(entityType: 'User' | 'Asset' | 'Ticket' | 'Room'): Promise<any[]> {
    // PowerShell module: POST /custom-fields with EntityType filter
    const payload = {
      EntityType: entityType,
      OnlyShowDeleted: false,
      FilterByViewPermission: false
    };
    
    const response = await this.request<IIQPagedResult<any> | any[]>({
      method: 'POST',
      url: '/custom-fields',
      data: payload
    });
    
    // Handle both paginated and array responses
    if (Array.isArray(response)) {
      return response;
    }
    return response?.Items || [];
  }

  async getCustomFieldTypes(): Promise<any[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/custom-fields/types'
    });
    return response?.Items || [];
  }

  // Rooms
  async getLocationRooms(): Promise<any[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/locations/rooms'
    });
    return response?.Items || [];
  }

  // Purchase Orders
  async getPurchaseOrders(): Promise<any[]> {
    // PowerShell module: GET /purchaseorders with pagination
    const response = await this.request<IIQPagedResult<any> | any[]>({
      method: 'GET',
      url: '/purchaseorders'
    });
    
    // Handle both paginated and array responses
    if (Array.isArray(response)) {
      return response;
    }
    return response?.Items || [];
  }

  // Manufacturers
  async getGlobalManufacturers(): Promise<any[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/assets/manufacturers/global'
    });
    return response?.Items || [];
  }

  // Issue Types (for tickets)
  async getIssueTypes(): Promise<any[]> {
    // GET endpoints return paginated object with Items array
    const response = await this.request<any>({
      method: 'GET',
      url: '/issues/types'
    });
    return response?.Items || [];
  }

  // Analytics for district reporting
  async getAnalyticsReport(reportType: string, params?: Record<string, any>): Promise<IIQAnalyticsReport | null> {
    const response = await this.request<IIQApiResponse<IIQAnalyticsReport>>({
      method: 'GET',
      url: `/analytics/${pathSegment(reportType)}`,
      params
    });
    return response.Data || null;
  }

  // ========== SLA Management (NEW) ==========
  
  // Get all SLAs
  async getSLAs(): Promise<any[]> {
    const response = await this.request<IIQPagedResult<any>>({
      method: 'GET',
      url: '/slas'
    });
    return response.Items || [];
  }

  // Get SLA metrics
  async getSLAMetrics(): Promise<any[]> {
    const response = await this.request<IIQPagedResult<any>>({
      method: 'GET',
      url: '/metrics'
    });
    return response.Items || [];
  }

  // Get SLA metric types
  async getSLAMetricTypes(): Promise<any[]> {
    const response = await this.request<IIQPagedResult<any>>({
      method: 'GET',
      url: '/metrics/types'
    });
    return response.Items || [];
  }

  /**
   * Ticket SLA record, or null. IIQ wraps it as `{ Item }`; a null `Item`, an array or an empty body is
   * not a record. Note IIQ returns `{ Item: { TicketId } }` when no SLA is assigned (probed 2026-11-27).
   */
  async getTicketSLA(ticketId: string): Promise<Record<string, unknown> | null> {
    const response = await this.request<unknown>({
      method: 'GET',
      url: `/tickets/${pathSegment(ticketId)}/sla`
    });
    const isRecord = (value: unknown): value is Record<string, unknown> =>
      typeof value === 'object' && value !== null && !Array.isArray(value);
    if (!isRecord(response)) return null;
    if ('Item' in response) return isRecord(response.Item) ? response.Item : null;
    return response;
  }

  // ========== View Management (NEW) ==========
  
  // Get user views
  async getUserViews(): Promise<any[]> {
    const response = await this.request<IIQPagedResult<any>>({
      method: 'GET',
      url: '/users/views'
    });
    return response.Items || [];
  }

  // Get all views
  async getViews(): Promise<any[]> {
    const response = await this.request<IIQPagedResult<any>>({
      method: 'GET',
      url: '/views'
    });
    return response.Items || [];
  }

  // Get ticket views
  async getTicketViews(): Promise<any[]> {
    const response = await this.request<IIQPagedResult<any>>({
      method: 'GET',
      url: '/views/tickets'
    });
    return response.Items || [];
  }

  // Get asset views  
  async getAssetViews(): Promise<any[]> {
    const response = await this.request<IIQPagedResult<any>>({
      method: 'GET',
      url: '/views/assets'
    });
    return response.Items || [];
  }

  // Get user-specific views
  async getUserSpecificViews(): Promise<any[]> {
    const response = await this.request<IIQPagedResult<any>>({
      method: 'GET',
      url: '/views/users'
    });
    return response.Items || [];
  }

  // ========== Notifications & Emails (NEW) ==========
  
  // Get emails for a ticket
  async getTicketEmails(ticketId: string): Promise<IIQNotificationEmail[]> {
    const response = await this.request<IIQPagedResult<IIQNotificationEmail>>({
      method: 'GET',
      url: `/notifications/emails/for/ticket/${pathSegment(ticketId)}`
    });
    return response.Items || [];
  }

  /**
   * One page of notifications matching `filters`. IIQ pages these lists only by `$p`/`$s` in the query
   * string; with no `paging` it returns its default first page.
   */
  async queryNotifications(
    filters?: { IncludeRead?: boolean; IncludeArchived?: boolean; IncludeUnarchived?: boolean },
    paging?: { pageIndex: number; pageSize: number }
  ): Promise<PaginatedResponse<IIQNotification>> {
    return this.request<PaginatedResponse<IIQNotification>>({
      method: 'POST',
      url: '/notifications',
      data: filters || { IncludeRead: true, IncludeArchived: false, IncludeUnarchived: true },
      ...(paging ? { params: iiqPagingParams(paging.pageIndex, paging.pageSize) } : {})
    });
  }

  /** One page of unarchived notifications. */
  async getUnarchivedNotifications(paging?: { pageIndex: number; pageSize: number }): Promise<PaginatedResponse<IIQNotification>> {
    return this.request<PaginatedResponse<IIQNotification>>({
      method: 'GET',
      url: '/notifications/unarchived',
      ...(paging ? { params: iiqPagingParams(paging.pageIndex, paging.pageSize) } : {})
    });
  }

  /** One page of unread notifications. */
  async getUnreadNotifications(paging?: { pageIndex: number; pageSize: number }): Promise<PaginatedResponse<IIQNotification>> {
    return this.request<PaginatedResponse<IIQNotification>>({
      method: 'GET',
      url: '/notifications/unread',
      ...(paging ? { params: iiqPagingParams(paging.pageIndex, paging.pageSize) } : {})
    });
  }

  // Mark all notifications as read
  async markAllNotificationsRead(): Promise<boolean> {
    const response = await this.request<any>({
      method: 'POST',
      url: '/notifications/all-read'
    });
    return response.StatusCode === 200;
  }

  // Mark specific notification as read
  async markNotificationRead(notificationId: string): Promise<boolean> {
    const response = await this.request<any>({
      method: 'POST',
      url: `/notifications/${pathSegment(notificationId)}/read`
    });
    return response.StatusCode === 200;
  }
}
