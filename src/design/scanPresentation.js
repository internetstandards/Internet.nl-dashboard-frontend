export const scanStages = {
  requested: 5,
  'discovering endpoints': 7,
  'discovered endpoints': 10,
  'retrieving scannable urls': 12,
  'retrieved scannable urls': 15,
  'registering scan at internet.nl': 17,
  'registered scan at internet.nl': 20,
  'running scan': 25,
  registered: 25,
  'scan results ready': 50,
  'importing scan results': 60,
  'imported scan results': 65,
  'storing scan results': 70,
  'processing scan results': 72,
  'scan results stored': 74,
  'creating report': 75,
  'created report': 80,
  'sending mail': 90,
  'sent mail': 95,
  'skipped sending mail: no mail server configured': 95,
  'skipped sending mail: no e-mail addresses associated with account': 95,
  finished: 100,
  cancelled: 100,
}
export function scanPresentation(scan) {
  const state = scan.state || scan.log?.[0]?.state || 'requested'
  const cancelled = state.startsWith('cancelled')
  const finished = state === 'finished' || (scan.finished && !cancelled)
  const error = !cancelled && /error|timeout/i.test(state)
  return {
    state,
    cancelled,
    finished,
    error,
    active: !cancelled && !finished,
    progress: scanStages[state] ?? null,
    color: cancelled ? 'warning' : error ? 'error' : finished ? 'success' : 'info',
  }
}
