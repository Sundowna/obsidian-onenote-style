// End-to-end tests of the Quick Bar on a selection inside a table cell (Live Preview).
import { browser, expect } from '@wdio/globals';
import { setSize, withPlugin, pause } from './helpers.mjs';

const NOTE = 'Notebook/Editing/Table.md';

/** The middle of a word inside the table, on screen. */
const wordAt = (word) => browser.execute((w) => {
  // Every table in the editor, not just the first: other plugins put hidden tables of their
  // own in there (Editing Toolbar's colour picker is a <table> and comes first in the DOM).
  for (const table of document.querySelectorAll('.markdown-source-view .cm-table-widget, .markdown-source-view table')) {
    const walker = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const i = n.data.indexOf(w);
      if (i < 0) continue;
      const range = document.createRange();
      range.setStart(n, i);
      range.setEnd(n, i + w.length);
      const r = range.getBoundingClientRect();
      if (!r.width) continue; // a copy that is not shown
      return { x: Math.round((r.left + r.right) / 2), y: Math.round((r.top + r.bottom) / 2) };
    }
  }
  return null;
}, word);

const bar = () => browser.execute(() => {
  const el = document.querySelector('.onenote-quick-bar');
  if (!el || el.style.display === 'none') return null;
  const r = el.getBoundingClientRect();
  const s = window.getSelection().getRangeAt(0).getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, selTop: s.top, selBottom: s.bottom, selLeft: s.left, selRight: s.right, text: String(window.getSelection()) };
});

