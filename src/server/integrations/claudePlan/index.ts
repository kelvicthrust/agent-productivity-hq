import { claudePlanProfile, createClaudePlanCredentialReader } from './credentials.ts';
import { readClaudePlanUsage } from './usage.ts';

// Single runtime boundary for direct subscription checks. The Orca distribution
// supplies orca.ts in its place and excludes both implementations.
export const claudePlan = {
  profile: claudePlanProfile,
  createReader: createClaudePlanCredentialReader,
  readUsage: readClaudePlanUsage,
};
