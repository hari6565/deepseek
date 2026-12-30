'use client'

import { useGlobal } from '@/context/GlobalContext';
import { Tooltip } from '@/components/Tooltip';
import { HeaderPosition, TooltipProps as TooltipPropsType } from "@/types/global";
import {
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as TooltipDisplay,
  XAxis,
  YAxis
} from 'recharts';
import { CommonHeaderAndTooltip } from './CommonHeaderAndTooltip';
import i18n from '@/app/components/i18n';

type ContentAlign = "left" | "center" | "right";

export type BarChartType = "category" | "transaction-volume";

export interface BarChartData {
  name: string;
  [key: string]: string | number;
}

/**
 * One stacked series. `color`/`darkColor` are optional: when the caller passes the
 * `colors` prop it wins, exactly as it does in category mode.
 */
export interface BarChartSeries {
  key: string;
  /** Legend/tooltip text. Falls back to `key` (run through i18n) when omitted. */
  label?: string;
  color?: string;
  /** Optional dark-mode step. Falls back to `color` when omitted. */
  darkColor?: string;
}

/**
 * Fill used when the caller has not supplied a colour for a series - either the
 * `colors` prop is shorter than the number of series, or it was not passed at all.
 * Deliberately black: a missing colour should look like a configuration mistake,
 * not like a real category.
 */
const FALLBACK_SERIES_COLOR = "#000000";

export interface BarChartProps {
  data: BarChartData[];
  title?: string;
  showCurrencySign?: string;
  fillContainer?: boolean;
  contentAlign?: ContentAlign;
  needTooltip?: boolean;
  tooltipProps?: TooltipPropsType;
  headerText?: string;
  headerPosition?: HeaderPosition;
  className?: string;
  colors?: string[];
  numberKey?: string | string[];
  /** "category" keeps the original grouped behaviour. "transaction-volume" draws the stacked daily chart. */
  chartType?: BarChartType;
  /** Stack order (bottom -> top), legend labels and colours. transaction-volume only. */
  series?: BarChartSeries[];
  /** Unit appended to tooltip values, e.g. "1 txn". transaction-volume only. */
  valueSuffix?: string;
  /** X tick density. 2 = label every 3rd day (matches the reference design). */
  xAxisInterval?: number | "preserveStart" | "preserveEnd" | "preserveStartEnd";
  /** Fixed Y ceiling. Omit to let the axis scale to the data. */
  yAxisMax?: number;
  onClick?: (data: any, index: number, event: React.MouseEvent) => void;
}

const MONTH_KEYS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-10-24" -> "24 Oct". Parsed by hand so the label never shifts a day across timezones. */
const formatDayMonth = (value: string, keyset: any): string => {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (iso) {
    const monthIndex = parseInt(iso[2], 10) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${iso[3]} ${keyset(MONTH_KEYS[monthIndex])}`;
    }
  }
  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${day} ${keyset(MONTH_KEYS[parsed.getMonth()])}`;
  }
  return raw;
};

const roundedTopPath = (x: number, y: number, w: number, h: number, r: number): string => {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return [
    `M${x},${y + h}`,
    `L${x},${y + rr}`,
    `Q${x},${y} ${x + rr},${y}`,
    `L${x + w - rr},${y}`,
    `Q${x + w},${y} ${x + w},${y + rr}`,
    `L${x + w},${y + h}`,
    'Z'
  ].join(' ');
};

/**
 * Stacked segment: rounds only the topmost non-zero segment of each day and leaves a
 * 2px surface gap between segments, so neighbouring statuses stay separable without
 * depending on hue alone.
 */
const makeStackedSegment = (seriesKeys: string[], ownKey: string, gap: number, radius: number) =>
  (props: any) => {
    const { x, y, width, height, fill, payload } = props;
    // ownKey is closed over rather than read from props: Recharts filters non-SVG
    // props before handing them to a custom shape, so `dataKey` is not reliable here.
    const dataKey = ownKey;
    const value = Number(payload?.[dataKey] ?? 0);
    if (!value || !height || height <= 0 || !width || width <= 0) return <g />;

    const nonZero = seriesKeys.filter(key => Number(payload?.[key] ?? 0) > 0);
    const isBottom = nonZero[0] === dataKey;
    const isTop = nonZero[nonZero.length - 1] === dataKey;

    // Shrink from the bottom so the gap falls between this segment and the one below it.
    const drawnHeight = isBottom ? height : Math.max(height - gap, 1);

    if (isTop) {
      return <path d={roundedTopPath(x, y, width, drawnHeight, radius)} fill={fill} />;
    }
    return <rect x={x} y={y} width={width} height={drawnHeight} fill={fill} />;
  };

