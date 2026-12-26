# Design Principles

English | [简体中文](Design_zh-cn.md)

> The brief-comments page (`zh-cn/writings/BriefComments.md`) has its own design.

## Default Theme

### Breakpoints

| Breakpoint | Media query | Purpose |
| --- | --- | --- |
| Wide | `screen and (min-width: 1001px)` | Expand columns and controls on wide screens |
| Default (standard screen) | — | Use the 769–1000px range as the base layout |
| Narrow | `screen and (max-width: 768px)` | Switch to the narrow layout |
| Extra narrow | `screen and (max-width: 400px)` | Reduce spacing on small screens |

### Variable Naming

Framework variables follow `--global-<name>-<level>-<suffix>`. Both `level` and `suffix` are optional.

Each side of `normal` has up to five steps. The `strong` side runs from `semi-strong` through `strong`, `very-strong` and `extra-strong` to `ultra-strong`. The `weak` side follows the same pattern. `none` means zero and `full` means the maximum.

| Meaning | Name | Suffix | Notes |
| --- | --- | --- | --- |
| Theme colour | `theme-color` | `weak` / `strong` | Graded by lightness. `blur` adjusts opacity, `light` mixes in white and `dark` supplies contrasting text. |
| Opacity | `opacity` | `weak` / `strong` | `none` is 0 and `full` is 1 |
| Border | `border` | `weak` / `strong` | Solid except for the dotted `weak` border |
| Border width | `border-<level>-width` | — | Same steps as `border` |
| Inset shadow | `inset-box-shadow` | `weak` / `strong` | Inset ring on solid buttons |
| Inset shadow width | `inset-box-shadow-<level>-width` | — | Same steps as `inset-box-shadow` |
| Corner radius | `border-radius` | `small` / `big` | `none` is square and `round` is a circle |
| Clip | `clip-path-vertical` | `none` / `full` | Show or hide content from the top edge |
| Transition duration | `transition-duration` | `fast` / `slow` | Hover uses `normal` by default |
| Scale ratio | `transform-ratio` | `small` / `big` | Scale on hover, selection and press |
| Container size | `container-width`, `container-height`, `content-width`, `sidebar-width` | — | Article container, text column and sidebar |

| Transition variable | Properties |
| --- | --- |
| `transition-color` | `color`, `text-decoration-color`, `border-color`, `outline-color`, `box-shadow`, `background-color` |
| `transition-transform` | `transform` |
| `transition-font` | `font-weight` |
| `transition-filter` | `opacity`, `filter` |
| `transition-open-vertical`, `transition-close-vertical` | `clip-path`, `visibility` |

### Interaction Standard

#### Emphasis Ladder

| Level | Meaning | Suffix | Typical colour variable |
| --- | --- | --- | --- |
| -1 | Disabled (`:disabled`) | `disabled` | — |
| 0 | Rest | `rest` | — |
| 1 | Hover (`:hover`) | `hover` | `accent-level-1` |
| 2 | Selection (`.active`), expansion or text field focus (`:focus`) | `active` | `accent-level-2` |
| 3 | Pressed (`:active`) | `press` | `accent-level-3`, or `accent-level-4` for hollow button borders |

Selected items keep `active` on hover and use `press` while held down. Disabled controls ignore interaction.

Keyboard focus (`:focus-visible`) is independent of these levels. Text fields show focus with their border. Other interactive elements use a focus ring.

### Component Types

State variables follow `--global-<name>-<suffix>`. The table lists `name (property)`. Suffixes come from the emphasis ladder. Define only the states a property needs. Controls in the same group share a set of variables only when the values match in every state.

