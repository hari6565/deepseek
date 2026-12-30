// Node names are used like variable names, so every "nodeName" must be: lowercase, only a-z 0-9 and "_",
// and must not start with a number. Labels (what the user sees) are not touched.

const VALID = /^[a-z_][a-z0-9_]*$/

/** "Full Name" -> "full_name", "2FA Code" -> "n_2fa_code". A name that already follows the rules is kept. */
export function toVarName(raw: string, fallback = 'node'): string {
  if (VALID.test(raw)) return raw
  const name = raw.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  if (!name) return fallback === raw ? 'node' : toVarName(fallback)
  return /^[0-9]/.test(name) ? `n_${name}` : name
}
