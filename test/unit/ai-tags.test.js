// AI tags: tagging the selection with an instruction for the Second Brain AI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AI_ACTIONS, aiTagOf, aiOpenTag, aiSpans, aiTagsAt, toggleAiTag, removeAiTags, aiLabel } from '../../src/ai-tags.js';
import { clearFormatting } from '../../src/selection-format.js';
import { htmlPairs } from '../../src/syntax-rules.js';

const tag = (action, t, note) => `${aiOpenTag(action, note)}${t}</span>`;
// "a [|sel|] b" -> the text without the brackets, and the selection they mark
function sel(s) {
  const a = s.indexOf('[|');
  const b = s.indexOf('|]') - 2;
  return [s.replace('[|', '').replace('|]', ''), a, b];
}
const show = (r) => r.text.slice(0, r.a) + '[|' + r.text.slice(r.a, r.b) + '|]' + r.text.slice(r.b);

test('action ids are unique and safe to write into a note', () => {
  const ids = AI_ACTIONS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z][a-z0-9-]*$/);
  for (const id of ['research', 'wiki', 'task', 'shopping', 'ask']) assert.ok(ids.includes(id), id);
});

test('the tag format: plain inline HTML with the instruction in data-ai', () => {
  assert.equal(tag('research', 'heat pumps'), '<span data-ai="research">heat pumps</span>');
  assert.equal(tag('ask', 'x', 'compare  with\n"last" <year> & more'),
    '<span data-ai="ask" data-ai-note="compare with &quot;last&quot; &lt;year&gt; &amp; more">x</span>');
});

test('reading a tag: open, done, note, and tags that are no AI tags', () => {
  assert.deepEqual(aiTagOf(' data-ai="research"'), { action: 'research', done: false, note: '' });
  assert.deepEqual(aiTagOf(' data-ai-done="Wiki" class="x"'), { action: 'wiki', done: true, note: '' });
  assert.deepEqual(aiTagOf(' data-ai="ask" data-ai-note="a &quot;b&quot; &amp; c"'), { action: 'ask', done: false, note: 'a "b" & c' });
  for (const attrs of ['', ' style="color: red"', ' data-ai=""', ' data-aix="research"']) assert.equal(aiTagOf(attrs), null, attrs);
});

test('tagging wraps the selection; the same action again takes the tag off', () => {
  const on = toggleAiTag(...sel('Look into [|heat pumps|] soon'), 'research');
  assert.equal(show(on), `Look into <span data-ai="research">[|heat pumps|]</span> soon`);
  const off = toggleAiTag(on.text, on.a, on.b, 'research');
  assert.equal(show(off), 'Look into [|heat pumps|] soon');
});

test('another action replaces the tag, also from a selection of part of the tagged text', () => {
  const r = toggleAiTag(...sel(`Look into ${tag('research', 'heat [|pumps|]')} soon`), 'wiki');
  assert.equal(r.text, `Look into heat ${tag('wiki', 'pumps')} soon`);
  const whole = toggleAiTag(...sel(`[|Look into ${tag('research', 'heat pumps')} soon|]`), 'task');
  assert.equal(whole.text, tag('task', 'Look into heat pumps soon'));
});

test('a done tag is replaced by a new request, not toggled off', () => {
  const r = toggleAiTag(...sel('<span data-ai-done="research">[|heat pumps|]</span>'), 'research');
  assert.equal(r.text, tag('research', 'heat pumps'));
});

test('a note is part of the tag: the same action with another note replaces it', () => {
  const on = toggleAiTag(...sel('[|Q3 numbers|]'), 'ask', 'compare with last year');
  assert.equal(on.text, tag('ask', 'Q3 numbers', 'compare with last year'));
  assert.equal(toggleAiTag(on.text, on.a, on.b, 'ask', 'chart it').text, tag('ask', 'Q3 numbers', 'chart it'));
  assert.equal(toggleAiTag(on.text, on.a, on.b, 'ask', 'compare with last year').text, 'Q3 numbers');
});

test('several lines get one tag each, behind list markers and checkboxes', () => {
  const r = toggleAiTag(...sel('[|- milk\n- [ ] eggs\n\n  bread|]'), 'shopping');
  assert.equal(r.text, `- ${tag('shopping', 'milk')}\n- [ ] ${tag('shopping', 'eggs')}\n\n  ${tag('shopping', 'bread')}`);
});

test('F-012 removing: every tag the selection touches goes, the text and other spans stay', () => {
  const colour = '<span style="color: red">red</span>';
  const r = removeAiTags(...sel(`[|${tag('research', `a ${colour} b`)} and ${tag('wiki', 'c')}|] ${tag('task', 'd')}`));
  assert.equal(show(r), `[|a ${colour} b and c|] ${tag('task', 'd')}`);
  // a cursor inside a tag is enough
  const text = `x ${tag('research', 'heat pumps')} y`;
  assert.equal(removeAiTags(text, 30, 30).text, 'x heat pumps y');
  assert.equal(removeAiTags(text, 1, 1).text, text);
});

test('finding tags: nested colour spans do not confuse the pairing', () => {
  const text = `${tag('research', 'a <span style="color: red">b</span> c')} ${tag('wiki', 'd')}`;
  assert.deepEqual(aiSpans(text).map((s) => [s.action, text.slice(s.open[1], s.close[0])]),
    [['research', 'a <span style="color: red">b</span> c'], ['wiki', 'd']]);
  assert.deepEqual(aiTagsAt('plain text', 0, 5), []);
});

test('F-012 Clear formatting also takes an AI tag off', () => {
  const r = clearFormatting(...sel(`x <span data-ai="research">[|heat pumps|]</span> y`));
  assert.equal(r.text, 'x heat pumps y');
});

test('the editor shows a tag as a chip: hidden-syntax rules report it', () => {
  const [p] = htmlPairs(tag('research', 'heat pumps'));
  assert.deepEqual(p.ai, { action: 'research', done: false, note: '' });
  assert.deepEqual(p.look, { class: 'onenote-ai-tag', 'data-ai': 'research' });
  const [d] = htmlPairs('<span data-ai-done="wiki">x</span>');
  assert.equal(d.ai.done, true);
  assert.equal(d.look.class, 'onenote-ai-tag is-done');
  assert.equal(htmlPairs('<span style="color: red">x</span>')[0].ai, undefined);
});

test('labels: known actions use their own, unknown ids are shown as written', () => {
  assert.equal(aiLabel('task'), 'To-do');
  assert.equal(aiLabel('translate'), 'Translate');
});
