import type { UsageResponse, UsageWindowKey } from '../api/routes/usageRoutes'

// Misc
import { i18n, t } from '../i18n'

export type UsageLevel = 'normal' | 'warning' | 'danger'

export type UsageReading = {
  percent: number
  resetsAt: Date | null
}

type UsageWindowDefinition = {
  key: UsageWindowKey
  // Short text beside the bar, such as "5h".
  labelKey: string
  // The bar's accessible name, such as "5-hour usage".
  nameKey: string
}

// The meter's bars, in display order.
export const usageWindows = [
  {
    key: 'five_hour',
    labelKey: 'usage.fiveHour.label',
    nameKey: 'usage.fiveHour.name',
  },
  {
    key: 'seven_day',
    labelKey: 'usage.sevenDay.label',
    nameKey: 'usage.sevenDay.name',
  },
] as const satisfies readonly UsageWindowDefinition[]

const MINUTE_MS = 60_000

/**
 * One window's reading from the usage response, or undefined when the response lacks it.
 * The endpoint is private and undocumented, so its shape is checked here rather than trusted.
 */
export function readUsageWindow(response: UsageResponse, key: UsageWindowKey): UsageReading | undefined {
  const usageWindow = response[key]
  if (typeof usageWindow?.utilization !== 'number') {
    console.debug(`[claude-ai-enhancer] The usage response has no '${key}' window`, response)
    return undefined
  }

  if (!usageWindow.resets_at) {
    return { percent: usageWindow.utilization, resetsAt: null }
  }

  const resetsAt = new Date(usageWindow.resets_at)
  if (Number.isNaN(resetsAt.getTime())) {
    console.debug(`[claude-ai-enhancer] Unparseable '${key}' reset time, showing none`, usageWindow.resets_at)
    return { percent: usageWindow.utilization, resetsAt: null }
  }

  return { percent: usageWindow.utilization, resetsAt }
}

// Bars are coloured by health so their state reads at a glance, at the same thresholds claude.ai's own
// meter uses (the usage response's `meter`: warning 75, critical 90).
export function getUsageLevel(percent: number): UsageLevel {
  if (percent >= 90) {
    return 'danger'
  }

  if (percent >= 75) {
    return 'warning'
  }

  return 'normal'
}

/**
 * When a window resets, as "Resets Thursday at 1:00pm" in the user's own time zone. The weekday is
 * always named, even for a reset later today. `timeZone` exists for tests; it defaults to the browser's.
 */
export function describeReset(resetsAt: Date, timeZone?: string): string {
  // The endpoint stamps resets a few milliseconds either side of the minute (19:59:59.98), so round to the nearest.
  const resetMinute = new Date(Math.round(resetsAt.getTime() / MINUTE_MS) * MINUTE_MS)

  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', timeZone }).format(resetMinute)
  const timeParts = new Intl.DateTimeFormat(i18n.language, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).formatToParts(resetMinute)

  // House style is "1:00pm": the day period lowercase and joined to the minutes. 24-hour locales have none.
  let time = ''
  for (const part of timeParts) {
    if (part.type === 'dayPeriod') {
      time = time.trimEnd() + part.value.toLowerCase()
    }
    else {
      time += part.value
    }
  }

  return t('usage.resetsAt', { weekday, time })
}
