import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, RefreshCw, Save, Settings as SettingsIcon } from 'lucide-react';
import { useToast } from '@/app/providers/ToastProvider';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/States';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { FeatureFlagItem, PlatformSettingItem } from '@/types/api';

export function SettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'settings' | 'flags'>('settings');
  const [editingSetting, setEditingSetting] = useState<PlatformSettingItem | null>(null);
  const [settingValueRaw, setSettingValueRaw] = useState('');
  const [settingDescription, setSettingDescription] = useState('');

  const [editingFlag, setEditingFlag] = useState<FeatureFlagItem | null>(null);
  const [flagEnabled, setFlagEnabled] = useState(false);
  const [flagRollout, setFlagRollout] = useState(0);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => adminApi.listSettings(signal).then((r) => r.data),
  });

  const flagsQuery = useQuery({
    queryKey: ['feature-flags'],
    queryFn: ({ signal }) => adminApi.listFeatureFlags(signal).then((r) => r.data),
  });

  const saveSettingMutation = useMutation({
    mutationFn: () => {
      let parsed: unknown = settingValueRaw;
      try {
        parsed = JSON.parse(settingValueRaw);
      } catch {
        parsed = settingValueRaw;
      }
      return adminApi.updateSetting(editingSetting!.key, {
        value: parsed,
        description: settingDescription || undefined,
      });
    },
    onSuccess: async () => {
      toast.success('Setting updated', 'Applied immediately and recorded in audit logs.');
      setEditingSetting(null);
      await queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (err) => toast.error('Update failed', normalizeErrorMessage(err)),
  });

  const saveFlagMutation = useMutation({
    mutationFn: () =>
      adminApi.updateFeatureFlag(editingFlag!.key, {
        is_enabled: flagEnabled,
        rollout_pct: Math.min(100, Math.max(0, Number(flagRollout) || 0)),
      }),
    onSuccess: async () => {
      toast.success('Feature flag updated', 'Rollout configuration saved.');
      setEditingFlag(null);
      await queryClient.invalidateQueries({ queryKey: ['feature-flags'] });
    },
    onError: (err) => toast.error('Update failed', normalizeErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Platform Settings & Feature Flags"
        description="Dynamically configure moderation thresholds, discovery cooldowns, and progressive feature rollouts."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={tab === 'settings' ? settingsQuery.isFetching : flagsQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() =>
              void (tab === 'settings' ? settingsQuery.refetch() : flagsQuery.refetch())
            }
          >
            Refresh
          </Button>
        }
      />

      <div className="surface-card flex gap-1.5 p-2">
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            tab === 'settings'
              ? 'bg-[var(--purple-light)] text-[var(--purple-dark)] dark:text-[#D1C0FF]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <SettingsIcon className="h-3.5 w-3.5" />
          Platform Settings
        </button>
        <button
          type="button"
          onClick={() => setTab('flags')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            tab === 'flags'
              ? 'bg-[var(--purple-light)] text-[var(--purple-dark)] dark:text-[#D1C0FF]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          Feature Flags
        </button>
      </div>

      {tab === 'settings' ? (
        settingsQuery.isError ? (
          <ErrorState
            message={normalizeErrorMessage(settingsQuery.error)}
            onRetry={() => void settingsQuery.refetch()}
          />
        ) : !settingsQuery.data || settingsQuery.data.length === 0 ? (
          <div className="surface-card">
            <EmptyState title={settingsQuery.isLoading ? 'Loading settings…' : 'No settings returned'} />
          </div>
        ) : (
          <div className="surface-card divide-y divide-[var(--border-default)]">
            {settingsQuery.data.map((setting) => (
              <div
                key={setting.key}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                    {setting.key}
                  </p>
                  {setting.description && (
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{setting.description}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <code className="max-w-[220px] truncate rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-xs text-[var(--text-primary)]">
                    {typeof setting.value === 'object' ? JSON.stringify(setting.value) : String(setting.value)}
                  </code>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      setEditingSetting(setting);
                      setSettingValueRaw(
                        typeof setting.value === 'string'
                          ? setting.value
                          : JSON.stringify(setting.value, null, 2),
                      );
                      setSettingDescription(setting.description ?? '');
                    }}
                  >
                    Edit
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : flagsQuery.isError ? (
        <ErrorState
          message={normalizeErrorMessage(flagsQuery.error)}
          onRetry={() => void flagsQuery.refetch()}
        />
      ) : !flagsQuery.data || flagsQuery.data.length === 0 ? (
        <div className="surface-card">
          <EmptyState title={flagsQuery.isLoading ? 'Loading feature flags…' : 'No feature flags returned'} />
        </div>
      ) : (
        <div className="surface-card divide-y divide-[var(--border-default)]">
          {flagsQuery.data.map((flag) => (
            <div
              key={flag.key}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-xs font-semibold text-[var(--text-primary)]">{flag.key}</p>
                  <StatusBadge status={flag.is_enabled ? 'enabled' : 'disabled'} />
                </div>
                {flag.description && (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{flag.description}</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                  Rollout: <strong className="text-[var(--text-primary)]">{flag.rollout_pct}%</strong>
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    setEditingFlag(flag);
                    setFlagEnabled(flag.is_enabled);
                    setFlagRollout(flag.rollout_pct);
                  }}
                >
                  Configure
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Setting Modal */}
      <Modal
        open={Boolean(editingSetting)}
        onClose={() => setEditingSetting(null)}
        title={`Edit Setting — ${editingSetting?.key ?? ''}`}
        description="Accepts JSON literals (numbers, booleans, arrays, objects) or plain strings."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditingSetting(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Save className="h-3.5 w-3.5" />}
              loading={saveSettingMutation.isPending}
              onClick={() => saveSettingMutation.mutate()}
            >
              Save setting
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Value" required>
            <Textarea
              className="font-mono text-xs"
              value={settingValueRaw}
              onChange={(e) => setSettingValueRaw(e.target.value)}
            />
          </Field>
          <Field label="Description">
            <Input
              value={settingDescription}
              onChange={(e) => setSettingDescription(e.target.value)}
            />
          </Field>
        </div>
      </Modal>

      {/* Feature Flag Modal */}
      <Modal
        open={Boolean(editingFlag)}
        onClose={() => setEditingFlag(null)}
        title={`Configure Flag — ${editingFlag?.key ?? ''}`}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditingFlag(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveFlagMutation.isPending}
              onClick={() => saveFlagMutation.mutate()}
            >
              Save flag
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-default)] p-3 text-xs">
            <input
              type="checkbox"
              checked={flagEnabled}
              onChange={(e) => setFlagEnabled(e.target.checked)}
              className="accent-[var(--purple-primary)]"
            />
            <span>Enable feature flag globally</span>
          </label>
          <Field label="Rollout Percentage (0–100)">
            <Input
              type="number"
              min={0}
              max={100}
              value={flagRollout}
              onChange={(e) => setFlagRollout(Number(e.target.value))}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
