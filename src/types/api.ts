// Exact API contracts matching PURPLE Super Admin Edge Function (/functions/v1/admin)

export type AdminRoleCode =
  | 'super_admin'
  | 'admin'
  | 'moderator'
  | 'verification_reviewer'
  | 'support_staff';

export type AccountStatus =
  | 'pending_verification'
  | 'onboarding'
  | 'active'
  | 'restricted'
  | 'suspended'
  | 'banned'
  | 'deleted';

export type ReportStatus =
  | 'submitted'
  | 'under_review'
  | 'valid'
  | 'dismissed'
  | 'duplicate'
  | 'abusive';

export type AppealStatus = 'pending' | 'under_review' | 'approved' | 'rejected';

export type VerificationStatus =
  | 'not_started'
  | 'pending'
  | 'processing'
  | 'manual_review'
  | 'verified'
  | 'rejected'
  | 'expired'
  | 'revoked'
  | 'resubmission_required';

export interface GenderBreakdown {
  men: number;
  women: number;
  non_binary: number;
  other: number;
  unspecified: number;
}

export interface ApiMeta {
  limit?: number;
  offset?: number;
  total?: number;
  gender_breakdown?: GenderBreakdown;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: ApiMeta;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  request_id?: string;
}

// 2. Admin Profile
export interface AdminMeResponse {
  user_id: string;
  role_code: AdminRoleCode;
  permissions: string[];
  email?: string;
  phone?: string;
}

// 3. Dashboard Analytics Summary
export interface AnalyticsSummary {
  total_users?: number;
  active_users: number;
  onboarding_users?: number;
  banned_users: number;
  suspended_users: number;
  gender_breakdown?: GenderBreakdown;
  open_reports: number;
  pending_appeals: number;
  pending_verifications: number;
  active_matches: number;
  active_subscriptions: number;
}

// 4. Users
export interface AdminUserListItem {
  id: string;
  email?: string | null;
  phone?: string | null;
  phone_e164?: string | null;
  display_name?: string | null;
  full_name?: string | null;
  account_status: AccountStatus;
  verification_status?: string | null;
  is_verified?: boolean;
  created_at?: string;
  last_active_at?: string | null;
  avatar_url?: string | null;
  city?: string | null;
  state?: string | null;
  has_location?: boolean;
  location_city?: string | null;
  location_state?: string | null;
  location_visibility?: boolean | null;
  location_updated_at?: string | null;
  location_accuracy_meters?: number | null;
  bio?: string | null;
  gender?: string | null;
  age?: number | null;
  date_of_birth?: string | null;
  plan_code?: string | null;
}

export interface AdminUsersResponse {
  users: AdminUserListItem[];
}

export interface AdminUserDetailResponse {
  user?: AdminUserListItem & Record<string, unknown>;
  account?: Record<string, unknown>;
  profile?: Record<string, unknown> | null;
  preferences?: Record<string, unknown> | null;
  location?: {
    city?: string | null;
    state?: string | null;
    country_code?: string | null;
    accuracy_meters?: number | null;
    location_visibility?: boolean;
    location_updated_at?: string | null;
    is_manual?: boolean;
    approx_area?: string | null;
  } | null;
  photos?: Array<{
    id?: string;
    url?: string;
    signed_url?: string;
    thumbnail_url?: string;
    medium_url?: string;
    large_url?: string;
    storage_path?: string;
    thumbnail_path?: string;
    medium_path?: string;
    large_path?: string;
    mime_type?: string;
    file_size_bytes?: number;
    width_px?: number;
    height_px?: number;
    moderation_status?: 'approved' | 'pending' | 'flagged' | 'removed';
    moderation_reason?: string | null;
    is_primary?: boolean;
    created_at?: string;
  }>;
  subscriptions?: AdminSubscriptionItem[];
  valid_report_count?: number;
  moderation_actions?: ModerationActionItem[];
  [key: string]: unknown;
}

export interface UpdateUserStatusRequest {
  account_status: 'active' | 'restricted' | 'suspended' | 'banned';
  reason: string;
  suspended_until?: string;
}

export interface BanUserRequest {
  reason: string;
}

