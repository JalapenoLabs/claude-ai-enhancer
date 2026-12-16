# Usage meter

Two thin progress bars sit at the foot of the sidebar, just above the account button, showing how much of the
5-hour and 7-day usage limits is used. Each bar is labelled `5h` or `7d` with its percentage beside it, and hovering
it shows when that window resets, such as "Resets Thursday at 1:00pm".

## Data source

```
GET /api/organizations/{organizationId}/usage
```

- This is the endpoint behind claude.ai's own usage settings. It accepts the session cookie only, never an OAuth
  token, which the content script already has on the claude.ai origin.
- The meter reads `five_hour` and `seven_day`, each `{ utilization, resets_at }`: `utilization` is a whole
  percentage (0 to 100) and `resets_at` an ISO 8601 time with microseconds
  (`2026-12-20T07:00:00.118199+00:00`), which can be null. The response also lists per-model weekly limits, a
  `limits` array with claude.ai's own severity for each, and extra-usage spend, none of which the meter shows.
- `src/usage/usageWindows.ts` is the single table of windows shown and checks each one's shape, since the endpoint is
  private. A window the response lacks renders as an empty bar.

## Behavior

- Usage loads when the meter first appears, then every minute (`USAGE_REFRESH_MS`) while the tab is visible, and
  again whenever the tab becomes visible.
- Bars are coloured by health: green below 75%, yellow from 75%, red from 90%, the thresholds claude.ai's own meter
  uses (the response's `meter` object). A bar past 100% is full; its figure
  still shows the real percentage.
- Reset times are in the browser's time zone, rounded to the nearest minute because the endpoint stamps them a few
  milliseconds either side of it. The weekday is always named, even for a reset later today. A window with no reset
  time shows its bar without a tooltip.
- When a load fails, the bars give way to "Usage didn't load" and a **Reload** button, the failure is logged to the
  console, and polling stops until Reload is pressed. The meter never retries on its own.

## Page integration

- The account button (`USER_MENU_SELECTOR`, the `user-menu-button` test id) sits in the sidebar's account footer
  (`SIDEBAR_ACCOUNT_FOOTER_SELECTOR`), an item of the sidebar's column. In the older shell that is the bottom tray
  (`.df-bottom-tray`) around a horizontal row (`.df-footer-row`); in the newer one it is a `<footer>` straight in the
  sidebar (`[data-testid="sidebar"] > footer`), which is itself the row. The newer footer is matched by its place,
  because it gains its `data-sidebar-account` mark only once the account has loaded, and the older shell puts that
  mark on a div inside its row. The meter is inserted just before the footer, so it stacks above the account row.
  If the account button is ever found outside a footer, that is warned once and no meter is added.
- The third sidebar some personal plans get (`nav.kf-nav`) has no `user-menu-button`, so no meter appears there yet.
- The meter is re-attached after React re-renders the sidebar, and polls only while it is on the page.
- claude.ai keeps the inactive app's sidebar (Chat or Code) mounted but hidden, so the meter goes to the account
  button that is visible, and moves when the visible sidebar changes.
- It is a CSS size container: when the sidebar collapses to its icon rail (140px or narrower), the bars hide.
- Tooltips are CSS, rendered from each bar's `data-tooltip`, and open upward because nothing sits below the sidebar's
  foot. Each bar is a `role="meter"` with an accessible name ("5-hour usage") and `aria-valuenow`.
