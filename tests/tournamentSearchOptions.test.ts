import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTournamentSearchOptions, getHighlightGroup, getTournamentGroup, matchesSelectedTournament } from '../src/utils/tournamentSearchOptions';

test('tournament dropdown uses canonical tournament names and removes duplicates', () => {
  const tournaments = new Map([
    ['G1', { name: 'Giải Vô địch TP.HCM 2026' }]
  ]);
  const result = buildTournamentSearchOptions(
    [
      { tournamentId: 'G1', tournamentName: 'Tên cũ' },
      { tournamentId: 'G1', tournamentName: 'Tên cũ' }
    ],
    tournaments,
    'highlight',
    'highlight'
  );

  assert.deepEqual(result, [{
    key: 'highlight-tournament-giai vo dich tp hcm 2026',
    value: 'Giải Vô địch TP.HCM 2026',
    label: 'Giải Vô địch TP.HCM 2026',
    meta: '2 highlight'
  }]);
});

test('achievement tournament groups keep đại hội and vô địch separate', () => {
  assert.equal(getTournamentGroup('Giải Vovinam học sinh năm 2024'), 'Học sinh');
  assert.equal(getTournamentGroup('Đại hội thể thao học sinh 2024'), 'Đại hội');
  assert.equal(getTournamentGroup('Giải Vô địch trẻ 2026'), 'Vô địch');
  assert.equal(getTournamentGroup('Giải Năng khiếu 2026'), 'Năng khiếu');
  assert.equal(getTournamentGroup('Giải Trẻ 2020'), 'Trẻ');
  assert.equal(getTournamentGroup('Cúp mùa xuân 2025'), 'Các giải khác');
});

test('highlight groups combine events with the same activity across years', () => {
  assert.equal(getHighlightGroup('Khóa thi thăng cấp sơ đẳng năm 2023'), 'Thi thăng cấp');
  assert.equal(getHighlightGroup('Kỳ thi thăng cấp sơ đẳng – khóa 01/2024'), 'Thi thăng cấp');
  assert.equal(getHighlightGroup('Đấu tập'), 'Đấu tập');
  assert.equal(getHighlightGroup('Giải trí sau giờ tập'), 'Giải trí');
  assert.equal(getHighlightGroup('Giải Vô địch Vovinam 2023'), 'Vô địch');
  assert.equal(getHighlightGroup('Giải Năng khiếu Kidsfest 2026'), 'Năng khiếu');
});

test('selecting an event matches its resolved name exactly', () => {
  const tournaments = new Map([['1', { name: 'Đấu tập' }], ['2', { name: 'Giải trí sau giờ tập' }]]);
  assert.equal(matchesSelectedTournament({ tournamentId: '1', tournamentName: 'Tên cũ' }, tournaments, 'ĐẤU TẬP'), true);
  assert.equal(matchesSelectedTournament({ tournamentId: '2', tournamentName: 'Đấu tập' }, tournaments, 'ĐẤU TẬP'), false);
  assert.equal(matchesSelectedTournament({ tournamentName: 'Đấu tập' }, tournaments, 'ĐẤU TẬP'), true);
});

test('public dropdown excludes hidden records and never uses competition content as a label', () => {
  const result = buildTournamentSearchOptions(
    [
      { tournamentName: 'Giải Trẻ 2026', status: true },
      { tournamentName: 'Giải Ẩn 2025', status: false }
    ],
    new Map(),
    'achievement',
    'thành tích',
    true
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].label, 'Giải Trẻ 2026');
});
