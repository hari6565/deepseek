'use client'

import React, {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  useId,
  useMemo
} from 'react'
import { createPortal } from 'react-dom'
import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode
} from 'libphonenumber-js/mobile'
import examples from 'libphonenumber-js/mobile/examples'
import { useGlobal } from '@/context/GlobalContext'
import { useEventBus } from '@/context/EventBusContext'
import { useInfoMsg } from '@/app/components/infoMsgHandler'
import { IoIosArrowDown, IoIosArrowUp } from 'react-icons/io'
import {
  TextAreaPin,
  TextInputView,
  HeaderPosition,
  TooltipProps as TooltipPropsType,
  ComponentEvents
} from '@/types/global'
import { getBorderRadiusClass } from '@/app/utils/branding'
import { RiCloseCircleLine } from 'react-icons/ri'
import { CommonHeaderAndTooltip } from './CommonHeaderAndTooltip'

type ContentAlign = 'center' | 'left' | 'right'

// Same stroke palette as TextInput / Dropdown - single source of truth for every border state
const STROKE = {
  light: '#E5E5E5',
  dark: '#484848',
  invalid: '#EF4444',
  valid: '#10B981',
  none: 'transparent'
} as const

const getDefaultStroke = (isDark: boolean, view: TextInputView) =>
  view === 'clear' ? STROKE.none : isDark ? STROKE.dark : STROKE.light

// ---------------------------------------------------------------------------
// Country data
//
// Every country is derived at runtime from libphonenumber-js's mobile metadata
// (245 countries) plus Intl.DisplayNames for the localized names, so there is
// no hand-maintained table to keep in sync and no network call. Dial codes,
// number formats and length rules all come from the same metadata, which is
// refreshed by bumping the libphonenumber-js dependency.
// ---------------------------------------------------------------------------

export interface CountryOption {
  /** ISO 3166-1 alpha-2 code, e.g. "IN" */
  code: CountryCode
  /** Localized country name, e.g. "India" */
  name: string
  /** Dial code without "+", e.g. "91" */
  dialCode: string
  /** Optional custom flag node; overrides the built-in flag rendering */
  flag?: React.ReactNode
}

const countryCache = new Map<string, CountryOption[]>()

/** All countries libphonenumber-js knows, named in `locale` and sorted by name. */
export const getAllCountries = (locale = 'en'): CountryOption[] => {
  const cached = countryCache.get(locale)
  if (cached) return cached

  let displayNames: Intl.DisplayNames | undefined
  try {
    displayNames = new Intl.DisplayNames([locale], { type: 'region' })
  } catch {
    displayNames = undefined
  }

  let collator: Intl.Collator | undefined
  try {
    collator = new Intl.Collator(locale)
  } catch {
    collator = undefined
  }

  const nameOf = (code: CountryCode) => {
    try {
      return displayNames?.of(code) || code
    } catch {
      return code
    }
  }

  const list = getCountries()
    .map(code => ({
      code,
      name: nameOf(code),
      dialCode: getCountryCallingCode(code) as string
    }))
    .sort((a, b) =>
      collator ? collator.compare(a.name, b.name) : a.name.localeCompare(b.name)
    )

  countryCache.set(locale, list)
  return list
}

/** Every supported country, named in English. Pass `locale` to `getAllCountries` for others. */
export const MOBILE_COUNTRIES: CountryOption[] = getAllCountries()

/** Moves `priority` codes (in the given order) to the top of the list. */
export const withPriorityCountries = (
  countries: CountryOption[],
  priority: string[]
): CountryOption[] => {
  if (!priority.length) return countries
  const pinned = priority
    .map(code => countries.find(c => c.code === code.toUpperCase()))
    .filter((c): c is CountryOption => !!c)
  if (!pinned.length) return countries
  return [...pinned, ...countries.filter(c => !pinned.includes(c))]
}

// ---------------------------------------------------------------------------
// Pure helpers (exported so forms can validate on submit with the same rules)
// ---------------------------------------------------------------------------

const supported = (country: CountryOption) => isSupportedCountry(country.code)

interface NumberInfo {
  /** Digits grouped the way the country writes them, e.g. "97712 34560" */
  formatted: string
  /** National number with any trunk prefix removed, '' when only one was typed */
  national: string
  /** 'TOO_SHORT' | 'TOO_LONG' | ... , or undefined when the length is allowed */
  lengthIssue?: string
  /** True only for a complete, valid mobile number */
  isValid: boolean
}

