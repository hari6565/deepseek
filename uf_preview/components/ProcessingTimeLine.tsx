'use client'

import React, { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import i18n from '@/app/components/i18n'
import { Text } from './Text'
import { Icon } from './Icon'
import { useGlobal } from '@/context/GlobalContext'
import {
  HeaderPosition,
  TooltipProps as TooltipPropsType
} from '@/types/global'
import { CommonHeaderAndTooltip } from './CommonHeaderAndTooltip'

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

/** A stage exactly as received from the API. Any shape; nothing is assumed
 *  beyond the six fields named in `fieldMap`. */
export type StageRecord = Record<string, unknown>

/** Property name or dot path into a record (e.g. "api.request.body"). */
export type FieldPath = string

/** Where the six main-section fields live in a record. Same idea as TimeLine's
 *  `title` / `status` / `date` props, which name the keys to read. */
export interface StageFieldMap {
  code: FieldPath
  name: FieldPath
  status: FieldPath
  summary: FieldPath
  processedAt: FieldPath
  txnId: FieldPath
}

/** Visual definition of a status. Same shape as TimeLine's `statusMap`, plus
 *  an optional display label and a `muted` flag for stages never reached. */
export interface ProcessingStatusStyle {
  /** react-icons name (e.g. "MdCheck"). No icon renders a hollow dot, as in TimeLine. */
  icon?: string | null
  color: string
  label?: string
  muted?: boolean
  /** Heading for this status's remaining-fields section, so a failed stage can
   *  title it "Internal Processing Details" while a successful one says
   *  "Other Details". Wins over the `remainingSectionLabel` prop. */
  remainingSectionLabel?: RecordLabel
}

export type ProcessingStatusMap = Record<string, ProcessingStatusStyle>

/** Text that may depend on the record, e.g. `(r) => \`API · ${r.service}\``. */
export type RecordLabel = string | ((record: StageRecord) => string)

/** Picks properties for a section: explicit paths, or a test on each
 *  top-level property. */
export type FieldSelector =
  | FieldPath[]
  | ((key: string, value: unknown, record: StageRecord) => boolean)

/** Shows the selected properties as label / value rows. Object and array
 *  values render as formatted JSON blocks. */
export interface FieldsSectionConfig {
  id: string
  type: 'fields'
  label: RecordLabel
  fields: FieldSelector
  /** Spread a selected plain object's own properties into rows instead of
   *  showing it as one JSON block. */
  flatten?: boolean
}

/** Shows an API exchange: summary rows plus request / response payloads side
 *  by side. Every entry is a path into the record; all are optional. */
export interface ApiSectionConfig {
  id: string
  type: 'api'
  label: RecordLabel
  fields: {
    service?: FieldPath
    method?: FieldPath
    url?: FieldPath
    httpStatus?: FieldPath
    processedAt?: FieldPath
    request?: FieldPath
    response?: FieldPath
  }
  /** More properties to show as rows under the API summary. */
  extraFields?: FieldPath[]
}

export type DetailSectionConfig = FieldsSectionConfig | ApiSectionConfig

interface ProcessingTimeLineProps {
  stages: StageRecord[]
  /** Overrides for the main-section keys. Defaults: stage_code, stage_name,
   *  stage_status, summary, processed_at, txn_id. */
  fieldMap?: Partial<StageFieldMap>
  /** Expandable sections, in display order. Each claims the properties it shows. */
  detailSections?: DetailSectionConfig[]
  /** Show properties no section claimed in a final section. */
  showRemainingFields?: boolean
  /** Fallback heading for that section, used only for statuses whose `statusMap`
   *  entry has no `remainingSectionLabel` of its own. */
  remainingSectionLabel?: RecordLabel
  /** Toggle text when a stage has more than one section. With one section,
   *  that section's label is used. */
  detailsLabel?: RecordLabel
  /** Never shown anywhere (e.g. internal ids). */
  hiddenFields?: FieldPath[]
  /** Display labels per path. Unlisted keys are humanised ("payer_wallet_id" → "Payer wallet id"). */
  fieldLabels?: Record<string, string>
  /** Stable key per stage for expand state. Default: the stage code value
   *  (suffixed with the index if it repeats). */
  getStageKey?: (record: StageRecord, index: number) => string
  /** Fired when a stage row is clicked. Same signature as TimeLine's `onStepClick`:
   *  the stage record exactly as received, and its index among the rendered stages
   *  (the same index passed to `getStageKey`). Expanding the details does not fire it. */
  onStepClick?: (step: StageRecord, index: number) => void
  /** Called when the list is scrolled near its bottom, and when the loaded stages do
   *  not fill the scroll area. Same contract as TimeLine's `onLoadMore`. Without it
   *  the two props below only control the loading row. */
  onLoadMore?: () => void
  /** Shows a spinner row at the end of the list while the next page is in flight. */
  isLoadingMore?: boolean
  /** `false` once every stage has been loaded; stops further `onLoadMore` calls. */
  hasMore?: boolean
  /** Merged over the defaults (success, failed, pending, in progress, skipped). */
  statusMap?: ProcessingStatusMap
  title?: string
  subtitle?: string
  /** dayjs format for timestamps. */
  timeFormat?: string
  /** `true` expands every stage on mount, or pass stage keys to expand. */
  defaultExpanded?: boolean | string[]
  showExpandAllControl?: boolean
  /** "+31 ms since previous", derived from consecutive processed_at values. */
  showDurationSincePrevious?: boolean
  needTooltip?: boolean
  tooltipProps?: TooltipPropsType
  headerText?: string
  headerPosition?: HeaderPosition
  className?: string
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const DEFAULT_FIELD_MAP: StageFieldMap = {
  code: 'stage_code',
  name: 'stage_name',
  status: 'stage_status',
  summary: 'summary',
  processedAt: 'processedAt',
  txnId: 'txn_id'
}

const DEFAULT_STATUS_MAP: ProcessingStatusMap = {
  success: { icon: 'MdCheck', color: '#16a34a', label: 'Success' },
  completed: { icon: 'MdCheck', color: '#16a34a', label: 'Completed' },
  failed: { icon: 'MdClose', color: '#dc2626', label: 'Failed' },
  error: { icon: 'MdClose', color: '#dc2626', label: 'Error' },
  pending: { icon: 'MdAccessTime', color: '#d97706', label: 'Pending' },
  inprogress: { icon: 'MdAutorenew', color: '#2563eb', label: 'In progress' },
  running: { icon: 'MdAutorenew', color: '#2563eb', label: 'Running' },
  skipped: { icon: null, color: '#9ca3af', label: 'Skipped', muted: true }
}

const FALLBACK_STATUS: ProcessingStatusStyle = { icon: null, color: '#d1d5db' }
const EMPTY_STAGES: StageRecord[] = []
const EMPTY_SECTIONS: DetailSectionConfig[] = []
const EMPTY_LIST: FieldPath[] = []
const EMPTY_LABELS: Record<string, string> = {}
const MISSING = '—'

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date)

/** Reads a property or dot path; a literal key containing dots wins. */
const getPath = (record: unknown, path: FieldPath): unknown => {
  if (!isPlainObject(record) || !path) return undefined
  if (path in record) return record[path]
  return path.split('.').reduce<unknown>(
    (acc, part) => (isPlainObject(acc) ? acc[part] : undefined),
    record
  )
}

const isEmpty = (v: unknown) =>
  v === undefined ||
  v === null ||
  (typeof v === 'string' && v.trim() === '') ||
  (Array.isArray(v) && v.length === 0) ||
  (isPlainObject(v) && Object.keys(v).length === 0)

const isComplex = (v: unknown) => Array.isArray(v) || isPlainObject(v)

/** Top-level key a path belongs to, used to tell which properties are taken. */
const rootKey = (path: FieldPath, record: StageRecord) =>
  path in record ? path : path.split('.')[0]

const humanize = (path: string) => {
  const last = path.split('.').pop() || path
  const words = last
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const resolveLabel = (label: RecordLabel | undefined, record: StageRecord) => {
  if (typeof label === 'function') {
    try {
      return label(record)
    } catch {
      return ''
    }
  }
  return label || ''
}

const normalizeStatus = (status: string) =>
  status.toLowerCase().replace(/[\s_-]+/g, '')

const resolveStatus = (
  status: string,
  map: ProcessingStatusMap
): ProcessingStatusStyle & { label: string } => {
  const style = map[status] || map[normalizeStatus(status)] || FALLBACK_STATUS
  return { ...style, label: style.label || status || MISSING }
}

const toText = (v: unknown): string => {
  if (isEmpty(v)) return ''
  if (v instanceof Date) return v.toISOString()
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

const toTime = (v: unknown): number | null => {
  if (!(typeof v === 'string' || typeof v === 'number' || v instanceof Date)) return null
  if (v === '') return null
  const t = dayjs(v)
  return t.isValid() ? t.valueOf() : null
}

const formatTimestamp = (v: unknown, fmt: string) => {
  const t = toTime(v)
  return t == null ? toText(v) : dayjs(t).format(fmt)
}

const formatDuration = (ms: number): string => {
  if (ms < 1000) return `+${Math.round(ms)} ms`
  if (ms < 60000) return `+${(ms / 1000).toFixed(2)} s`
  return `+${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`
}

/** Pretty prints objects and JSON strings; returns null for empty payloads. */
const formatPayload = (value: unknown): string | null => {
  if (isEmpty(value)) return null
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2)
    } catch {
      return value
    }
  }
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

const tint = (color: string, pct: number) =>
  `color-mix(in srgb, ${color} ${pct}%, transparent)`

const httpStatusColor = (status: unknown) => {
  const n = Number(status)
  if (!n) return '#6b7280'
  if (n < 300) return '#16a34a'
  if (n < 500) return '#d97706'
  return '#dc2626'
}

/* --------------------------- Section resolution --------------------------- */

interface DetailRow {
  path: string
  label: string
  value: unknown
  /** Rendered as an HTTP status badge. */
  badge?: boolean
}

type ResolvedSection =
  | { id: string; kind: 'fields'; label: string; rows: DetailRow[] }
  | {
      id: string
      kind: 'api'
      label: string
      rows: DetailRow[]
      showPayloads: boolean
      request: unknown
      response: unknown
    }

interface ResolveContext {
  labelFor: (path: string) => string
  timeFormat: string
  keyset: (key: string) => string
}

/** Turns the section config into the rows each stage actually has, and puts
 *  every property no section claimed into the remaining section. */
const resolveSections = (
  record: StageRecord,
  sections: DetailSectionConfig[],
  reserved: Set<string>,
  showRemaining: boolean,
  remainingLabel: RecordLabel | undefined,
  ctx: ResolveContext
): ResolvedSection[] => {
  const used = new Set(reserved)
  const claim = (path: FieldPath) => used.add(rootKey(path, record))
  const out: ResolvedSection[] = []

  for (const section of sections) {
    const label = resolveLabel(section.label, record)

    if (section.type === 'api') {
      const f = section.fields
      const read = (p?: FieldPath) => (p ? getPath(record, p) : undefined)
      Object.values(f).forEach((p) => p && claim(p))
      section.extraFields?.forEach(claim)

      const rows: DetailRow[] = []
      const service = read(f.service)
      if (!isEmpty(service))
        rows.push({ path: f.service!, label: ctx.keyset('Service'), value: service })
      const request = [toText(read(f.method)).toUpperCase(), toText(read(f.url))]
        .filter(Boolean)
        .join(' ')
      if (request)
        rows.push({ path: f.url || f.method!, label: ctx.keyset('Request'), value: request })
      const status = read(f.httpStatus)
      if (!isEmpty(status))
        rows.push({ path: f.httpStatus!, label: ctx.keyset('HTTP status'), value: status, badge: true })
      const at = read(f.processedAt)
      if (!isEmpty(at))
        rows.push({
          path: f.processedAt!,
          label: ctx.keyset('Processed at'),
          value: formatTimestamp(at, ctx.timeFormat)
        })
      section.extraFields?.forEach((p) => {
        const v = getPath(record, p)
        if (!isEmpty(v)) rows.push({ path: p, label: ctx.labelFor(p), value: v })
      })

      const reqVal = read(f.request)
      const resVal = read(f.response)
      // Show both panels as soon as the record carries either key, so a
      // missing response reads as "No response payload" rather than vanishing.
      const showPayloads = reqVal !== undefined || resVal !== undefined
      if (rows.length || showPayloads)
        out.push({ id: section.id, kind: 'api', label, rows, showPayloads, request: reqVal, response: resVal })
      continue
    }

    const paths: FieldPath[] = Array.isArray(section.fields)
      ? section.fields
      : Object.keys(record).filter(
          (k) =>
            !used.has(k) &&
            (section.fields as Exclude<FieldSelector, FieldPath[]>)(k, record[k], record)
        )
    const rows: DetailRow[] = []
    paths.forEach((p) => {
      claim(p)
      const v = getPath(record, p)
      if (isEmpty(v)) return
      if (section.flatten && isPlainObject(v)) {
        Object.keys(v).forEach((k) => {
          if (!isEmpty(v[k]))
            rows.push({ path: `${p}.${k}`, label: ctx.labelFor(`${p}.${k}`), value: v[k] })
        })
      } else {
        rows.push({ path: p, label: ctx.labelFor(p), value: v })
      }
    })
    if (rows.length) out.push({ id: section.id, kind: 'fields', label, rows })
  }

  if (showRemaining) {
    const rows: DetailRow[] = Object.keys(record)
      .filter((k) => !used.has(k) && !isEmpty(record[k]))
      .map((k) => ({ path: k, label: ctx.labelFor(k), value: record[k] }))
    if (rows.length)
      out.push({
        id: '__remaining',
        kind: 'fields',
        label: resolveLabel(remainingLabel, record) || ctx.keyset('Additional details'),
        rows
      })
  }

  return out
}

/* -------------------------------------------------------------------------- */
/*                              Sub components                                */
/* -------------------------------------------------------------------------- */

const PayloadBlock = ({
  label,
  value,
  emptyText,
  isDark
}: {
  label: string
  value: unknown
  emptyText: string
  isDark: boolean
}) => {
  const formatted = useMemo(() => formatPayload(value), [value])
  return (
    <div className='flex min-w-0 flex-col gap-1.5'>
      <span className={`text-sm font-semibold ${isDark ? 'text-gray-200' : 'text-gray-800'}`}>
        {label}
      </span>
      {formatted ? (
        <pre
          className='max-h-72 min-w-0 overflow-auto rounded-md p-3 font-mono text-xs leading-relaxed'
          style={{ backgroundColor: '#13221c', color: '#e6efe9' }}
          tabIndex={0}
        >
          {formatted}
        </pre>
      ) : (
        <div
          className={`rounded-md border border-dashed p-3 text-xs italic ${
            isDark ? 'border-gray-600 text-gray-400' : 'border-gray-300 text-gray-500'
          }`}
        >
          {emptyText}
        </div>
      )}
    </div>
  )
}

/** Simple values as a label / value grid, objects and arrays as JSON blocks. */
const DetailRows = ({ rows, isDark }: { rows: DetailRow[]; isDark: boolean }) => {
  const simple = rows.filter((r) => !isComplex(r.value))
  const complex = rows.filter((r) => isComplex(r.value))
  return (
    <div className='flex flex-col gap-3'>
      {simple.length > 0 && (
        <dl className='grid grid-cols-[minmax(90px,max-content)_minmax(0,1fr)] gap-x-6 gap-y-1 text-sm'>
          {simple.map((row) => {
            const color = row.badge ? httpStatusColor(row.value) : ''
            // text-xs sits on dt/dd/badge rather than only on the dl: globals.css
            // gives every element `font-size: var(--font-size-base)` via `*`, which
            // outranks inheritance, so a bare dt or dd renders larger than the row
            // above it. Labels stay regular weight, values are semibold.
            return (
              <React.Fragment key={row.path + row.label}>
                <dt className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                  {row.label}
                </dt>
                <dd
                  className={`min-w-0 break-all text-sm font-semibold ${
                    isDark ? 'text-gray-100' : 'text-gray-900'
                  }`}
                >
                  {row.badge ? (
                    <span
                      className='inline-block rounded-full px-2 py-px text-sm'
                      style={{ color, backgroundColor: tint(color, 14) }}
                    >
                      {toText(row.value)}
                    </span>
                  ) : (
                    toText(row.value)
                  )}
                </dd>
              </React.Fragment>
            )
          })}
        </dl>
      )}
      {complex.length > 0 && (
        <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
          {complex.map((row) => (
            <PayloadBlock
              key={row.path}
              label={row.label}
              value={row.value}
              emptyText={MISSING}
              isDark={isDark}
            />
          ))}
        </div>
      )}
    </div>
  )
}

const SectionView = ({ section, isDark }: { section: ResolvedSection; isDark: boolean }) => {
  const keyset = i18n.keyset('language')
  if (section.kind === 'fields') return <DetailRows rows={section.rows} isDark={isDark} />
  return (
    <div className='flex flex-col gap-3'>
      {section.rows.length > 0 && <DetailRows rows={section.rows} isDark={isDark} />}
      {section.showPayloads && (
        <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
          <PayloadBlock
            label={keyset('Request payload')}
            value={section.request}
            emptyText={keyset('No request payload')}
            isDark={isDark}
          />
          <PayloadBlock
            label={keyset('Response payload')}
            value={section.response}
            emptyText={keyset('No response payload')}
            isDark={isDark}
          />
        </div>
      )}
    </div>
  )
}

interface StageMain {
  code: string
  name: string
  statusRaw: string
  summary: string
  processedAt: string
  txnId: string
  duration: string
}

interface StageItemProps {
  stageKey: string
  /** The untouched record, handed back to `onStepClick`. */
  record: StageRecord
  index: number
  main: StageMain
  sections: ResolvedSection[]
  toggleLabel: string
  isFirst: boolean
  isLast: boolean
  statusStyle: ProcessingStatusStyle & { label: string }
  prevColor: string | null
  expanded: boolean
  onToggle: (key: string) => void
  /** Stable wrapper around the caller's `onStepClick`; absent when none was given. */
  onStageClick?: (record: StageRecord, index: number) => void
  isDark: boolean
}

// Dot geometry: top offset + half the dot height. Card padding (16px) plus
// half the title line (~12px) lands on the same 28px, keeping dot and title aligned.
const DOT_TOP = 14
const DOT_SIZE = 28
const DOT_CENTER = DOT_TOP + DOT_SIZE / 2

const StageItem = memo(function StageItem({
  stageKey,
  record,
  index,
  main,
  sections,
  toggleLabel,
  isFirst,
  isLast,
  statusStyle,
  prevColor,
  expanded,
  onToggle,
  onStageClick,
  isDark
}: StageItemProps) {
  const keyset = i18n.keyset('language')
  const regionId = useId()
  const { color, icon, label, muted } = statusStyle
  const expandable = sections.length > 0
  const clickable = !!onStageClick
  // Fields the record does not carry are left out instead of being filled with a
  // placeholder, so a stage with no timing data renders no meta row at all.
  const hasMeta = !!(main.processedAt || main.duration || main.txnId)
  // Only the `failed` and `error` statuses outline their card in red. Matched on
  // the normalised status key, the same way resolveStatus looks STATUS_MAP up, so
  // "Failed" / "FAILED" / "Error" resolve too. Every other status keeps the neutral
  // border, and nothing else in the card changes colour.
  const statusKey = normalizeStatus(main.statusRaw)
  const isFailed = statusKey === 'failed' || statusKey === 'error'

  return (
    <li
      className={`relative flex gap-3${clickable ? ' cursor-pointer' : ''}`}
      onClick={clickable ? () => onStageClick(record, index) : undefined}
    >
      {/* Rail: segments use top/height with 1px bleed (same idea as TimeLine)
          so adjacent items always meet without gaps. The row gap lives on the
          card's margin rather than this li's padding on purpose -- the rail
          stretches only to the li's content box, so padding here would end the
          line short and leave a visible break between stages. */}
      <div className='relative w-8 flex-shrink-0' aria-hidden='true'>
        {!isFirst && prevColor && (
          <div
            className='absolute left-1/2 w-0.5 -translate-x-1/2'
            style={{ top: -1, height: DOT_CENTER + 1, backgroundColor: prevColor }}
          />
        )}
        {!isLast && (
          <div
            className='absolute bottom-[-1px] left-1/2 w-0.5 -translate-x-1/2'
            style={{ top: DOT_CENTER, backgroundColor: color }}
          />
        )}
        <span
          className={`absolute left-1/2 z-10 flex -translate-x-1/2 items-center justify-center rounded-full ${
            icon ? '' : `border-2 ${isDark ? 'bg-gray-800' : 'bg-white'}`
          }`}
          style={{
            top: DOT_TOP,
            width: DOT_SIZE,
            height: DOT_SIZE,
            ...(icon
              ? {
                  backgroundColor: color,
                  boxShadow: `0 0 0 3px ${isDark ? '#1f2937' : '#fff'}, 0 0 0 5px ${tint(color, 25)}`
                }
              : { borderColor: color })
          }}
        >
          {icon && (
            <Icon
              data={icon}
              size={16}
              fillContainer={false}
              className='!flex !h-full !w-full !items-center !justify-center text-white'
            />
          )}
        </span>
      </div>

      <div
        // One column gap instead of per-child margins: name, summary and the meta
        // row are each optional, so a shared gap keeps them evenly spaced whichever
        // of them a record actually has.
        className={`flex min-w-0 flex-1 flex-col gap-2 rounded-lg border p-4 ${isLast ? '' : 'mb-3'} ${
          isDark ? 'bg-gray-800' : 'bg-white'
        } ${
          isFailed
            ? isDark
              ? 'border-red-800'
              : 'border-red-300'
            : isDark
              ? 'border-gray-700'
              : 'border-gray-200'
        } ${muted ? 'border-dashed opacity-70' : ''}`}
      >
        {/* Main section: stage_name, stage_status, stage_code */}
        <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
          {main.name && (
            <Text
              fillContainer={false}
              contentAlign='left'
              wordBreak='break-word'
              className={`text-base font-semibold leading-6 ${
                isDark ? 'text-gray-100' : 'text-gray-900'
              }`}
            >
              {main.name}
            </Text>
          )}
          <span
            className='inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-sm font-medium'
            style={{ color, backgroundColor: tint(color, 12) }}
          >
            <span className='h-1.5 w-1.5 rounded-full' style={{ backgroundColor: color }} />
            {label}
          </span>
          {main.code && (
            <span
              className={`break-all rounded px-1.5 py-0.5 font-mono text-xs ${
                isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {main.code}
            </span>
          )}
        </div>

        {/* summary */}
        {main.summary && (
          <p className={`break-words text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
            {main.summary}
          </p>
        )}

        {/* processed_at, derived duration, txn_id */}
        {hasMeta && (
          <div
            className={`flex flex-wrap gap-x-3 gap-y-0.5 text-sm ${
              isDark ? 'text-gray-400' : 'text-gray-500'
            }`}
          >
            {/* The size class is repeated on each span on purpose: globals.css sets
                `* { font-size: var(--font-size-base) }`, and a universal selector
                beats inheritance, so a span without its own size class would ignore
                the one on this row and render larger than the summary. */}
            {main.processedAt && (
              <span className='break-all text-sm'>
                {keyset('Time')} {main.processedAt}
              </span>
            )}
            {main.duration && (
              <span className='text-sm'>
                {main.duration} {keyset('since previous')}
              </span>
            )}
            {main.txnId && <span className='break-all text-sm'>{main.txnId}</span>}
          </div>
        )}

        {/* Everything else, grouped by the configured sections */}
        {expandable && (
          // Toggling and reading/selecting payloads are not stage clicks, so this
          // whole block is kept from reaching the row's onClick.
          <div
            className={`border-t pt-2 ${isDark ? 'border-gray-700' : 'border-gray-200'}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type='button'
              aria-expanded={expanded}
              aria-controls={regionId}
              onClick={() => onToggle(stageKey)}
              className='-mx-1 flex max-w-full items-center gap-1 rounded px-1 text-left text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
              style={{ color: isDark ? '#6ee7b7' : 'var(--brand-color, #065f46)' }}
            >
              <span
                className={`flex-shrink-0 transition-transform duration-150 ${
                  expanded ? 'rotate-90' : ''
                }`}
              >
                <Icon data='MdArrowRight' size={16} fillContainer={false} />
              </span>
              <span className='min-w-0 break-words text-sm'>{toggleLabel}</span>
            </button>

            {expanded && (
              <div id={regionId} className='mt-2 flex flex-col gap-4'>
                {sections.map((section) => (
                  <div key={section.id} className='flex flex-col gap-2'>
                    {/* With one section the toggle already carries its label. */}
                    {sections.length > 1 && section.label && (
                      <span
                        className={`text-sm font-semibold uppercase tracking-wide ${
                          isDark ? 'text-gray-400' : 'text-gray-500'
                        }`}
                      >
                        {section.label}
                      </span>
                    )}
                    <SectionView section={section} isDark={isDark} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  )
})

/* -------------------------------------------------------------------------- */
/*                               Main component                               */
/* -------------------------------------------------------------------------- */

export const ProcessingTimeLine: React.FC<ProcessingTimeLineProps> = ({
  stages = EMPTY_STAGES,
  fieldMap,
  detailSections = EMPTY_SECTIONS,
  showRemainingFields = true,
  remainingSectionLabel,
  detailsLabel,
  hiddenFields = EMPTY_LIST,
  fieldLabels = EMPTY_LABELS,
  getStageKey,
  onStepClick,
  onLoadMore,
  isLoadingMore = false,
  hasMore = true,
  statusMap,
  title,
  subtitle,
  timeFormat = 'HH:mm:ss.SSS',
  defaultExpanded = false,
  showExpandAllControl = true,
  showDurationSincePrevious = true,
  needTooltip = false,
  tooltipProps,
  headerText,
  headerPosition = 'top',
  className = ''
}) => {
  const { theme } = useGlobal()
  const isDark = theme === 'dark' || theme === 'dark-hc'
  const keyset = i18n.keyset('language')

  const mergedStatusMap = useMemo(
    () => ({ ...DEFAULT_STATUS_MAP, ...(statusMap || {}) }),
    [statusMap]
  )

  // Callers usually re-create `onStepClick` on every render (a plain function in the
  // component body). Reading it from a ref keeps the callback handed to StageItem
  // stable, so adding this prop does not defeat the memoisation below.
  const onStepClickRef = useRef(onStepClick)
  useEffect(() => {
    onStepClickRef.current = onStepClick
  }, [onStepClick])
  const handleStageClick = useCallback((record: StageRecord, index: number) => {
    onStepClickRef.current?.(record, index)
  }, [])

  // Everything per stage is resolved here, once per input change, so the
  // memoised StageItem rows receive stable props and only re-render on toggle.
  const items = useMemo(() => {
    const fm: StageFieldMap = { ...DEFAULT_FIELD_MAP, ...(fieldMap || {}) }
    const records = (Array.isArray(stages) ? stages : EMPTY_STAGES).filter(isPlainObject)
    const ctx: ResolveContext = {
      labelFor: (p) => fieldLabels[p] || humanize(p),
      timeFormat,
      keyset
    }
    const seenKeys = new Set<string>()
    let prevTime: number | null = null

    return records.map((record, idx) => {
      // Main-section fields and hidden fields never appear in the details.
      const reserved = new Set<string>()
      Object.values(fm).forEach((p) => reserved.add(rootKey(p, record)))
      hiddenFields.forEach((p) => reserved.add(rootKey(p, record)))

      const code = toText(getPath(record, fm.code))
      const statusRaw = toText(getPath(record, fm.status))
      const processedAtRaw = getPath(record, fm.processedAt)
      const time = toTime(processedAtRaw)
      const duration =
        showDurationSincePrevious && time != null && prevTime != null && time >= prevTime
          ? formatDuration(time - prevTime)
          : ''
      prevTime = time

      let key = getStageKey?.(record, idx) || code || `stage-${idx}`
      if (seenKeys.has(key)) key = `${key}-${idx}`
      seenKeys.add(key)

      // Resolved before the sections so this stage's status can name its own
      // remaining-fields heading; the prop covers statuses that do not set one.
      const statusStyle = resolveStatus(statusRaw, mergedStatusMap)
      const sections = resolveSections(
        record,
        detailSections,
        reserved,
        showRemainingFields,
        statusStyle.remainingSectionLabel ?? remainingSectionLabel,
        ctx
      )
      const toggleLabel =
        sections.length === 1
          ? sections[0].label
          : resolveLabel(detailsLabel, record) || keyset('Processing details')

      const main: StageMain = {
        code,
        name: toText(getPath(record, fm.name)),
        statusRaw,
        summary: toText(getPath(record, fm.summary)),
        processedAt: formatTimestamp(processedAtRaw, timeFormat),
        txnId: toText(getPath(record, fm.txnId)),
        duration
      }

      return {
        key,
        record,
        index: idx,
        main,
        sections,
        toggleLabel,
        statusStyle
      }
    })
    // keyset is a fresh closure each render but reads the same translations.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    stages,
    fieldMap,
    detailSections,
    showRemainingFields,
    remainingSectionLabel,
    detailsLabel,
    hiddenFields,
    fieldLabels,
    getStageKey,
    timeFormat,
    showDurationSincePrevious,
    mergedStatusMap
  ])

  const expandableKeys = useMemo(
    () => items.filter((i) => i.sections.length > 0).map((i) => i.key),
    [items]
  )

  // Infinite scroll, same approach as TimeLine: load the next page when the list is
  // scrolled near its bottom. The callback is read from a ref because callers rebuild
  // it on every render; depending on its identity would restart the timer below before
  // it ever fires. `canLoadMore` is a boolean, so these deps compare by value.
  const scrollRef = useRef<HTMLOListElement | null>(null)
  const onLoadMoreRef = useRef(onLoadMore)
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore
  }, [onLoadMore])
  const canLoadMore = !!onLoadMore && !isLoadingMore && hasMore

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el || !canLoadMore) return
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 50) onLoadMoreRef.current?.()
  }, [canLoadMore])

  // A short page cannot be scrolled, so the handler above would never fire and
  // loading would stall after the first page. Top up until the list overflows.
  useEffect(() => {
    if (!canLoadMore) return
    const timer = setTimeout(() => {
      const el = scrollRef.current
      if (el && el.scrollHeight <= el.clientHeight) onLoadMoreRef.current?.()
    }, 100)
    return () => clearTimeout(timer)
  }, [items, canLoadMore])

  // Single source of truth: the set of expanded stage keys. The global state
  // is derived from it during render, so no effect is needed to sync them.
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    if (Array.isArray(defaultExpanded)) return new Set(defaultExpanded)
    return defaultExpanded ? new Set(expandableKeys) : new Set()
  })

  const expandedCount = expandableKeys.filter((k) => expanded.has(k)).length
  const globalState: 'all' | 'none' | 'some' =
    expandedCount === 0 ? 'none' : expandedCount === expandableKeys.length ? 'all' : 'some'

  const toggleStage = useCallback((key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const toggleAll = useCallback(() => {
    setExpanded(globalState === 'all' ? new Set() : new Set(expandableKeys))
  }, [globalState, expandableKeys])

  const showControl = showExpandAllControl && expandableKeys.length > 0
  const hasHeader = !!title || !!subtitle || showControl

  const timelineElement = (
    // Fills its container and makes the stage list the only scrolling region, so a
    // long run of stages scrolls inside the card instead of overflowing (and being
    // clipped by) the parent. Under an auto-height parent `h-full` resolves to auto,
    // so callers that do not constrain the height keep growing as before.
    <div
      className={`flex h-full min-h-0 flex-col rounded-xl border p-4 ${
        isDark ? 'border-gray-700 bg-gray-900' : 'border-gray-200 bg-white'
      }`}
    >
      {hasHeader && (
        <div className='mb-4 flex shrink-0 flex-wrap items-start justify-between gap-3'>
          <div className='min-w-0'>
            {title && (
              <h3 className={`text-lg font-semibold ${isDark ? 'text-gray-100' : 'text-gray-900'}`}>
                {title}
              </h3>
            )}
            {subtitle && (
              <p className={`mt-0.5 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                {subtitle}
              </p>
            )}
          </div>

          {showControl && (
            <div className='flex items-center gap-2'>
              {globalState === 'some' && (
                <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  {expandedCount} / {expandableKeys.length} {keyset('expanded')}
                </span>
              )}
              <button
                type='button'
                onClick={toggleAll}
                aria-pressed={globalState === 'all' ? true : globalState === 'none' ? false : 'mixed'}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isDark
                    ? 'border-gray-600 text-gray-200 hover:bg-gray-800'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Icon
                  data={globalState === 'all' ? 'MdUnfoldLess' : 'MdUnfoldMore'}
                  size={16}
                  fillContainer={false}
                />
                {globalState === 'all' ? keyset('Collapse all') : keyset('Expand all')}
              </button>
            </div>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <p className='text-center text-sm text-gray-500'>{keyset('No data available')}</p>
      ) : (
        <ol
          ref={scrollRef}
          onScroll={handleScroll}
          className='relative -mx-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2'
        >
          {items.map((item, idx) => (
            <StageItem
              key={item.key}
              stageKey={item.key}
              record={item.record}
              index={item.index}
              main={item.main}
              sections={item.sections}
              toggleLabel={item.toggleLabel}
              isFirst={idx === 0}
              isLast={idx === items.length - 1}
              statusStyle={item.statusStyle}
              prevColor={idx > 0 ? items[idx - 1].statusStyle.color : null}
              expanded={expanded.has(item.key)}
              onToggle={toggleStage}
              onStageClick={onStepClick ? handleStageClick : undefined}
              isDark={isDark}
            />
          ))}
          {isLoadingMore && (
            <li className='flex w-full items-center justify-center py-4'>
              <div className='h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-blue-500' />
            </li>
          )}
          {/* Trailing space so the last card is never clipped. The list clips at
              its padding box and the last card ends flush with it, so its bottom
              border and padding sit on the cut line with nothing to scroll past.
              An in-flow box is used rather than padding-bottom on the <ol>, which
              several browsers leave out of scrollHeight and so cannot be reached. */}
          <li aria-hidden='true' className='h-3' />
        </ol>
      )}
    </div>
  )

  return (
    <CommonHeaderAndTooltip
      needTooltip={needTooltip}
      tooltipProps={tooltipProps}
      headerText={headerText}
      headerPosition={headerPosition}
      className={className}
    >
      {timelineElement}
    </CommonHeaderAndTooltip>
  )
}

export default ProcessingTimeLine
