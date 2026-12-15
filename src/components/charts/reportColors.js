// SPDX-License-Identifier: Apache-2.0

// Primary report followed by the two comparison slots.
export const comparisonColors = ['#154273', '#00746f', '#803c75']

export const ratingColors = {
  pct_ok: '#009E46',
  pct_low: '#08236B',
  pct_medium: '#FFAA56',
  pct_high: '#A71810',
  pct_not_testable: 'rgba(109,109,109,0.8)',
  pct_not_applicable: 'rgba(41,41,41,0.73)',
  pct_error_in_test: 'rgba(41,41,41,0.73)',
}

export const donutColors = {
  ...ratingColors,
  score: '#05BFD6',
  rest: '#FFAC40',
  internetnlscore: '#05BFD6',
  internetnlscore_rest: '#FFAC40',
  clear: 'transparent',
}
