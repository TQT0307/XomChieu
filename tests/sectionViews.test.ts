import test from 'node:test';
import assert from 'node:assert/strict';
import { chartViews, readSectionCounts, sectionLabels, sectionViewUpdate, summaryViewUpdate, seenCounts, markSectionSeen } from '../shared/sectionViews';
import { startVisitorAnalytics } from '../src/utils/visitorAnalytics';

test('only views after rollout are unread, independently per section and admin', () => {
  const coach = '#section-coaches';
  const news = '#section-news';
  const old = { sectionViews: { [coach]: 50, [news]: 3 } };
  assert.deepEqual(seenCounts(old, 'a'), old.sectionViews);
  const summary = { ...old, sectionReads: { a: {} as Record<string, number> } };
  for (const path of [coach, news, coach, coach]) {
    Object.assign(summary, summaryViewUpdate(summary, path, '2026-12-28'));
  }
  assert.equal(summary.sectionViews[coach] - seenCounts(summary, 'a')[coach], 3);
  summary.sectionReads.a[coach] = markSectionSeen(summary, 'a', coach, 52);
  assert.equal(markSectionSeen(summary, 'a', coach, 51), 52);
  assert.equal(markSectionSeen(summary, 'a', coach, 999), 53);
  assert.equal(summary.sectionViews[coach] - seenCounts(summary, 'a')[coach], 1);
  assert.equal(summary.sectionViews[news] - seenCounts(summary, 'a')[news], 1);
  assert.equal(seenCounts(summary, 'b')[coach], 50);
});

test('section counts start independently of historic totals and are limited to the nine public sections', () => {
  const path = '#section-coaches';
  const since = '2026-12-28';
  assert.equal(Object.keys(sectionLabels).length, 9);
  const previous = { date: '2026-12-27', pageviews: 838 };
  assert.equal(chartViews(previous, '', since), 838);
  assert.equal(chartViews(previous, path, since), null);
  assert.equal(chartViews({ ...previous, date: since }, path, since), 0);
  const first = sectionViewUpdate({}, path, since);
  const next = sectionViewUpdate(first, path, '2026-12-29');
  assert.equal(next.sectionViewsSince, since);
  assert.equal(next.sectionViews?.[path], 2);
  assert.equal(chartViews({ ...previous, ...first, date: since }, path, since), 1);
  assert.deepEqual(sectionViewUpdate(first, '#section-invalid', since), {});
  assert.deepEqual(readSectionCounts({ ...first.sectionViews, bogus: 9, '#section-news': -1 }), { [path]: 1 });
});

test('navigation counts once, skips fast scrolling, and records a return after leaving a section', async t => {
  const events: string[] = [];
  const location = { hash: '#section-about' };
  const storage = { getItem: () => null, setItem() {} };
  const browser = Object.assign(new EventTarget(), {
    location, localStorage: storage, sessionStorage: storage, setTimeout, clearTimeout, setInterval, clearInterval
  });
  const globals = {
    window: browser, document: Object.assign(new EventTarget(), { visibilityState: 'visible' }),
    fetch: async (_url: string, init: RequestInit) => {
      events.push(JSON.parse(String(init.body)).path);
      return new Response();
    }
  };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => original ? Object.defineProperty(globalThis, name, original) : Reflect.deleteProperty(globalThis, name));
  }
  const dispose = startVisitorAnalytics();
  try {
    location.hash = '#section-news';
    browser.dispatchEvent(new Event('vovinam:section-scroll'));
    location.hash = '#section-coaches';
    browser.dispatchEvent(new Event('vovinam:section-scroll'));
    await new Promise(resolve => setTimeout(resolve, 800));
    location.hash = '#section-coaches/huan-luyen-vien/test';
    browser.dispatchEvent(new Event('vovinam:section-view'));
    location.hash = '#section-about';
    browser.dispatchEvent(new Event('hashchange'));
    location.hash = '#admin';
    browser.dispatchEvent(new Event('hashchange'));
    assert.deepEqual(events, ['#section-about', '#section-coaches', '#section-about']);
  } finally {
    dispose();
  }
});
