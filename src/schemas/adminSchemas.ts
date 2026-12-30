import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid administrator email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid administrator email'),
});

export const userStatusSchema = z.object({
  account_status: z.enum(['active', 'restricted', 'suspended', 'banned']),
  reason: z.string().trim().min(3, 'Provide a clear moderation reason (min 3 characters)'),
  suspended_until: z.string().optional(),
});

export const banReasonSchema = z.object({
  reason: z.string().trim().min(3, 'Reason is required for immutable audit logging'),
});

export const reportReviewSchema = z.object({
  decision: z.enum(['valid', 'dismissed', 'abusive']),
  notes: z.string().trim().min(3, 'Reviewer notes are required'),
});

export const appealReviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  resolution_notes: z.string().trim().min(3, 'Resolution notes are required'),
});

export const verificationReviewSchema = z.object({
  decision: z.enum(['approve', 'reject', 'request_resubmission', 'manual_review', 'revoke']),
  notes: z.string().trim().min(3, 'Verification notes are required'),
});

export const refundSchema = z.object({
  amount_major: z.coerce.number().positive('Refund amount must be greater than 0'),
  reason: z.string().trim().min(3, 'Refund reason is required'),
});

export const subscriptionOverrideSchema = z.object({
  status: z.enum(['active', 'cancelled', 'expired', 'revoked']),
  current_period_end: z.string().optional(),
  reason: z.string().trim().min(3, 'Override reason is required'),
});

export const assignStaffSchema = z.object({
  user_id: z.string().uuid('Must be a valid Supabase Auth user UUID'),
  role_code: z.enum(['super_admin', 'admin', 'moderator', 'verification_reviewer', 'support_staff']),
});

export const planEntitlementsSchema = z.object({
  daily_matching_actions_limit: z.coerce.number().int().min(0).max(100000),
  daily_super_likes_limit: z.coerce.number().int().min(0).max(10000),
  pass_counts_toward_quota: z.boolean(),
  daily_message_recipients_limit: z.coerce.number().int().min(0).max(100000),
  daily_text_messages_per_recipient: z.coerce.number().int().min(0).max(100000),
  can_send_media_messages: z.boolean(),
  can_initiate_audio_call: z.boolean(),
  can_initiate_video_call: z.boolean(),
});

export const featureFlagSchema = z.object({
  is_enabled: z.boolean(),
  rollout_pct: z.coerce.number().int().min(0).max(100),
});
