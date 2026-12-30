// Static options of a dropdown / combobox. When "static" is on, the items must fit the node's name
// (gender -> male/MALE, female/FEMALE), never the catalog's sample entries:
//   "Value to Save"   lowercase, a-z 0-9 _   ("bank_transfer")
//   "Text to Display" uppercase              ("BANK TRANSFER")
// humantoai's model normally writes the options; the lists below are used when it did not.

import type { InputNode } from '../types.ts'

export interface Option { text: string, value: string }

/** Where a screen's options may already be stored (the short name and the catalog paths). */
const OPTION_KEYS = ['options', 'static.staticProps', 'items', 'static.content']

type Choices = string[] | ((screen: string) => string[])

/** First match wins, so the more specific names come first. Matched against the name + label, letters and digits only. */
const BY_NAME: Array<[RegExp, Choices]> = [
  [/gender|^sex/, ['Male', 'Female', 'Other']],
  [/marital/, ['Single', 'Married', 'Divorced', 'Widowed']],
  [/blood/, ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']],
  [/salutation|prefix/, ['Mr', 'Mrs', 'Ms', 'Dr']],
  [/paymentmethod|paymentmode|paymenttype|payoutmethod/, ['Bank Transfer', 'Credit Card', 'Debit Card', 'Cash', 'UPI']],
  [/accounttype/, ['Savings', 'Current', 'Salary']],
  [/bank/, ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank']],
  [/currency/, ['INR', 'USD', 'EUR', 'GBP', 'AED']],
  [/country|nationality/, ['India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Singapore']],
  [/language/, ['English', 'Hindi', 'Tamil', 'Telugu', 'Arabic']],
  [/timezone/, ['IST', 'GMT', 'EST', 'PST', 'CET']],
  [/costcenter|costcentre/, ['Administration', 'Operations', 'Marketing', 'Research']],
  [/department/, ['Human Resources', 'Finance', 'Engineering', 'Sales', 'Operations']],
  [/designation|jobtitle|position/, ['Executive', 'Senior Executive', 'Manager', 'Director']],
  [/accesslevel|permission/, ['Read', 'Write', 'Delete', 'Approve']],
  [/role/, ['Admin', 'Manager', 'Employee']],
  [/expense/, ['Travel', 'Food', 'Accommodation', 'Office Supplies', 'Other']],
  [/leavetype/, ['Casual Leave', 'Sick Leave', 'Earned Leave']],
  [/documenttype|idtype|prooftype/, ['Passport', 'National ID', 'Driving License']],
  [/appliesto/, ['All Employees', 'Department', 'Role']],
  [/period|frequency/, ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly']],
  [/priority|severity/, ['Low', 'Medium', 'High', 'Critical']],
  [/userstatus|accountstatus/, ['Active', 'Inactive']],
  [/status/, screen => /activate/.test(screen)
    ? ['Active', 'Deactivated']
    : /approv|reject|reimburs|expense|claim|request/.test(screen) ? ['Pending', 'Approved', 'Rejected'] : ['Active', 'Inactive']],
  [/category/, screen => /expense|reimburs|claim/.test(screen)
    ? ['Travel', 'Food', 'Accommodation', 'Office Supplies', 'Other']
    : ['General', 'Standard', 'Premium']],
  [/month/, ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']],
  [/weekday|dayofweek|workingday/, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']],
  [/year/, ['2024', '2025', '2026', '2027']],
  [/manager|approver|employee|username|assignee|owner|^user/, ['John Smith', 'Priya Sharma', 'Ahmed Khan']],
  [/yesno|confirm|isactive|active$/, ['Yes', 'No']],
]

const letters = (v: string): string => v.toLowerCase().replace(/[^a-z0-9]/g, '')
const saveValue = (v: string): string => v.trim().toLowerCase().replace(/\+/g, ' positive').replace(/-$/, ' negative')
  .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || v.trim().toLowerCase()

export const option = (save: string, display: string = save): Option => ({ text: saveValue(save), value: display.trim().toUpperCase() })

/** Options that fit a component's name; a name nothing is known about gets "<NAME> 1..3". */
export function defaultOptions(nodeName: string, nodeLabel: string, screen: string): Option[] {
  const hit = BY_NAME.find(([re]) => re.test(letters(nodeName)) || re.test(letters(nodeLabel)))
  if (hit) return (typeof hit[1] === 'function' ? hit[1](screen.toLowerCase()) : hit[1]).map(v => option(v))
  const subject = (nodeLabel || nodeName).replace(/\b(select|choose|filter|by|type of|drop ?down|combo ?box)\b/gi, ' ').replace(/\s+/g, ' ').trim() || 'Option'
  return [1, 2, 3].map(i => option(`${subject} ${String(i)}`))
}

/** One saved entry ({text,value}, {save,display}, {value,label} or a string) in the required shape. */
function shaped(entry: unknown): Option | undefined {
  if (typeof entry === 'string' || typeof entry === 'number') return String(entry).trim() ? option(String(entry)) : undefined
  if (typeof entry !== 'object' || entry === null) return undefined
  const e = entry as Record<string, unknown>
  const [save, display] = e.text !== undefined ? [e.text, e.value] : [e.save ?? e.value, e.display ?? e.label ?? e.content]
  const first = String(save ?? display ?? '').trim()
  return first ? option(first, String(display ?? first)) : undefined
}

/** Gives every static dropdown / combobox of the screen options that fit its name (in place). */
export function fillStaticOptions(root: InputNode): void {
  const nodes: InputNode[] = []
  const walk = (n: InputNode): void => { nodes.push(n); for (const c of n.children ?? []) walk(c) }
  walk(root)
  const screen = nodes.map(n => n.nodeLabel).join(' ')
  for (const node of nodes) {
    if (node.nodeType !== 'dropdown' && node.nodeType !== 'combobox') continue
    const props: Record<string, unknown> = { ...node.props }
    if (props.static === false || props.dynamic === true) continue // options then come from data
    const stored = OPTION_KEYS.map(k => props[k]).find(v => Array.isArray(v) && v.length) as unknown[] | undefined
    const given = (stored ?? []).flatMap(e => shaped(e) ?? [])
    for (const key of OPTION_KEYS) delete props[key]
    node.props = { ...props, options: given.length ? given : defaultOptions(node.nodeName, node.nodeLabel, screen) }
  }
}
