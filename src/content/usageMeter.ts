import type { UsageResponse } from '../api/routes/usageRoutes'
import type { UsageReading } from '../usage/usageWindows'

// Core
import { getUsage } from '../api/routes/usageRoutes'
import { describeReset, getUsageLevel, readUsageWindow, usageWindows } from '../usage/usageWindows'

// Misc
import { i18n, t } from '../i18n'
import {
  DOM_PREFIX,
  SIDEBAR_ACCOUNT_FOOTER_SELECTOR,
  USAGE_METER_TEST_ID,
  USAGE_REFRESH_MS,
  USER_MENU_SELECTOR,
} from '../constants'

type MeterState =
  | { name: 'idle' }
  | { name: 'loaded', usage: UsageResponse }
  | { name: 'failed' }

type MeterRow = {
  definition: (typeof usageWindows)[number]
  row: HTMLElement
  fill: HTMLElement
  value: HTMLElement
}

const percentFormat = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 0 })

// Built once and re-attached whenever React re-renders the sidebar without it. The meter is a size
// container and its content the part that shows, so content.css can hide it in a collapsed sidebar.
const meter = document.createElement('div')
meter.className = `${DOM_PREFIX}-usage`
meter.dataset.testid = USAGE_METER_TEST_ID
meter.setAttribute('role', 'group')
meter.setAttribute('aria-label', t('usage.meter'))

const meterRows = usageWindows.map((definition) => createRow(definition))
const failure = createFailure()
const content = document.createElement('div')
content.className = `${DOM_PREFIX}-usage-content`
content.append(...meterRows.map((meterRow) => meterRow.row), failure)
meter.append(content)

let state: MeterState = { name: 'idle' }
let isRefreshing = false
let hasWarnedMissingFooter = false

/**
 * Keeps the meter current: every USAGE_REFRESH_MS while the tab is visible, and as soon as it
 * becomes visible again. Polling stops after a failure until the user presses Reload.
 */
export function installUsageMeter(): void {
  setInterval(() => {
    if (canPoll()) {
      void refreshUsage()
    }
  }, USAGE_REFRESH_MS)

  document.addEventListener('visibilitychange', () => {
    if (canPoll()) {
      void refreshUsage()
    }
  })

  render()
}

/**
 * Places the 5-hour and 7-day usage bars at the foot of the sidebar, just above the footer holding
 * the account button. Safe to call on every DOM mutation: it does nothing while the meter is on screen.
 */
export function ensureUsageMeter(): void {
  // claude.ai keeps the inactive app's sidebar (Chat or Code) mounted but hidden, and a hidden
  // element has no client rects. So the meter counts as placed only while it shows, and it moves
  // to whichever sidebar is visible.
  if (meter.isConnected && meter.getClientRects().length) {
    return
  }

  const userMenuButton = [...document.querySelectorAll(USER_MENU_SELECTOR)]
    .find((button) => button.getClientRects().length)
  if (!userMenuButton) {
    return
  }

  const accountFooter = userMenuButton.closest(SIDEBAR_ACCOUNT_FOOTER_SELECTOR)
  if (!accountFooter) {
    // Warned once: this runs on every DOM mutation.
    if (!hasWarnedMissingFooter) {
      hasWarnedMissingFooter = true
      console.warn('[claude-ai-enhancer] The account button is outside the sidebar\'s account footer, not adding usage')
    }
    return
  }

  // Already in place means the meter is hidden for another reason; moving it again would only loop the observer.
  if (accountFooter.previousElementSibling === meter) {
    return
  }

  accountFooter.before(meter)
  if (state.name === 'idle') {
    void refreshUsage()
  }
}

// Only polls a meter someone can see, and never retries a failure on the user's behalf.
function canPoll() {
  return meter.isConnected && !document.hidden && state.name === 'loaded'
}

async function refreshUsage() {
  if (isRefreshing) {
    return
  }

  isRefreshing = true
  try {
    state = { name: 'loaded', usage: await getUsage() }
  }
  catch (error) {
    console.warn('[claude-ai-enhancer] Usage failed to load', error)
    state = { name: 'failed' }
  }
  finally {
    isRefreshing = false
  }

  render()
}

function render() {
  const isFailed = state.name === 'failed'
  failure.hidden = !isFailed

  for (const meterRow of meterRows) {
    meterRow.row.hidden = isFailed
    const reading = state.name === 'loaded'
      ? readUsageWindow(state.usage, meterRow.definition.key)
      : undefined
    renderRow(meterRow, reading)
  }
}

// Without a reading (before the first load, or a window the response lacks) the bar is empty and has no tooltip.
// A reading without a reset time keeps its bar and figure but has no tooltip either.
function renderRow({ row, fill, value }: MeterRow, reading: UsageReading | undefined) {
  if (!reading) {
    fill.style.width = '0%'
    value.textContent = ''
    row.removeAttribute('aria-valuenow')
    delete row.dataset.level
    delete row.dataset.tooltip
    return
  }

  // Past 100% the bar is simply full; the figure beside it still says by how much.
  const barPercent = Math.min(Math.max(reading.percent, 0), 100)
  fill.style.width = `${barPercent}%`
  value.textContent = percentFormat.format(reading.percent / 100)
  row.setAttribute('aria-valuenow', String(Math.round(reading.percent)))
  row.dataset.level = getUsageLevel(reading.percent)
  // content.css renders the tooltip from this attribute.
  if (reading.resetsAt) {
    row.dataset.tooltip = describeReset(reading.resetsAt)
  }
  else {
    delete row.dataset.tooltip
  }
}

function createRow(definition: MeterRow['definition']): MeterRow {
  const row = document.createElement('div')
  row.className = `${DOM_PREFIX}-usage-row`
  row.setAttribute('role', 'meter')
  row.setAttribute('aria-label', t(definition.nameKey))
  row.setAttribute('aria-valuemin', '0')
  row.setAttribute('aria-valuemax', '100')

  const label = document.createElement('span')
  label.className = `${DOM_PREFIX}-usage-label`
  label.textContent = t(definition.labelKey)
  label.setAttribute('aria-hidden', 'true')

  const track = document.createElement('span')
  track.className = `${DOM_PREFIX}-usage-track`
  const fill = document.createElement('span')
  fill.className = `${DOM_PREFIX}-usage-fill`
  track.append(fill)

  const value = document.createElement('span')
  value.className = `${DOM_PREFIX}-usage-value`
  value.setAttribute('aria-hidden', 'true')

  row.append(label, track, value)
  return { definition, row, fill, value }
}

function createFailure() {
  const container = document.createElement('div')
  container.className = `${DOM_PREFIX}-usage-failure`

  const message = document.createElement('span')
  message.textContent = t('usage.failed')

  const reloadButton = document.createElement('button')
  reloadButton.type = 'button'
  reloadButton.textContent = t('common.reload')
  reloadButton.addEventListener('click', async () => {
    reloadButton.disabled = true
    await refreshUsage()
    reloadButton.disabled = false
  })

  container.append(message, reloadButton)
  return container
}
