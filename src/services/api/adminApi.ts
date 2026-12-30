import type {
  AccountStatus,
  AdminAppealItem,
  AdminCallItem,
  AdminExploreCategoryItem,
  AdminExploreOverviewResponse,
  AdminExploreParticipantItem,
  AdminExploreTonightItem,
  AdminMapConfig,
  AdminMapDistributionResponse,
  AdminMapMarkerItem,
  AdminMapModerationItem,
  AdminMapOverviewResponse,
  AdminMapOverviewStats,
  AdminMapSearchResult,
  AdminMapUserItem,
  AdminMeResponse,
  AdminNotificationItem,
  AdminPaymentItem,
  AdminRefundItem,
  AdminReportItem,
  AdminRoleItem,
  AdminStaffItem,
  AdminSubscriptionItem,
  AdminUserDetailResponse,
  AdminUserListItem,
  AdminVerificationItem,
  AdminVerificationStatsResponse,
  AnalyticsExportResponse,
  AnalyticsRetentionResponse,
  AnalyticsRevenueResponse,
  AnalyticsSummary,
  AnalyticsTimeseriesResponse,
  AppealReviewRequest,
  AppealStatus,
  AssignStaffRequest,
  AuditLogItem,
  BanUserRequest,
  DiscoveryStatsResponse,
  FailedWebhookItem,
  FeatureFlagItem,
  LocationHealthResponse,
  MatchingHistoryItem,
  MatchingStatsResponse,
  MessagingDeliveryFailuresResponse,
  MessagingStatsResponse,
  ModerationActionItem,
  NotificationDeliveryReportResponse,
  NotificationTemplateItem,
  PlanEntitlements,
  PlatformSettingItem,
  RefundRequest,
  ReportReviewRequest,
  ReportReviewResponse,
  ReportStatus,
  SecuritySummaryResponse,
  SendNotificationRequest,
  SendNotificationResponse,
  StorageFileItem,
  StorageOverviewResponse,
  SubscriptionOverrideRequest,
  SubscriptionPlanItem,
  SystemHealthResponse,
  UpdateFeatureFlagRequest,
  UpdateSettingRequest,
  UpdateStaffRequest,
  UpdateUserStatusRequest,
  VerificationReviewRequest,
  VerificationStatus,
} from '@/types/api';
import { apiRequest, type ApiResult } from './client';

/**
 * Helper to normalize array responses when backend may return either
 * an array directly or wrapped in a named collection key.
 */
function extractList<T>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record[key])) return record[key] as T[];
    if (Array.isArray(record.items)) return record.items as T[];
  }
  return [];
}

