# Features

What OneNote Style does, one line per feature. Each line names the tests that prove it.
Sessions: read this before changing anything; never delete a line without the user's OK.
Run the proof with `npm test` (unit) and `npm run test:e2e` (real Obsidian).

This ledger was started on 2026-11-25 and so far only covers the tab-row strip. The rest of
the plugin (ribbon tabs and groups, customise mode, note tags, subpages, notebooks, section
tabs, Quick Bar, settings, commands) still has to be inventoried here.

## Tab row and window
- F-001 Auto-collapse on and ribbon folded: a click on the empty part of the tab row opens the ribbon on the tab that was open; with auto-collapse off it does nothing — `ribbon.e2e.mjs: F-001`, `windowdrag.e2e.mjs: F-001`, `titlebar.test.js`
- F-002 Auto-collapse on and ribbon folded: dragging the window by the empty part of the tab row moves it, and letting go at a screen edge snaps it like Windows Snap (left/right edge = half, near a corner = quarter, top edge = maximised); dragging a snapped window away gives back its earlier size — `ribbon.e2e.mjs: F-002`, `titlebar.test.js`
- F-003 Auto-collapse on and ribbon folded: a maximised window can be dragged out of full screen by the empty part of the tab row (real mouse); it is restored to its normal size under the pointer, follows it, and the ribbon stays folded — `windowdrag.e2e.mjs: F-003`
- F-004 While dragging by the folded tab row, a see-through outline shows where the window will snap (half, quarter, or the whole screen at the top edge), like Windows does; it disappears when the pointer leaves the edges and when the window is let go — `windowdrag.e2e.mjs: F-004`

## AI tags
- F-005 With text selected, the Quick Bar shows five AI buttons (Research, Wiki, To-do, Shopping, Other instruction); a click wraps the selection in `<span data-ai="...">`, keeps it selected and shows the button pressed; the same button again takes the tag off, another one replaces it, and tags never nest — `aitags.e2e.mjs: F-005`, `ai-tags.test.js`
- F-006 A tag shows as a chip in front of dotted-underlined text and never as HTML, whether the cursor is in it or not (syntax hidden); a tag the AI marked `data-ai-done` shows a grey chip with a tick — `aitags.e2e.mjs: F-006`, `ai-tags.test.js`
- F-007 A selection over several lines gets one tag per line, behind bullets and checkboxes — `aitags.e2e.mjs: F-007`, `ai-tags.test.js`
- F-008 "Other instruction..." asks for one line of text and stores it, HTML-escaped, in `data-ai-note`; the chip shows that line; cancelling tags nothing — `aitags.e2e.mjs: F-008`, `ai-tags.test.js`
- F-009 Each instruction is also a command ("AI tag: ..."); without a selection it changes nothing and says to select text first — `aitags.e2e.mjs: F-009`
- F-010 The setting "AI tags" removes the AI buttons from the Quick Bar and leaves the formatting buttons — `aitags.e2e.mjs: F-010`
- F-011 Reading view shows tags too, with the same chip — `aitags.e2e.mjs: F-011`
- F-012 "Clear formatting" also takes an AI tag off; coloured `<span>` text inside a tag is left alone when the tag is removed — `ai-tags.test.js`
- F-013 In a table cell an AI button tags the selected word, shows pressed, and keeps the selection and the Quick Bar; another button replaces the tag, the same one takes it off — `table.e2e.mjs: F-013`
- F-014 A tagged word in a table cell shows its chip and underline and never HTML, with the cursor in the cell and after leaving it — `table.e2e.mjs: F-014`
- F-015 "Other instruction..." in a table cell stores the typed line in the tag of the selected word — `table.e2e.mjs: F-015`

## Removed
