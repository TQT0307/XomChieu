import { normalizeSmartSearchText } from './smartSearch';

interface TournamentLinkedRecord {
  tournamentId?: string;
  tournamentName?: string;
  status?: boolean;
}

interface TournamentNameRecord {
  name: string;
}

export const resolveTournamentName = (record: TournamentLinkedRecord, tournamentById: ReadonlyMap<string, TournamentNameRecord>): string =>
  String(tournamentById.get(record.tournamentId || '')?.name || record.tournamentName || '').trim();

export const matchesSelectedTournament = (record: TournamentLinkedRecord, tournamentById: ReadonlyMap<string, TournamentNameRecord>, selectedName: string): boolean =>
  normalizeSmartSearchText(resolveTournamentName(record, tournamentById)) === normalizeSmartSearchText(selectedName);

export interface TournamentSearchOption {
  key: string;
  value: string;
  label: string;
  meta: string;
}

export const getTournamentGroup = (name: string): string => {
  const normalized = normalizeSmartSearchText(name);
  if (/\bdai hoi\b/.test(normalized)) return 'Đại hội';
  if (/\bvo dich\b/.test(normalized)) return 'Vô địch';
  if (/\bhoc sinh\b|\bphu dong\b/.test(normalized)) return 'Học sinh';
  if (/\bnang khieu\b/.test(normalized)) return 'Năng khiếu';
  if (/\btre\b/.test(normalized)) return 'Trẻ';
  return 'Các giải khác';
};

export const getHighlightGroup = (name: string): string => {
  const normalized = normalizeSmartSearchText(name);
  if (/\bthang cap\b/.test(normalized)) return 'Thi thăng cấp';
  if (/\bdau tap\b/.test(normalized)) return 'Đấu tập';
  if (/\bgiai tri\b/.test(normalized)) return 'Giải trí';
  return getTournamentGroup(name);
};

export const buildTournamentSearchOptions = (
  records: TournamentLinkedRecord[],
  tournamentById: ReadonlyMap<string, TournamentNameRecord>,
  keyPrefix: string,
  countLabel: string,
  visibleOnly = false
): TournamentSearchOption[] => {
  const counts = new globalThis.Map<string, { name: string; count: number }>();

  records.forEach(record => {
    if (visibleOnly && record.status === false) return;

    const tournamentName = resolveTournamentName(record, tournamentById);
    if (!tournamentName) return;

    const normalizedName = normalizeSmartSearchText(tournamentName);
    const current = counts.get(normalizedName);
    counts.set(normalizedName, {
      name: tournamentName,
      count: (current?.count || 0) + 1
    });
  });

  return Array.from(counts.entries())
    .map(([normalizedName, item]) => ({
      key: `${keyPrefix}-tournament-${normalizedName}`,
      value: item.name,
      label: item.name,
      meta: `${item.count} ${countLabel}`
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
};