export const adminApi = {
  // 2. Admin Profile
  me: (signal?: AbortSignal): Promise<ApiResult<AdminMeResponse>> =>
    apiRequest<AdminMeResponse>('/me', { signal }),

  // 3. Dashboard Analytics
  analyticsSummary: (signal?: AbortSignal): Promise<ApiResult<AnalyticsSummary>> =>
    apiRequest<AnalyticsSummary>('/analytics/summary', { signal }),

  // 4. User Management
  listUsers: async (
    params: { status?: AccountStatus | ''; gender?: string; search?: string; limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminUserListItem[]>> => {
    const res = await apiRequest<unknown>('/users', { query: params, signal });
    return {
      data: extractList<AdminUserListItem>(res.data, 'users'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  getUser: (userId: string, signal?: AbortSignal): Promise<ApiResult<AdminUserDetailResponse>> =>
    apiRequest<AdminUserDetailResponse>(`/users/${encodeURIComponent(userId)}`, { signal }),

  updateUserStatus: (userId: string, body: UpdateUserStatusRequest) =>
    apiRequest<Record<string, unknown>>(`/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body,
    }),

  banUser: (userId: string, body: BanUserRequest) =>
    apiRequest<Record<string, unknown>>(`/users/${encodeURIComponent(userId)}/ban`, {
      method: 'POST',
      body,
    }),

  unbanUser: (userId: string, body: BanUserRequest) =>
    apiRequest<Record<string, unknown>>(`/users/${encodeURIComponent(userId)}/unban`, {
      method: 'POST',
      body,
    }),

  moderatePhoto: (photoId: string, body: { moderation_status: 'approved' | 'flagged' | 'removed'; reason: string }) =>
    apiRequest<Record<string, unknown>>(`/photos/${encodeURIComponent(photoId)}/moderation`, {
      method: 'PATCH',
      body,
    }),

  removeUserPhoto: (userId: string, photoId: string, reason: string) =>
    apiRequest<Record<string, unknown>>(
      `/users/${encodeURIComponent(userId)}/photos/${encodeURIComponent(photoId)}`,
      { method: 'DELETE', body: { reason } },
    ),

  // 5. Report Queue & Auto-Ban
  listReports: async (
    params: {
      status?: ReportStatus | '';
      reason?: string;
      reported_user_id?: string;
      limit?: number;
      offset?: number;
    },
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminReportItem[]>> => {
    const res = await apiRequest<unknown>('/reports', { query: params, signal });
    return {
      data: extractList<AdminReportItem>(res.data, 'reports'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  getReport: (reportId: string, signal?: AbortSignal): Promise<ApiResult<AdminReportItem>> =>
    apiRequest<AdminReportItem>(`/reports/${encodeURIComponent(reportId)}`, { signal }),

  reviewReport: (reportId: string, body: ReportReviewRequest): Promise<ApiResult<ReportReviewResponse>> =>
    apiRequest<ReportReviewResponse>(`/reports/${encodeURIComponent(reportId)}/review`, {
      method: 'POST',
      body,
    }),

  // 6. Appeals
  listAppeals: async (
    params: { status?: AppealStatus | ''; limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminAppealItem[]>> => {
    const res = await apiRequest<unknown>('/appeals', { query: params, signal });
    return {
      data: extractList<AdminAppealItem>(res.data, 'appeals'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  reviewAppeal: (appealId: string, body: AppealReviewRequest) =>
    apiRequest<Record<string, unknown>>(`/appeals/${encodeURIComponent(appealId)}/review`, {
      method: 'POST',
      body,
    }),

  // 7. Live Photo Verification
  getVerificationStats: (signal?: AbortSignal): Promise<ApiResult<AdminVerificationStatsResponse>> =>
    apiRequest<AdminVerificationStatsResponse>('/verifications/stats', { signal }),

  listVerifications: async (
    params: { status?: VerificationStatus | ''; limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminVerificationItem[]>> => {
    const res = await apiRequest<unknown>('/verifications', { query: params, signal });
    return {
      data: extractList<AdminVerificationItem>(res.data, 'verifications'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  getVerification: (verificationId: string, signal?: AbortSignal): Promise<ApiResult<AdminVerificationItem>> =>
    apiRequest<AdminVerificationItem>(`/verifications/${encodeURIComponent(verificationId)}`, { signal }),

  reviewVerification: (verificationId: string, body: VerificationReviewRequest) =>
    apiRequest<Record<string, unknown>>(`/verifications/${encodeURIComponent(verificationId)}/review`, {
      method: 'POST',
      body,
    }),

  // 8. Payments, Refunds & Subscriptions
  listPayments: async (
    params: { status?: string; user_id?: string; limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminPaymentItem[]>> => {
    const res = await apiRequest<unknown>('/payments', { query: params, signal });
    return {
      data: extractList<AdminPaymentItem>(res.data, 'payments'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  refundPayment: (paymentId: string, body: RefundRequest) =>
    apiRequest<Record<string, unknown>>(`/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      body,
    }),

  listRefunds: async (
    params: { limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminRefundItem[]>> => {
    const res = await apiRequest<unknown>('/refunds', { query: params, signal });
    return {
      data: extractList<AdminRefundItem>(res.data, 'refunds'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  listSubscriptions: async (
    params: { status?: string; user_id?: string; limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminSubscriptionItem[]>> => {
    const res = await apiRequest<unknown>('/subscriptions', { query: params, signal });
    return {
      data: extractList<AdminSubscriptionItem>(res.data, 'subscriptions'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  overrideSubscription: (subscriptionId: string, body: SubscriptionOverrideRequest) =>
    apiRequest<Record<string, unknown>>(`/subscriptions/${encodeURIComponent(subscriptionId)}/override`, {
      method: 'POST',
      body,
    }),

  // 9. Moderation History & Audit Logs
  listModerationActions: async (
    params: { target_user_id?: string; limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<ApiResult<ModerationActionItem[]>> => {
    const res = await apiRequest<unknown>('/moderation-actions', { query: params, signal });
    return {
      data: extractList<ModerationActionItem>(res.data, 'actions'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  listAuditLogs: async (
    params: { action?: string; resource_type?: string; limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<ApiResult<AuditLogItem[]>> => {
    const res = await apiRequest<unknown>('/audit-logs', { query: params, signal });
    return {
      data: extractList<AuditLogItem>(res.data, 'audit_logs'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  // 10. Staff & RBAC (super_admin ONLY)
  listRoles: async (signal?: AbortSignal): Promise<ApiResult<AdminRoleItem[]>> => {
    const res = await apiRequest<unknown>('/roles', { signal });
    return {
      data: extractList<AdminRoleItem>(res.data, 'roles'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  listStaff: async (signal?: AbortSignal): Promise<ApiResult<AdminStaffItem[]>> => {
    const res = await apiRequest<unknown>('/staff', { signal });
    return {
      data: extractList<AdminStaffItem>(res.data, 'staff'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  assignStaff: (body: AssignStaffRequest) =>
    apiRequest<AdminStaffItem>('/staff', {
      method: 'POST',
      body,
    }),

  updateStaff: (userId: string, body: UpdateStaffRequest) =>
    apiRequest<AdminStaffItem>(`/staff/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body,
    }),

  // 11. Settings, Feature Flags & Plan Entitlements
  listSettings: async (signal?: AbortSignal): Promise<ApiResult<PlatformSettingItem[]>> => {
    const res = await apiRequest<unknown>('/settings', { signal });
    return {
      data: extractList<PlatformSettingItem>(res.data, 'settings'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  updateSetting: (key: string, body: UpdateSettingRequest) =>
    apiRequest<PlatformSettingItem>(`/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body,
    }),

  listFeatureFlags: async (signal?: AbortSignal): Promise<ApiResult<FeatureFlagItem[]>> => {
    const res = await apiRequest<unknown>('/feature-flags', { signal });
    return {
      data: extractList<FeatureFlagItem>(res.data, 'feature_flags'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  updateFeatureFlag: (key: string, body: UpdateFeatureFlagRequest) =>
    apiRequest<FeatureFlagItem>(`/feature-flags/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body,
    }),

  listPlans: async (signal?: AbortSignal): Promise<ApiResult<SubscriptionPlanItem[]>> => {
    const res = await apiRequest<unknown>('/plans', { signal });
    return {
      data: extractList<SubscriptionPlanItem>(res.data, 'plans'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  updatePlanEntitlements: (planId: string, body: PlanEntitlements) =>
    apiRequest<SubscriptionPlanItem>(`/plans/${encodeURIComponent(planId)}/entitlements`, {
      method: 'PUT',
      body,
    }),

  // 12. Call Metadata Monitoring (NO audio/video recordings stored by default)
  listCalls: async (
    params: { status?: string; flagged?: boolean; limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminCallItem[]>> => {
    const res = await apiRequest<unknown>('/calls', {
      query: {
        status: params.status,
        flagged: params.flagged ? 'true' : undefined,
        limit: params.limit,
        offset: params.offset,
      },
      signal,
    });
    return {
      data: extractList<AdminCallItem>(res.data, 'calls'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  flagCall: (callId: string, body: { reported_flag: boolean; reason: string }) =>
    apiRequest<AdminCallItem>(`/calls/${encodeURIComponent(callId)}/flag`, {
      method: 'POST',
      body,
    }),

  // 13. Location System Health (aggregate stats only, ZERO coordinates)
  getLocationHealth: (signal?: AbortSignal): Promise<ApiResult<LocationHealthResponse>> =>
    apiRequest<LocationHealthResponse>('/location/health', { signal }),

  // 14. Supabase Storage Monitoring (super_admin ONLY, metadata only)
  getStorageOverview: (signal?: AbortSignal): Promise<ApiResult<StorageOverviewResponse>> =>
    apiRequest<StorageOverviewResponse>('/storage/overview', { signal }),

  recordStorageSnapshot: () =>
    apiRequest<{ recorded: boolean }>('/storage/snapshot', { method: 'POST' }),

  listStorageFiles: async (
    params: {
      bucket_id?: string;
      search?: string;
      mime_prefix?: string;
      sort_by?: 'size_desc' | 'size_asc' | 'newest' | 'oldest';
      limit?: number;
      offset?: number;
    },
    signal?: AbortSignal,
  ): Promise<ApiResult<StorageFileItem[]>> => {
    const res = await apiRequest<unknown>('/storage/files', { query: params, signal });
    return {
      data: extractList<StorageFileItem>(res.data, 'files'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  deleteStorageFile: (body: { bucket_id: string; path: string; reason: string }) =>
    apiRequest<{ deleted: boolean }>('/storage/files', {
      method: 'DELETE',
      body,
    }),

  // 15. Analytics Extended
  analyticsTimeseries: (days = 30, signal?: AbortSignal): Promise<ApiResult<AnalyticsTimeseriesResponse>> =>
    apiRequest<AnalyticsTimeseriesResponse>('/analytics/timeseries', { query: { days }, signal }),

  analyticsRetention: (signal?: AbortSignal): Promise<ApiResult<AnalyticsRetentionResponse>> =>
    apiRequest<AnalyticsRetentionResponse>('/analytics/retention', { signal }),

  analyticsRevenue: (months = 6, signal?: AbortSignal): Promise<ApiResult<AnalyticsRevenueResponse>> =>
    apiRequest<AnalyticsRevenueResponse>('/analytics/revenue', { query: { months }, signal }),

  analyticsExport: (days = 30, signal?: AbortSignal): Promise<ApiResult<AnalyticsExportResponse>> =>
    apiRequest<AnalyticsExportResponse>('/analytics/export', { query: { days }, signal }),

  // 16. Matching Operations
  matchingStats: (signal?: AbortSignal): Promise<ApiResult<MatchingStatsResponse>> =>
    apiRequest<MatchingStatsResponse>('/matching/stats', { signal }),

  listMatchingUnmatches: async (
    params: { status?: string; limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<MatchingHistoryItem[]>> => {
    const res = await apiRequest<unknown>('/matching/unmatches', { query: params, signal });
    return {
      data: extractList<MatchingHistoryItem>(res.data, 'matches'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  // 17. Discovery Stats
  discoveryStats: (signal?: AbortSignal): Promise<ApiResult<DiscoveryStatsResponse>> =>
    apiRequest<DiscoveryStatsResponse>('/discovery/stats', { signal }),

  // 18. Messaging Stats & Delivery Failures
  messagingStats: (signal?: AbortSignal): Promise<ApiResult<MessagingStatsResponse>> =>
    apiRequest<MessagingStatsResponse>('/messaging/stats', { signal }),

  messagingDeliveryFailures: (
    params: { limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<MessagingDeliveryFailuresResponse>> =>
    apiRequest<MessagingDeliveryFailuresResponse>('/messaging/delivery-failures', { query: params, signal }),

  // 19. Notifications & Campaigns
  listNotifications: async (
    params: { type?: string; push_status?: string; limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminNotificationItem[]>> => {
    const res = await apiRequest<unknown>('/notifications', { query: params, signal });
    return {
      data: extractList<AdminNotificationItem>(res.data, 'notifications'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  listNotificationTemplates: async (signal?: AbortSignal): Promise<ApiResult<NotificationTemplateItem[]>> => {
    const res = await apiRequest<unknown>('/notifications/templates', { signal });
    return {
      data: extractList<NotificationTemplateItem>(res.data, 'templates'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  getNotificationDeliveryReports: (signal?: AbortSignal): Promise<ApiResult<NotificationDeliveryReportResponse>> =>
    apiRequest<NotificationDeliveryReportResponse>('/notifications/delivery-reports', { signal }),

  sendNotification: (body: SendNotificationRequest): Promise<ApiResult<SendNotificationResponse>> =>
    apiRequest<SendNotificationResponse>('/notifications/send', { method: 'POST', body }),

  // 20. System Health & Failed Webhooks
  getSystemHealth: (signal?: AbortSignal): Promise<ApiResult<SystemHealthResponse>> =>
    apiRequest<SystemHealthResponse>('/system-health', { signal }),

  listFailedWebhooks: async (
    params: { limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<FailedWebhookItem[]>> => {
    const res = await apiRequest<unknown>('/webhooks/failed', { query: params, signal });
    return {
      data: extractList<FailedWebhookItem>(res.data, 'webhooks'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  // 21. Security Center
  getSecuritySummary: (signal?: AbortSignal): Promise<ApiResult<SecuritySummaryResponse>> =>
    apiRequest<SecuritySummaryResponse>('/security/summary', { signal }),

  // 22. Map Management (approximate obfuscated coordinates only, zero raw GPS)
  searchMapCustomer: (
    customerId: string,
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminMapSearchResult>> =>
    apiRequest<AdminMapSearchResult>('/map/search', {
      query: { customer_id: customerId.trim() },
      signal,
    }),

  getMapDistribution: (
    params: {
      segment?: 'all' | 'active' | 'recent' | 'new';
      days?: number;
      country?: string;
      state?: string;
      city?: string;
    } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminMapDistributionResponse>> =>
    apiRequest<AdminMapDistributionResponse>('/map/distribution', { query: params, signal }),

  getMapOverview: (signal?: AbortSignal): Promise<ApiResult<AdminMapOverviewResponse>> =>
    apiRequest<AdminMapOverviewResponse>('/map/overview', { signal }),

  getMapMarkers: async (
    params: { search?: string; visibility?: string; status?: string; limit?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminMapMarkerItem[]>> => {
    const res = await apiRequest<unknown>('/map/markers', { query: params, signal });
    return {
      data: extractList<AdminMapMarkerItem>(res.data, 'markers'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  listMapUsers: async (
    params: {
      search?: string;
      visibility?: string;
      status?: string;
      availability?: string;
      limit?: number;
      offset?: number;
    } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminMapUserItem[]>> => {
    const res = await apiRequest<unknown>('/map/users', { query: params, signal });
    return {
      data: extractList<AdminMapUserItem>(res.data, 'users'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  updateMapConfig: (body: Partial<AdminMapConfig>) =>
    apiRequest<{ updated: boolean; config: AdminMapConfig }>('/map/config', {
      method: 'PUT',
      body,
    }),

  getMapAnalytics: (signal?: AbortSignal): Promise<ApiResult<AdminMapOverviewStats>> =>
    apiRequest<AdminMapOverviewStats>('/map/analytics', { signal }),

  listMapModeration: async (signal?: AbortSignal): Promise<ApiResult<AdminMapModerationItem[]>> => {
    const res = await apiRequest<unknown>('/map/moderation', { signal });
    return {
      data: extractList<AdminMapModerationItem>(res.data, 'users'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  listMapAuditLogs: async (signal?: AbortSignal): Promise<ApiResult<AuditLogItem[]>> => {
    const res = await apiRequest<unknown>('/map/audit-logs', { signal });
    return {
      data: extractList<AuditLogItem>(res.data, 'audit_logs'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  // 23. Explore Management
  getExploreOverview: (days = 14, signal?: AbortSignal): Promise<ApiResult<AdminExploreOverviewResponse>> =>
    apiRequest<AdminExploreOverviewResponse>('/explore/overview', { query: { days }, signal }),

  listExploreCategories: async (signal?: AbortSignal): Promise<ApiResult<AdminExploreCategoryItem[]>> => {
    const res = await apiRequest<unknown>('/explore/categories', { signal });
    return {
      data: extractList<AdminExploreCategoryItem>(res.data, 'categories'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  createExploreCategory: (body: Partial<AdminExploreCategoryItem>) =>
    apiRequest<{ category: AdminExploreCategoryItem }>('/explore/categories', { method: 'POST', body }),

  updateExploreCategory: (id: string, body: Partial<AdminExploreCategoryItem>) =>
    apiRequest<{ category: AdminExploreCategoryItem }>(`/explore/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body }),

  archiveExploreCategory: (id: string) =>
    apiRequest<{ archived: boolean }>(`/explore/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  listExploreParticipants: async (
    categoryId: string,
    params: { status?: string; search?: string; limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiResult<AdminExploreParticipantItem[]>> => {
    const res = await apiRequest<unknown>(`/explore/categories/${encodeURIComponent(categoryId)}/participants`, { query: params, signal });
    return {
      data: extractList<AdminExploreParticipantItem>(res.data, 'participants'),
      meta: res.meta,
      requestId: res.requestId,
    };
  },

  updateExploreParticipantStatus: (participantId: string, body: { status: 'active' | 'left' | 'suspended'; reason?: string }) =>
    apiRequest<{ participant: AdminExploreParticipantItem }>(`/explore/participants/${encodeURIComponent(participantId)}`, { method: 'PATCH', body }),

  listExploreTonightLive: async (signal?: AbortSignal): Promise<ApiResult<{ entries: AdminExploreTonightItem[]; active_count: number }>> =>
    apiRequest<{ entries: AdminExploreTonightItem[]; active_count: number }>('/explore/tonight-live', { signal }),
};
