// Misc
import { claudeApi, getActiveOrganizationId } from '../index'

// The rolling limits the sidebar meter shows. The endpoint also reports others, such as per-model weekly limits.
export type UsageWindowKey = 'five_hour' | 'seven_day'

type UsageWindowResponse = {
  // A percentage of the limit, 0 to 100, as a whole number (`utilization_precise` carries a decimal).
  utilization: number
  // ISO 8601 with microseconds, such as 2026-12-20T07:00:00.118199+00:00, or null when the window has no reset time.
  resets_at: string | null
}

export type UsageResponse = Partial<Record<UsageWindowKey, UsageWindowResponse | null>>

// The endpoint behind claude.ai's own usage settings. It accepts the session cookie only, never an OAuth token.
export function getUsage() {
  return claudeApi
    .get(`organizations/${getActiveOrganizationId()}/usage`)
    .json<UsageResponse>()
}
