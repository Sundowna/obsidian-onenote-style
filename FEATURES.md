# Features

What OneNote Style does, one line per feature. Each line names the tests that prove it.
Sessions: read this before changing anything; never delete a line without the user's OK.
Run the proof with `npm test` (unit) and `npm run test:e2e` (real Obsidian).

This ledger was started on 2026-11-25 and so far covers the tab-row strip, the Quick Bar, AI tags,
the ribbon's icon contrast and subpages in the file explorer. The rest of the plugin (ribbon tabs
and groups, customise mode, note tags, the rest of subpages, notebooks, section tabs, settings,
commands) still has to be inventoried here.

## Tab row and window
- F-001 Auto-collapse on and ribbon folded: a click on the empty part of the tab row opens the ribbon on the tab that was open; with auto-collapse off it does nothing — `ribbon.e2e.mjs: F-001`, `windowdrag.e2e.mjs: F-001`, `titlebar.test.js`
- F-002 Auto-collapse on and ribbon folded: dragging the window by the empty part of the tab row moves it, and letting go at a screen edge snaps it like Windows Snap (left/right edge = half, near a corner = quarter, top edge = maximised); dragging a snapped window away gives back its earlier size — `ribbon.e2e.mjs: F-002`, `titlebar.test.js`
- F-003 Auto-collapse on and ribbon folded: a maximised window can be dragged out of full screen by the empty part of the tab row (real mouse); it is restored to its normal size under the pointer, follows it, and the ribbon stays folded — `windowdrag.e2e.mjs: F-003`
- F-004 While dragging by the folded tab row, a see-through outline shows where the window will snap (half, quarter, or the whole screen at the top edge), like Windows does; it disappears when the pointer leaves the edges and when the window is let go — `windowdrag.e2e.mjs: F-004`

## Quick Bar
Code: `src/quickbar.js` (the bar; buttons in `QUICK_BAR_ACTIONS`, colours in `HIGHLIGHTS`), `src/selection-format.js` (the edits). Parts marked "no test yet" are in the code but not proven by a test.
- F-005 Appears above the selected text once the selection is finished: mouse button released (also after a double-click), or a Shift+arrow or Ctrl/Cmd+A key released; not while dragging. Live Preview and Source mode. Centred over a selection on one line; it stays inside the window — `editing.e2e.mjs: "appears above a selection and inside the window"`, `"appears after a double-click and after Shift+arrow"`. No test yet: Ctrl/Cmd+A, a selection over several lines (centred over the text column), below the selection when there is no room above, a selection end scrolled out of view
- F-006 Hides on typing, Escape, a click outside the bar, scrolling, a window resize, another note or view; never shows in Reading view or for a selection of only spaces — `editing.e2e.mjs: "hides on typing, on a click elsewhere and in Reading view"`, `"appears after a double-click and after Shift+arrow"` (Escape). No test yet: scrolling, resize, another note
- F-007 Buttons, left to right: Bold, Italic, Strikethrough | Highlight, seven colour dots (Yellow, Green, Blue, Pink, Red, Orange, Purple), No colour | Make internal link, Copy, Clear formatting; each with a tooltip. A press keeps the editor's focus and the selection, and the bar stays, so several can follow each other — `editing.e2e.mjs: "formats and takes the formatting off again, keeping the selection"`
- F-008 Bold `**`, Italic `*`, Strikethrough `~~`, Highlight `==` and Make internal link `[[ ]]` toggle: a second press takes the formatting off, also when the markers sit just outside the selection (hidden syntax) or inside it — `editing.e2e.mjs: "formats and takes the formatting off again, keeping the selection"`, `editing.test.js: "toggleWrap adds markers, and removes them from around or inside the selection"`
- F-009 Colour dots write `<mark style="background: #FFF3A3A6;">text</mark>`, the Highlightr plugin's format. The same colour again removes it, another colour replaces it (also a plain `==highlight==`), nothing nests; over several lines each line gets its own highlight and list markers, checkboxes, heading and quote markers stay outside. No colour removes every highlight, plain and coloured — `editing.e2e.mjs: "colours: on, same colour off, another colour replaces, \"No colour\" removes"`, `editing.test.js: "toggleMark: …"` (three tests), `"removeHighlight: plain, coloured, nested and several parts"`, `"markColor reads the background of a mark tag"`
- F-010 Clear formatting strips bold, italic, strikethrough, highlight, links (keeping their text) and the HTML tags u, sub, sup, mark, span, font, b, i, s, strong, em from the selection and from directly around it, and inline-code backticks directly around it; snake_case and plain stars stay — `editing.e2e.mjs: "\"Clear formatting\" also removes the hidden markers around the selection"`, `editing.test.js: "clearFormatting: markers around and inside the selection"`, `"plainText keeps snake_case and plain stars"`
- F-011 Copy puts the selected text on the clipboard — `table.e2e.mjs: "\"Clear formatting\" and \"Copy\" in a cell"`
- F-012 In a table cell (Live Preview) the bar sits right above the selected text, centred on it, and every button works as in a normal line: toggles off again, selection and bar stay (2.4.5, 2.4.6) — `table.e2e.mjs` (its 8 tests without an F- number)
- F-013 On by default. Off and on with the **Quick Bar** button in the Editing group on the Home tab (stays pressed while on), the command **Toggle Quick Bar** (notice "Quick Bar on" / "Quick Bar off") and the switch under Settings → Editing; turning it off hides the bar — `editing.e2e.mjs: "\"Toggle Quick Bar\" turns it off and on"`, `states.e2e.mjs` (pressed state), `state.test.js`, `editing.test.js: "the Editing group is in the default layout and is added once to an older saved layout"`. No test yet: the settings switch, the notice