// 5. Reports
export interface ReportEvidenceItem {
  id?: string;
  storage_path?: string;
  signed_url?: string;
  url?: string;
  content_type?: string;
  created_at?: string;
}

export interface AdminReportItem {
  id: string;
  reporter_user_id?: string | null;
  reported_user_id: string;
  reason: string;
  description?: string | null;
  status: ReportStatus;
  is_valid?: boolean | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_notes?: string | null;
  created_at?: string;
  updated_at?: string;
  evidence_urls?: string[];
  evidence?: ReportEvidenceItem[];
  reporter?: { id?: string; email?: string; phone?: string; display_name?: string } | null;
  reported_user?: { id?: string; email?: string; phone?: string; display_name?: string; account_status?: AccountStatus } | null;
  [key: string]: unknown;
}

export interface ReportReviewRequest {
  decision: 'valid' | 'dismissed' | 'abusive';
  notes: string;
}

export interface ReportReviewResponse {
  report: {
    id: string;
    reported_user_id: string;
    status: ReportStatus;
    is_valid?: boolean;
    [key: string]: unknown;
  };
  ban_evaluation?: {
    reported_user_id: string;
    valid_distinct_reports: number;
    threshold: number;
    auto_banned: boolean;
    account_status: AccountStatus;
  };
}

// 6. Appeals
export interface AdminAppealItem {
  id: string;
  user_id: string;
  status: AppealStatus;
  reason?: string | null;
  message?: string | null;
  resolution_notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at?: string;
  user?: { id?: string; email?: string; phone?: string; display_name?: string; account_status?: AccountStatus } | null;
  [key: string]: unknown;
}

export interface AppealReviewRequest {
  decision: 'approved' | 'rejected';
  resolution_notes: string;
}

// 7. Live Photo Verification
export interface AdminVerificationStatsResponse {
  total_users: number;
  total_verified_users: number;
  completion_pct: number;
  pending_requests: number;
  processing_requests: number;
  manual_review_requests: number;
  rejected_requests: number;
  resubmission_requests: number;
  revoked_requests: number;
  total_submissions: number;
  recent_events: Array<{
    id: string;
    verification_id?: string | null;
    user_id: string;
    event_type: string;
    event_details?: Record<string, unknown>;
    created_at: string;
  }>;
}

