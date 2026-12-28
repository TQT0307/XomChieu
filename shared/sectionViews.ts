export const sectionLabels: Record<string, string> = {
  '#section-about': 'Giới thiệu',
  '#section-news': 'Tin tức',
  '#section-tournaments': 'Giải đấu',
  '#section-highlights': 'Highlights',
  '#section-achievements': 'Thành tích',
  '#section-coaches': 'Huấn luyện viên',
  '#section-members': 'Môn sinh',
  '#section-clubs': 'Điểm tập',
  '#section-contact': 'Liên hệ'
};

export type SectionCounts = Record<string, number>;
export type SectionStats = { sectionViews?: SectionCounts; sectionViewsSince?: string };
export type SectionSummary = SectionStats & {
  sectionBaseline?: SectionCounts;
  sectionReads?: Record<string, SectionCounts>;
};

// Freeze the pre-release totals before counting the first new visit.
export function summaryViewUpdate(summary: SectionSummary, path: string, day: string) {
  return {
    ...sectionViewUpdate(summary, path, day),
    ...(summary.sectionBaseline ? {} : { sectionBaseline: readSectionCounts(summary.sectionViews) })
  };
}

export function seenCounts(summary: SectionSummary, adminKey: string): SectionCounts {
  const baseline = readSectionCounts(summary.sectionBaseline ?? summary.sectionViews);
  return { ...baseline, ...readSectionCounts(summary.sectionReads?.[adminKey]) };
}

export function markSectionSeen(summary: SectionSummary, adminKey: string, path: string, count: number) {
  const total = summary.sectionViews?.[path] || 0;
  const previous = seenCounts(summary, adminKey)[path] || 0;
  // A delayed click must not acknowledge views received after the chart loaded.
  return Math.max(previous, Math.min(total, count));
}

export function readSectionCounts(raw: unknown): SectionCounts {
  const counts: SectionCounts = {};
  if (raw && typeof raw === 'object') {
    for (const [path, count] of Object.entries(raw)) {
      if (Object.hasOwn(sectionLabels, path) && Number.isSafeInteger(count) && count > 0) {
        counts[path] = count;
      }
    }
  }
  return counts;
}

// Called inside the same transaction as the pageview totals. Never derive
// counts from the truncated visitor history, or use arbitrary paths as keys.
export function sectionViewUpdate(record: SectionStats, path: string, day: string): SectionStats {
  if (!Object.hasOwn(sectionLabels, path)) return {};
  const sectionViews = readSectionCounts(record.sectionViews);
  sectionViews[path] = (sectionViews[path] || 0) + 1;
  return { sectionViews, sectionViewsSince: record.sectionViewsSince || day };
}

export function chartViews(day: { date: string; pageviews: number } & SectionStats, path: string, since?: string) {
  if (!path) return day.pageviews;
  if (!since || day.date < since) return null;
  return day.sectionViews?.[path] || 0;
}
