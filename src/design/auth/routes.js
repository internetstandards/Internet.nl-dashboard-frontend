const pages = import.meta.glob('./*.vue')
const page = (name) => pages[`./${name}.vue`]
const anonymous = { requiresAnon: true }
const privatePage = { requiresAuth: true }
const signup = { ...anonymous, requiresSignupOpen: true }
export const designAccountPages = [
  ['', 'Home'],
  ['login', 'Login', anonymous],
  ['login/code', 'LoginCodeRequest', anonymous],
  ['login/code/confirm', 'LoginCodeConfirm', anonymous],
  ['signup', 'Signup', signup],
  ['signup/passkey', 'SignupPasskey', signup],
  ['signup/passkey/create', 'SignupPasskeyCreate', signup],
  ['provider/signup', 'ProviderSignup', signup],
  ['provider/callback', 'ProviderCallback'],
  ['providers', 'Providers', privatePage],
  ['email', 'Email', privatePage],
  ['verify-email', 'VerifyEmailGate'],
  ['verify-email/:key', 'VerifyEmail'],
  ['password/reset', 'PasswordResetRequest', anonymous],
  ['password/reset/confirm', 'PasswordResetConfirm', anonymous],
  ['password/reset/complete', 'PasswordResetComplete', anonymous],
  ['password/reset/key/:key', 'PasswordResetByKey', anonymous],
  ['password/change', 'PasswordChange', privatePage],
  ['logout', 'Logout'],
  ['reauthenticate', 'Reauthenticate', privatePage],
  ...['totp', 'recovery-codes', 'webauthn'].flatMap((method, index) => [
    [
      `authenticate/${method}`,
      ['AuthenticateTotp', 'AuthenticateRecoveryCodes', 'AuthenticateWebauthn'][index],
      anonymous,
    ],
    [
      `reauthenticate/${method}`,
      ['ReauthenticateTotp', 'ReauthenticateRecoveryCodes', 'ReauthenticateWebauthn'][index],
      privatePage,
    ],
  ]),
  ['2fa', 'MfaOverview', privatePage],
  ['2fa/totp/activate', 'MfaActivateTotp', privatePage],
  ['2fa/totp/deactivate', 'MfaDeactivateTotp', privatePage],
  ['2fa/recovery-codes', 'MfaRecoveryCodes', privatePage],
  ['2fa/recovery-codes/generate', 'MfaRecoveryCodesGenerate', privatePage],
  ['2fa/webauthn', 'MfaWebauthnList', privatePage],
  ['2fa/webauthn/add', 'MfaWebauthnAdd', privatePage],
  ['2fa/trust', 'MfaTrust', anonymous],
]
export const designAuthRoutes = [
  {
    path: '/account',
    component: () => import('../DesignAuthLayout.vue'),
    meta: { title: 'Authentication', allauth: true },
    children: designAccountPages.map(([path, name, meta]) => ({
      path:
        path === 'email' ||
        path === 'password/change' ||
        (path.startsWith('2fa') && path !== '2fa/trust')
          ? `/profile/authentication/${path}`
          : path,
      ...(path === 'email' ||
      path === 'password/change' ||
      (path.startsWith('2fa') && path !== '2fa/trust')
        ? { alias: `/account/${path}` }
        : path.startsWith('verify-email')
          ? { alias: `/profile/authentication/${path}` }
          : {}),
      name: `design-auth-${name}`,
      component: page(name),
      meta: { ...meta, ...(meta?.requiresAuth ? { access: 'private' } : {}) },
    })),
  },
  { path: '/login', redirect: (to) => ({ path: '/account/login', query: to.query }) },
  { path: '/authentication', redirect: '/account' },
  { path: '/profile/authentication', redirect: '/profile/authentication/email' },
  { path: '/account/sessions', redirect: '/account' },
  {
    path: '/profile/authentication/:auth_path(.*)*',
    redirect: (to) => ({
      path: `/account/${Array.isArray(to.params.auth_path) ? to.params.auth_path.join('/') : to.params.auth_path || 'email'}`,
      query: to.query,
      hash: to.hash,
    }),
  },
]