/**
 * Formats, splits and checks the digits in one pass - `AsYouType` already
 * computes all of it, so this keeps it to a single instance per keystroke.
 */
const inspectNumber = (digits: string, country: CountryOption): NumberInfo => {
  if (!digits || !supported(country)) {
    return { formatted: digits ?? '', national: digits ?? '', isValid: false }
  }
  const formatter = new AsYouType(country.code)
  const formatted = formatter.input(digits)
  return {
    formatted,
    national: formatter.getNumber()?.nationalNumber ?? '',
    lengthIssue: formatter.validateLength(),
    isValid: formatter.isValid()
  }
}

/**
 * National number for the digits as typed, with any national trunk prefix
 * removed ("09771234560" -> "9771234560"). Empty when only a trunk prefix
 * has been typed.
 */
export const getNationalNumber = (digits: string, country: CountryOption) =>
  inspectNumber(digits, country).national

/** Groups digits the way the country writes them, e.g. "97712 34560" */
export const formatMobileNumber = (digits: string, country: CountryOption) =>
  digits ? inspectNumber(digits, country).formatted : ''

/** "+<dial><national>" (E.164), or '' when no number is entered */
export const toFullNumber = (digits: string, country: CountryOption) => {
  const national = getNationalNumber(digits, country)
  return national ? `+${country.dialCode}${national}` : ''
}

/** A real mobile number for the country, used as the default placeholder */
export const getExampleMobileNumber = (country: CountryOption) => {
  if (!supported(country)) return ''
  try {
    return getExampleNumber(country.code, examples)?.formatNational() ?? ''
  } catch {
    return ''
  }
}

/** Returns an error message, or undefined when empty or valid */
export const validateMobileNumber = (
  digits: string,
  country: CountryOption
): string | undefined => {
  if (!digits || !supported(country)) return undefined
  const { isValid, lengthIssue } = inspectNumber(digits, country)
  if (isValid) return undefined
  if (lengthIssue === 'TOO_SHORT') return `Mobile number is too short for ${country.name}`
  if (lengthIssue === 'TOO_LONG') return `Mobile number is too long for ${country.name}`

  const example = getExampleMobileNumber(country)
  return example
    ? `Enter a valid mobile number for ${country.name} (e.g. ${example})`
    : `Enter a valid mobile number for ${country.name}`
}

const isTooLong = (digits: string, country: CountryOption) =>
  inspectNumber(digits, country).lengthIssue === 'TOO_LONG'

/** Drops trailing digits until the number is no longer than the country allows */
const clampToMaxLength = (digits: string, country: CountryOption) => {
  let next = digits
  while (next && isTooLong(next, country)) next = next.slice(0, -1)
  return next
}

/**
 * Splits a stored value into country + digits. A value starting with "+" is
 * matched on its dial code; ties (e.g. +1) prefer `preferredCode`.
 */
export const parseMobileNumber = (
  raw: string,
  countries: CountryOption[] = MOBILE_COUNTRIES,
  preferredCode?: string
): { country?: CountryOption; digits: string } => {
  const trimmed = (raw ?? '').trim()
  const allDigits = trimmed.replace(/\D/g, '')
  if (!allDigits) return { digits: '' }

  if (trimmed.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(trimmed)
    if (parsed?.countryCallingCode) {
      const dialCode = String(parsed.countryCallingCode)
      // Prefer the caller's country when it shares the dial code (e.g. +1 US/CA)
      const preferred = countries.find(
        c => c.code === preferredCode && c.dialCode === dialCode
      )
      const match =
        preferred ??
        countries.find(c => c.code === parsed.country) ??
        countries.find(c => c.dialCode === dialCode)
      if (match) return { country: match, digits: String(parsed.nationalNumber) }
    }

    // Unparseable (e.g. still being typed): fall back to the longest dial code
    const matches = countries
      .filter(c => allDigits.startsWith(c.dialCode))
      .sort((a, b) => b.dialCode.length - a.dialCode.length)
    if (matches.length) {
      const longest = matches[0].dialCode.length
      const best =
        matches.find(c => c.code === preferredCode && c.dialCode.length === longest) ??
        matches[0]
      return { country: best, digits: allDigits.slice(best.dialCode.length) }
    }
  }

  return { digits: allDigits }
}

