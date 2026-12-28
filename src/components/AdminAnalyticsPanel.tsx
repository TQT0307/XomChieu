import React, { useCallback, useEffect, useRef, useState } from 'react';
import { chartViews, sectionLabels, type SectionCounts, type SectionStats } from '../../shared/sectionViews';
import AnalyticsSectionPicker from './AnalyticsSectionPicker';
import {
  Activity, ChevronLeft, ChevronRight, Clock3, Eye, Laptop, Monitor, RefreshCw,
  Smartphone, Tablet, TrendingUp, Users
} from 'lucide-react';

type AnalyticsDay = SectionStats & {
  date: string;
  pageviews: number;
  sessions: number;
  visitors: number;
};

type AnalyticsVisitor = {
  visitorCode: string;
  visitorName?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  currentSessionStartedAt?: string;
  totalPageviews: number;
  totalSessions: number;
  currentPath: string;
  viewedPaths?: string[];
  recentActivities?: { path: string; at: string; event: 'pageview' | 'heartbeat' | 'identify' }[];
  device: 'desktop' | 'mobile' | 'tablet';
  browser: string;
  os: string;
  language: string;
  referrerHost: string;
};

type AnalyticsPayload = {
  summary: SectionStats & {
    seenSectionViews?: SectionCounts;
    totalPageviews: number;
    totalSessions: number;
    totalVisitors: number;
    activeVisitors: number;
    updatedAt: string;
    today: AnalyticsDay;
  };
  days: AnalyticsDay[];
  recentVisitors: AnalyticsVisitor[];
  storage: 'firebase' | 'memory';
};

const VISITOR_PAGE_SIZE = 15;
const ACTIVE_VISITOR_WINDOW_MS = 15 * 60 * 1000;

const formatNumber = (value: number) => new Intl.NumberFormat('vi-VN').format(value || 0);
const formatDateTime = (value: string) => value
  ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
  : '—';

const formatSessionDuration = (startedAt: string | undefined, lastSeenAt: string) => {
  const started = Date.parse(startedAt || '');
  const ended = Date.parse(lastSeenAt);
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended < started) return '—';
  const minutes = Math.max(1, Math.round((ended - started) / 60_000));
  if (minutes < 60) return `${minutes} phút`;
  return `${Math.floor(minutes / 60)} giờ${minutes % 60 ? ` ${minutes % 60} phút` : ''}`;
};

const DeviceIcon = ({ device }: { device: AnalyticsVisitor['device'] }) => {
  if (device === 'mobile') return <Smartphone className="h-4 w-4" />;
  if (device === 'tablet') return <Tablet className="h-4 w-4" />;
  return <Monitor className="h-4 w-4" />;
};

