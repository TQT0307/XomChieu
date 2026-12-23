import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';

test('admin analytics keeps statistics above the visitor list', () => {
  const panel = fs.readFileSync(new URL('../src/components/AdminAnalyticsPanel.tsx', import.meta.url), 'utf8');
  const metrics = panel.indexOf('Tổng lượt xem');
  const chart = panel.indexOf('14 ngày gần nhất');
  const visitors = panel.indexOf('Khách truy cập gần đây');
  assert.ok(metrics >= 0 && chart > metrics && visitors > chart, 'Statistics and chart should appear before the visitor list');
  assert.doesNotMatch(panel, /xl:grid-cols-\[1fr_1\.5fr\]/, 'Chart and visitor list should not be placed side by side');
  assert.match(panel, /Hoạt động gần đây/);
});

test('admin header offers return to website without replacing logout', () => {
  const panel = fs.readFileSync(new URL('../src/components/AdminPanel.tsx', import.meta.url), 'utf8');
  const header = panel.slice(panel.indexOf('{/* Admin Top Status Bar */}'), panel.indexOf('{/* Left Sidebar Menu Navigation */}'));
  assert.match(header, /Đổi Mật Khẩu/);
  assert.match(header, /onClick=\{onBackToWebsite\}[\s\S]*Quay lại website/);
  assert.match(header, /onClick=\{handleLogout\}/);
});