// ---------------------------------------------------------------------------
// Flag
//
// The flag is an image addressed by the ISO code, so all 245 countries are
// covered from inside this file - no artwork to bundle, generate or deploy,
// and nothing to keep in sync. Images are ~200 bytes each, browser-cached, and
// only the rows actually scrolled into view are fetched.
//
// The default source is the `circle-flags` set on jsDelivr: the artwork is
// already round, so it drops straight into this design with nothing cropped.
// Rectangular sets (flagcdn and friends) lose half the width of a 1:2 flag
// such as Nigeria or the UK once it is clipped to a circle. The version is
// pinned so the images stay immutable and cacheable.
//
// `flagUrl` repoints the component at any other source (your own CDN, or
// files you ship), and if an image fails to load - offline, or a proxy
// blocking the host - that flag falls back to an ISO-code badge, so the field
// keeps working either way.
// ---------------------------------------------------------------------------

/** Round flag SVG, ~300 bytes, crisp at any size or pixel density */
const defaultFlagUrl = (code: string) =>
  `https://cdn.jsdelivr.net/npm/circle-flags@2.8.3/flags/${code.toLowerCase()}.svg`

const CountryFlag: React.FC<{
  country: CountryOption
  size?: number
  /** Defers loading until the row is scrolled into view, for the country list */
  lazy?: boolean
  flagUrl?: (code: string) => string
  render?: (country: CountryOption) => React.ReactNode
}> = ({ country, size = 20, lazy = false, flagUrl = defaultFlagUrl, render }) => {
  // Held as a code rather than a boolean so the fallback clears by itself
  // as soon as a different country is shown
  const [failedCode, setFailedCode] = useState<string | undefined>()
  const custom = render?.(country) ?? country.flag

  if (custom) {
    return (
      <span
        className='inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full'
        style={{ width: size, height: size }}
      >
        {custom}
      </span>
    )
  }

  if (failedCode !== country.code) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={flagUrl(country.code)}
        alt=''
        aria-hidden='true'
        width={size}
        height={size}
        loading={lazy ? 'lazy' : undefined}
        decoding='async'
        // Keeps the app's own hostname out of the request to a third-party host
        referrerPolicy='no-referrer'
        onError={() => setFailedCode(country.code)}
        className='shrink-0 rounded-full object-cover'
        style={{
          width: size,
          height: size,
          boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.08)'
        }}
      />
    )
  }

  return (
    <span
      aria-hidden='true'
      className='inline-flex shrink-0 items-center justify-center rounded-full bg-gray-200 text-[8px] font-semibold text-gray-700'
      style={{ width: size, height: size }}
    >
      {country.code}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface MobileNumberChangeDetails {
  /** E.164 value, e.g. "+919771234560"; '' when empty */
  value: string
  /** Digits as typed (may include the trunk prefix) */
  number: string
  /** National number without the trunk prefix */
  nationalNumber: string
  country: CountryOption
  isValid: boolean
}

export interface MobileNumberInputProps {
  nodeId?: string
  disabled?: boolean
  label?: string
  topContent?: boolean
  pin?: TextAreaPin
  /** Defaults to a real example mobile number for the selected country */
  placeholder?: string
  readOnly?: boolean
  view?: TextInputView
  name?: string
  /** E.164 ("+919771234560") or national digits for the current country */
  value?: string
  /** ISO code selected on load when `value` has no dial code */
  defaultCountry?: string
  /** Overrides the built-in list; by default every supported country is offered */
  countries?: CountryOption[]
  /** ISO codes pinned to the top of the list, e.g. ['IN', 'ZM', 'GB'] */
  priorityCountries?: string[]
  /** Locale for the country names; keep it stable between server and client */
  locale?: string
  /** Shows a search box in the country list */
  searchable?: boolean
  /** Builds the flag image URL; defaults to the round `circle-flags` set on jsDelivr */
  flagUrl?: (code: string) => string
  /** Custom flag artwork, e.g. an <Image /> per country; overrides `flagUrl` */
  renderFlag?: (country: CountryOption) => React.ReactNode
  validationState?: 'valid' | 'invalid'
  errorMessage?: string
  /** Validates on blur and shows the result like `errorMessage` */
  autoValidate?: boolean
  hasClear?: boolean
  autoFocus?: boolean
  needTooltip?: boolean
  tooltipProps?: TooltipPropsType
  headerText?: string
  headerPosition?: HeaderPosition
  require?: boolean
  /** `e.target.value` is the E.164 value, as with TextInput consumers */
  onChange?: React.ChangeEventHandler<HTMLInputElement> | undefined
  /** `e.target.value` is the E.164 value */
  onBlur?: React.FocusEventHandler<HTMLInputElement> | undefined
  /** Fired with the parsed number on every change */
  onValueChange?: (details: MobileNumberChangeDetails) => void
  onCountryChange?: (country: CountryOption) => void
  events?: ComponentEvents[]
  className?: string
  fillContainer?: boolean
  contentAlign?: ContentAlign
}

// Re-targets an event (or builds one, like TextInput's handleClear) so that
// consumers reading e.target.value receive the E.164 value.
const withValue = <E extends React.SyntheticEvent<HTMLInputElement>>(
  base: E | undefined,
  value: string,
  name: string
): E => {
  const target = { value, name }
  if (!base) return { target, currentTarget: target } as unknown as E
  const event = Object.create(base)
  Object.defineProperty(event, 'target', { value: target })
  Object.defineProperty(event, 'currentTarget', { value: target })
  return event as E
}

const ALLOWED_SEPARATORS = /[\s\-().]/g

export const MobileNumberInput: React.FC<MobileNumberInputProps> = ({
  nodeId,
  disabled = false,
  label,
  topContent = false,
  pin = 'clear-clear',
  placeholder,
  readOnly = false,
  view = 'normal',
  name = '',
  value = '',
  defaultCountry = 'IN',
  countries: countriesProp,
  priorityCountries,
  locale = 'en',
  searchable = true,
  flagUrl,
  renderFlag,
  validationState,
  errorMessage,
  autoValidate = true,
  hasClear = false,
  autoFocus = false,
  needTooltip = false,
  tooltipProps,
  headerText,
  headerPosition = 'top',
  require = false,
  onChange,
  onBlur = () => {},
  onValueChange,
  onCountryChange,
  events,
  className = '',
  fillContainer = true,
  contentAlign = 'left'
}) => {
  const { theme, direction, branding } = useGlobal()
  const eventBus = useEventBus()
  const showToast = useInfoMsg()
  const isDark = theme === 'dark' || theme === 'dark-hc'

  // Keyed on the joined codes so an inline `priorityCountries={['IN', 'GB']}`
  // does not rebuild the whole list on every render
  const priorityKey = (priorityCountries ?? []).join(',')
  const countries = useMemo(
    () => withPriorityCountries(countriesProp ?? getAllCountries(locale), priorityKey ? priorityKey.split(',') : []),
    [countriesProp, locale, priorityKey]
  )

  const fallbackCountry = useMemo(
    () => countries.find(c => c.code === defaultCountry) ?? countries[0],
    [countries, defaultCountry]
  )

  const initial = useMemo(
    () => parseMobileNumber(value, countries, defaultCountry),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  const [country, setCountry] = useState<CountryOption>(initial.country ?? fallbackCountry)
  const [digits, setDigits] = useState(initial.digits)
  const [internalError, setInternalError] = useState<string | undefined>()
  const [isDisabled, setIsDisabled] = useState(disabled)
  const [isVisible, setIsVisible] = useState(true)
  const [isOpen, setIsOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(-1)

  const rowRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const highlightedItemRef = useRef<HTMLDivElement | null>(null)
  const lastEmittedRef = useRef<string | undefined>(undefined)
  const pendingCaretRef = useRef<number | null>(null)

  useEffect(() => setIsDisabled(disabled), [disabled])
  const inactive = isDisabled || readOnly

  // Toast parent-provided errors, same as TextInput
  useEffect(() => {
    if (validationState === 'invalid' && errorMessage) {
      showToast(errorMessage, 'danger')
    }
  }, [validationState, errorMessage])

  // Toast our own validation error once per new message
  useEffect(() => {
    if (internalError && !errorMessage) showToast(internalError, 'danger')
  }, [internalError])

  // Sync internal state with the value prop. Skip our own echo so a typed
  // trunk prefix ("0977...") is not stripped while the user types.
  useEffect(() => {
    if (value === lastEmittedRef.current) return
    const parsed = parseMobileNumber(value, countries, country.code)
    if (parsed.country) setCountry(parsed.country)
    setDigits(parsed.digits)
    setInternalError(undefined)
  }, [value])

  const emit = (
    nextDigits: string,
    nextCountry: CountryOption,
    baseEvent?: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { national, isValid } = inspectNumber(nextDigits, nextCountry)
    const fullNumber = national ? `+${nextCountry.dialCode}${national}` : ''
    lastEmittedRef.current = fullNumber
    onChange?.(withValue(baseEvent, fullNumber, name))
    onValueChange?.({
      value: fullNumber,
      number: nextDigits,
      nationalNumber: national,
      country: nextCountry,
      isValid
    })

    const onChangeEvent = events?.find(e => e.name === 'onChange')
    if (onChangeEvent?.enabled && onChangeEvent.rise && nodeId) {
      onChangeEvent.rise.forEach(riseEvent => {
        eventBus.emit(riseEvent.key, {
          nodeId,
          data: { value: fullNumber, countryCode: nextCountry.code, dialCode: nextCountry.dialCode }
        })
      })
    }
  }

  const updateDigits = (
    nextDigits: string,
    nextCountry: CountryOption,
    baseEvent?: React.ChangeEvent<HTMLInputElement>
  ) => {
    setDigits(nextDigits)
    // Once an error is shown, re-check live so it clears as soon as the number is fixed
    if (internalError) setInternalError(validateMobileNumber(nextDigits, nextCountry))
    emit(nextDigits, nextCountry, baseEvent)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value

    // Pasted international number: switch country from its dial code
    if (raw.trim().startsWith('+')) {
      const parsed = parseMobileNumber(raw, countries, country.code)
      const nextCountry = parsed.country ?? country
      if (parsed.country && parsed.country.code !== country.code) {
        setCountry(parsed.country)
        onCountryChange?.(parsed.country)
      }
      updateDigits(clampToMaxLength(parsed.digits, nextCountry), nextCountry, e)
      return
    }

    const cleaned = raw.replace(ALLOWED_SEPARATORS, '')
    if (/\D/.test(cleaned)) {
      showToast('please enter numbers only', 'danger')
      return
    }
    if (isTooLong(cleaned, country)) {
      // Pasted too much: keep what fits; typed past the limit: ignore the key
      if (cleaned.length - digits.length > 1) {
        updateDigits(clampToMaxLength(cleaned, country), country, e)
      }
      return
    }

    // Remember how many digits sit before the caret so it survives reformatting
    const caret = e.target.selectionStart ?? raw.length
    pendingCaretRef.current = raw.slice(0, caret).replace(/\D/g, '').length
    updateDigits(cleaned, country, e)
  }

  const displayValue = useMemo(() => formatMobileNumber(digits, country), [digits, country])

  const resolvedPlaceholder = useMemo(
    () => placeholder ?? getExampleMobileNumber(country),
    [placeholder, country]
  )

  useLayoutEffect(() => {
    const target = pendingCaretRef.current
    pendingCaretRef.current = null
    const input = inputRef.current
    if (target === null || !input || document.activeElement !== input) return
    let seen = 0
    let pos = 0
    while (pos < displayValue.length && seen < target) {
      if (/\d/.test(displayValue[pos])) seen++
      pos++
    }
    input.setSelectionRange(pos, pos)
  }, [displayValue])

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (autoValidate) setInternalError(validateMobileNumber(digits, country))
    onBlur(withValue(e, toFullNumber(digits, country), name))
  }

  const handleClear = () => {
    setInternalError(undefined)
    updateDigits('', country)
    inputRef.current?.focus()
  }

  const selectCountry = (next: CountryOption) => {
    setIsOpen(false)
    setFilterText('')
    inputRef.current?.focus()
    if (next.code === country.code) return
    const trimmed = clampToMaxLength(digits, next)
    setCountry(next)
    onCountryChange?.(next)
    if (internalError) setInternalError(validateMobileNumber(trimmed, next))
    setDigits(trimmed)
    emit(trimmed, next)
  }

  // Subscribe to riseListen events (same contract as TextInput)
  useEffect(() => {
    if (!nodeId || !events) return
    const unsubscribers: (() => void)[] = []

    events.forEach(event => {
      if (event.enabled && event.riseListen) {
        event.riseListen.forEach(listener => {
          const subscribe =
            listener.listenerType === 'type1'
              ? eventBus.subscribeGlobal
              : (key: string, cb: any) => eventBus.subscribe(key, nodeId, cb)

          const unsubscribe = subscribe(listener.key, (payload: any) => {
            switch (listener.key) {
              case 'hideElement':
                setIsVisible(false)
                break
              case 'showElement':
                setIsVisible(true)
                break
              case 'disableElement':
                setIsDisabled(true)
                break
              case 'enableElement':
                setIsDisabled(false)
                break
              case 'clearHandler':
                setDigits('')
                setInternalError(undefined)
                break
              case 'refreshElement':
                if (payload?.data?.value !== undefined) {
                  const parsed = parseMobileNumber(String(payload.data.value), countries, country.code)
                  if (parsed.country) setCountry(parsed.country)
                  setDigits(parsed.digits)
                }
                break
              default:
                console.log(`MobileNumberInput ${nodeId} received event: ${listener.key}`, payload)
            }
          })
          unsubscribers.push(unsubscribe)
        })
      }
    })

    return () => unsubscribers.forEach(unsub => unsub())
  }, [nodeId, events, eventBus])

  // ------------------------------------------------------------------
  // Country list: portaled, fixed-position panel (same approach as Dropdown)
  // ------------------------------------------------------------------
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({})

  const filteredCountries = useMemo(() => {
    const q = filterText.trim().toLowerCase().replace(/^\+/, '')
    if (!q) return countries
    return countries.filter(
      c =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase() === q ||
        c.dialCode.startsWith(q)
    )
  }, [countries, filterText])

  useEffect(() => {
    if (!isOpen) {
      setHighlightedIndex(-1)
      return
    }
    setHighlightedIndex(Math.max(0, filteredCountries.findIndex(c => c.code === country.code)))
    if (searchable) requestAnimationFrame(() => searchRef.current?.focus())
  }, [isOpen])

  useEffect(() => {
    if (isOpen && filterText) setHighlightedIndex(0)
  }, [filterText])

  useEffect(() => {
    highlightedItemRef.current?.scrollIntoView({ block: 'nearest' })
  }, [highlightedIndex])

  useLayoutEffect(() => {
    if (!isOpen) return
    const GAP = 4
    const VIEWPORT_MARGIN = 8
    const ESTIMATED_HEIGHT = 300
    const MIN_WIDTH = 260

    const recalcPosition = () => {
      const row = rowRef.current
      if (!row) return
      const rowRect = row.getBoundingClientRect()
      const viewportHeight = window.innerHeight
      const panelHeight = listRef.current?.getBoundingClientRect().height || ESTIMATED_HEIGHT
      const width = Math.min(Math.max(rowRect.width, MIN_WIDTH), window.innerWidth - VIEWPORT_MARGIN * 2)

      const spaceBelow = viewportHeight - rowRect.bottom - GAP
      const spaceAbove = rowRect.top - GAP
      const openUpward = spaceBelow < panelHeight && spaceAbove > spaceBelow
      const availableVertical = Math.max(160, (openUpward ? spaceAbove : spaceBelow) - VIEWPORT_MARGIN)

      let left = direction === 'RTL' ? rowRect.right - width : rowRect.left
      left = Math.min(Math.max(left, VIEWPORT_MARGIN), window.innerWidth - width - VIEWPORT_MARGIN)

      const style: React.CSSProperties = { position: 'fixed', left, width, zIndex: 9999 }
      if (openUpward) style.bottom = viewportHeight - rowRect.top + GAP
      else style.top = rowRect.bottom + GAP
      if (panelHeight > availableVertical) style.maxHeight = availableVertical
      setPanelStyle(style)
    }

    const handleWindowScroll = (e: Event) => {
      if (listRef.current && listRef.current.contains(e.target as Node)) return
      recalcPosition()
    }

    recalcPosition()
    const raf = requestAnimationFrame(recalcPosition)
    window.addEventListener('resize', recalcPosition)
    window.addEventListener('scroll', handleWindowScroll, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', recalcPosition)
      window.removeEventListener('scroll', handleWindowScroll, true)
    }
  }, [isOpen, filterText, direction])

  // Close on outside click (trigger row and portaled panel both count as inside)
  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (!rowRef.current?.contains(target) && !listRef.current?.contains(target)) {
        setIsOpen(false)
        setFilterText('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isOpen])

  const closeList = (refocusTrigger: boolean) => {
    setIsOpen(false)
    setFilterText('')
    if (refocusTrigger) triggerRef.current?.focus()
  }

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (!inactive) setIsOpen(true)
      }
      return
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setHighlightedIndex(prev => (prev < filteredCountries.length - 1 ? prev + 1 : prev))
        break
      case 'ArrowUp':
        e.preventDefault()
        setHighlightedIndex(prev => (prev > 0 ? prev - 1 : 0))
        break
      case 'Enter':
        e.preventDefault()
        if (highlightedIndex >= 0 && highlightedIndex < filteredCountries.length) {
          selectCountry(filteredCountries[highlightedIndex])
        }
        break
      case 'Escape':
        e.preventDefault()
        closeList(true)
        break
      case 'Tab':
        closeList(false)
        break
    }
  }

  // ------------------------------------------------------------------
  // Styling (mirrors TextInput)
  // ------------------------------------------------------------------
  const activeError = errorMessage || internalError
  const hasFixedBorder = !!(activeError || validationState)

  const getPinClasses = () => {
    const baseRadius = getBorderRadiusClass(branding.borderRadius)
    if (pin === 'clear-clear') return 'rounded-lg'
    const [left, right] = pin.split('-')
    const leftRadius =
      left === 'round'
        ? 'rounded-l-3xl'
        : left === 'brick'
        ? 'rounded-l-none'
        : left === 'clear'
        ? 'rounded-l-lg'
        : `rounded-l${baseRadius.replace('rounded', '')}`
    const rightRadius =
      right === 'round'
        ? 'rounded-r-3xl'
        : right === 'brick'
        ? 'rounded-r-none'
        : right === 'clear'
        ? 'rounded-r-lg'
        : `rounded-r${baseRadius.replace('rounded', '')}`
    return `${leftRadius} ${rightRadius}`
  }

  const getBorderColor = () => {
    if (validationState === 'invalid' || activeError) return STROKE.invalid
    if (validationState === 'valid') return STROKE.valid
    return getDefaultStroke(isDark, view)
  }

  const getTextAlignClasses = () => {
    switch (contentAlign) {
      case 'right':
        return 'text-right'
      case 'center':
        return 'text-center'
      default:
        return 'text-left'
    }
  }

  const fieldClasses = `
    ${getPinClasses()}
    ${view === 'clear' ? 'border border-transparent' : 'border'}
    ${isDark ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'}
    ${isDisabled ? 'cursor-not-allowed opacity-50' : ''}
    transition-all duration-200 focus:outline-none
  `

  // Hover / focus border handlers, same rules as TextInput
  const hoverHandlers = {
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      if (!isDisabled && !hasFixedBorder && document.activeElement !== e.currentTarget) {
        e.currentTarget.style.borderColor = branding.hoverColor
      }
    },
    onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
      if (!isDisabled && !hasFixedBorder && document.activeElement !== e.currentTarget) {
        e.currentTarget.style.borderColor = getBorderColor()
      }
    }
  }
  const focusBorder = (e: React.FocusEvent<HTMLElement>) => {
    if (!hasFixedBorder) e.currentTarget.style.borderColor = branding.selectionColor
  }
  const blurBorder = (e: React.FocusEvent<HTMLElement>) => {
    if (!hasFixedBorder) e.currentTarget.style.borderColor = getBorderColor()
  }

  const listboxId = `mni-list-${useId().replace(/:/g, '')}`
  const showClear = hasClear && !!digits && !inactive

  const optionsPanel = (
    <div
      ref={listRef}
      data-modal='true'
      className={`flex flex-col overflow-hidden border shadow-lg ${isDark ? 'bg-gray-800' : 'bg-white'}`}
      style={{
        borderRadius: 'var(--border-radius)',
        borderColor: getDefaultStroke(isDark, 'normal'),
        maxHeight: panelStyle.maxHeight ?? 300,
        ...panelStyle
      }}
      onMouseDown={e => e.stopPropagation()}
    >
      {searchable && (
        <div className={`border-b p-2 ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
          <input
            ref={searchRef}
            type='text'
            value={filterText}
            onChange={e => setFilterText(e.target.value)}
            onKeyDown={handleListKeyDown}
            placeholder='Search country or code'
            aria-controls={listboxId}
            className={`w-full rounded-md border px-3 py-1.5 text-sm focus:outline-none ${
              isDark ? 'border-gray-600 bg-gray-800 text-white' : 'border-gray-200 bg-white text-gray-900'
            }`}
            style={{ fontFamily: 'var(--font-body)' }}
          />
        </div>
      )}
      <div
        id={listboxId}
        role='listbox'
        aria-label='Country code'
        className='min-h-0 flex-1 overflow-auto'
        style={{ overscrollBehavior: 'contain' }}
      >
        {filteredCountries.map((option, index) => {
          const isSelected = option.code === country.code
          const isHighlighted = index === highlightedIndex
          return (
            <div
              key={option.code}
              ref={isHighlighted ? highlightedItemRef : null}
              role='option'
              aria-selected={isSelected}
              onClick={() => selectCountry(option)}
              onMouseEnter={() => setHighlightedIndex(index)}
              className={`flex cursor-pointer items-center gap-3 px-4 py-2 transition-colors ${
                isSelected ? 'text-white' : isDark ? 'text-gray-200' : 'text-gray-700'
              }`}
              style={{
                fontFamily: 'var(--font-body)',
                backgroundColor: isSelected
                  ? branding.selectionColor
                  : isHighlighted
                  ? branding.hoverColor
                  : undefined
              }}
            >
              <CountryFlag country={option} lazy flagUrl={flagUrl} render={renderFlag} />
              <span className='flex-1 truncate'>{option.name}</span>
              <span className='tabular-nums opacity-80' dir='ltr'>+{option.dialCode}</span>
            </div>
          )
        })}
        {filteredCountries.length === 0 && (
          <div className={`px-4 py-2 text-center text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            No matching country
          </div>
        )}
      </div>
    </div>
  )

  const inputElement = (
    <div className={`${fillContainer ? 'h-full w-full' : ''} relative flex flex-col`}>
      {label && topContent && (
        <label
          htmlFor={name || undefined}
          className={`mb-2 block font-medium ${isDark ? 'text-gray-200' : 'text-gray-900'}`}
          style={{ fontFamily: 'var(--font-body)' }}
        >
          {label}
        </label>
      )}

      <div ref={rowRef} className={`flex items-stretch gap-2 ${fillContainer ? 'min-h-0 flex-1' : ''}`}>
        <button
          ref={triggerRef}
          type='button'
          disabled={inactive}
          aria-haspopup='listbox'
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-label={`Country code: ${country.name} +${country.dialCode}`}
          title={`${country.name} (+${country.dialCode})`}
          onClick={() => !inactive && (isOpen ? closeList(false) : setIsOpen(true))}
          onKeyDown={handleListKeyDown}
          className={`${fieldClasses} flex shrink-0 items-center gap-1 px-2.5 ${
            readOnly && !isDisabled ? 'cursor-default' : ''
          }`}
          style={{
            fontFamily: 'var(--font-body)',
            borderColor: !hasFixedBorder && isOpen ? branding.selectionColor : getBorderColor()
          }}
          {...hoverHandlers}
          onFocus={focusBorder}
          onBlur={e => !isOpen && blurBorder(e)}
        >
          <CountryFlag country={country} flagUrl={flagUrl} render={renderFlag} />
          {isOpen ? <IoIosArrowUp size={12} /> : <IoIosArrowDown size={12} />}
        </button>

        <div className='relative min-w-0 flex-1'>
          <input
            ref={inputRef}
            id={name || undefined}
            type='tel'
            inputMode='tel'
            autoComplete='tel-national'
            dir='ltr'
            name={name}
            value={displayValue}
            onChange={handleChange}
            placeholder={resolvedPlaceholder}
            disabled={isDisabled}
            readOnly={readOnly}
            autoFocus={autoFocus}
            required={require}
            aria-invalid={validationState === 'invalid' || !!activeError}
            className={`${fieldClasses} h-full w-full p-2 px-4 ${getTextAlignClasses()} ${className}`}
            style={{
              fontFamily: 'var(--font-body)',
              borderColor: getBorderColor(),
              ...(showClear ? { paddingRight: 36 } : {})
            }}
            {...hoverHandlers}
            onFocus={focusBorder}
            onBlur={e => {
              blurBorder(e)
              handleBlur(e)
            }}
          />
          {showClear && (
            <button
              type='button'
              aria-label='Clear mobile number'
              onClick={handleClear}
              className={`absolute right-3 top-1/2 -translate-y-1/2 transition-all duration-200 ${
                isDark ? 'text-gray-400' : 'text-gray-500'
              }`}
              onMouseEnter={e => {
                e.currentTarget.style.color = branding.hoverColor
              }}
              onMouseLeave={e => {
                e.currentTarget.style.color = isDark ? '#9CA3AF' : '#6B7280'
              }}
            >
              <RiCloseCircleLine size={16} />
            </button>
          )}
        </div>
      </div>

      {mounted && isOpen && createPortal(optionsPanel, document.body)}
    </div>
  )

  if (!isVisible) return null

  return (
    <CommonHeaderAndTooltip
      needTooltip={needTooltip}
      tooltipProps={tooltipProps}
      headerText={headerText}
      headerPosition={headerPosition}
      className={className}
      fillContainer={fillContainer}
      required={require}
    >
      {inputElement}
    </CommonHeaderAndTooltip>
  )
}
