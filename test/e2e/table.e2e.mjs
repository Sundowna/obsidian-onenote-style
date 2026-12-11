// End-to-end tests of the Quick Bar on a selection inside a table cell (Live Preview).
import { browser, expect } from '@wdio/globals';
import { setSize, withPlugin, pause } from './helpers.mjs';

const NOTE = 'Notebook/Editing/Table.md';

/** The middle of a word inside the table, on screen. */
const wordAt = (word) => browser.execute((w) => {
  const walker = document.createTreeWalker(document.querySelector('.markdown-source-view .cm-table-widget, .markdown-source-view table'), NodeFilter.SHOW_TEXT);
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
    await withPlugin(async (plugin) => { await plugin.setQuickBar(true); });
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
});
