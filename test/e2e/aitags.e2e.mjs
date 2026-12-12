// End-to-end tests of AI tags: Quick Bar buttons that tag the selection with an
// instruction for the Second Brain AI, and how a tag shows in the note.
import { browser, expect } from '@wdio/globals';
import path from 'node:path';
import fs from 'node:fs';
import { setSize, withPlugin, pause, SHOTS } from './helpers.mjs';

const NOTE = 'Notebook/Editing/AI tags.md';
// Lines of "AI tags.md" (0-based)
const L = { plain: 0, done: 2, milk: 4, eggs: 5, ask: 7 };
let original = '';

async function openNote(mode) {
  await browser.executeObsidian(async ({ app }, p, m) => {
    const f = app.vault.getAbstractFileByPath(p);
    await app.workspace.getLeaf(false).openFile(f, { state: m === 'preview' ? { mode: 'preview' } : { mode: 'source', source: false } });
  }, NOTE, mode || 'live');
  await pause(500);
}

const lineText = (line) => withPlugin((plugin, app, l) => app.workspace.activeEditor.editor.getLine(l), line);
const selection = () => withPlugin((plugin, app) => app.workspace.activeEditor.editor.getSelection());
const run = (id) => withPlugin((plugin, app, cmd) => app.commands.executeCommandById('onenote-style:' + cmd), id);

async function select(line, from, to, toLine) {
  await withPlugin((plugin, app, l, a, b, l2) => {
    const e = app.workspace.activeEditor.editor;
    e.setSelection({ line: l, ch: a }, { line: l2 === null ? l : l2, ch: b });
    e.focus();
    plugin.quickBar.update();
  }, line, from, to, toLine === undefined ? null : toLine);
  await pause(100);
}

async function press(action) {
  await (await browser.$(`.onenote-quick-bar [data-ai="${action}"]`)).click();
  await pause(200);
}

/** The AI buttons the Quick Bar shows right now: [id, pressed]. */
const aiButtons = () => browser.execute(() => {
  const bar = document.querySelector('.onenote-quick-bar');
  if (!bar || bar.style.display === 'none') return null;
  return [...bar.querySelectorAll('button[data-ai]')].filter((b) => b.style.display !== 'none')
    .map((b) => [b.dataset.ai, b.getAttribute('aria-pressed') === 'true']);
});

/**
 * What a line shows in the editor. While the cursor is in the tag the plugin draws the
 * chip; otherwise Obsidian renders the tag and styles.css draws the same chip.
 */