## AI tags
Code: `src/ai-tags.js` (the list `AI_ACTIONS`, tagging), `src/quickbar.js` (the buttons, after the formatting buttons of F-007), `src/syntax.js` and `styles.css` (the chip).
- F-014 With text selected, the Quick Bar shows five AI buttons (Research, Wiki, To-do, Shopping, Other instruction); a click wraps the selection in `<span data-ai="...">`, keeps it selected and shows the button pressed; the same button again takes the tag off, another one replaces it, and tags never nest — `aitags.e2e.mjs: F-014`, `ai-tags.test.js`
- F-015 A tag shows as a chip in front of dotted-underlined text and never as HTML, whether the cursor is in it or not (syntax hidden); a tag the AI marked `data-ai-done` shows a grey chip with a tick — `aitags.e2e.mjs: F-015`, `ai-tags.test.js`
- F-016 A selection over several lines gets one tag per line, behind bullets and checkboxes — `aitags.e2e.mjs: F-016`, `ai-tags.test.js`
- F-017 "Other instruction..." asks for one line of text and stores it, HTML-escaped, in `data-ai-note`; the chip shows that line; cancelling tags nothing — `aitags.e2e.mjs: F-017`, `ai-tags.test.js`
- F-018 Each instruction is also a command ("AI tag: ..."); without a selection it changes nothing and says to select text first — `aitags.e2e.mjs: F-018`
- F-019 The setting "AI tags" removes the AI buttons from the Quick Bar and leaves the formatting buttons — `aitags.e2e.mjs: F-019`
- F-020 Reading view shows tags too, with the same chip — `aitags.e2e.mjs: F-020`
- F-021 "Clear formatting" also takes an AI tag off; coloured `<span>` text inside a tag is left alone when the tag is removed — `ai-tags.test.js`
- F-022 In a table cell an AI button tags the selected word, shows pressed, and keeps the selection and the Quick Bar; another button replaces the tag, the same one takes it off — `table.e2e.mjs: F-022`
- F-023 A tagged word in a table cell shows its chip and underline and never HTML, with the cursor in the cell and after leaving it — `table.e2e.mjs: F-023`
- F-024 "Other instruction..." in a table cell stores the typed line in the tag of the selected word — `table.e2e.mjs: F-024`

## Ribbon icons
Code: `styles.css` (icon colours, `--onr-ink`).
- F-025 Every icon colour (accent and the eight palette colours) and every product logo keeps at least 3:1 contrast against the ribbon, in light and in dark mode — `ribbon.e2e.mjs: F-025`

## Subpages
Code: `styles.css` (subpages in the sidebar file lists).
- F-026 In Obsidian's file explorer a subpage's text starts 18px (level 1) or 34px (level 2) to the right of a plain note's in the same folder, with a visible L just in front of it; also with a theme or CSS snippet that restyles the explorer's rows (the Test vault's `brain-explorer`) — `subpages.e2e.mjs: F-026`

## Removed