| Type | Group | Covered elements | Variable names | Missing levels | Cursor | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Navigation link** | Link | Navbar, sidebar, Docsify tabs, TOC switcher, breadcrumbs | `nav-bar (border-bottom-color, border-left-color)`, `nav-text (color)`, `nav-font-weight (font-weight)`, `link-opacity (opacity)` | `press` | `pointer`, `default` for selected tabs and TOC controls | Navbar and sidebar links use `--global-sidebar-text-color` at rest. The current breadcrumb keeps the selected style. |
| **Non-standard navigation link (button)** | Link | Navbar items with submenus | `nav-bar (border-bottom-color)`, `nav-text (color)`, `nav-font-weight (font-weight)`, `link-opacity (opacity)` | `press` | `pointer` | Use `active` while expanded. |
| **Body text link 1** | Link | Inline links in articles and on the cover, links and quoted excerpts in built-in comments | `inline-link-decoration (text-decoration-color)`, `link-opacity (opacity)` | `active`, `press` | `pointer` | The underline starts at `accent-level-2`. |
| **Body text link 2** | Link | Site name, heading anchors, `summary`, search results, comment sorting, controls to expand or collapse comments, Gitalk links and usernames | `link-decoration (text-decoration-color)`, `link-opacity (opacity)` | `press` | `pointer` | The underline is transparent at rest. A `summary` or Gitalk username uses `active` while its panel is open. |
| **Composite text link** | Link | Article pagination | `composite-link-opacity (opacity)`, `composite-link-secondary-opacity (opacity)`, `link-decoration (text-decoration-color)` | `active`, `press` | `pointer`, or `not-allowed` when disabled | Normal and notice are two resting styles. Only the title gets a strikethrough when disabled. |
| **Inline icon link** | Link | About page icons | `icon-link-scale (transform)`, `link-opacity (opacity)` | `active` | `pointer` | — |
| **Body image link** | Link | Article cards, site cards and the Gitalk login icon | `image-link-scale (transform)`, `image-link-filter (filter)`, `link-opacity (opacity)` | `active`, `press` | `pointer` | The fixed frame clips the image. |
| **Input** | Input | Page number fields and the Gitalk editor | `input (background-color)`, `input-border (border)`, `input-opacity (opacity)` | `press` | `text` | The Gitalk preview shares the transparent `--global-input-rest` background. |
| **Full-width input with clear button** | Input | Sidebar search | `input (background-color)`, `input-border (border-block)`, `input-opacity (opacity)` | `press` | `text`, `pointer` on the clear button | The clear button uses the hollow surface button style. |
| **Checkbox** | Input | Task lists and the video loop option | `checkbox (background-color)`, `checkbox-border (border)`, `checkbox-mark (color)` | — | `pointer` | Checked and mixed states represent `active`. They use `selected-hover` on hover and `selected-press` while pressed. |
| **Dropdown select** | Input | Single-select and multi-select lists | `input-border (border)`, `select (background-color)`, `input-opacity (opacity)` | — | `pointer` | The trigger uses `--global-input-rest` at rest and `active` while open. |
| **Range input** | Input | Hue, video seek and volume sliders | `slider (background-color)`, `slider-border (border)`, `slider-scale (transform)`, `input-opacity (opacity)` | `active` | `pointer` | `data-progress` sets the fill position on the track. |
| **Ghost icon** | Button | Widgets, sidebar toggle, back to top, reading progress, comment likes, edits and replies, cover chevron | `button-scale (transform)`, `button-opacity (opacity)` | `active` | `pointer` | Only the icon scales. |
| **Selection swatch** | Button | Theme and colour presets | `swatch-border (border)`, `button-scale (transform)`, `button-opacity (opacity)` | — | `pointer` | — |
| **Hollow surface button** | Button | Pagination and image arrows, clear search, Gitalk preview, font presets, Mermaid reset and video player buttons | `surface-hollow (background-color)`, `surface-hollow-border (border)`, `surface-hollow-text (color)`, `button-opacity (opacity)` | — | `pointer` | The fill is transparent at rest. Text and border use the same level. Standalone video controls use the widget popup fill and backdrop blur. |
| **Solid surface button** | Button | Gitalk login and publish, primary cover button, copy code | `surface-solid (background-color)`, `surface-solid-border (border)`, `surface-solid-inset-ring (box-shadow)`, `button-opacity (opacity)` | — | `pointer` | An inset ring marks the selection. |
| **Status indicator** | Indicator | Widget pagination dots | `indicator-border (border)`, `indicator-background (background-color)`, `indicator-opacity (opacity)` | `hover`, `press` | — | Non-interactive. |
| **Interactive popup items (links and buttons)** | Dropdown | Navbar menu links, Gitalk menu actions and project link, select options | `popup-item (background-color)`, `popup-item-text (color)`, `popup-item-font-weight (font-weight)` | — | `pointer`, or `default` for a non-interactive current item | Keyboard focus adds a ring and preserves the resting or selected background. |

Buttons that change their icon or text when clicked have no `active` state.

### Other Components

#### Guide Line