const shownLine = (line) => withPlugin((plugin, app, l) => {
  const cm = app.workspace.activeEditor.editor.cm;
  const el = cm.contentDOM.querySelectorAll('.cm-line')[l];
  const words = (s) => s.replace(/\u00a0/g, ' ');
  const own = [...el.querySelectorAll('.onenote-ai-chip')].map((c) => ({ ai: c.dataset.ai, done: c.classList.contains('is-done'), chip: words(c.textContent) }));
  const css = [...el.querySelectorAll('.cm-html-embed span')].filter((s) => s.dataset.ai || s.dataset.aiDone).map((s) => {
    const before = getComputedStyle(s, '::before');
    let chip = words(before.content.replace(/" attr\([^)]*\)|"\s*"/g, '').replace(/^"|"$/g, ''));
    if (before.textTransform === 'capitalize') chip = chip.replace(/[a-z]/, (c) => c.toUpperCase());
    return { ai: s.dataset.ai || s.dataset.aiDone, done: !s.dataset.ai, chip };
  });
  return { html: el.innerHTML.includes('&lt;span'), by: own.length ? 'plugin' : 'obsidian', chips: own.concat(css) };
}, line);

describe('AI tags', () => {
  before(async () => {
    await setSize(1500, 1000);
    await withPlugin(async (plugin) => {
      plugin.settings.aiTags = true;
      await plugin.setHideSyntax(true);
      await plugin.setQuickBar(true);
    });
    await openNote();
    original = await withPlugin((plugin, app) => app.workspace.activeEditor.editor.getValue());
  });

  afterEach(async () => {
    await browser.keys('Escape');
    await withPlugin((plugin, app, text) => {
      const e = app.workspace.activeEditor && app.workspace.activeEditor.editor;
      if (e && e.getValue() !== text) e.setValue(text);
    }, original);
    await pause(100);
  });

  it('F-014 the Quick Bar offers the five AI instructions; one click tags the selection and presses the button', async () => {
    await select(L.plain, 10, 20);
    expect(await aiButtons()).toEqual([['research', false], ['wiki', false], ['task', false], ['shopping', false], ['ask', false]]);

    await press('research');
    expect(await lineText(L.plain)).toBe('Look into <span data-ai="research">heat pumps</span> for the house.');
    expect(await selection()).toBe('heat pumps');
    expect(await aiButtons()).toEqual([['research', true], ['wiki', false], ['task', false], ['shopping', false], ['ask', false]]);

    // another instruction replaces it, the same one again takes it off
    await press('wiki');
    expect(await lineText(L.plain)).toBe('Look into <span data-ai="wiki">heat pumps</span> for the house.');
    await press('wiki');
    expect(await lineText(L.plain)).toBe('Look into heat pumps for the house.');
    expect(await selection()).toBe('heat pumps');
    expect((await aiButtons()).some((b) => b[1])).toBe(false);
  });

  it('F-015 a tag shows as a chip in front of the underlined text, never as HTML, with the cursor in it or not; a done tag shows a tick', async () => {
    await select(L.plain, 10, 20);
    await press('research');
    const here = await shownLine(L.plain);
    expect(here).toEqual({ html: false, by: 'plugin', chips: [{ ai: 'research', done: false, chip: 'Research' }] });
    expect((await shownLine(L.done)).chips).toEqual([{ ai: 'research', done: true, chip: '✓ Research' }]);

    fs.mkdirSync(SHOTS, { recursive: true });
    await browser.saveScreenshot(path.join(SHOTS, 'ai-tags-quick-bar.png'));

    // the cursor moves into the done tag: now that one is drawn by the plugin, the other by Obsidian
    await withPlugin((plugin, app, l) => app.workspace.activeEditor.editor.setCursor({ line: l, ch: 42 }), L.done);
    await pause(300);
    expect(await shownLine(L.done)).toEqual({ html: false, by: 'plugin', chips: [{ ai: 'research', done: true, chip: '✓ Research' }] });
    const away = await shownLine(L.plain);
    expect(away.html).toBe(false);
    expect(away.chips.map((c) => [c.ai, c.done])).toEqual([['research', false]]);
  });

  it('F-016 several lines get one tag each, behind their bullets', async () => {
    await select(L.milk, 0, 6, L.eggs);
    await press('shopping');
    expect(await lineText(L.milk)).toBe('- <span data-ai="shopping">milk</span>');
    expect(await lineText(L.eggs)).toBe('- <span data-ai="shopping">eggs</span>');
  });

  it('F-017 "Other instruction" asks for a line of text and stores it in the tag; cancelling tags nothing', async () => {
    await select(L.ask, 12, 22);
    await press('ask');
    const input = await browser.$('.modal .onenote-prompt-input');
    await input.waitForExist({ timeout: 5000 });
    await browser.keys('Escape');
    await pause(200);
    expect(await lineText(L.ask)).toBe('Compare the Q3 numbers.');

    await select(L.ask, 12, 22);
    await press('ask');
    await (await browser.$('.modal .onenote-prompt-input')).setValue('chart it against "2025"');
    await browser.keys('Enter');
    await pause(300);
    expect(await lineText(L.ask)).toBe('Compare the <span data-ai="ask" data-ai-note="chart it against &quot;2025&quot;">Q3 numbers</span>.');
    expect((await shownLine(L.ask)).chips).toEqual([{ ai: 'ask', done: false, chip: 'chart it against "2025"' }]);
  });

  it('F-018 the commands "AI tag: ..." do the same, and say so when nothing is selected', async () => {
    await select(L.plain, 10, 20);
    await run('ai-tag-task');
    await pause(150);
    expect(await lineText(L.plain)).toBe('Look into <span data-ai="task">heat pumps</span> for the house.');
    await run('ai-tag-task');
    await pause(150);
    expect(await lineText(L.plain)).toBe('Look into heat pumps for the house.');

    await withPlugin((plugin, app) => app.workspace.activeEditor.editor.setCursor({ line: 0, ch: 3 }));
    await run('ai-tag-task');
    await pause(150);
    expect(await lineText(L.plain)).toBe('Look into heat pumps for the house.');
    expect(await browser.execute(() => [...document.querySelectorAll('.notice')].some((n) => n.textContent.includes('Select the text')))).toBe(true);
  });

  it('F-019 with the setting off the Quick Bar has no AI buttons; formatting stays', async () => {
    await withPlugin((plugin) => { plugin.settings.aiTags = false; });
    await select(L.plain, 10, 20);
    expect(await aiButtons()).toEqual([]);
    expect(await browser.execute(() => !!document.querySelector('.onenote-quick-bar [data-action="bold"]'))).toBe(true);
    await withPlugin((plugin) => { plugin.settings.aiTags = true; });
    await select(L.plain, 10, 20);
    expect((await aiButtons()).length).toBe(5);
  });

  it('F-020 Reading view shows the tag too', async () => {
    await openNote('preview');
    const tags = await browser.execute(() => [...document.querySelectorAll('.markdown-preview-view span[data-ai-done]')]
      .map((s) => [s.dataset.aiDone, s.textContent, getComputedStyle(s, '::before').content]));
    expect(tags.length).toBe(1);
    expect(tags[0][0]).toBe('research');
    expect(tags[0][1]).toBe('solar panels');
    expect(tags[0][2]).toContain('research');
    await openNote();
  });
});
