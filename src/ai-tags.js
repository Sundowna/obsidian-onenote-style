/*
 * AI tags: instructions for the Second Brain AI, attached to a piece of text.
 *
 * A tag is plain inline HTML in the note, so it lives in the Markdown file, survives
 * sync, and any AI agent that reads the vault can find it with a text search:
 *
 *   <span data-ai="research">selected text</span>
 *   <span data-ai="ask" data-ai-note="compare with last year">selected text</span>
 *
 * When the AI has dealt with a tag it renames the attribute to data-ai-done, which
 * keeps the record and shows a tick. The pickup side is fable-brain's "brain requests".
 *
 * To add an action, add an entry to AI_ACTIONS (and teach the AI what the id means).
 * Pure functions, unit-tested.
 */

import { wrapLines } from './selection-format.js';

/*
 *   id     written into the note; lower-case letters, digits and hyphens
 *   label  shown on the chip in front of the tagged text
 *   title  tooltip of the Quick Bar button
 *   icon   Lucide name
 *   note   true: asks for a line of free text, stored in data-ai-note
 */
export const AI_ACTIONS = [
  { id: 'research', label: 'Research', title: 'AI: research this', icon: 'telescope' },
  { id: 'wiki', label: 'Wiki', title: 'AI: write a wiki note about this', icon: 'book-open-text' },
  { id: 'task', label: 'To-do', title: 'AI: add this to my to-do list', icon: 'list-todo' },
  { id: 'shopping', label: 'Shopping', title: 'AI: add this to my shopping list', icon: 'shopping-cart' },
  { id: 'ask', label: 'Instruction', title: 'AI: other instruction...', icon: 'sparkles', note: true },
];

const SPAN_RE = /<(\/?)span\b([^<>]*)>/gi;
const ESCAPES = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };
const UNESCAPES = { '&amp;': '&', '&quot;': '"', '&lt;': '<', '&gt;': '>' };

const escapeAttr = (s) => String(s || '').replace(/\s+/g, ' ').trim().replace(/[&"<>]/g, (c) => ESCAPES[c]);
const unescapeAttr = (s) => s.replace(/&(?:amp|quot|lt|gt);/g, (e) => UNESCAPES[e]);

function attr(attrs, name) {
  const m = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*"([^"]*)"', 'i').exec(attrs || '');
  return m ? unescapeAttr(m[1]) : null;
}

/** What an opening tag's attributes say: { action, done, note }, or null when it is no AI tag. */
export function aiTagOf(attrs) {
  const open = attr(attrs, 'data-ai');
  const done = open === null ? attr(attrs, 'data-ai-done') : null;
  const action = ((open === null ? done : open) || '').trim().toLowerCase();
  if (!action) return null;
  return { action, done: open === null, note: attr(attrs, 'data-ai-note') || '' };
}

/** The opening tag for an action, with an optional note. */
export function aiOpenTag(action, note) {
  const n = escapeAttr(note);
  return `<span data-ai="${action}"${n ? ` data-ai-note="${n}"` : ''}>`;
}

/**
 * Every AI tag in a text: where its opening and closing tag sit, and what it says.
 * Other <span> tags (font colour) may be nested inside and are left alone.
 */
export function aiSpans(text) {
  const out = [];
  const open = [];
  for (const m of text.matchAll(SPAN_RE)) {
    const from = m.index;
    const to = from + m[0].length;
    if (!m[1]) { open.push({ from, to, tag: aiTagOf(m[2]) }); continue; }
    const o = open.pop();
    if (o && o.tag) out.push(Object.assign({ open: [o.from, o.to], close: [from, to] }, o.tag));
  }
  return out.sort((x, y) => x.open[0] - y.open[0]);
}

/** The AI tags the selection a..b touches (a cursor inside a tag counts). */
export function aiTagsAt(text, a, b) {
  return aiSpans(text).filter((s) => (a === b ? s.open[0] < a && a < s.close[1] : s.open[0] < b && s.close[1] > a));
}

// Takes the given tags out of the text and moves the selection along.
function cutTags(text, a, b, tags) {
  // Back to front, so the earlier positions stay valid.
  const cuts = tags.flatMap((s) => [s.open, s.close]).sort((x, y) => y[0] - x[0]);
  for (const [from, to] of cuts) {
    text = text.slice(0, from) + text.slice(to);
    const shift = (p) => (p >= to ? p - (to - from) : Math.min(p, from));
    a = shift(a);
    b = shift(b);
  }
  return { text, a, b };
}

/** Removes every AI tag the selection touches; the text itself stays. */
export function removeAiTags(text, a, b) {
  return cutTags(text, a, b, aiTagsAt(text, a, b));
}

/**
 * Tags the selection for the AI, one tag per line. The same action again takes the tag
 * off; another action replaces it. A selection that only touches part of a tagged text
 * still finds its tag, so tags never nest.
 */
export function toggleAiTag(text, a, b, action, note) {
  const hit = aiTagsAt(text, a, b);
  const r = cutTags(text, a, b, hit);
  if (hit.length && hit.every((s) => !s.done && s.action === action && s.note === (note || ''))) return r;
  return wrapLines(r.text, r.a, r.b, aiOpenTag(action, note), '</span>');
}

/** The label for an action id: its own, or the id itself for one this list doesn't know. */
export function aiLabel(action) {
  const known = AI_ACTIONS.find((x) => x.id === action);
  return known ? known.label : action.charAt(0).toUpperCase() + action.slice(1);
}
