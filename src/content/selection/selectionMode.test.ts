// @vitest-environment happy-dom

// Core
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// One of claude.ai's ghost icon-only buttons, which the toggle mirrors.
const GHOST_ICON_BUTTON = `
  <button class="cds-btn" data-cds-icon-only="" data-cds-ghost="" aria-label="Hide sidebar">
    <span aria-hidden="true" class="cds-btn-back"></span>
    <span data-cds-part="button-content" class="cds-btn-content"></span>
  </button>`

// The sidebar headers as they rendered on 2026-12-15, the older shell's and the newer one's. The newer header holds
// no icon button of its own, so the toggle mirrors one from the sidebar below it.
const OLDER_HEADER = `
  <div>${GHOST_ICON_BUTTON}<span>Code</span><div id="switch" class="df-app-switch"></div></div>`
const NEWER_HEADER = `
  <header data-sidebar-top-bar="">
    <a href="/new" data-app-wordmark="claude">Claude</a>
    <div id="switch" role="radiogroup" aria-label="Mode" data-compact-mode-switcher="">
      <a data-testid="mode-tab" data-mode="cowork" role="radio"></a>
      <a data-testid="mode-tab" data-mode="code" role="radio"></a>
    </div>
  </header>
  <nav>${GHOST_ICON_BUTTON}</nav>`

type Context = {
  ensureSelectionDom: () => void
}

function getToggles() {
  return document.querySelectorAll('.claude-ai-enhancer-select-toggle')
}

describe('ensureSelectionDom', () => {
  beforeEach<Context>(async (context) => {
    // The once-only warning is module state, so each test loads a fresh copy of the module.
    vi.resetModules()
    vi.spyOn(console, 'debug').mockImplementation(() => {})
    const { ensureSelectionDom } = await import('./selectionMode')
    context.ensureSelectionDom = ensureSelectionDom
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
    document.documentElement.removeAttribute('data-claude-ai-enhancer-selecting')
  })

  it<Context>('puts the toggle just before the older shell\'s app switcher', (context) => {
    document.body.innerHTML = OLDER_HEADER
    context.ensureSelectionDom()

    expect(document.getElementById('switch')?.previousElementSibling).toBe(getToggles()[0])
    expect(getToggles()[0]?.getAttribute('aria-label')).toBe('Multi-select mode')
    // claude.ai draws the tooltip from data-tip.
    expect(getToggles()[0]?.getAttribute('data-tip')).toBe('Multi-select mode')
  })

  it<Context>('puts the toggle just before the newer shell\'s mode switcher, once', (context) => {
    document.body.innerHTML = NEWER_HEADER
    context.ensureSelectionDom()
    context.ensureSelectionDom()

    expect(getToggles()).toHaveLength(1)
    expect(document.getElementById('switch')?.previousElementSibling).toBe(getToggles()[0])
    expect(document.querySelector('header .claude-ai-enhancer-select-toggle')).not.toBeNull()
    expect(getToggles()[0]?.getAttribute('data-tip')).toBe('Multi-select mode')
  })

  it<Context>('labels the toggle for leaving the mode while it is on', async (context) => {
    document.body.innerHTML = NEWER_HEADER
    context.ensureSelectionDom()
    const { selectionState } = await import('./selectionState')
    selectionState.setActive(true)
    context.ensureSelectionDom()

    expect(getToggles()[0]?.getAttribute('aria-pressed')).toBe('true')
    expect(getToggles()[0]?.getAttribute('data-tip')).toBe('Exit multi-select mode (Esc)')
  })

  // The newer shell renders its switcher a moment before any icon button, on every page load.
  it<Context>('notes once at debug level, and adds nothing, while there is no icon button to mirror', (context) => {
    document.body.innerHTML = '<div id="switch" data-compact-mode-switcher=""></div>'
    context.ensureSelectionDom()
    context.ensureSelectionDom()

    expect(getToggles()).toHaveLength(0)
    expect(console.debug).toHaveBeenCalledTimes(1)
  })
})
