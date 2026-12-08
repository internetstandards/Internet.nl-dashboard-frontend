const key = (id) => `internetnl:design-report-code:${id}`
export function storedReportCode(id) {
  try {
    return sessionStorage.getItem(key(id)) || ''
  } catch {
    return ''
  }
}
export function rememberReportCode(id, code) {
  // Keep access through reloads in this tab, without codes in URLs or query keys.
  try {
    sessionStorage.setItem(key(id), code)
  } catch {
    /* Storage is optional. */
  }
}
