// @vitest-environment happy-dom
import type { Mock } from 'vitest'

// Core
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The foot of claude.ai's sidebar in the older shell as it rendered on 2026-12-15: the account button sits in a
// horizontal footer row, inside a bottom tray that is an item of the sidebar's column. The div around the button is
// marked data-sidebar-account too, which the newer shell puts on its footer.
const SIDEBAR_FOOT = `
  <aside class="dframe-sidebar">
    <div data-testid="sidebar" class="dframe-sidebar-body"></div>
    <div id="bottom-tray" class="df-bottom-tray">
      <div class="df-footer-row">
        <div class="min-w-0 flex-1" data-sidebar-account="">
          <button data-testid="user-menu-button" class="df-user-menu-btn">Alex Navarro · Max</button>
        </div>
      </div>
    </div>
  </aside>`

// The newer shell's sidebar as it rendered on 2026-12-15: the account button sits straight in a footer that is an
// item of the sidebar's column, with no bottom tray.
const NEWER_SIDEBAR = `
  <div data-testid="sidebar" class="dframe-sidebar">
    <header data-sidebar-top-bar=""></header>
    <nav class="dframe-sidebar-body"></nav>
    <footer id="account-footer" data-sidebar-account="">
      <button data-testid="user-menu-button" class="shell-button">Alex Navarro · Team</button>
      <a class="shell-button" aria-label="Get apps and extensions" href="/downloads"></a>
    </footer>
  </div>`

const USAGE = {
  five_hour: { utilization: 37.4, resets_at: '2026-12-15T23:00:00Z' },
  seven_day: { utilization: 92, resets_at: '2026-12-17T20:00:00Z' },
}

type Context = {
  getUsage: Mock
  ensureUsageMeter: () => void
  describeReset: (resetsAt: Date) => string
}

function getMeter() {
  return document.querySelector('[data-testid="claude-ai-enhancer-usage"]')
}

function getRows() {
  return [...document.querySelectorAll<HTMLElement>('.claude-ai-enhancer-usage-row')]
}