export default function AdminAnalyticsPanel() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastLoadedAt, setLastLoadedAt] = useState<Date | null>(null);
  const [visitorPage, setVisitorPage] = useState(1);
  const [selectedSection, setSelectedSection] = useState('');
  const [seen, setSeen] = useState<SectionCounts>({});
  const [saveError, setSaveError] = useState('');
  const chartRef = useRef<HTMLDivElement>(null);

  const loadAnalytics = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const response = await fetch('/api/analytics/summary', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Không tải được thống kê truy cập.');
      setSeen(previous => {
        const updated = { ...previous };
        for (const path of Object.keys(sectionLabels)) {
          updated[path] = Math.max(previous[path] || 0, payload.summary.seenSectionViews?.[path] || 0);
        }
        return updated;
      });
      setData(payload as AnalyticsPayload);
      setError('');
      setLastLoadedAt(new Date());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Không tải được thống kê truy cập.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadAnalytics(false);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [loadAnalytics]);

  const since = data?.summary.sectionViewsSince;
  const counts = data?.summary.sectionViews || {};
  const selectSection = async (path: string) => {
    setSelectedSection(path);
    const count = counts[path] || 0;
    const previous = seen[path] || 0;
    if (!path || count <= previous) return;
    setSaveError('');
    setSeen(current => ({ ...current, [path]: count }));
    try {
      const response = await fetch('/api/analytics/seen', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, count }),
        keepalive: true
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (!Number.isSafeInteger(result.seen) || result.seen < count) throw new Error();
    } catch {
      setSeen(current => current[path] === count ? { ...current, [path]: previous } : current);
      setSaveError('Chưa lưu được trạng thái đã xem. Vui lòng chọn lại mục này.');
    }
  };
  const days = (data?.days || []).map(day => ({
    ...day, views: chartViews(day, selectedSection, since)
  }));
  const maxDailyViews = Math.max(1, ...days.map(day => day.views ?? 0));
  const periodViews = days.reduce((sum, day) => sum + (day.views ?? 0), 0);
  const total = selectedSection ? counts[selectedSection] || 0 : data?.summary.totalPageviews || 0;
  const latestDay = days.at(-1)?.date;
  useEffect(() => {
    const chart = chartRef.current;
    if (chart) chart.scrollLeft = chart.scrollWidth;
  }, [latestDay, selectedSection]);

  const recentVisitors = data?.recentVisitors || [];
  const visitorPageCount = Math.max(1, Math.ceil(recentVisitors.length / VISITOR_PAGE_SIZE));
  const pagedVisitors = recentVisitors.slice((visitorPage - 1) * VISITOR_PAGE_SIZE, visitorPage * VISITOR_PAGE_SIZE);

  useEffect(() => {
    if (visitorPage > visitorPageCount) setVisitorPage(visitorPageCount);
  }, [visitorPage, visitorPageCount]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <RefreshCw className="mx-auto h-7 w-7 animate-spin text-[#0054A6]" />
        <p className="mt-3 text-sm font-bold text-slate-600">Đang tổng hợp lượt truy cập...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl border border-blue-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 bg-gradient-to-r from-[#003b78] via-[#0054A6] to-[#0874cc] p-5 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#FFF200]">
              <Activity className="h-5 w-5" />
              <span className="text-xs font-black uppercase tracking-[.16em]">Thống kê truy cập website</span>
            </div>
            <p className="mt-1 text-xs text-blue-100">Tên chỉ hiện khi khách tự nguyện nhập; không lưu địa chỉ IP đầy đủ.</p>
          </div>
          <button
            type="button"
            onClick={() => void loadAnalytics(true)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-black hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
        {error && (
          <div className="border-b border-rose-200 bg-rose-50 px-5 py-3 text-xs font-bold text-rose-700">{error}</div>
        )}
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-5">
          <MetricCard icon={Eye} label="Tổng lượt xem" value={data?.summary.totalPageviews || 0} color="blue" />
          <MetricCard icon={Users} label="Khách ước tính" value={data?.summary.totalVisitors || 0} color="indigo" />
          <MetricCard icon={TrendingUp} label="Tổng phiên" value={data?.summary.totalSessions || 0} color="amber" />
          <MetricCard icon={Activity} label="Hoạt động 15 phút" value={data?.summary.activeVisitors || 0} color="emerald" />
          <MetricCard icon={Clock3} label="Hôm nay" value={data?.summary.today?.pageviews || 0} color="cyan" />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#0054A6]" />
              <h3 className="text-sm font-black uppercase text-slate-800">Lượt xem theo mục</h3>
            </div>
            <AnalyticsSectionPicker value={selectedSection} counts={counts} seen={seen} onSelect={selectSection} />
          </div>
          {saveError && <p className="mt-2 text-xs text-rose-700" role="alert">{saveError}</p>}
          <div aria-live="polite" className="my-4 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-xs font-medium text-slate-600">
            <span className="text-base font-black text-[#0054A6]">{formatNumber(total)} lượt xem</span>
            <span>14 ngày gần nhất <strong className="ml-1 text-slate-900">{formatNumber(periodViews)}</strong></span>
            <span>Hôm nay <strong className="ml-1 text-slate-900">{formatNumber(days.at(-1)?.views ?? 0)}</strong></span>
          </div>
          <div ref={chartRef} className="flex items-end gap-1 overflow-x-auto pb-2 sm:gap-2">
            {days.map(day => (
              <div key={day.date} className="flex min-w-[35px] flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[11px] font-bold tabular-nums text-slate-700">
                  {day.views === null ? '—' : formatNumber(day.views)}
                </span>
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-[#0054A6] to-cyan-400"
                  style={{ height: day.views ? `${Math.max(4, (day.views / maxDailyViews) * 130)}px` : '0px' }}
                  title={day.views === null ? 'Chưa có dữ liệu' : `${day.date}: ${day.views} lượt xem${selectedSection ? '' : `, ${day.visitors} khách`}`}
                />
                <span className="w-full border-t border-slate-200 pt-1 text-center text-[10px] font-bold text-slate-500">{day.date.slice(8, 10)}/{day.date.slice(5, 7)}</span>
              </div>
            ))}
          </div>
          {selectedSection && (
            <p className="mt-2 text-xs text-slate-500">
              {since ? `Đếm riêng từ ${since.split('-').reverse().join('/')}. Dấu — là ngày chưa có dữ liệu.` : 'Đang chờ lượt xem đầu tiên để bắt đầu thống kê theo mục.'}
            </p>
          )}
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-2">
              <Laptop className="h-5 w-5 text-[#0054A6]" />
              <div>
                <h3 className="text-sm font-black uppercase text-slate-800">Khách truy cập gần đây</h3>
                <p className="text-[10px] text-slate-400">Tên do khách nhập; mã khách là mã ẩn danh.</p>
              </div>
            </div>
            <span className="text-[10px] font-semibold text-slate-400">
              Cập nhật: {lastLoadedAt ? lastLoadedAt.toLocaleTimeString('vi-VN') : '—'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px] table-auto text-center text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-xs font-black uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Khách</th>
                  <th className="px-3 py-2.5">Thiết bị</th>
                  <th className="px-3 py-2.5">Đang xem</th>
                  <th className="px-3 py-2.5" aria-label="Hoạt động gần đây">Đã xem</th>
                  <th className="px-3 py-2.5">Nguồn</th>
                  <th className="px-3 py-2.5">Lần truy cập</th>
                  <th className="px-3 py-2.5">Lượt xem</th>
                  <th className="px-3 py-2.5">Gần nhất</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedVisitors.map(visitor => {
                  const lastSeen = Date.parse(visitor.lastSeenAt);
                  const active = Number.isFinite(lastSeen) && Date.now() - lastSeen <= ACTIVE_VISITOR_WINDOW_MS;
                  const activities = (visitor.recentActivities || []).filter(activity => activity?.at).slice(-4).reverse();
                  const viewedPaths = Array.from(new Set<string>(visitor.viewedPaths?.length ? visitor.viewedPaths : [visitor.currentPath])).filter(Boolean);
                  return <tr key={visitor.visitorCode} className="hover:bg-blue-50/40">
                    <td className="px-3 py-3 font-black text-[#0054A6]">
                      <span className="block">{visitor.visitorName || 'Khách ẩn danh'}</span>
                      <span className="font-mono text-[10px] text-slate-400">#{visitor.visitorCode}</span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-center gap-2 font-bold text-slate-700">
                        <DeviceIcon device={visitor.device} />
                        <span>{visitor.browser}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">{visitor.os} · {visitor.language.toUpperCase()}</span>
                    </td>
                    <td className="px-3 py-3 font-bold text-slate-700">
                      {active ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{sectionLabels[visitor.currentPath] || 'Giới thiệu'}</span> : <span className="text-slate-400">Hoạt động gần nhất: {sectionLabels[visitor.currentPath] || 'Giới thiệu'}</span>}
                    </td>
                    <td className="px-3 py-3">
                      <div className="mx-auto flex max-w-[430px] min-w-[320px] items-center justify-center gap-1.5 overflow-x-auto pb-1">
                        {activities.length ? activities.map((activity, index) => (
                          <span key={`${activity.at}-${activity.path}-${index}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-2 py-1 text-[10px] font-bold text-[#0054A6]">
                            {activity.event === 'identify' ? 'Đã nhập tên' : (sectionLabels[activity.path] || 'Giới thiệu')}
                            <time className="text-slate-500" dateTime={activity.at}>{formatDateTime(activity.at)}</time>
                          </span>
                        )) : viewedPaths.slice(-4).map(path => (
                          <span key={path} className="shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold text-[#0054A6]">{sectionLabels[path] || 'Giới thiệu'}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-500">{visitor.referrerHost || 'trực tiếp'}</td>
                    <td className="px-3 py-3 font-bold text-[#0054A6]">{formatNumber(visitor.totalSessions)} lần</td>
                    <td className="px-3 py-3 font-bold text-slate-600">{formatNumber(visitor.totalPageviews)}</td>
                    <td className="px-3 py-3 text-slate-500"><div>{formatDateTime(visitor.lastSeenAt)}</div><div className="mt-1 text-xs">Phiên gần nhất: {formatSessionDuration(visitor.currentSessionStartedAt, visitor.lastSeenAt)}</div></td>
                  </tr>;
                })}
                {!recentVisitors.length && (
                  <tr>
                    <td colSpan={8} className="px-3 py-10 text-center text-sm font-semibold text-slate-400">
                      Chưa có lượt truy cập mới được ghi nhận.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {visitorPageCount > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
              <span className="text-slate-500">Trang <strong className="text-[#0054A6]">{visitorPage}</strong> / {visitorPageCount} · {recentVisitors.length} khách · tối đa {VISITOR_PAGE_SIZE} dòng mỗi trang</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setVisitorPage(page => Math.max(1, page - 1))} disabled={visitorPage === 1} className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 font-bold text-slate-600 hover:border-[#0054A6] hover:text-[#0054A6] disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Trước</button>
                <button type="button" onClick={() => setVisitorPage(page => Math.min(visitorPageCount, page + 1))} disabled={visitorPage === visitorPageCount} className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 font-bold text-slate-600 hover:border-[#0054A6] hover:text-[#0054A6] disabled:cursor-not-allowed disabled:opacity-40">Sau <ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[11px] text-emerald-800">
        Số khách là ước tính theo trình duyệt, không phải số người được xác minh. Số hoạt động tính trong 15 phút gần nhất và tối đa 100 khách gần đây.
        {data?.storage === 'memory' && ' Không kết nối được kho thống kê lâu dài; số liệu tạm thời có thể không đầy đủ.'}
      </div>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, color }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: 'blue' | 'indigo' | 'amber' | 'emerald' | 'cyan';
}) {
  const colors = {
    blue: 'border-blue-100 bg-blue-50 text-blue-700',
    indigo: 'border-indigo-100 bg-indigo-50 text-indigo-700',
    amber: 'border-amber-100 bg-amber-50 text-amber-700',
    emerald: 'border-emerald-100 bg-emerald-50 text-emerald-700',
    cyan: 'border-cyan-100 bg-cyan-50 text-cyan-700'
  };
  return (
    <div className={`rounded-2xl border p-4 ${colors[color]}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wide opacity-75">{label}</span>
        <Icon className="h-4 w-4" />
      </div>
      <div className="mt-2 text-2xl font-black">{formatNumber(value)}</div>
    </div>
  );
}
