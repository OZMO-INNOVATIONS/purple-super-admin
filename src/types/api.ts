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
  | 'pending'
  | 'processing'
  | 'verified'
  | 'rejected'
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
export interface AdminVerificationItem {
  id: string;
  user_id: string;
  status: VerificationStatus;
  attempt_number?: number;
  notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at?: string;
  updated_at?: string;
  signed_media_url?: string | null;
  media_url?: string | null;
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
  decision: 'approve' | 'reject' | 'request_resubmission';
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
