// @vitest-environment happy-dom

// Core
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// claude.ai's design-system buttons render a background layer and a content layer.
const SHARE_BUTTON = `
  <button data-testid="wiggle-controls-actions-share" data-cds-ghost="">
    <span class="background"></span><span class="content">Share</span>
  </button>`

// The conversation toolbar: Share sits a few spans deep inside the actions group.
const CONVERSATION_TOOLBAR = `
  <header>
    <div data-testid="wiggle-controls-actions-group">
      <span id="share-slot"><span>${SHARE_BUTTON}</span></span>
    </div>
  </header>`

// A Share button outside any actions group, placed first in the page.
const STRAY_SHARE = `<aside id="stray"><span>${SHARE_BUTTON}</span></aside>`

type Context = {
  ensureExportButton: () => void
}

function getExportButtons() {
  return document.querySelectorAll('[data-testid="claude-ai-enhancer-export"]')
}

describe('ensureExportButton', () => {
  beforeEach<Context>(async (context) => {
    // The once-only debug log is module state, so each test loads a fresh copy of the module.
    vi.resetModules()
    vi.spyOn(console, 'warn')
    vi.spyOn(console, 'debug').mockImplementation(() => {})
    const { ensureExportButton } = await import('./exportButton')
    context.ensureExportButton = ensureExportButton
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it<Context>('places Export immediately left of the conversation Share button', (context) => {
    document.body.innerHTML = CONVERSATION_TOOLBAR
    context.ensureExportButton()

    const exportButton = document.getElementById('share-slot')?.previousElementSibling
    expect(exportButton?.getAttribute('data-testid')).toBe('claude-ai-enhancer-export')
  })

  it<Context>('adds Export only once however often it runs', (context) => {
    document.body.innerHTML = CONVERSATION_TOOLBAR
    context.ensureExportButton()
    context.ensureExportButton()

    expect(getExportButtons()).toHaveLength(1)
  })

  // Regression: on a chat with an artifact open (`/chat/<uuid>?artifact=<uuid>`), every DOM mutation logged
  // "Share button found outside its actions group" as a warning, filling Chrome's Errors page.
  it<Context>('passes over a Share button outside the group and still adds Export to the toolbar', (context) => {
    document.body.innerHTML = STRAY_SHARE + CONVERSATION_TOOLBAR
    context.ensureExportButton()
    context.ensureExportButton()

    expect(console.warn).not.toHaveBeenCalled()
    expect(document.querySelector('#stray [data-testid="claude-ai-enhancer-export"]')).toBeNull()
    const exportButton = document.getElementById('share-slot')?.previousElementSibling
    expect(exportButton?.getAttribute('data-testid')).toBe('claude-ai-enhancer-export')
  })

  it<Context>('logs once at debug level, never as a warning, when no Share button is in a group', (context) => {
    document.body.innerHTML = STRAY_SHARE
    context.ensureExportButton()
    context.ensureExportButton()
    context.ensureExportButton()

    expect(getExportButtons()).toHaveLength(0)
    expect(console.warn).not.toHaveBeenCalled()
    expect(console.debug).toHaveBeenCalledTimes(1)
    expect(console.debug).toHaveBeenCalledWith(
      '[claude-ai-enhancer] Share button found outside any actions group, not adding Export',
    )
  })

  it<Context>('logs nothing on a page with no Share button at all', (context) => {
    document.body.innerHTML = '<main></main>'
    context.ensureExportButton()

    expect(console.warn).not.toHaveBeenCalled()
    expect(console.debug).not.toHaveBeenCalled()
  })
})
