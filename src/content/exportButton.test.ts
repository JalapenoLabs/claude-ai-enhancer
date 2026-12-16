// @vitest-environment happy-dom

// Core
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The older shell's design-system buttons render a background layer and a content layer.
const SHARE_BUTTON = `
  <button data-testid="wiggle-controls-actions-share" class="cds-btn" data-cds-ghost="">
    <span aria-hidden="true" class="cds-btn-back"></span>
    <span data-cds-part="button-content" class="cds-btn-content">Share</span>
  </button>`

// The conversation toolbar: Share sits a few spans deep inside the actions group.
const CONVERSATION_TOOLBAR = `
  <header>
    <div data-testid="wiggle-controls-actions-group">
      <span id="share-slot"><span>${SHARE_BUTTON}</span></span>
    </div>
  </header>`

// The newer shell's chat header as it rendered on 2026-12-15: Share is a flat shell button, its icon and label
// straight inside it, and sits straight in the header.
const CHAT_HEADER = `
  <header data-testid="chat-header">
    <div>Conversation title</div>
    <button id="share" type="button" class="shell-button select-none" data-cds="Button"
      data-testid="wiggle-controls-actions-share" data-action="share">
      <span data-cds="Icon" aria-hidden="true"></span><span>Share</span>
    </button>
  </header>`

// A Share button outside any conversation toolbar, placed first in the page.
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
    // Mirrors Share's two layers, with the icon and label in the content layer.
    expect(exportButton?.querySelector(':scope > .cds-btn-back')).not.toBeNull()
    expect(exportButton?.querySelector(':scope > .cds-btn-content')?.textContent?.trim()).toBe('Export')
  })

  it<Context>('places Export immediately left of Share in the newer shell\'s chat header', (context) => {
    document.body.innerHTML = CHAT_HEADER
    context.ensureExportButton()

    const exportButton = document.getElementById('share')?.previousElementSibling
    expect(exportButton?.getAttribute('data-testid')).toBe('claude-ai-enhancer-export')
    // A flat shell button like Share: same classes and design-system attributes, icon and label straight inside,
    // and none of Share's own behaviour hooks.
    expect(exportButton?.className).toBe('shell-button select-none')
    expect(exportButton?.getAttribute('data-cds')).toBe('Button')
    expect(exportButton?.hasAttribute('data-action')).toBe(false)
    expect(exportButton?.querySelector(':scope > svg')).not.toBeNull()
    expect(exportButton?.textContent?.trim()).toBe('Export')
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

  it<Context>('logs once at debug level, never as a warning, when no Share button is in a toolbar', (context) => {
    document.body.innerHTML = STRAY_SHARE
    context.ensureExportButton()
    context.ensureExportButton()
    context.ensureExportButton()

    expect(getExportButtons()).toHaveLength(0)
    expect(console.warn).not.toHaveBeenCalled()
    expect(console.debug).toHaveBeenCalledTimes(1)
    expect(console.debug).toHaveBeenCalledWith(
      '[claude-ai-enhancer] Share button found outside the conversation toolbar, not adding Export',
    )
  })

  it<Context>('logs nothing on a page with no Share button at all', (context) => {
    document.body.innerHTML = '<main></main>'
    context.ensureExportButton()

    expect(console.warn).not.toHaveBeenCalled()
    expect(console.debug).not.toHaveBeenCalled()
  })
})
