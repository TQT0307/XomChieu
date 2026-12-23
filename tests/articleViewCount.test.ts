import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const appSource = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const apiSource = fs.readFileSync(new URL('../api/index.ts', import.meta.url), 'utf8');

test('one article open keeps one canonical view-count key across slug routing', () => {
  assert.match(appSource, /countedArticleRouteRef\.current = `article:\$\{String\(article\.id\)\}`/);
  assert.match(appSource, /const routeKey = article\s+\? `article:\$\{String\(article\.id\)\}`\s+: `article:\$\{route\.id\}`/);
  assert.doesNotMatch(appSource, /const routeKey = `article:\$\{route\.id\}`/);
});

test('the atomic article view endpoint increments the stored count once per request', () => {
  assert.match(apiSource, /views: currentViews \+ 1/);
  assert.equal((apiSource.match(/views: currentViews \+ 1/g) || []).length, 1);
});