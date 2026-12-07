# wiblio-chat-bubbles

A Discourse theme component containing Wiblio's chat bubbles, message actions,
composer controls, and message separators. Requires Discourse Chat to be
enabled. Works with Foundation and Wiblio; Wiblio is not a dependency.

## Installation

Install this repository as a theme component using
`https://github.com/voebb/wiblio-chat-bubbles` and add it to each theme that should
use chat bubbles, including Wiblio. For local development, run
`discourse_theme watch .` from this directory, create a new component, and attach
it to the parent theme in Discourse's theme settings.

## Styling

`common/common.scss` loads the stylesheets. CSS sizes bubbles from their
content in full-page chat, the drawer, and the community lobby. The chat
message outlet renders the tail and selects the group-chat avatar layout
using the message's channel.

Delivery errors appear in a theme-owned row below the bubble, in normal flow.
The original error remains hidden inside the message so Ember can update and
remove it normally. The visible retry button forwards clicks to the original
button, preserving Chat's retry handler. The initializer synchronizes the row
when errors appear, change, or clear; repeated updates preserve keyboard focus.
Long error messages and retry labels wrap within the message container.

`stylesheets/variables.scss` defines all Wiblio variables needed by this component:

- `--w-chat-border-radius`: `var(--d-border-radius)` for the composer.
  Override it to customize composer rounding independently.
- `--w-chat-bubble-border-radius`: `var(--space-4)` for message bubbles (16px
  with the default spacing scale), independent of the container radius.
- `--w-chat-bubble-border-width`: 1px. Set to `0px` to hide bubble borders.
- `--w-chat-bubble-border-color`: optional override. By default, each bubble's
  border uses its background color with OKLCH lightness reduced by 15%, including
  own and deleted messages.
  Bubble tails use an inline SVG with the same border color and width. Its
  outline leaves the join open, and a fill strip covers the bubble border at
  the attachment point in direct and group chats.
- `--w-chat-separator-border-radius`: `var(--w-border-radius-full)` for chat
  separators, including hover, touch-active, pinned, and force-pinned states.
- `--w-chat-separator-border-color`: `--content-border-color` with a
  `--primary-low-mid` fallback, shared by the separator border and line. Unread
  separators retain the matching `--danger-medium` border and line.
- `--w-border-radius-full`: 999px for round controls.
- `--w-transition`: `all 0.2s ease` for chat controls.

Colors come from the active Discourse palette, including dark mode. Composer
borders use `--content-border-color` when provided by the parent theme and fall
back to `--primary-low-mid` on Foundation. Composer radii use the component's
variable without changing Foundation's global `--d-border-radius`. Own-message
bubbles use `--tertiary-low-mid` when provided by the parent theme and fall back
to Discourse's `--tertiary-low` otherwise.

The component preserves the parent theme's full-page chat layout, backgrounds,
sidebar and footer styling, and panel borders. Wiblio's full-page shadow,
transparent sidebar, and panel layout live in Wiblio's
`stylesheets/templates/chat.scss`.

Wiblio retains its site header buttons, community lobby layout, and community
integration. This component does not require the community plugin.

## Verification

Check direct and group messages, consecutive messages, replies, deleted and
pinned messages, message actions, long content, and the composer. Cover full-page
chat and the drawer on desktop and mobile, with light and dark palettes, and
navigation between chat channels and forum pages.

For the width regression, run the Chromium fixture against a Discourse checkout
with its Node dependencies and Playwright Chromium installed. Use `SASS` to
select the Dart Sass executable if it is outside your `PATH`.

```sh
node test/browser/message-sizing-test.mjs /path/to/discourse
```

The fixture compiles the theme and Core chat styles together because the theme
QUnit runner omits the theme stylesheet.
