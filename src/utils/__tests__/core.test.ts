import { describe, expect, it } from 'vitest';
import { hasPermission, isSuperAdmin } from '@/constants/permissions';
import { formatCurrencyMinor, truncateId } from '@/utils/format';
import {
  planEntitlementsSchema,
  refundSchema,
  reportReviewSchema,
  userStatusSchema,
} from '@/schemas/adminSchemas';

describe('RBAC permission helpers', () => {
  it('grants wildcard access for super_admin', () => {
    expect(hasPermission(['*'], 'users:ban')).toBe(true);
    expect(hasPermission(['*'], 'staff:manage')).toBe(true);
    expect(isSuperAdmin('super_admin')).toBe(true);
    expect(isSuperAdmin('admin')).toBe(false);
  });

  it('checks single and array permissions accurately', () => {
    expect(hasPermission(['users:read', 'reports:read'], 'users:read')).toBe(true);
    expect(hasPermission(['users:read'], 'users:ban')).toBe(false);
    expect(hasPermission(['settings:write'], ['analytics:read', 'settings:write'])).toBe(true);
    expect(hasPermission([], 'users:read')).toBe(false);
  });
});

describe('Formatting helpers', () => {
  it('formats INR minor units cleanly', () => {
    expect(formatCurrencyMinor(49900, 'INR')).toContain('499');
    expect(formatCurrencyMinor(null)).toBe('—');
  });

  it('truncates UUIDs safely', () => {
    expect(truncateId('12345678-1234-1234-1234-1234567890ab', 8)).toBe('12345678…');
    expect(truncateId('short')).toBe('short');
  });
});

describe('Zod validation schemas', () => {
  it('validates report review decisions', () => {
    expect(reportReviewSchema.safeParse({ decision: 'valid', notes: 'Confirmed abuse' }).success).toBe(true);
    expect(reportReviewSchema.safeParse({ decision: 'valid', notes: 'x' }).success).toBe(false);
  });

  it('validates user status changes', () => {
    expect(userStatusSchema.safeParse({ account_status: 'banned', reason: 'Scam profile' }).success).toBe(true);
    expect(userStatusSchema.safeParse({ account_status: 'invalid', reason: 'Test' }).success).toBe(false);
  });

  it('validates refund amounts', () => {
    expect(refundSchema.safeParse({ amount_major: 499, reason: 'Cancellation' }).success).toBe(true);
    expect(refundSchema.safeParse({ amount_major: 0, reason: 'Cancellation' }).success).toBe(false);
  });

  it('validates plan entitlements', () => {
    expect(
      planEntitlementsSchema.safeParse({
        daily_matching_actions_limit: 20,
        daily_super_likes_limit: 0,
        pass_counts_toward_quota: false,
        daily_message_recipients_limit: 3,
        daily_text_messages_per_recipient: 3,
        can_send_media_messages: true,
        can_initiate_audio_call: false,
        can_initiate_video_call: false,
      }).success,
    ).toBe(true);
  });
});
