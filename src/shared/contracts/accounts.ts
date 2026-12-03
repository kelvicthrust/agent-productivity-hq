import { z } from 'zod';
import { AccountStatus } from './sources.ts';
import { Instant } from './common.ts';

export { AccountReport } from './account-report.ts';

export const AccountParam = z.enum(['github', 'chatgpt', 'claude']);
export const DisconnectableAccount = z.enum(['github', 'chatgpt']);

export const ConnectResponse = z.object({
  loginId: z.string().nullable().optional(),
  mode: z.enum(['existing', 'browser', 'device']).optional(),
  authUrl: z.url().nullable().optional(),
  userCode: z.string().nullable().optional(),
  verificationUri: z.url().nullable().optional(),
  expiresAt: Instant.nullable().optional(),
});

export const ConnectPollResponse = z.object({
  state: z.enum(['pending', 'connected', 'failed', 'expired', 'cancelled']).optional(),
  account: AccountStatus.optional(),
  message: z.string().nullable().optional(),
});

export const GithubAppRequest = z
  .object({
    clientId: z
      .string()
      .max(40)
      .regex(/^[A-Za-z0-9.]+$/),
  })
  .strict();

export const CapturePreviewAction = z.enum(['install', 'remove']);
export type CapturePreviewAction = z.infer<typeof CapturePreviewAction>;

const StatusLine = z.record(z.string(), z.unknown());

/** What turning the status-line switch on would change: the `statusLine` before and after, and the fingerprint the change must send back. */
export const UsageCaptureInstallPreview = z.object({
  action: z.literal('install'),
  settingsPath: z.string(),
  resolvedSettingsPath: z.string(),
  settingsFileExists: z.boolean(),
  current: StatusLine.nullable(),
  next: StatusLine,
  wrapperCommand: z.string(),
  notes: z.array(
    z.enum([
      'footer_hints_hidden',
      'project_status_lines_override',
      'previous_status_line_kept',
      'compact_usage_line_shown',
    ]),
  ),
  sampleStatusRow: z.string().nullable(),
  previewDigest: z.string(),
  projectOverrides: z.int().nonnegative(),
});

export const UsageCaptureRemovalPreview = z.object({
  action: z.literal('remove'),
  settingsPath: z.string(),
  files: z.array(
    z.object({
      path: z.string(),
      exists: z.boolean(),
      current: z.unknown(),
      next: StatusLine.nullable(),
      hookReferenced: z.boolean(),
    }),
  ),
  backupPath: z.string().nullable(),
});

export const UsageCapturePreview = z.discriminatedUnion('action', [
  UsageCaptureInstallPreview,
  UsageCaptureRemovalPreview,
]);

/** The owner's switch. Turning on sends back the install preview's `previewDigest`; a file that changed since is refused. */
export const UsageCaptureRequest = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('turn_on'), confirm: z.string().regex(/^[0-9a-f]{64}$/) }),
  z.strictObject({ action: z.literal('turn_off') }),
]);
export type CaptureRequest = z.infer<typeof UsageCaptureRequest>;

export const UsageCaptureResponse = z.object({ account: AccountStatus });
