# motion-web

Framework-independent expressive motion controls built as native Web Components from the Motion Android design.

[Live demo](https://feldmandev.github.io/motion-web/)

## Install

```sh
npm install github:feldmandev/motion-web
```

```js
import 'motion-web/motion-button';
import 'motion-web/motion-split-button';
```

```html
<motion-button icon="play_arrow" aria-label="Play" motion-level="medium" width="76" height="52"></motion-button>
```

Set `selected` to control selection. Add `toggle` to expose a pressed state even when the button starts unselected. Buttons have a Sea Glass surface: a tonal fill with soft pools of light and fine grain inside the shape. Everyday buttons, chips and choices keep it quiet, a nearly flat tone that deepens while pressed. A large filled primary, tertiary or error button (the one main action) carries more. Set `glass="quiet"`, `glass="hero"` or a number from 0 to 1 to override the derived level. A press immediately starts the ripple and springs the painted surface up by 2.3% on Low, 3.8% on Medium or 5.2% on High while the hit target and surrounding layout stay in place. A broad crest rolls across the face while the icon and label flex, and keeps drifting while held. Release carries the light back along a lower arc. Even a short tap has enough time to show the motion. Low settles smoothly, Medium adds a small rebound, and High gives the face a more pronounced bounce. Reduced motion and the `none` level use a static contact state. Set `cornerRadius` on `defaultState` or `selectedState` to choose that state’s resting shape. It stays fixed during a press and changes immediately on selection. A radius in a pressed override is ignored. Use `outlineWidth` and `outlineColor` for an explicitly outlined control. Keyboard focus has a separate visible indicator.

```js
const button = document.querySelector('motion-button');
button.selected = true;
button.selectedState = {
  backgroundColor: '#fff',
  contentColor: '#101114',
  fontAxes: { width: 110 },
};
```

Theme colors can also be supplied with `--motion-button-background`, `--motion-button-color`, `--motion-button-selected-background`, and `--motion-button-selected-color`.

## Choice rows

Use `motion-button-group` for peer choices such as view modes or filters. A press borrows room from unused row width. Selected choices round into full pills as the whole surface takes on its selected color. The label and icon keep one readable ink throughout the change. The unselected choices retain quiet tonal fills and connected inner corners. With single selection, the chosen option keeps its width, roundness and color when pressed again. Pressing an unchecked option widens it and previews its selected shape and tint. In a multiple-choice row, pressing a checked filter immediately narrows it and previews its quieter unchecked finish. Activation completes the change. Canceling restores the committed state. Rows wrap when their labels and 48px minimum targets need more room. Native action buttons and split-button segments keep their own width rules.

```html
<motion-button-group id="layout" selection="single" aria-label="Layout">
  <motion-button label="List" value="list" selected></motion-button>
  <motion-button label="Grid" value="grid"></motion-button>
</motion-button-group>
```

The group handles activation and dispatches a bubbling `change` event. Read the selected children’s `value` attributes. Single-choice rows use radio semantics and direction-aware arrow keys. Set `selection="multiple"` for independent filters. Group size tokens include `--motion-group-height`, `--motion-group-padding`, `--motion-group-font-size` and `--motion-group-icon-size`.

`clearable` on the group lets a press on the chosen one choose none.

## Split button

`motion-split-button` composes two Motion buttons with compact Material 3 split-button geometry. It uses low motion by default and keeps the reference control's 40px height, 14px label, and 20px icons.

```html
<motion-split-button
  label="Button"
  icon="add_circle"
  menu-icon="expand_more"
  aria-label="Create item"
  menu-aria-label="More create options"
></motion-split-button>
```

```js
const splitButton = document.querySelector('motion-split-button');
splitButton.addEventListener('primary-action', () => createItem());
splitButton.addEventListener('secondary-action', () => openMenu());
```

For the Android-style reveal, add `collapsible`. The opening control is a 56px circle by default. It expands into two independently focused actions with an 8px gap. Set the `expanded` property to close or open the control programmatically.

```html
<motion-split-button collapsible collapsed-icon="add" collapsed-aria-label="Show note actions"
  label="New note" icon="edit_note" menu-icon="close" menu-aria-label="Hide note actions"></motion-split-button>
```

```js
const reveal = document.querySelector('motion-split-button[collapsible]');
reveal.addEventListener('secondary-action', () => { reveal.expanded = false; });
```

Size either segment independently:

```html
<motion-split-button
  label="Wide action"
  icon="add_circle"
  height="48"
  font-size="16"
  icon-size="24"
  primary-width="150"
  secondary-width="56"
  gap="3"
></motion-split-button>
```

Use a total width with ratios when both segments should share the available space proportionally. Ratios take precedence over individual segment widths.

```html
<motion-split-button
  label="Button"
  icon="add_circle"
  width="240"
  primary-ratio="2"
  secondary-ratio="1"
  dir="rtl"
></motion-split-button>
```

`dir="ltr"`, `dir="rtl"`, and inherited page direction are supported. The primary and secondary segments, their corner geometry, and their proportions follow the active writing direction automatically. In the default LTR layout, `secondary-width` controls the right segment.

The equivalent CSS variables are `--motion-split-width`, `--motion-split-height`, `--motion-split-font-size`, `--motion-split-icon-size`, `--motion-split-gap`, `--motion-split-content-gap`, `--motion-split-primary-padding`, `--motion-split-secondary-padding`, `--motion-split-primary-min-width`, and `--motion-split-secondary-min-width`.

Set the split geometry with `--motion-split-inner-radius`, `--motion-split-outer-radius` and `--motion-split-selected-inner-radius`. Each segment retains its shape throughout a press.

## Dropdown

`motion-dropdown` picks one value. The field itself becomes the menu: it draws in slightly, grows into the list from the same place, and folds back into itself on close.

```html
<motion-dropdown id="term" name="term" label="Semester" icon="calendar_month"></motion-dropdown>
```

```js
const term = document.querySelector('#term');
term.options = [
  { value: 'autumn', label: 'Autumn 2026', icon: 'eco', description: 'October to January' },
  { value: 'spring', label: 'Spring 2027', icon: 'local_florist' },
];
term.value = 'spring';
term.addEventListener('change', () => load(term.value));
```

`<option>` children work too. Each option may have an `icon`, a `description` and `trailing` text. The field is filled by default; set `variant="tonal"` or `"outlined"`, and `label-position="above"` or `"none"` (the label stays the accessible name). `placeholder`, `supporting`, `density="compact"`, `disabled` and `show-description` cover the rest. With a `name` it submits, resets and restores with its form. The menu opens upward when there is more room there, is never narrower than the field, and wraps long labels.

Size and colour: `--motion-dropdown-height`, `--motion-dropdown-radius`, `--motion-dropdown-background`, `--motion-dropdown-font-size`, `--motion-dropdown-font-weight`.

## Menu

`motion-menu` opens actions from any element. A button becomes the menu. Use `animation="morph"` for a row, a card or a floating button, where the menu grows out of the edge and lets go of it.

```html
<motion-menu aria-label="Account">
  <motion-button slot="trigger" icon="person" aria-label="Account" width="48" height="48"></motion-button>
  <div slot="header">Dana Levi</div>
  <motion-menu-item icon="settings" label="Settings" href="/settings"></motion-menu-item>
  <motion-menu-item icon="palette" label="Theme">
    <motion-menu-item label="Light" checkable></motion-menu-item>
    <motion-menu-item label="Dark" checked></motion-menu-item>
  </motion-menu-item>
  <hr>
  <motion-menu-item icon="logout" label="Sign out" destructive></motion-menu-item>
</motion-menu>
```

Listen for `click` on an item, or `select` on the menu (`event.detail.item`, `event.detail.value`). Items inside an item become a page of their own, with a Back row. Instead of the slot, name a trigger with `trigger="id"`, call `menu.showFor(element)`, or open at the pointer with `context-for="id"` or `menu.showAt(x, y)`. `align` is `start`, `end`, `center` or `window`; by default the menu opens toward the side with room.

Both share `--motion-menu-background`, `--motion-menu-max-height`, `--motion-menu-min-width` and `--motion-menu-max-width`. Corners stay concentric: a 20px shell, 6px around, 14px rows.

## Picker

`motion-picker` keeps two to five choices in view. The pill slides to the choice, stretching on its way, and can be dragged along the row. A finger makes it swell, and labels and icons change weight and fill. It is the first choice for a small set of values; use a dropdown for more.

```html
<motion-picker name="mode" value="bus" aria-label="Way to travel">
  <option value="walk" data-icon="directions_walk">Walk</option>
  <option value="bus" data-icon="directions_bus">Bus</option>
</motion-picker>
```

Or set `options` to strings or `{value, label, icon, disabled}`. Given a width, the options share it equally. `density="compact"` is 48px tall instead of 64px. Colours: `--motion-picker-background`, `--motion-picker-color`, `--motion-picker-pill`, `--motion-picker-pill-color`.

## Navigation

`motion-navigation-bar` is the same row as a floating bar of destinations; `motion-navigation-rail` stands at the side of a wider window.

```html
<motion-navigation-bar fixed value="home">
  <motion-nav-item value="home" label="Home" icon="home" href="/"></motion-nav-item>
  <motion-nav-item value="chat" label="Messages" icon="chat" badge="3" href="/chat"></motion-nav-item>
  <motion-button slot="fab" icon="add" aria-label="New" width="64" height="64"></motion-button>
</motion-navigation-bar>
```

A click reaches the `motion-nav-item`, so a router's link handler works, and `preventDefault()` stops a link. Listen for `change`, and `reselect` when the current destination is pressed again. `labels` is `selected`, `always` or `none`. `fixed` floats the bar over the page, which blurs away behind it. With the `toolbar` attribute the bar turns into whatever is in `slot="toolbar"`, for a selection. The rail takes `expanded`, `floating` (a pill of its own, where the current one says its name), `align` and the slots `header` and `end`.

## Text field

`motion-text-field` follows the current Material 3 Expressive field: filled and round, with its label inside and no line under it. A press lights it where the finger landed, it rounds into a pill, and the light follows the caret.

```html
<motion-text-field name="email" label="Email" icon="mail" type="email" clearable required></motion-text-field>
<motion-text-field label="Password" secret supporting="At least 8 characters"></motion-text-field>
<motion-text-field label="Note" multiline max-rows="6" maxlength="200"></motion-text-field>
```

`error` recolours the field, shakes it once and replaces `supporting`. `done` shows a check. `prefix`, `suffix`, `placeholder`, `variant="outlined"`, `density="compact"`, `slot="trailing"` and the native input attributes work as expected. It takes part in its form, including validation, reset and Enter.

Two extras are for a field that is the point of its page, such as a search or a name:

- `typing="rise"`, `"pop"`, `"drop"` or `"swing"` moves each character as it is typed. Write your own with `field.typing = { spring: [.5, 420], move: (t, box) => ({ translate: `0 ${(1 - t) * box.height}px` }) }`.
- `hints="Where to?|Try “beach”"` lets placeholders take turns while the field is empty.

`motion-code-field` has a box for each digit of a short code and dispatches `complete` with the last one. Set `failed` or `done` with the answer. `--motion-field-corner`, `--motion-field-focused-corner`, `--motion-field-background` and `--motion-field-focused-background` restyle the text field; buttons inside it stay concentric with it.

## Switch

`<motion-switch checked name="alerts" aria-label="Alerts"></motion-switch>` turns its cross into a check as the thumb crosses. Tap or drag it. It dispatches `input` and `change`.

## Dialogs and sheets

Both grow out of whatever asked for them and fold back into it. `for` names that element; `show()` opens one on its own.

```html
<motion-button id="delete" label="Delete"></motion-button>
<motion-dialog for="delete" icon="delete" headline="Delete this route?" text="It goes away on every device."
  confirm-text="Delete" dismiss-text="Cancel" destructive></motion-dialog>

<motion-card id="stop">…</motion-card>
<motion-sheet for="stop"><h2>Next buses</h2>…</motion-sheet>
```

```js
if (await MotionDialog.ask({ headline: 'Leave?', confirmText: 'Leave', dismissText: 'Stay', from: button }) === 'confirm') leave();
```

A dialog dispatches `confirm`, `dismiss` or `neutral`; `preventDefault()` keeps it open. A sheet can be dragged away, and stands at the side of a window 760px or wider unless it is `centered`. Both dispatch `open`, `close` and `closed`, and take `persistent`. The buttons in a dialog's corners are concentric with it.

## Tooltip and snackbar

`<motion-tooltip text="Refresh">` goes around an element or names one with `for`. `showMotionSnackbar('Deleted', { action: 'Undo' })` resolves to `'action'`, `'dismiss'` or `'timeout'`; several wait for each other, and a floating navigation bar stays clear.

## Loading and progress

- `<motion-loading>`: one shape that keeps becoming the next. `contained` gives it a surface.
- `<motion-progress value=".4">`: a wavy line, or a ring with `circular`. Leave out `value` while the share is unknown.
- `<motion-loading-rows count="4">`: holds a list's place.
- `<motion-refresh>`: pull down to refresh. The shape grows into the gap with the finger.

```js
refresh.addEventListener('refresh', event => event.detail.waitUntil(load()));
```

## Shapes

All of Material's shapes are here by name (`MOTION_SHAPES`), and any one can become any other: `shapeClip('cookie9')` is a CSS `clip-path` and `shapePath(morphShape('circle', 'heart', .5))` an SVG path.

- `<motion-shape shape="cookie6" morph-shape="cookie12" morphed>`: a shape behind an icon.
- `<motion-hero-shape shapes="welcome">`: one big shape for the top of a first page. It pops in and keeps changing.
- `<motion-shape-fill progress=".6">`: fills like water.
- `<motion-shape-tile icon="home" selected>`: a square that hops into a cookie.
- `<motion-shapes kind="bounce">` or `"drift"`: shapes moving behind a page.

## Sections

`<motion-section headline="Alerts">` connects its rows and rounds the corners that show. `horizontal` and `columns="2"` lay them out as cards.

```html
<motion-section headline="Alerts" reorderable>
  <motion-item icon="notifications" label="Arrivals" description="Two stops before" kind="switch" checked></motion-item>
  <motion-item icon="info" label="About" href="/about"></motion-item>
</motion-section>
```

`kind="choice"` makes rows of which one is chosen. With `reorderable` a row is picked up by holding it, or moved with Alt and the arrow keys, and the section dispatches `reorder` with `{from, to, item}`. `<motion-swipe-row start-icon="archive" end-icon="delete">` around a row dispatches `swipe` with `{side}`.

## Floating actions

- `<motion-fab>`: the main action. Put `<motion-menu-item>`s inside and it stretches into them; `animation="list"` unrolls a longer list and `direction="side"` opens beside it.
- `<motion-liquid-actions>`: up to four round actions that pour out like drops.
- `<motion-toolbar>`: a bar of icon buttons, with a `fab` that buds off its end and a `panel` it swells into while `open`.
- `<motion-floating-action label="Pay" progress="working">`: a see-through button that becomes its own loading shape, then a check at `done`.
- `<motion-back-button>` and `<motion-contrast edge="top">`, a page edge that fades and blurs behind them.

All of them can be named by a dialog's, sheet's or menu's `for`.

## Colour and theme

`motionTheme` colours the whole page from one seed with Material's 2025 expressive colours, in light and dark, and remembers it.

```js
await motionTheme.start({ seed: '#6a4fa3' });
motionTheme.set({ mode: 'dark', palette: 'expressive', level: 'high' });
```

`applyMotionScheme({ seed, target })` colours one element instead, and `motionSeedsFrom(image)` finds seeds in a picture. `<motion-color-picker>`, `<motion-palette-picker>` and `<motion-theme-type-picker>` are the controls for them. The colour engine is loaded only when it is used.

## Wheels

`<motion-wheel-picker min="0" max="23" loops>` is a wheel to spin, or takes `options`. `<motion-date-time-picker value="2026-12-27T08:40">` holds a day and a time in one band. Both work in a form.

## Pages and navigation

`<motion-nav-flow>` holds an app's pages, the way back and its navigation: a floating bar in a narrow window, a rail in a wide one, and a menu for the tabs that don't fit. A `list` page stays beside its `detail` when there is room.

```html
<motion-nav-flow history>
  <motion-dest name="routes" label="Routes" icon="route" pane="list">
    <motion-scaffold headline="Routes" large refreshable>
      <motion-section>
        <motion-item label="Line 950" icon="directions_bus" interactive data-go="line"></motion-item>
      </motion-section>
    </motion-scaffold>
  </motion-dest>
  <motion-dest name="line" parent="routes" pane="detail" transition="expand">
    <motion-scaffold headline="Line 950"><motion-back-button slot="leading" data-back></motion-back-button>…</motion-scaffold>
  </motion-dest>
  <motion-dest name="map" label="Map" icon="map">…</motion-dest>
</motion-nav-flow>
```

`flow.go('line', { from: card })` and `flow.back()` do the same from code. `pane` is `full`, `list`, `detail`, `extra` or `sheet`, and `history` ties the flow to the address.

With a router of your own, move between pages with `motionNavigate`:

```js
await motionNavigate(() => router.render('/line/950'), { transition: 'expand', from: card });
```

`transition` is `plain`, `rise`, `zoom`, `fade-through`, `shared`, `reveal`, `focus`, `dive`, `expand`, `unfold` or `finish`. These use the browser's view transitions; where it has none, the page just changes.

- `<motion-scaffold>`: a page with a headline, a floating bar (`slot="bottom"`), a `fab`, and room left for both. `large` starts with a big title, `refreshable` adds pull to refresh, `hide-on-scroll` puts the bar away.
- `<motion-adaptive-navigation>`: the bar and rail on their own.
- `<motion-bottom-bar>` and `<motion-bottom-bar-spacer>`: the floating shelf on its own.

## Morphs and panels

- `<motion-morph for="card">`: a card of the page becomes something else in the page and folds back.
- `<motion-popup for="button">`: anything at all in a menu's surface.
- `<motion-inline-panel for="button">`: unfolds in the page and moves what is under it.
- `<motion-card-pile expanded>`: cards under each other that fan out.

## Effects

```js
motionBurst(button);                 // shapes fly out: something was done
motionSplash(card);                  // a ring of light, and a push through [data-motion-wave]
motionShake(field);                  // that was wrong
const stop = motionLean(ticket);     // leans toward the finger until stop()
```

There are also `motionArrive`, `motionPop`, `motionPressDip`, `motionStretch`, `motionTurn`, `motionWave`, `motionRadiate`, `motionPagerDepth` and `motionStaged`. As elements:

- `<motion-arrive>`: its children come in one after another, and so does anything added later.
- `<motion-landing play>`: a shape pops up and opens into what is inside, for something finished.
- `<motion-sheen>`: a band of light crosses a card.
- `<motion-text kind="roll|flap|arrive">`: text that moves when it changes. `fit` keeps it on one line.
- `<motion-swap kind="fade|blur">`: moves whenever its content is replaced.
- `<motion-icon name="home" fill="1">`: a symbol whose name, fill, weight and grade animate.

All of them follow the motion level, and none move when it is `none` or the system asks for less motion.

## Feldman Font

Motion Web bundles Feldman Font, an OFL-licensed modified typeface based on Google Sans Flex and Fredoka. Characters supported by Google Sans Flex retain their original outlines and variable behavior. Characters missing from Google Sans Flex, including Hebrew, come from Fredoka.

The Fredoka-derived glyphs were extended to respond to every Google Sans Flex axis included in the font:

- `opsz` — optical size
- `wdth` — width
- `wght` — weight
- `GRAD` — grade without changing advance width
- `ROND` — terminal roundness
- `slnt` — slant

Fredoka's original shapes are already fully rounded, so `ROND=100` preserves those outlines. Moving toward `ROND=0` progressively flattens the outside terminal edges while preserving the bowls, counters, and overall glyph dimensions. Intermediate values interpolate between the flat and original rounded terminals.

Feldman Font is not affiliated with or endorsed by Google LLC or the Fredoka Project Authors. Its copyright notices and SIL Open Font License 1.1 are included in [`src/fonts/OFL.txt`](src/fonts/OFL.txt).

The colour engine in `src/vendor` is Google's Material Color Utilities, under the Apache License 2.0.
