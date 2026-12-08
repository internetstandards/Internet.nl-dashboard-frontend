<script setup>
import { computed, provide, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useTheme, useLocale } from 'vuetify'
import { provideDesignPreferences } from './preferences'
import DesignProfileMenu from './components/DesignProfileMenu.vue'
import { useScans } from './scansQuery'
import DesignAccessGate from './components/DesignAccessGate.vue'
import { adminNavigation } from './adminNavigation'

const { skin, mode, themeName, dashboard } = provideDesignPreferences()
const { t, locale } = useI18n()
const vuetifyLocale = useLocale()
const theme = useTheme()
const route = useRoute()
const drawer = ref(false)
const notification = ref('')
provide('designNotify', (message) => {
  notification.value = message
})
const wideContent = ref(false)
provide('designWideContent', wideContent)
const branded = computed(() => skin.value === 'internetnl')
const { runningCount } = useScans()
const adminExpanded = ref(false)
const footerColor = computed(() =>
  branded.value
    ? mode.value === 'dark'
      ? '#22363c'
      : '#037584'
    : theme.current.value.colors.surface,
)
const defaults = computed(() =>
  branded.value
    ? { VCard: { rounded: 'lg' }, VExpansionPanel: { rounded: 'lg' }, VBtn: { rounded: 'lg' } }
    : {},
)
const navigation = computed(() => [
  ...(dashboard.user.is_authenticated
    ? []
    : [
        { title: t('Home'), icon: '$home', to: '/home', name: 'design-home' },
        { title: t('Demo'), icon: '$help', to: '/demo', name: 'design-demo' },
      ]),
  ...(dashboard.user.is_authenticated
    ? [
        { title: t('Domains'), icon: '$folder', to: '/domains', name: 'design-domains' },
        { title: t('Scans'), icon: '$search', to: '/scans', name: 'design-scans' },
      ]
    : []),
  { title: t('Reports'), icon: '$report', to: '/reports', name: 'design-reports' },
])
function active(item) {
  return (
    route.name === item.name ||
    (item.name === 'design-reports' &&
      ['design-report', 'design-shared-report', 'design-published', 'design-latest'].includes(
        route.name,
      ))
  )
}
watch(themeName, (name) => theme.change(name), { immediate: true })
watch(
  () => route.path,
  () => {
    drawer.value = false
  },
)
watchEffect(() => {
  vuetifyLocale.current.value = locale.value
  document.documentElement.style.colorScheme = mode.value
  document.documentElement.lang = locale.value
  document.body.style.backgroundColor = footerColor.value
  document.documentElement.style.backgroundColor = footerColor.value
  document.documentElement.dataset.designSkin = skin.value
  document.body.classList.toggle('design-branded', branded.value)
  document.querySelector('meta[name="theme-color"]').content = theme.current.value.colors.background
  document.title = `${t(route.meta.title || 'Design')} · ${branded.value ? 'Internet.nl Dashboard' : 'Dashboard'}`
})
</script>
<template>
  <v-app
    class="design-app"
    :class="{ 'design-branded': branded, 'design-admin-user': dashboard.user.is_superuser }"
  >
    <v-defaults-provider :defaults="defaults">
      <a class="design-skip" href="#design-content">{{ t('Skip to content') }}</a>
      <v-app-bar class="design-appbar" color="surface" :elevation="0" height="80" border="b">
        <div class="design-nav-wrap">
          <v-app-bar-nav-icon
            class="design-mobile-menu"
            :aria-label="t('Open navigation')"
            aria-controls="design-navigation"
            :aria-expanded="drawer"
            @click="drawer = !drawer"
          />
          <router-link
            class="design-brand"
            :to="dashboard.user.is_authenticated ? '/domains' : '/home'"
            :aria-label="t('Dashboard home')"
          >
            <img
              v-if="branded"
              :src="`/design-assets/logo${mode === 'dark' ? '-dark' : ''}.svg`"
              alt="Internet.nl"
              width="158"
              height="42"
            />
            <span v-else class="design-neutral-title">Dashboard</span>
            <span v-if="branded" class="design-brand-description">Dashboard</span>
          </router-link>
          <nav class="design-desktop-nav" :aria-label="t('Main navigation')">
            <v-btn
              v-for="item in navigation"
              :key="item.title"
              :to="item.to"
              :href="item.href"
              :active="active(item)"
              :prepend-icon="item.icon"
              variant="text"
              :color="active(item) ? 'secondary' : undefined"
              >{{ item.title
              }}<span v-if="item.name === 'design-scans' && runningCount" class="design-scan-count"
                >{{ runningCount
                }}<span class="design-visually-hidden"> {{ t('running scans') }}</span></span
              ></v-btn
            >
            <v-menu v-if="dashboard.user.is_superuser" attach=".design-appbar">
              <template #activator="{ props: menuProps }"
                ><v-btn
                  v-bind="menuProps"
                  variant="text"
                  prepend-icon="$shield"
                  append-icon="$chevron"
                  :active="route.meta.access === 'admin'"
                  :aria-label="t('Admin')"
                  >{{ t('Admin') }}</v-btn
                ></template
              >
              <v-list role="menu" :aria-label="t('Administration')"
                ><v-list-item
                  v-for="item in adminNavigation"
                  :key="item.to"
                  role="menuitem"
                  :to="item.to"
                  :title="t(item.title)"
              /></v-list>
            </v-menu>
          </nav>
          <DesignProfileMenu />
        </div>
      </v-app-bar>
      <v-navigation-drawer
        id="design-navigation"
        v-model="drawer"
        temporary
        disable-route-watcher
        class="design-drawer"
        :inert="!drawer"
        :aria-hidden="!drawer"
        :aria-label="t('Main navigation')"
        :width="360"
      >
        <v-btn
          icon="$close"
          variant="text"
          class="design-drawer-close"
          :aria-label="t('Close navigation')"
          @click="drawer = false"
        />
        <v-list role="presentation">
          <v-list-item
            v-for="item in navigation"
            :key="item.title"
            :title="item.title"
            :to="item.to"
            :href="item.href"
            :prepend-icon="item.icon"
            @click="drawer = false"
            ><template #append
              ><span v-if="item.name === 'design-scans' && runningCount" class="design-scan-count"
                >{{ runningCount
                }}<span class="design-visually-hidden"> {{ t('running scans') }}</span></span
              ></template
            ></v-list-item
          >
        </v-list>
        <template v-if="dashboard.user.is_superuser">
          <v-btn
            class="design-drawer-admin"
            variant="text"
            block
            prepend-icon="$shield"
            append-icon="$chevron"
            :aria-expanded="adminExpanded"
            aria-controls="design-drawer-admin-links"
            @click="adminExpanded = !adminExpanded"
            >{{ t('Administration') }}</v-btn
          >
          <v-list v-if="adminExpanded" id="design-drawer-admin-links" role="presentation"
            ><v-list-item
              v-for="item in adminNavigation"
              :key="item.to"
              :title="t(item.title)"
              :to="item.to"
              @click="drawer = false"
          /></v-list>
        </template>
      </v-navigation-drawer>
      <v-main tag="div">
        <main
          id="design-content"
          class="design-content"
          :class="{ 'design-content--wide': wideContent }"
          tabindex="-1"
        >
          <DesignAccessGate :access="route.meta.access || 'public'">
            <nav
              v-if="route.meta.access === 'admin'"
              class="design-admin-nav"
              :aria-label="t('Administration pages')"
            >
              <v-btn
                v-for="item in adminNavigation"
                :key="item.to"
                :to="item.to"
                variant="text"
                :active="route.path === item.to"
                >{{ t(item.title) }}</v-btn
              >
            </nav>
            <router-view v-slot="{ Component }"
              ><component
                :is="Component"
                :key="`${route.name}:${route.params.report || route.params.account || ''}:${dashboard.user.account_id || 'guest'}`"
            /></router-view>
          </DesignAccessGate>
        </main>
      </v-main>
      <v-footer class="design-footer" :color="footerColor" border="t">
        <div class="design-footer-inner">
          <div>
            <img
              v-if="branded"
              src="/design-assets/logo-dark.svg"
              alt="Internet.nl"
              width="150"
              height="40"
            /><strong v-else>Dashboard</strong>
            <p>
              {{
                t(
                  branded
                    ? 'Working together for a more reliable Internet.'
                    : 'Your workspace for Internet standards.',
                )
              }}
            </p>
          </div>
          <nav class="design-footer-links" :aria-label="t('Footer navigation')">
            <router-link to="/home">{{ t('Home') }}</router-link>
            <router-link to="/demo">{{ t('Demo') }}</router-link>
            <template v-if="branded"
              ><a href="https://internet.nl/privacy/">{{ t('Privacy') }}</a
              ><a href="https://internet.nl/accessibility/">{{ t('Accessibility') }}</a
              ><a href="https://internet.nl/disclosure/">{{
                t('Report a vulnerability')
              }}</a></template
            >
          </nav>
        </div>
      </v-footer>
      <v-snackbar
        :model-value="!!notification"
        :timeout="5000"
        @update:model-value="!$event && (notification = '')"
        >{{ notification
        }}<template #actions
          ><v-btn
            icon="$close"
            variant="text"
            :aria-label="t('Dismiss notification')"
            @click="notification = ''" /></template
      ></v-snackbar>
    </v-defaults-provider>
  </v-app>
</template>