Guide lines are `0.125em` wide by default and scale with each navigation item's font size. At rest, tabs and the TOC switcher show a baseline along the bottom, while third-level TOC links show a vertical baseline on the left. Both use `--global-border-normal-width` and `--global-border-color`. A guide line covers the item's baseline only on hover (`--global-nav-bar-hover`) or selection (`--global-nav-bar-active`). Adding the baseline width keeps the visible extension at `0.125em`, giving it the same visual weight as a guide line without a baseline. Use padding between adjacent navigation items so their guide lines meet.

#### Tables

| Hover level | Applies to | Variable names |
| --- | --- | --- |
| 0 | The header stays at rest | — |
| 1 | The group of rows sharing a merged cell | `table-group (background-color)` |
| 2 | Single-row cells in the hovered row | `table-row (background-color)` |

#### Popups

Popups use `--global-el-border-radius` by default. Menus and dropdowns close when the user clicks outside or focus leaves the control.

| Type | Covered elements | Variable names | Notes |
| --- | --- | --- | --- |
| **Widget popup** | Theme, colour and font size pickers, video timeline and volume panels, time preview, playback options menu and notices | `popup-widget-bg (background-color)`, `popup-widget-border (border)`, `popup-widget-backdrop-filter (backdrop-filter)` | Translucent fill and backdrop blur |
| **Regular popup** | Navbar dropdown, Gitalk user menu, dropdown lists, reader comments, About side panel, personal top ten cards and video frame | `popup-regular-bg (background-color)`, `popup-regular-border (border)` | — |
| **Highlighted popup** | Author comments in the built-in and Gitalk comment sections | `popup-highlight-bg (background-color)`, `popup-highlight-border (border)` | The fill identifies the author. The border matches a regular popup. |

#### Dropdown menus

Dropdowns use the regular popup background and border. The corner radius uses `--global-control-border-radius` (`0.3125rem` by default). Dividers use `--global-popup-item-divider`.

## Swiss Theme

Swiss shares the default control groups and state variables. The palette uses paper, ink and grey. The theme colour is reserved for masthead and footer rules, underlines on hovered and selected links, highlights, text selections, slider thumbs and tracks.

- **Navigation** Guide lines are `0.1875em` wide and scale with each navigation item's font size. Tabs and the TOC switcher keep a grey baseline of the same width at rest. Selected navbar links, sidebar links, tabs and TOC controls use a font weight of 700.
- **Links** At rest, body text links of type 1 have an ink-coloured underline and type 2 links have a transparent one. Both use the theme colour on hover. Type 2 also uses it when selected. Image links use greyscale and an inset frame on hover without resizing.
- **Swatches** The selection ring sits inside the border, leaving the outside clear for keyboard focus.
- **Inputs** Search and page number fields keep only the bottom border. Checkboxes reverse paper and ink on hover and press. Dropdown triggers use `select-text (color)` for text colour.
- **Sliders** Tracks and thumbs have `0.125rem` borders. Thumbs keep their size.
- **Popups** Popups have square corners and no shadows. Widget popups have no backdrop blur. Dropdown rows reverse paper and ink on hover, selection and press.

### Special Component Types

| Type | Group | Covered elements | Variable names | Missing levels | Cursor | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Unlatched button** | Button | Back to top, pagination arrows, clear search, image navigation, Mermaid reset, comment actions, skip back, skip forward and AirPlay | `surface-hollow (background-color)`, `surface-hollow-border (border)`, `surface-hollow-text (color)`, `button-opacity (opacity)` | `active` | `pointer` | Ink text on paper at rest. Hover and press reverse the colours. |
| **Latched button** | Button | Sidebar and popup toggles, column layout, font presets, Gitalk preview, play, fullscreen, mute, picture-in-picture, More and playback speed | `surface-hollow (background-color)`, `surface-hollow-border (border)`, `surface-hollow-text (color)`, `button-opacity (opacity)` | — | `pointer` | Selected buttons show paper text on ink. Hovering over a selected button restores ink text on paper. |
| **Permanently latched button** | Button | Gitalk login and publish, copy code | `surface-hollow (background-color)`, `surface-solid-border (border)`, `surface-hollow-text (color)`, `button-opacity (opacity)` | — | `pointer` | Paper text on ink at rest. Hover and press restore ink text on paper. |

Buttons that change their icon or text when clicked also have an `active` state.
