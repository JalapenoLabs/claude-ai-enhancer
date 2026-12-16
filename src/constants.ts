export const CLAUDE_ORIGIN = 'https://claude.ai'

// Conversation pages live at /chat/<uuid>. Claude Code sessions (/code/...) use a different API.
export const CHAT_PATH_PATTERN = /^\/chat\/([0-9a-f-]{36})/

// claude.ai stores the signed-in user's active organization in this cookie.
export const ACTIVE_ORGANIZATION_COOKIE = 'lastActiveOrg'

// Hooks into claude.ai's own markup. These are the only selectors the extension depends on.
// claude.ai serves two sidebar shells side by side, chosen per account and per app (Chat or Code), so a hook whose
// markup differs between them lists both: the older shell's first, then the newer one's.
export const SHARE_BUTTON_SELECTOR = '[data-testid="wiggle-controls-actions-share"]'
// The conversation's own toolbar. Share sits a few spans deep in an actions group, or straight in the chat header.
// Share buttons anywhere else, such as an open artifact's, are not the conversation's.
export const CONVERSATION_TOOLBAR_SELECTOR =
  ':is([data-testid="wiggle-controls-actions-group"], [data-testid="chat-header"])'
export const EXPORT_BUTTON_TEST_ID = 'claude-ai-enhancer-export'

export const EXPORT_FAILURE_DISPLAY_MS = 4000

// The Chat/Code app switcher in the sidebar header; the multi-select toggle sits just before it.
export const APP_SWITCH_SELECTOR = '.df-app-switch, [data-compact-mode-switcher]'

// Any of claude.ai's ghost icon-only buttons (such as Hide sidebar), mirrored by the multi-select toggle.
export const GHOST_ICON_BUTTON_SELECTOR = 'button[data-cds-icon-only][data-cds-ghost]'

// Prefix for every attribute and class the extension adds to claude.ai's DOM; content.css depends on it.
export const DOM_PREFIX = 'claude-ai-enhancer'

// Parallel requests per bulk action: fast for large selections without hammering the API.
export const BULK_ACTION_CONCURRENCY = 4

// The account button at the foot of the sidebar, and the footer around it: a bottom tray holding a horizontal row, or
// a footer that is itself the row. Either is an item of the sidebar's column, so the usage meter goes just before it.
// The newer footer is matched by its place, straight in the sidebar: it only gains its data-sidebar-account mark once
// the account has loaded, and the older shell puts that mark on a div inside its row.
export const USER_MENU_SELECTOR = '[data-testid="user-menu-button"]'
export const SIDEBAR_ACCOUNT_FOOTER_SELECTOR = '.df-bottom-tray, [data-testid="sidebar"] > footer'
export const USAGE_METER_TEST_ID = 'claude-ai-enhancer-usage'

// How often the usage meter re-reads usage while its tab is visible.
export const USAGE_REFRESH_MS = 60_000