export const BarChart: React.FC<BarChartProps> = ({
  data,
  title = "",
  showCurrencySign = "",
  className = "",
  fillContainer = true,
  contentAlign = "left",
  needTooltip = false,
  tooltipProps,
  headerText = "",
  headerPosition = "top",
  colors = [],
  numberKey,
  chartType = "category",
  series,
  valueSuffix = "txn",
  xAxisInterval,
  yAxisMax,
  onClick
}) => {
  const { theme } = useGlobal();
  const keyset: any = i18n.keyset("language");

  const getFillClasses = () => {
    if (!fillContainer) return "";
    return "w-full h-full";
  };

  const getContentAlignClasses = () => {
    switch (contentAlign) {
      case "left":
        return "justify-start items-start";
      case "right":
        return "justify-end items-end";
      case "center":
      default:
        return "justify-center items-center";
    }
  };

  const isDark = theme === "dark" || theme === "dark-hc";
  const isTransactionVolume = chartType === "transaction-volume";

  // Remove process_id if exists and parse data
  const expenseData = data.map(({ process_id, ...rest }: any) => rest);

  // ---------------------------------------------------------------- transaction-volume
  // The stack is described by the data, not by a hardcoded list. Keys are collected
  // across every row (not just the first) so a series missing from row 0 still gets a
  // slot, and first-seen order becomes the stack order, bottom -> top.
  // Override explicitly with `series` (keys + labels) or narrow with `numberKey`.
  const derivedKeys: string[] = (() => {
    if (numberKey !== undefined) {
      return (Array.isArray(numberKey) ? numberKey : [numberKey]).filter(key => key !== 'name');
    }
    const seen: string[] = [];
    expenseData.forEach((row: any) => {
      Object.keys(row || {}).forEach(key => {
        if (key !== 'name' && !seen.includes(key)) seen.push(key);
      });
    });
    return seen;
  })();

  const seriesList: BarChartSeries[] =
    series && series.length > 0
      ? series
      : derivedKeys.map(key => ({ key, label: key }));
  const seriesKeys = seriesList.map(s => s.key);

  const txnData = expenseData.map((item: any) => {
    const row: BarChartData = { name: String(item?.name ?? '') };
    seriesList.forEach(s => {
      const raw = item?.[s.key];
      const cleaned = raw === null || raw === undefined || raw === '' ? '0' : String(raw).replace(/,/g, "");
      const parsed = parseFloat(cleaned);
      row[s.key] = Number.isFinite(parsed) ? parsed : 0;
    });
    return row;
  });

  /**
   * Colour resolution, highest priority first:
   *   1. `colors[index]` - positional, NOT cycled: running out falls through
   *   2. `series[i].color` / `.darkColor` - when the caller describes series inline
   *   3. black, so an unconfigured series is visibly wrong rather than silently
   *      borrowing another series' colour
   */
  const colorFor = (s: BarChartSeries, index: number): string => {
    const fromProp = colors?.[index];
    if (fromProp) return fromProp;
    if (isDark && s.darkColor) return s.darkColor;
    if (s.color) return s.color;
    return FALLBACK_SERIES_COLOR;
  };

  const TransactionTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || payload.length === 0) return null;
    const rows = payload
      .filter((entry: any) => Number(entry?.value) > 0)
      .map((entry: any) => ({
        label: keyset(
          seriesList.find(s => s.key === entry.dataKey)?.label ?? entry.dataKey
        ),
        value: Number(entry.value)
      }));
    if (rows.length === 0) return null;

    const day = formatDayMonth(label, keyset);
    const surface = isDark ? '#1f2937' : '#111827';

    return (
      <div
        style={{
          backgroundColor: surface,
          color: '#f9fafb',
          borderRadius: '6px',
          padding: '6px 10px',
          fontSize: '12px',
          lineHeight: 1.5,
          boxShadow: '0 2px 6px rgba(0,0,0,0.25)'
        }}
      >
        {rows.length === 1 ? (
          <span>{`${day} · ${rows[0].label}: ${rows[0].value} ${valueSuffix}`}</span>
        ) : (
          <>
            <div style={{ fontWeight: 600, marginBottom: '2px' }}>{day}</div>
            {rows.map((row: any) => (
              <div key={row.label}>{`${row.label}: ${row.value} ${valueSuffix}`}</div>
            ))}
          </>
        )}
      </div>
    );
  };

  const transactionChart = (
    <div className={`w-full h-full ${className}`}>
      {title && <h3 className='font-semibold'>{title}</h3>}
      {txnData.length > 0 ? (
        <ResponsiveContainer width='100%' height={title ? '90%' : '100%'}>
          <RechartsBarChart data={txnData} barCategoryGap="18%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid
              vertical={false}
              stroke={isDark ? '#374151' : '#e5e7eb'}
            />
            <XAxis
              dataKey="name"
              className="text-xs"
              tickFormatter={(value) => formatDayMonth(value, keyset)}
              interval={xAxisInterval ?? "preserveStartEnd"}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              className="text-xs"
              allowDecimals={false}
              domain={yAxisMax !== undefined ? [0, yAxisMax] : [0, 'auto']}
              tickLine={false}
              axisLine={false}
              width={36}
            />
            <TooltipDisplay
              cursor={{ fill: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,24,39,0.05)' }}
              content={<TransactionTooltip />}
              wrapperStyle={{ outline: 'none' }}
            />
            <Legend
              verticalAlign="bottom"
              align="left"
              iconType="square"
              iconSize={10}
              wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
            />
            {seriesList.map((s, seriesIndex) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={keyset(s.label ?? s.key)}
                stackId="transaction-volume"
                fill={colorFor(s, seriesIndex)}
                maxBarSize={18}
                isAnimationActive={false}
                shape={makeStackedSegment(seriesKeys, s.key, 2, 4)}
                cursor={onClick ? "pointer" : "default"}
                onClick={onClick ? (barData: any, idx: number, e: React.MouseEvent) => {
                  // seriesKey is added alongside the existing payload, so callers that only
                  // read barData.payload.name keep working unchanged.
                  onClick({ ...barData, seriesKey: s.key }, idx, e);
                } : undefined}
              />
            ))}
          </RechartsBarChart>
        </ResponsiveContainer>
      ) : (
        <p className='text-center text-gray-500'>No data available</p>
      )}
    </div>
  );

  // ---------------------------------------------------------------- category (original)
  const parsedExpenseData: BarChartData[] = expenseData.map(item => {
    const parsedItem: BarChartData = { name: String(item.name) };
    Object.keys(item).forEach(key => {
      if (key !== 'name') {
        item[key] = item[key] === null ? '0' : item[key];
        const cleanedValue = String(item[key]).replace(/,/g, "");
        parsedItem[key] = parseFloat(cleanedValue as string);
      }
    });
    return parsedItem;
  });

  const totalExpenses = parsedExpenseData.reduce((acc, item) => {
    const { name, ...rest } = item;
    const sum = Object.values(rest as Record<string, number>).reduce(
      (sum, value) => sum + value,
      0
    );
    return acc + sum;
  }, 0);
  // numberKey accepts a single key or a list of keys; when omitted every value key is drawn
  const availableKeys = Object.keys(parsedExpenseData[0] || {}).filter(key => key !== 'name');
  const requestedKeys =
    numberKey === undefined ? availableKeys : Array.isArray(numberKey) ? numberKey : [numberKey];
  const chartKeys = requestedKeys.filter(key => key !== 'name' && availableKeys.includes(key));

  const categoryChart = (
    <div className={`w-full h-full ${className}`}>
      {title && <h3 className='font-semibold'>{title}</h3>}
      {parsedExpenseData.length > 0 ? (
        <ResponsiveContainer width='100%' height={title ? '90%' : '100%'}>
          <RechartsBarChart data={parsedExpenseData}>
            <CartesianGrid strokeDasharray='3 3' />
            <XAxis
              dataKey="name"
              className="text-xs"
              tickFormatter={(value) => {
                const maxLength = 6;
                const values=`${keyset(value)}`
                return values && values.length > maxLength
                  ? `${values.substring(0, maxLength)}...`
                  : values;
              }}
              interval={0}
            />
            <YAxis
              className="text-xs"
              tickFormatter={(value) => {
                const maxLength = 6;
                const values=`${keyset(value)}`
                return values && values.length > maxLength
                  ? `${values.substring(0, maxLength)}...`
                  : `${values}`;
              }}
            />
           <TooltipDisplay
              labelFormatter={(label) => keyset(label)}
              formatter={(value, name) => [`${showCurrencySign}${value}`, `${keyset(name)}`]}
              contentStyle={{
                backgroundColor: isDark ? '#1f2937' : '#ffffff',
                border: '1px solid',
                borderColor: isDark ? '#374151' : '#d1d5db',
                borderRadius: '6px',
                padding: '8px 12px',
                fontSize: '12px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}
              wrapperStyle={{
                outline: 'none'
              }}
              labelStyle={{
                color: isDark ? '#e5e7eb' : '#374151',
                fontWeight: '600',
                fontSize: '12px',
                marginBottom: '4px'
              }}
              itemStyle={{
                color: isDark ? '#d1d5db' : '#6b7280',
                fontSize: '11px',
                padding: '2px 0'
              }}
            />
            <Legend />
            {chartKeys.map((key, index) => (
                <Bar
                  key={key}
                  dataKey={key}
                  name={keyset(key)}
                  fill={colors[index % colors.length]}
                  cursor={onClick ? "pointer" : "default"}
                  onClick={onClick ? (barData: any, idx: number, e: React.MouseEvent) => {
                    onClick(barData, idx, e);
                  } : undefined}
                />
              ))}
          </RechartsBarChart>
        </ResponsiveContainer>
      ) : (
        <p className='text-center text-gray-500'>No data available</p>
      )}
    </div>
  );

  const chartElement = isTransactionVolume ? transactionChart : categoryChart;

   return (
        <CommonHeaderAndTooltip
          needTooltip={needTooltip}
          tooltipProps={tooltipProps}
          headerText={headerText}
          headerPosition={headerPosition}
          fillContainer={fillContainer}
        >
          {chartElement}
        </CommonHeaderAndTooltip>
      )

}