describe('quick bar in a table', () => {
  before(async () => {
    await setSize(1500, 1000);
    // "Hide syntax" on, as F-014 assumes: the tests start from the Test vault's own settings, where it may be off
    await withPlugin(async (plugin) => { await plugin.setHideSyntax(true); await plugin.setQuickBar(true); });
    await browser.executeObsidian(async ({ app }, path) => {
      await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(path), { state: { mode: 'source', source: false } });
    }, NOTE);
    await pause(800);
  });

  it('appears right above a word selected in a cell', async () => {
    const at = await wordAt('Manager');
    expect(at).not.toBeNull();
    // the first click puts the cursor in the cell (which redraws it), the double-click selects
    await browser.action('pointer').move(at).down().up().perform();
    await pause(400);
    const again = await wordAt('Manager');
    await browser.action('pointer').move(again).down().up().pause(40).down().up().perform();
    await pause(300);

    const b = await bar();
    expect(b).not.toBeNull();
    expect(b.text).toBe('Manager');
    const centre = (b.left + b.right) / 2;
    expect(b.bottom).toBeLessThanOrEqual(b.selTop);
    expect(b.selTop - b.bottom).toBeLessThan(20);
    expect(Math.abs(centre - (b.selLeft + b.selRight) / 2)).toBeLessThan(4);
  });

  // --- buttons ---
  const ROW = 4; // line of "| Greenshot test and Task Manager answer | Inbox folder | done |"
  const REST = ['| Greenshot test and Task ', ' answer | Inbox folder | done |'];
  // Obsidian pads the columns again after an edit, so the padding is left out.
  const row = () => withPlugin((plugin, app, l) => app.workspace.getActiveViewOfType(require('obsidian').MarkdownView).editor.cm.state.doc.line(l + 1).text.replace(/ +\|/g, ' |'), ROW);
  const cellSelection = () => withPlugin((plugin, app) => app.workspace.activeEditor.editor.getSelection());
  const press = async (selector) => { await (await browser.$('.onenote-quick-bar ' + selector)).click(); await pause(250); };

  let original = '';
  before(async () => { original = await withPlugin((plugin, app) => app.workspace.getActiveViewOfType(require('obsidian').MarkdownView).editor.cm.state.doc.toString()); });
  beforeEach(async () => {
    await browser.keys('Escape');
    await withPlugin((plugin, app, text) => {
      const view = app.workspace.getActiveViewOfType(require('obsidian').MarkdownView);
      const cm = view.editor.cm;
      if (cm.state.doc.toString() !== text) cm.dispatch({ changes: { from: 0, to: cm.state.doc.length, insert: text }, selection: { anchor: 0 } });
    }, original);
    await pause(300);
  });

  async function selectWord(word) {
    await browser.keys('Escape');
    const at = await wordAt(word);
    await browser.action('pointer').move(at).down().up().perform();
    await pause(400);
    const again = await wordAt(word);
    await browser.action('pointer').move(again).down().up().pause(40).down().up().perform();
    await pause(300);
  }

  for (const [action, open, close] of [['bold', '**', '**'], ['italic', '*', '*'], ['strikethrough', '~~', '~~'], ['highlight', '==', '=='], ['link', '[[', ']]']]) {
    it(`${action}: on and off again in a cell, keeping the selection and the bar`, async () => {
      await selectWord('Manager');
      await press(`[data-action="${action}"]`);
      expect(await row()).toBe(REST[0] + open + 'Manager' + close + REST[1]);
      expect(await cellSelection()).toBe('Manager');
      let b = await bar();
      expect(b).not.toBeNull();
      expect(b.bottom).toBeLessThanOrEqual(b.selTop);
      expect(b.selTop - b.bottom).toBeLessThan(20);
      await press(`[data-action="${action}"]`);
      expect(await row()).toBe(REST[0] + 'Manager' + REST[1]);
      expect(await cellSelection()).toBe('Manager');
      expect(await bar()).not.toBeNull();
    });
  }

  it('colours in a cell: on, another colour replaces, "No colour" removes', async () => {
    await selectWord('Manager');
    await press('[data-color="yellow"]');
    expect(await row()).toBe(REST[0] + '<mark style="background: #FFF3A3A6;">Manager</mark>' + REST[1]);
    expect(await cellSelection()).toBe('Manager');
    await press('[data-color="green"]');
    expect(await row()).toBe(REST[0] + '<mark style="background: #BBFABBA6;">Manager</mark>' + REST[1]);
    await press('[data-color="green"]');
    expect(await row()).toBe(REST[0] + 'Manager' + REST[1]);
    await press('[data-color="blue"]');
    await press('[data-color="none"]');
    expect(await row()).toBe(REST[0] + 'Manager' + REST[1]);
    expect(await bar()).not.toBeNull();
  });

  it('"Clear formatting" and "Copy" in a cell', async () => {
    await selectWord('Manager');
    await press('[data-action="bold"]');
    await press('[data-action="italic"]');
    expect(await row()).not.toBe(REST[0] + 'Manager' + REST[1]);
    await press('[data-action="clear"]');
    expect(await row()).toBe(REST[0] + 'Manager' + REST[1]);
    expect(await cellSelection()).toBe('Manager');
    await press('[data-action="copy"]');
    expect(await browser.execute(() => window.electron.clipboard.readText())).toBe('Manager');
  });

  // --- AI tags ---
  const TAG = (action, note) => `<span data-ai="${action}"${note ? ` data-ai-note="${note}"` : ''}>Manager</span>`;
  const pressed = () => browser.execute(() => [...document.querySelectorAll('.onenote-quick-bar button[data-ai][aria-pressed="true"]')].map((b) => b.dataset.ai));
  /** How the tagged word shows in the table: its chip (the plugin's, or the one styles.css draws) and whether raw HTML is visible. */
  const shownInTable = () => browser.execute(() => {
    // the note's table: the one that is shown (other plugins keep hidden tables in the editor)
    const table = [...document.querySelectorAll('.markdown-source-view .cm-table-widget, .markdown-source-view table')].find((t) => t.getBoundingClientRect().width > 0);
    const own = table.querySelector('.onenote-ai-chip');
    const span = table.querySelector('span[data-ai]');
    const css = span ? getComputedStyle(span, '::before') : null;
    return {
      html: table.textContent.includes('<span'),
      chip: own ? own.textContent : css && css.content !== 'none' ? css.content.replace(/" attr\([^)]*\)|"/g, '') : null,
      underlined: !!(own ? table.querySelector('.onenote-ai-tag') : span && getComputedStyle(span).textDecorationLine.includes('underline')),
    };
  });

  it('F-022 AI tag in a cell: on (button pressed, selection and bar kept), another replaces it, the same one takes it off', async () => {
    await selectWord('Manager');
    await press('[data-ai="research"]');
    expect(await row()).toBe(REST[0] + TAG('research') + REST[1]);
    expect(await cellSelection()).toBe('Manager');
    expect(await pressed()).toEqual(['research']);
    const b = await bar();
    expect(b).not.toBeNull();
    expect(b.bottom).toBeLessThanOrEqual(b.selTop);

    await press('[data-ai="task"]');
    expect(await row()).toBe(REST[0] + TAG('task') + REST[1]);
    expect(await pressed()).toEqual(['task']);
    await press('[data-ai="task"]');
    expect(await row()).toBe(REST[0] + 'Manager' + REST[1]);
    expect(await cellSelection()).toBe('Manager');
    expect(await pressed()).toEqual([]);
    expect(await bar()).not.toBeNull();
  });

  it('F-023 a tagged word in a cell shows its chip and underline, never HTML, with the cursor in the cell and after leaving it', async () => {
    await selectWord('Manager');
    await press('[data-ai="shopping"]');
    const inCell = await shownInTable();
    expect(inCell.html).toBe(false);
    expect(inCell.chip.toLowerCase()).toBe('shopping');
    expect(inCell.underlined).toBe(true);

    // leave the table: Obsidian draws the cell again
    await withPlugin((plugin, app) => { const e = app.workspace.getActiveViewOfType(require('obsidian').MarkdownView).editor; e.setCursor({ line: 0, ch: 0 }); e.focus(); });
    await pause(500);
    const away = await shownInTable();
    expect(away.html).toBe(false);
    expect(away.chip.toLowerCase()).toBe('shopping');
    expect(away.underlined).toBe(true);
    expect(await row()).toBe(REST[0] + TAG('shopping') + REST[1]);
  });

  it('F-024 "Other instruction" in a cell: the typed line lands in the tag of the selected word', async () => {
    await selectWord('Manager');
    await press('[data-ai="ask"]');
    await (await browser.$('.modal .onenote-prompt-input')).setValue('who owns this');
    await browser.keys('Enter');
    await pause(400);
    expect(await row()).toBe(REST[0] + TAG('ask', 'who owns this') + REST[1]);
  });
});