describe('ensureUsageMeter', () => {
  beforeEach<Context>(async (context) => {
    // The meter is a module-level singleton, so each test loads a fresh copy of the module.
    vi.resetModules()
    context.getUsage = vi.fn()
    vi.doMock('../api/routes/usageRoutes', () => ({ getUsage: context.getUsage }))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'debug').mockImplementation(() => {})

    const { ensureUsageMeter, installUsageMeter } = await import('./usageMeter')
    const { describeReset } = await import('../usage/usageWindows')
    installUsageMeter()
    context.ensureUsageMeter = ensureUsageMeter
    context.describeReset = describeReset
    document.body.innerHTML = SIDEBAR_FOOT
  })

  afterEach(() => {
    vi.doUnmock('../api/routes/usageRoutes')
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it<Context>('sits just above the bottom tray, outside the horizontal footer row', async (context) => {
    context.getUsage.mockResolvedValue(USAGE)
    context.ensureUsageMeter()

    expect(getMeter()).not.toBeNull()
    expect(document.getElementById('bottom-tray')?.previousElementSibling).toBe(getMeter())
    expect(document.querySelector('.df-footer-row [data-testid="claude-ai-enhancer-usage"]')).toBeNull()
    await vi.waitFor(() => expect(getRows()[0]?.dataset.tooltip).toBeDefined())

    const [fiveHour, sevenDay] = getRows()
    expect(fiveHour?.getAttribute('aria-label')).toBe('5-hour usage')
    expect(fiveHour?.textContent).toBe('5h37%')
    expect(fiveHour?.querySelector<HTMLElement>('.claude-ai-enhancer-usage-fill')?.style.width).toBe('37.4%')
    expect(fiveHour?.dataset.level).toBe('normal')
    expect(fiveHour?.dataset.tooltip).toBe(context.describeReset(new Date('2026-12-15T23:00:00Z')))

    expect(sevenDay?.textContent).toBe('7d92%')
    expect(sevenDay?.dataset.level).toBe('danger')
  })

  it<Context>('sits just above the newer shell\'s account footer, outside the row it is', async (context) => {
    context.getUsage.mockResolvedValue(USAGE)
    document.body.innerHTML = NEWER_SIDEBAR
    context.ensureUsageMeter()

    expect(document.getElementById('account-footer')?.previousElementSibling).toBe(getMeter())
    expect(document.querySelector('footer [data-testid="claude-ai-enhancer-usage"]')).toBeNull()
    await vi.waitFor(() => expect(getRows()[0]?.textContent).toBe('5h37%'))
  })

  // Regression: for its first moments the newer footer lacks its data-sidebar-account mark, and the meter warned that
  // the account button was outside any footer on every page load.
  it<Context>('finds the newer shell\'s footer before it is marked as the account\'s', (context) => {
    context.getUsage.mockResolvedValue(USAGE)
    document.body.innerHTML = NEWER_SIDEBAR.replace(' data-sidebar-account=""', '')
    context.ensureUsageMeter()

    expect(document.getElementById('account-footer')?.previousElementSibling).toBe(getMeter())
    expect(console.warn).not.toHaveBeenCalled()
  })

  it<Context>('re-attaches after a re-render without loading usage again', async (context) => {
    context.getUsage.mockResolvedValue(USAGE)
    context.ensureUsageMeter()
    await vi.waitFor(() => expect(getRows()[0]?.dataset.tooltip).toBeDefined())

    // React re-renders the sidebar foot from scratch, dropping the meter.
    document.body.innerHTML = SIDEBAR_FOOT
    context.ensureUsageMeter()
    context.ensureUsageMeter()

    expect(document.querySelectorAll('[data-testid="claude-ai-enhancer-usage"]')).toHaveLength(1)
    expect(document.getElementById('bottom-tray')?.previousElementSibling).toBe(getMeter())
    expect(context.getUsage).toHaveBeenCalledTimes(1)
  })

  it<Context>('picks the visible sidebar when the inactive app\'s sidebar stays mounted but hidden', (context) => {
    context.getUsage.mockResolvedValue(USAGE)
    document.body.innerHTML = `<div id="hidden-sidebar">${SIDEBAR_FOOT}</div>` + SIDEBAR_FOOT
    // happy-dom has no layout, so the hidden copy is given the empty rects a browser reports for display: none.
    const [hiddenButton, visibleButton] = document.querySelectorAll('[data-testid="user-menu-button"]')
    Object.defineProperty(hiddenButton, 'getClientRects', { value: () => [] })
    context.ensureUsageMeter()

    expect(visibleButton?.closest('.df-bottom-tray')?.previousElementSibling).toBe(getMeter())
    expect(document.querySelector('#hidden-sidebar [data-testid="claude-ai-enhancer-usage"]')).toBeNull()
  })

  it<Context>('shows a window without a reset time with no tooltip', async (context) => {
    context.getUsage.mockResolvedValue({
      five_hour: { utilization: 0, resets_at: null },
      seven_day: USAGE.seven_day,
    })
    context.ensureUsageMeter()
    await vi.waitFor(() => expect(getRows()[1]?.dataset.tooltip).toBeDefined())

    expect(getRows()[0]?.textContent).toBe('5h0%')
    expect(getRows()[0]?.dataset.tooltip).toBeUndefined()
  })

  it<Context>('waits for the account button before appearing', (context) => {
    document.body.innerHTML = '<nav></nav>'
    context.ensureUsageMeter()

    expect(getMeter()).toBeNull()
    expect(context.getUsage).not.toHaveBeenCalled()
    expect(console.warn).not.toHaveBeenCalled()
  })

  it<Context>('warns once when the account button has no account footer around it', (context) => {
    document.body.innerHTML = '<aside><button data-testid="user-menu-button">Alex Navarro</button></aside>'
    context.ensureUsageMeter()
    context.ensureUsageMeter()

    expect(getMeter()).toBeNull()
    expect(console.warn).toHaveBeenCalledTimes(1)
  })

  it<Context>('offers Reload after a failure, and Reload brings the bars back', async (context) => {
    context.getUsage.mockRejectedValueOnce(new Error('HTTP 500'))
    context.getUsage.mockResolvedValueOnce(USAGE)
    context.ensureUsageMeter()

    const failure = document.querySelector<HTMLElement>('.claude-ai-enhancer-usage-failure')
    await vi.waitFor(() => expect(failure?.hidden).toBe(false))
    expect(failure?.textContent).toBe('Usage didn\'t loadReload')
    expect(getRows().every((row) => row.hidden)).toBe(true)
    expect(console.warn).toHaveBeenCalledTimes(1)

    failure?.querySelector('button')?.click()
    await vi.waitFor(() => expect(failure?.hidden).toBe(true))
    expect(getRows().every((row) => !row.hidden)).toBe(true)
    expect(getRows()[0]?.textContent).toBe('5h37%')
  })
})
