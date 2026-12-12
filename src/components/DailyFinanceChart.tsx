import React, { useEffect, useId, useMemo, useState } from 'react';
import { formatSum } from '../data/seedData';
import {
  buildActiveLineSeries,
  buildMonotoneAreaPath,
  buildMonotoneCubicPath,
  ChartSeriesKey,
  computeDailyFinanceSummary,
  computeNiceChartScale,
  DailyChartPoint,
  formatChartDateUz,
  formatCompactSumUz,
  SvgPoint,
} from '../utils/chartHelpers';

interface DailyFinanceChartProps {
  data: DailyChartPoint[];
  currency?: string;
  title?: string;
  subtitle?: string;
  showExpensesSeries?: boolean;
  defaultRange?: 7 | 14 | 30;
  emptyText?: string;
}

const SVG_WIDTH = 1000;
const SVG_HEIGHT = 220;

export const DailyFinanceChart: React.FC<DailyFinanceChartProps> = ({
  data,
  currency = "so'm",
  title = 'Kunlik to‘lovlar va xarajat dinamikasi',
  subtitle,
  showExpensesSeries = true,
  defaultRange = 14,
  emptyText = 'Tanlangan davr uchun kunlik grafik ma’lumoti mavjud emas.',
}) => {
  const uid = useId().replace(/:/g, '');
  const [range, setRange] = useState<7 | 14 | 30>(defaultRange);
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});
  const [hoveredSeries, setHoveredSeries] = useState<ChartSeriesKey | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showFloatingTooltip, setShowFloatingTooltip] = useState<boolean>(false);
  const [animationEpoch, setAnimationEpoch] = useState<number>(0);

  const visiblePoints = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return [];
    return data.slice(-range);
  }, [data, range]);

  const allSeries = useMemo(
    () =>
      buildActiveLineSeries(visiblePoints, {
        includeExpenses: showExpensesSeries,
      }),
    [visiblePoints, showExpensesSeries]
  );

  const visibleSeries = useMemo(() => {
    const filtered = allSeries.filter((s) => !hiddenSeries[s.key]);
    return filtered.length > 0 ? filtered : allSeries.slice(0, 1);
  }, [allSeries, hiddenSeries]);

  const datasetSignature = useMemo(() => {
    const first = visiblePoints[0]?.date ?? '';
    const last = visiblePoints[visiblePoints.length - 1]?.date ?? '';
    const keys = visibleSeries.map((s) => `${s.key}:${s.total}`).join('|');
    return `${first}|${last}|${visiblePoints.length}|${keys}`;
  }, [visiblePoints, visibleSeries]);

  useEffect(() => {
    setAnimationEpoch((prev) => prev + 1);
  }, [datasetSignature]);

  useEffect(() => {
    if (visiblePoints.length === 0) {
      setSelectedDate(null);
      return;
    }
    const stillVisible =
      selectedDate && visiblePoints.some((p) => p.date === selectedDate);
    if (stillVisible) return;

    const latestActive = [...visiblePoints]
      .reverse()
      .find((p) => p.pos_revenue + p.online_revenue > 0 || p.expenses > 0);
    setSelectedDate((latestActive ?? visiblePoints[visiblePoints.length - 1]).date);
  }, [visiblePoints, selectedDate]);

  const summary = useMemo(
    () => computeDailyFinanceSummary(visiblePoints),
    [visiblePoints]
  );

  const maxVisibleValue = useMemo(() => {
    let max = 0;
    for (const series of visibleSeries) {
      for (const val of series.values) {
        if (val > max) max = val;
      }
    }
    return max;
  }, [visibleSeries]);

  const scale = useMemo(
    () => computeNiceChartScale(maxVisibleValue, 4),
    [maxVisibleValue]
  );

  const activeIndex = useMemo(() => {
    if (visiblePoints.length === 0) return -1;
    const idx = visiblePoints.findIndex((p) => p.date === selectedDate);
    return idx >= 0 ? idx : visiblePoints.length - 1;
  }, [visiblePoints, selectedDate]);

  const activePoint = activeIndex >= 0 ? visiblePoints[activeIndex] : null;
  const activeDateInfo = activePoint ? formatChartDateUz(activePoint.date) : null;
  const activeRevenue = activePoint
    ? activePoint.pos_revenue + activePoint.online_revenue
    : 0;

  const availableRanges = useMemo(() => {
    const opts: Array<7 | 14> = [7, 14];
    if (data.length > 14) {
      return [...opts, 30] as Array<7 | 14 | 30>;
    }
    return opts;
  }, [data.length]);

  const handleToggleSeries = (key: ChartSeriesKey) => {
    const currentlyVisibleCount = allSeries.filter((s) => !hiddenSeries[s.key]).length;
    const isCurrentlyVisible = !hiddenSeries[key];
    if (isCurrentlyVisible && currentlyVisibleCount <= 1) return;
    setHiddenSeries((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Compute SVG & percentage coordinates for every visible series
  const computedLines = useMemo(() => {
    const count = visiblePoints.length;
    const ceiling = Math.max(1, scale.ceiling);

    return visibleSeries.map((series) => {
      const coords = series.values.map((val, idx) => {
        const xRatio = count <= 1 ? 0.5 : idx / (count - 1);
        const yRatio = Math.max(0, Math.min(1, val / ceiling));
        const xSvg = xRatio * SVG_WIDTH;
        const ySvg = SVG_HEIGHT - yRatio * SVG_HEIGHT;
        return {
          val,
          xPct: xRatio * 100,
          yPct: (1 - yRatio) * 100,
          svg: { x: xSvg, y: ySvg } as SvgPoint,
        };
      });

      const svgPts = coords.map((c) => c.svg);
      const linePath = buildMonotoneCubicPath(svgPts, 0, SVG_HEIGHT);
      const areaPath = buildMonotoneAreaPath(svgPts, SVG_HEIGHT, 0);

      let peakIdx = -1;
      let peakVal = 0;
      series.values.forEach((v, i) => {
        if (v > peakVal) {
          peakVal = v;
          peakIdx = i;
        }
      });

      return {
        series,
        coords,
        linePath,
        areaPath,
        peakIdx,
      };
    });
  }, [visiblePoints.length, visibleSeries, scale.ceiling]);

  const activeXPct =
    visiblePoints.length <= 1 || activeIndex < 0
      ? 50
      : (activeIndex / (visiblePoints.length - 1)) * 100;

  // Decide tooltip side so it never overflows left or right edge
  const tooltipOnLeft = activeXPct > 56;

  // X-axis label thinning when 30 days are displayed
  const xLabelStep = visiblePoints.length > 20 ? 3 : visiblePoints.length > 14 ? 2 : 1;

  return (
    <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-4">
      {/* Header + Range Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-on-surface dark:text-white">
            {title}
          </h3>
          <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
            {subtitle ||
              (summary.peakDay
                ? `Eng yuqori kun: ${formatChartDateUz(summary.peakDay.date).fullLabel} · ${formatSum(summary.peakDay.totalRevenue)}`
                : 'To‘lov turlari kesimidagi kunlik chiziqli grafik')}
          </p>
        </div>

        {data.length > 7 && (
          <div className="inline-flex items-center self-start p-0.5 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700">
            {availableRanges.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRange(opt)}
                className={`h-6 px-2.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  range === opt
                    ? 'bg-white dark:bg-slate-700 text-on-surface dark:text-white shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white'
                }`}
              >
                {opt} kun
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Payment-Type Legend Chips (one line per active payment type) */}
      {visiblePoints.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {allSeries.map((series) => {
            const isActive = !hiddenSeries[series.key];
            return (
              <button
                key={series.key}
                type="button"
                onClick={() => handleToggleSeries(series.key)}
                onMouseEnter={() => setHoveredSeries(series.key)}
                onMouseLeave={() => setHoveredSeries(null)}
                aria-pressed={isActive}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer border tabular-nums ${
                  isActive
                    ? series.chipClass
                    : 'bg-surface-container-low dark:bg-slate-800 border-transparent text-on-surface-variant dark:text-slate-400 opacity-55'
                }`}
              >
                {series.dashed ? (
                  <span
                    className="w-3 border-t-2 border-dashed shrink-0"
                    style={{ borderColor: series.color }}
                  />
                ) : (
                  <span
                    className="w-2.5 h-0.5 rounded-full shrink-0"
                    style={{ backgroundColor: series.color }}
                  />
                )}
                <span className="whitespace-nowrap">{series.label}</span>
                <span className="text-[10px] opacity-80 font-mono whitespace-nowrap">
                  {formatCompactSumUz(series.total, 'bar')}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {visiblePoints.length === 0 ? (
        <div className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400">
          {emptyText}
        </div>
      ) : (
        <>
          {/* Selected / Inspected Day Detailed Breakdown */}
          {activePoint && activeDateInfo && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-surface-container-low/75 dark:bg-slate-800/60 border border-surface-container dark:border-slate-800">
              <div>
                <div className="text-xs font-bold text-on-surface dark:text-white">
                  {activeDateInfo.fullLabel}
                </div>
                <div className="text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums mt-0.5">
                  Jami tushum: <strong className="text-on-surface dark:text-white">{formatSum(activeRevenue)}</strong>
                  {showExpensesSeries && activePoint.expenses > 0 && (
                    <> · Xarajat: <strong className="text-rose-600 dark:text-rose-400">{formatSum(activePoint.expenses)}</strong></>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs tabular-nums">
                {visibleSeries.map((series) => {
                  const val = series.values[activeIndex] ?? 0;
                  return (
                    <div key={series.key}>
                      <div className="text-[10px] font-medium text-on-surface-variant dark:text-slate-400 flex items-center gap-1">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: series.color }}
                        />
                        <span>{series.shortLabel}</span>
                      </div>
                      <div className={`font-bold ${series.textClass}`}>
                        {formatSum(val)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Line Chart Canvas */}
          <div className="flex items-start gap-2 pt-1">
            {/* Left Y-Axis Price Scale */}
            <div
              className="w-14 sm:w-16 shrink-0 mt-5 h-52 sm:h-56 flex flex-col justify-between text-right pr-1.5 select-none"
              aria-hidden="true"
            >
              {scale.ticks.map((tick) => (
                <span
                  key={tick}
                  className="-translate-y-1.5 text-[10px] sm:text-[11px] leading-none font-medium font-mono text-outline dark:text-slate-400 tabular-nums"
                >
                  {formatCompactSumUz(tick, 'axis')}
                </span>
              ))}
            </div>

            {/* Plot + X-Axis */}
            <div className="flex-1 min-w-0">
              <div
                className="relative pt-5 pb-1"
                onMouseLeave={() => setShowFloatingTooltip(false)}
              >
                {/* Plot Area */}
                <div className="relative h-52 sm:h-56">
                  {/* Horizontal Dashed Reference Lines */}
                  <div
                    className="absolute inset-0 flex flex-col justify-between pointer-events-none"
                    aria-hidden="true"
                  >
                    {scale.ticks.map((tick, idx) => (
                      <div
                        key={tick}
                        className={`w-full ${
                          idx === scale.ticks.length - 1
                            ? 'border-b border-slate-300/90 dark:border-slate-700'
                            : 'border-b border-dashed border-slate-200/90 dark:border-slate-800'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Active Day Vertical Crosshair */}
                  {activeIndex >= 0 && (
                    <div
                      className="absolute top-0 bottom-0 w-px border-l border-dashed border-slate-400/70 dark:border-slate-500/70 pointer-events-none transition-all duration-150"
                      style={{ left: `${activeXPct}%` }}
                      aria-hidden="true"
                    />
                  )}

                  {/* SVG Lines + Area Fills */}
                  <svg
                    key={animationEpoch}
                    viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
                    aria-hidden="true"
                  >
                    <defs>
                      {computedLines.map(({ series }) => (
                        <linearGradient
                          key={series.key}
                          id={`area-${uid}-${series.key}`}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor={series.color} stopOpacity="0.20" />
                          <stop offset="85%" stopColor={series.color} stopOpacity="0.02" />
                          <stop offset="100%" stopColor={series.color} stopOpacity="0" />
                        </linearGradient>
                      ))}
                    </defs>

                    {/* Soft translucent area fills */}
                    {computedLines.map(({ series, areaPath }, sIdx) => {
                      const isDimmed =
                        hoveredSeries !== null && hoveredSeries !== series.key;
                      return (
                        <path
                          key={`area-${series.key}`}
                          d={areaPath}
                          fill={`url(#area-${uid}-${series.key})`}
                          className="chart-area-fade transition-opacity duration-150"
                          style={{
                            opacity: isDimmed ? 0.12 : 0.85,
                            animationDelay: `${sIdx * 80}ms`,
                          }}
                        />
                      );
                    })}

                    {/* Monotone Spline Strokes */}
                    {computedLines.map(({ series, linePath }, sIdx) => {
                      const isDimmed =
                        hoveredSeries !== null && hoveredSeries !== series.key;
                      const isEmphasized = hoveredSeries === series.key;
                      return (
                        <path
                          key={`line-${series.key}`}
                          d={linePath}
                          pathLength={1}
                          fill="none"
                          stroke={series.color}
                          strokeWidth={isEmphasized ? 3.2 : 2.4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray={series.dashed ? '6 5' : undefined}
                          vectorEffect="non-scaling-stroke"
                          className={
                            series.dashed
                              ? 'chart-area-fade transition-opacity duration-150'
                              : 'chart-line-draw transition-opacity duration-150'
                          }
                          style={{
                            opacity: isDimmed ? 0.2 : 1,
                            animationDelay: `${sIdx * 90}ms`,
                          }}
                        />
                      );
                    })}
                  </svg>

                  {/* Crisp HTML Point Markers + Peak Price Callouts (never stretched!) */}
                  <div className="absolute inset-0 pointer-events-none">
                    {computedLines.map(({ series, coords, peakIdx }, sIdx) => {
                      const isDimmed =
                        hoveredSeries !== null && hoveredSeries !== series.key;
                      return coords.map((pt, pIdx) => {
                        const isSelectedPoint = pIdx === activeIndex;
                        const isPeakPoint = pIdx === peakIdx && pt.val > 0;
                        const shouldShowDot =
                          pt.val > 0 || isSelectedPoint || visiblePoints.length <= 14;
                        if (!shouldShowDot) return null;

                        return (
                          <React.Fragment key={`${series.key}-${pIdx}`}>
                            <span
                              className="chart-dot-pop absolute rounded-full transition-all duration-150"
                              style={{
                                left: `${pt.xPct}%`,
                                top: `${pt.yPct}%`,
                                width: isSelectedPoint ? '11px' : '7px',
                                height: isSelectedPoint ? '11px' : '7px',
                                backgroundColor: series.color,
                                border: '2px solid var(--color-surface-container-lowest, #ffffff)',
                                boxShadow: isSelectedPoint
                                  ? `0 0 0 4px ${series.color}28`
                                  : 'none',
                                opacity: isDimmed ? 0.2 : 1,
                                animationDelay: `${Math.min(sIdx * 80 + pIdx * 22, 650)}ms`,
                              }}
                            />

                            {/* Show compact peak label when hovered series or single/peak point */}
                            {isPeakPoint &&
                              !isDimmed &&
                              (hoveredSeries === series.key ||
                                (visibleSeries.length <= 3 && !isSelectedPoint)) && (
                                <span
                                  className="chart-label-fade absolute -translate-x-1/2 -translate-y-5 px-1.5 py-0.5 rounded bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700 text-[9.5px] font-mono font-bold tabular-nums whitespace-nowrap shadow-2xs"
                                  style={{
                                    left: `${pt.xPct}%`,
                                    top: `${pt.yPct}%`,
                                    color: series.color,
                                    animationDelay: `${Math.min(sIdx * 80 + 380, 720)}ms`,
                                  }}
                                >
                                  {formatCompactSumUz(pt.val, 'bar')}
                                </span>
                              )}
                          </React.Fragment>
                        );
                      });
                    })}
                  </div>

                  {/* Interactive Hit Columns across entire plot height */}
                  <div className="absolute inset-0 z-20 flex items-stretch">
                    {visiblePoints.map((d, idx) => {
                      const { fullLabel } = formatChartDateUz(d.date);
                      const dayTotal = d.pos_revenue + d.online_revenue;
                      return (
                        <button
                          key={d.date}
                          type="button"
                          onMouseEnter={() => {
                            setSelectedDate(d.date);
                            setShowFloatingTooltip(true);
                          }}
                          onFocus={() => {
                            setSelectedDate(d.date);
                            setShowFloatingTooltip(true);
                          }}
                          onClick={() => {
                            setSelectedDate(d.date);
                            setShowFloatingTooltip((prev) =>
                              selectedDate === d.date ? !prev : true
                            );
                          }}
                          aria-label={`${fullLabel}: tushum ${formatSum(dayTotal)}${
                            showExpensesSeries ? `, xarajat ${formatSum(d.expenses)}` : ''
                          }`}
                          className="flex-1 h-full cursor-pointer focus:outline-none focus-visible:bg-primary/5"
                        />
                      );
                    })}
                  </div>

                  {/* Floating Multi-Line Price Tooltip */}
                  {showFloatingTooltip && activePoint && activeDateInfo && (
                    <div
                      className="hidden sm:block pointer-events-none absolute top-1 z-30 w-56 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white p-3 shadow-lg border border-white/10 backdrop-blur-xs transition-all duration-150"
                      style={
                        tooltipOnLeft
                          ? { right: `calc(${100 - activeXPct}% + 12px)` }
                          : { left: `calc(${activeXPct}% + 12px)` }
                      }
                    >
                      <div className="text-[11px] font-bold text-slate-200 border-b border-white/10 pb-1.5 mb-2">
                        {activeDateInfo.fullLabel}
                      </div>
                      <div className="space-y-1 text-[11px] tabular-nums">
                        {visibleSeries.map((series) => {
                          const val = series.values[activeIndex] ?? 0;
                          return (
                            <div
                              key={series.key}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="inline-flex items-center gap-1.5 text-slate-300 truncate">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: series.color }}
                                />
                                {series.shortLabel}
                              </span>
                              <span className="font-mono font-bold text-white whitespace-nowrap">
                                {formatSum(val)}
                              </span>
                            </div>
                          );
                        })}
                        <div className="pt-1.5 mt-1.5 border-t border-white/10 flex items-center justify-between gap-2 font-bold">
                          <span className="text-emerald-300">Jami tushum</span>
                          <span className="font-mono text-emerald-300 whitespace-nowrap">
                            {formatSum(activeRevenue)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* X-Axis Dates */}
                <div className="flex items-center justify-between pt-2">
                  {visiblePoints.map((d, idx) => {
                    const isSelected = idx === activeIndex;
                    const showLabel =
                      isSelected ||
                      idx === 0 ||
                      idx === visiblePoints.length - 1 ||
                      idx % xLabelStep === 0;
                    const { shortLabel } = formatChartDateUz(d.date);
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => setSelectedDate(d.date)}
                        className={`flex-1 text-center text-[10px] tabular-nums py-0.5 rounded transition-colors cursor-pointer ${
                          isSelected
                            ? 'font-bold text-primary dark:text-emerald-400 bg-primary/8 dark:bg-emerald-500/15'
                            : showLabel
                              ? 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white'
                              : 'text-transparent select-none'
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Quiet Summary Footer */}
          <div className="pt-2 border-t border-surface-container/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Jami ({visiblePoints.length} kun):{' '}
                <strong className="text-on-surface dark:text-white">
                  {formatSum(summary.totalRevenue)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Faol kun o‘rtachasi:{' '}
                <strong className="text-on-surface dark:text-white">
                  {formatSum(summary.averageRevenue)}
                </strong>
              </span>
              {showExpensesSeries && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Xarajatlar:{' '}
                    <strong className="text-rose-600 dark:text-rose-400">
                      {formatSum(summary.totalExpenses)}
                    </strong>
                  </span>
                </>
              )}
            </div>
            <span className="text-[10.5px] text-outline dark:text-slate-500">
              Birlik: {currency} · {visibleSeries.length} ta chiziq
            </span>
          </div>
        </>
      )}
    </div>
  );
};