export interface AdminVerificationItem {
  id: string;
  user_id: string;
  status: VerificationStatus;
  review_status?: string;
  liveness_status?: string;
  face_match_status?: string;
  anti_spoof_status?: string;
  liveness_score?: number | null;
  face_match_score?: number | null;
  verification_score?: number | null;
  verification_method?: string | null;
  provider_name?: string | null;
  set_as_primary_consent?: boolean;
  rejection_reason?: string | null;
  attempt_number?: number;
  notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at?: string;
  updated_at?: string;
  signed_media_url?: string | null;
  media_url?: string | null;
  profile_photos?: Array<{
    id: string;
    url: string;
    is_primary: boolean;
    is_verification_selfie: boolean;
  }>;
  events?: Array<{
    id: string;
    event_type: string;
    actor_id?: string | null;
    event_details?: Record<string, unknown>;
    created_at: string;
  }>;
  user?: {
    id?: string;
    email?: string;
    phone?: string;
    display_name?: string;
    full_name?: string;
    avatar_url?: string;
  } | null;
  profile_summary?: Record<string, unknown> | null;
  prior_reviews?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface VerificationReviewRequest {
  decision: 'approve' | 'reject' | 'request_resubmission' | 'manual_review' | 'revoke';
  notes: string;
}

// 8. Payments, Refunds & Subscriptions
export interface AdminPaymentItem {
  id: string;
  user_id: string;
  amount_minor: number;
  currency?: string;
  status: string;
  provider?: string;
  provider_payment_id?: string | null;
  provider_order_id?: string | null;
  plan_id?: string | null;
  plan_name?: string | null;
  created_at?: string;
  updated_at?: string;
  refunded_amount_minor?: number;
  [key: string]: unknown;
}

export interface RefundRequest {
  amount_minor: number;
  reason: string;
}

export interface AdminRefundItem {
  id: string;
  payment_id: string;
  user_id?: string | null;
  amount_minor: number;
  currency?: string;
  status?: string;
  reason?: string | null;
  provider_refund_id?: string | null;
  created_by?: string | null;
  created_at?: string;
  [key: string]: unknown;
}

export interface AdminSubscriptionItem {
  id: string;
  user_id: string;
  plan_id?: string | null;
  plan_code?: string | null;
  plan_name?: string | null;
  status: string;
  current_period_start?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean;
  provider_subscription_id?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface SubscriptionOverrideRequest {
  status: 'active' | 'cancelled' | 'expired' | 'revoked';
  current_period_end?: string;
  reason: string;
}

// 9. Moderation History & Audit Logs
export interface ModerationActionItem {
  id: string;
  target_user_id: string;
  actor_user_id?: string | null;
  action: string;
  reason?: string | null;
  previous_status?: string | null;
  new_status?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string;
  [key: string]: unknown;
}

export interface AuditLogItem {
  id: string;
  actor_user_id?: string | null;
  action: string;
  resource_type?: string | null;
  resource_id?: string | null;
  request_id?: string | null;
  reason?: string | null;
  previous_value?: unknown;
  new_value?: unknown;
  metadata?: Record<string, unknown> | null;
  ip_address?: string | null;
  user_agent?: string | null;
  created_at?: string;
  [key: string]: unknown;
}

// 10. Staff & RBAC
export interface AdminRoleItem {
  id: string;
  code: AdminRoleCode;
  name?: string;
  description?: string | null;
  permissions: string[];
  created_at?: string;
}

export interface AdminStaffItem {
  user_id: string;
  role_id?: string;
  role_code: AdminRoleCode;
  is_active: boolean;
  email?: string | null;
  phone?: string | null;
  display_name?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface AssignStaffRequest {
  user_id: string;
  role_code: AdminRoleCode;
}

export interface UpdateStaffRequest {
  role_code?: AdminRoleCode;
  is_active?: boolean;
}

// 11. Settings, Feature Flags & Plans
export interface PlatformSettingItem {
  key: string;
  value: unknown;
  description?: string | null;
  is_public?: boolean;
  updated_at?: string;
  updated_by?: string | null;
}

export interface UpdateSettingRequest {
  value: unknown;
  description?: string;
}

export interface FeatureFlagItem {
  key: string;
  is_enabled: boolean;
  rollout_pct: number;
  description?: string | null;
  targeting_rules?: Record<string, unknown> | null;
  updated_at?: string;
}

export interface UpdateFeatureFlagRequest {
  is_enabled: boolean;
  rollout_pct: number;
  targeting_rules?: Record<string, unknown> | null;
}

export interface PlanEntitlements {
  daily_matching_actions_limit: number;
  daily_super_likes_limit: number;
  pass_counts_toward_quota: boolean;
  daily_message_recipients_limit: number;
  daily_text_messages_per_recipient: number;
  can_send_media_messages: boolean;
  can_initiate_audio_call: boolean;
  can_initiate_video_call: boolean;
  [key: string]: unknown;
}

export interface SubscriptionPlanItem {
  id: string;
  code?: string;
  name: string;
  description?: string | null;
  price_minor?: number;
  currency?: string;
  billing_interval?: string;
  is_active?: boolean;
  entitlements?: PlanEntitlements | null;
  [key: string]: unknown;
}

// 12. Call Metadata Monitoring (NO audio/video recordings)
export interface AdminCallItem {
  id: string;
  match_id?: string;
  conversation_id?: string;
  caller_id: string;
  callee_id: string;
  caller?: UserSummaryLite | null;
  callee?: UserSummaryLite | null;
  call_type: 'audio' | 'video';
  status: string;
  duration_seconds: number;
  ice_server_mode?: string | null;
  end_reason?: string | null;
  reported_flag: boolean;
  report_reason?: string | null;
  created_at: string;
  accepted_at?: string | null;
  ended_at?: string | null;
}

// 13. Location System Health (Live aggregate + recent city/state updates, ZERO exact coordinates)
export interface RecentLocationItem {
  user_id: string;
  full_name: string;
  gender?: string | null;
  account_status?: string | null;
  city?: string | null;
  state?: string | null;
  country_code?: string | null;
  accuracy_meters?: number | null;
  location_visibility: boolean;
  location_updated_at: string | null;
}

export interface LocationHealthResponse {
  total_users_with_location: number;
  visible_users: number;
  hidden_users: number;
  stale_locations: number;
  last_location_update_at: string | null;
  recent_locations?: RecentLocationItem[];
  settings: {
    location_feature_enabled: boolean;
    location_default_radius_km: number;
    location_max_radius_km: number;
    location_stale_hours: number;
    location_min_accuracy_meters: number;
  };
}

// 14. Supabase Storage Monitoring (super_admin ONLY, metadata only — zero private URLs)
export interface StorageBucketStat {
  bucket_id: string;
  public: boolean;
  file_size_limit: number | null;
  file_count: number;
  total_bytes: number;
  pct_of_total: number;
}

export interface StorageCategoryStat {
  category: string;
  file_count: number;
  total_bytes: number;
  pct_of_total: number;
}

export interface StorageFileTypeStat {
  mimetype: string;
  file_count: number;
  total_bytes: number;
  pct_of_total: number;
}

export interface StorageTimePoint {
  date?: string;
  month?: string;
  label: string;
  uploads: number;
  bytes: number;
}

export interface StorageFileItem {
  bucket_id: string;
  name: string;
  category: string;
  mimetype: string;
  size_bytes: number;
  is_large: boolean;
  created_at: string;
  updated_at?: string;
}

export interface StorageSnapshotItem {
  snapshot_date: string;
  total_files: number;
  total_bytes: number;
  quota_bytes: number;
  utilization_pct: number;
  source: string;
}

export interface StorageAlertItem {
  severity: 'warning' | 'high' | 'critical';
  threshold_pct: number;
  current_pct: number;
  message: string;
}

export interface StorageOverviewResponse {
  overview: {
    total_bytes: number;
    quota_bytes: number;
    remaining_bytes: number;
    utilization_pct: number;
    total_files: number;
    total_buckets: number;
    monthly_uploads: number;
    monthly_bytes: number;
    previous_month_bytes: number;
    monthly_growth_pct: number;
    usage_source: string;
    quota_source: string;
  };
  thresholds: {
    warning_pct: number;
    high_pct: number;
    critical_pct: number;
    large_file_threshold_bytes: number;
  };
  alerts: StorageAlertItem[];
  buckets: StorageBucketStat[];
  categories: StorageCategoryStat[];
  file_types: StorageFileTypeStat[];
  daily_uploads: StorageTimePoint[];
  monthly_uploads: StorageTimePoint[];
  largest_files: StorageFileItem[];
  snapshots: StorageSnapshotItem[];
  billing_note: string;
  generated_at: string;
}

// 15. Analytics Extended (Timeseries, Retention, Revenue, Export)
export interface UserSummaryLite {
  id: string;
  full_name?: string | null;
  display_name?: string | null;
  email?: string | null;
  phone?: string | null;
  account_status?: string | null;
}

export interface AnalyticsTimeseriesPoint {
  date: string;
  label: string;
  signups: number;
  matches: number;
  messages: number;
  revenue_minor: number;
  refunds_minor: number;
}

export interface AnalyticsTimeseriesResponse {
  days: number;
  series: AnalyticsTimeseriesPoint[];
  totals: {
    signups: number;
    matches: number;
    messages: number;
    revenue_minor: number;
    refunds_minor: number;
  };
}

export interface AnalyticsRetentionResponse {
  total_users: number;
  active_users: number;
  dau: number;
  wau: number;
  mau: number;
  dau_mau_ratio_pct: number;
  onboarding_completed: number;
  onboarding_completion_pct: number;
  verified_users: number;
  verification_rate_pct: number;
  status_breakdown: Array<{ status: string; count: number }>;
}

export interface AnalyticsRevenueResponse {
  currency: string;
  months: number;
  gross_revenue_minor: number;
  refunded_minor: number;
  net_revenue_minor: number;
  captured_payments: number;
  failed_payments: number;
  active_subscriptions: number;
  arpu_minor: number;
  arppu_minor: number;
  monthly: Array<{
    month: string;
    label: string;
    gross_minor: number;
    refund_minor: number;
    net_minor: number;
    payment_count: number;
  }>;
}

export interface AnalyticsExportResponse {
  filename: string;
  mime_type: string;
  csv: string;
}

// 16. Matching Operations
export interface MatchingStatsResponse {
  total_matches: number;
  active_matches: number;
  unmatched_matches: number;
  blocked_matches: number;
  cancelled_matches: number;
  rejected_matches: number;
  total_likes: number;
  super_likes: number;
  total_passes: number;
  total_user_blocks: number;
  match_rate_pct: number;
  today_date: string;
  today: {
    users: number;
    likes: number;
    super_likes: number;
    passes: number;
    total_actions: number;
  };
}

export interface MatchingHistoryItem {
  id: string;
  user_a_id: string;
  user_b_id: string;
  status: string;
  initiated_by?: string | null;
  unmatched_by?: string | null;
  unmatched_at?: string | null;
  cancelled_by?: string | null;
  cancelled_at?: string | null;
  rejected_by?: string | null;
  rejected_at?: string | null;
  matched_at?: string | null;
  created_at: string;
  updated_at: string;
  user_a?: UserSummaryLite | null;
  user_b?: UserSummaryLite | null;
  actor?: UserSummaryLite | null;
}

// 17. Discovery Stats (Aggregate only)
export interface DiscoveryStatsResponse {
  total_profiles: number;
  discovery_eligible: number;
  verified_profiles: number;
  verified_only_filter_users: number;
  global_mode_users: number;
  avg_min_age: number;
  avg_max_age: number;
  radius_distribution: Array<{ bucket: string; count: number }>;
  top_areas: Array<{ area: string; count: number }>;
}

// 18. Messaging Stats & Delivery Failures (no message bodies)
export interface MessagingStatsResponse {
  total_conversations: number;
  active_conversations: number;
  inactive_conversations: number;
  total_messages: number;
  deleted_messages: number;
  by_type: Array<{ type: string; count: number }>;
  voice_messages: {
    count: number;
    total_duration_seconds: number;
    total_bytes: number;
  };
  today_date: string;
  today: {
    active_senders: number;
    recipient_pairs: number;
    text_messages_sent: number;
    media_messages_sent: number;
  };
  calls: {
    total: number;
    active: number;
    flagged: number;
  };
}

export interface MessagingDeliveryFailuresResponse {
  deleted_messages: Array<{
    id: string;
    conversation_id: string;
    sender_id: string;
    recipient_id: string;
    message_type: string;
    status: string;
    deleted_at: string | null;
    created_at: string;
  }>;
  failed_or_missed_calls: Array<{
    id: string;
    caller_id: string;
    callee_id: string;
    call_type: string;
    status: string;
    end_reason?: string | null;
    created_at: string;
  }>;
  note: string;
}

// 19. Notifications & Campaigns
export interface AdminNotificationItem {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  deep_link?: string | null;
  is_read: boolean;
  read_at?: string | null;
  push_status: string;
  push_attempts: number;
  push_error?: string | null;
  created_at: string;
  user?: UserSummaryLite | null;
}

export interface NotificationTemplateItem {
  key: string;
  type: string;
  name: string;
  default_title: string;
  default_body: string;
  deep_link?: string | null;
}

export interface NotificationDeliveryReportResponse {
  total_notifications: number;
  read_count: number;
  read_rate_pct: number;
  by_push_status: Array<{ status: string; count: number }>;
  by_type: Array<{ type: string; count: number }>;
  active_device_tokens: {
    total: number;
    android: number;
    ios: number;
    web: number;
    other: number;
  };
  fcm_configured: boolean;
}

export interface SendNotificationRequest {
  target: 'user' | 'broadcast_active' | 'broadcast_verified' | 'broadcast_men' | 'broadcast_women';
  user_id?: string;
  type: string;
  title: string;
  body: string;
  deep_link?: string;
}

export interface SendNotificationResponse {
  sent: boolean;
  recipients_count: number;
  push_status: string;
  fcm_configured: boolean;
  note: string;
}

// 20. System Health & Failed Webhooks
export interface SystemHealthResponse {
  status: 'healthy' | 'degraded';
  checked_at: string;
  database: {
    reachable: boolean;
    latency_ms: number;
    users_count: number;
    matches_count: number;
    messages_count: number;
  };
  integrations: {
    fcm_configured: boolean;
    turn_configured: boolean;
    razorpay_configured: boolean;
    razorpay_webhook_configured: boolean;
    apple_iap_configured: boolean;
    google_play_configured: boolean;
    temp_test_otp_enabled: boolean;
  };
  jobs: {
    pending: number;
    failed: number;
    dead_letter: number;
    completed: number;
  };
  webhooks: {
    failed_count: number;
  };
  calls: {
    stale_ringing_count: number;
  };
  storage: StorageOverviewResponse['overview'] | null;
}

export interface FailedWebhookItem {
  id: string;
  provider: string;
  external_event_id: string;
  event_type: string;
  signature_verified: boolean;
  processed: boolean;
  processed_at?: string | null;
  error_message?: string | null;
  created_at: string;
}

// 21. Security Center Summary
export interface SecuritySummaryResponse {
  failed_auth_24h: number;
  failed_auth_7d: number;
  active_otp_rate_blocks: number;
  banned_users: number;
  suspended_users: number;
  restricted_users: number;
  active_admin_staff: number;
  flagged_calls: number;
  temp_test_otp_enabled: boolean;
  recent_auth_failures: Array<{
    id: string;
    event_type: string;
    failure_reason?: string | null;
    user_id?: string | null;
    created_at: string;
  }>;
  recent_admin_events: AuditLogItem[];
}

// 22. Map Management Module (strictly approximate coords, ZERO raw GPS)
export interface AdminMapConfig {
  map_feature_enabled: boolean;
  map_max_radius_km: number;
  map_default_radius_km: number;
  map_default_visibility: boolean;
  map_location_freshness_hours: number;
  map_min_movement_meters: number;
  map_update_min_interval_seconds: number;
  map_obfuscation_meters: number;
  map_tile_provider: string;
  map_style_url: string;
  map_allowed_styles: Array<{ id: string; label: string; url: string }>;
  map_rate_limit_per_min: number;
}

export interface AdminMapOverviewStats {
  total_registered_users: number;
  users_with_location: number;
  unavailable_location_users: number;
  map_visibility_enabled: number;
  map_visibility_disabled: number;
  eligible_map_users: number;
  stale_location_users: number;
  suspended_or_banned_users: number;
  reported_users?: number;
  opt_in_pct: number;
  freshness_hours: number;
  dau_map_users: number;
  wau_map_users: number;
  mau_map_users: number;
  daily_nearby_requests: number;
  daily_location_updates: number;
  failed_location_updates_24h?: number;
  location_failure_rate_pct?: number;
  regional_distribution: Array<{
    city: string;
    state: string;
    user_count: number;
    active_map_count: number;
  }>;
  daily_activity: Array<{
    day: string;
    discovery_requests: number;
    location_updates: number;
    active_map_users: number;
  }>;
}

export interface AdminMapModerationItem {
  user_id: string;
  full_name: string;
  account_status: AccountStatus;
  city: string;
  map_visibility: boolean;
  location_available: boolean;
  open_reports_count: number;
  location_updated_at?: string | null;
}

export interface AdminMapDistributionCountry {
  country_code: string;
  user_count: number;
  center_lat: number;
  center_lon: number;
}

export interface AdminMapDistributionCity {
  country_code: string;
  state: string;
  city: string;
  user_count: number;
  center_lat: number;
  center_lon: number;
}

export interface AdminMapDistributionCell {
  country_code: string;
  state: string;
  city: string;
  cell_lat: number;
  cell_lon: number;
  user_count: number;
}

export interface AdminMapSearchUserSummary {
  user_id: string;
  full_name: string;
  gender?: string | null;
  account_status: AccountStatus;
  is_verified: boolean;
  avatar_url: string;
  city?: string | null;
  state?: string | null;
  last_active_at?: string | null;
}

export interface AdminMapSearchResult {
  found: boolean;
  location_available: boolean;
  opted_in: boolean;
  reason?: string;
  country_code?: string;
  state?: string;
  city?: string;
  cell_lat?: number;
  cell_lon?: number;
  cell_size_km?: number;
  cell_user_count?: number;
  user?: AdminMapSearchUserSummary | null;
}

export interface AdminMapDistributionResponse {
  summary: {
    total_registered_users: number;
    total_with_valid_location: number;
    opted_out_users: number;
    represented_users: number;
    countries_count: number;
    states_count: number;
    cities_count: number;
    cell_size_km: number;
    top_region: { label: string; country_code: string; count: number } | null;
  };
  countries: AdminMapDistributionCountry[];
  cities: AdminMapDistributionCity[];
  cells: AdminMapDistributionCell[];
  filter_options: {
    countries: string[];
    states: string[];
    cities: string[];
  };
}

export interface AdminMapOverviewResponse {
  overview: AdminMapOverviewStats;
  config: Partial<AdminMapConfig>;
  settings: PlatformSettingItem[];
}

export interface AdminMapMarkerItem {
  user_id: string;
  full_name: string;
  gender?: string | null;
  account_status: AccountStatus;
  city: string;
  state: string;
  approx_lat: number;
  approx_lon: number;
  map_visibility: boolean;
  location_visibility: boolean;
  is_stale: boolean;
  is_discovery_eligible: boolean;
  location_updated_at: string;
}

export interface AdminMapUserItem {
  user_id: string;
  full_name: string;
  gender?: string | null;
  account_status: AccountStatus;
  avatar_url: string;
  city?: string | null;
  state?: string | null;
  has_location: boolean;
  is_stale: boolean;
  map_visibility: boolean;
  location_visibility: boolean;
  location_permission_status: string;
  location_updated_at?: string | null;
  last_map_active_at?: string | null;
  is_discovery_eligible: boolean;
}

// 23. Explore Management Module
export type ExploreCategoryType = 'relationship' | 'social' | 'tonight' | 'verification' | 'travel';

export interface AdminExploreCategoryItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category_type: ExploreCategoryType;
  cover_image?: string | null;
  icon_url?: string | null;
  accent_color?: string | null;
  is_active: boolean;
  is_featured: boolean;
  display_order: number;
  configuration?: Record<string, unknown>;
  active_count?: number;
  total_count?: number;
  interest_requests?: number;
  accepted_interests?: number;
  created_at?: string;
  updated_at?: string;
}

export interface AdminExploreOverviewResponse {
  total_categories: number;
  active_categories: number;
  total_participations: number;
  active_participants: number;
  new_joins_today: number;
  free_tonight_active: number;
  total_interest_requests: number;
  pending_interests: number;
  accepted_interests: number;
  declined_interests: number;
  interest_conversion_pct: number;
  verification_requests: number;
  travel_participants: number;
  preference_analytics?: {
    total_records: number;
    interested_count: number;
    not_interested_count: number;
    updates_today: number;
    updates_this_month: number;
    zero_participant_categories: number;
    popular_activities: Array<{ activity: string; count: number }>;
  };
  category_popularity: Array<{
    id: string;
    slug: string;
    name: string;
    category_type: ExploreCategoryType;
    is_active: boolean;
    accent_color?: string;
    active_count: number;
    total_count: number;
    inactive_count?: number;
    interest_requests: number;
    accepted_interests: number;
  }>;
  daily_joins: Array<{
    day: string;
    date: string;
    joins: number;
    interests: number;
    tonight: number;
    preference_updates?: number;
  }>;
}

export interface AdminExploreParticipantItem {
  id: string;
  user_id: string;
  category_id: string;
  status: 'active' | 'left' | 'suspended';
  preferences: Record<string, unknown>;
  joined_at: string;
  left_at?: string | null;
  full_name: string;
  age?: number | null;
  account_status?: string;
  last_active_at?: string | null;
  is_verified?: boolean;
  verification_status?: string;
  city?: string | null;
  state?: string | null;
  avatar_url?: string;
  tonight?: {
    status: string;
    availability_slot: string;
    available_from: string;
    available_until: string;
    selected_activities: string[];
    approximate_area?: string | null;
  } | null;
}

export interface AdminExploreTonightItem {
  id: string;
  user_id: string;
  status: string;
  effective_status: string;
  availability_slot: string;
  available_from: string;
  available_until: string;
  selected_activities: string[];
  approximate_area?: string | null;
  full_name: string;
  age?: number | null;
  is_verified?: boolean;
  avatar_url?: string;
  updated_at?: string;
}
