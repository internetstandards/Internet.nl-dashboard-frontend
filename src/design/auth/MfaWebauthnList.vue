<template>
  <section>
    <h1>{{ $t('authentication.mfa_webauthn_list.title') }}</h1>
    <p class="design-section">
      {{ $t('authentication.mfa_webauthn_list.alert') }}
    </p>

    <DesignDataTable v-if="keys.length" :label="$t('Authentication')">
      <thead>
        <tr>
          <th>{{ $t('authentication.mfa_webauthn_list.table.name') }}</th>
          <th>{{ $t('authentication.mfa_webauthn_list.table.type') }}</th>
          <th>{{ $t('authentication.mfa_webauthn_list.table.created_at') }}</th>
          <th>{{ $t('authentication.mfa_webauthn_list.table.last_used_at') }}</th>
          <th>{{ $t('authentication.mfa_webauthn_list.table.actions') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="key in keys" :key="key.id">
          <td>
            <template v-if="editingId === key.id">
              <v-text-field
                v-model="editingName"
                :label="$t('authentication.mfa_webauthn_list.table.name')"
              />
              <div class="design-actions">
                <v-btn size="small" variant="flat" color="primary" @click="saveName(key)">{{
                  $t('authentication.mfa_webauthn_list.save')
                }}</v-btn>
                <v-btn size="small" variant="outlined" @click="cancelEdit">{{
                  $t('authentication.mfa_webauthn_list.cancel')
                }}</v-btn>
              </div>
            </template>
            <template v-else>
              {{ key.name }}
              <v-btn size="small" class="ms-2" variant="outlined" @click="startEdit(key)">{{
                $t('authentication.mfa_webauthn_list.edit')
              }}</v-btn>
            </template>
          </td>
          <td>
            {{
              key.is_passwordless
                ? $t('authentication.mfa_webauthn_list.type_passkey')
                : $t('authentication.mfa_webauthn_list.type_security_key')
            }}
          </td>
          <td>{{ humanize(key.created_at) }}</td>
          <td>
            {{
              key.last_used_at
                ? humanize(key.last_used_at)
                : $t('authentication.mfa_webauthn_list.unused')
            }}
          </td>
          <td>
            <v-btn
              size="small"
              variant="outlined"
              color="error"
              :disabled="loading"
              @click="deleteKey(key)"
              >{{ $t('authentication.mfa_webauthn_list.delete') }}</v-btn
            >
          </td>
        </tr>
      </tbody>
    </DesignDataTable>

    <p v-else>{{ $t('authentication.mfa_webauthn_list.none') }}</p>

    <div class="design-actions">
      <v-btn variant="flat" color="primary" :to="webauthnAddPath">{{
        $t('authentication.mfa_webauthn_list.add')
      }}</v-btn>
      <v-btn variant="outlined" :to="mfaOverviewPath">{{
        $t('authentication.mfa_webauthn_list.back')
      }}</v-btn>
    </div>
  </section>
</template>

<script setup>
import DesignDataTable from '../components/DesignDataTable.vue'
import { useRouter } from './navigation'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  AuthenticatorType,
  getAuthenticators,
  deleteWebAuthnCredential,
  updateWebAuthnCredential,
} from '@/allauth/lib/allauth'

const router = useRouter()
const route = useRoute()

const keys = ref([])
const loading = ref(false)
const editingId = ref(null)
const editingName = ref('')
const mfaOverviewPath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/2fa'
    : '/profile/authentication/2fa',
)
const webauthnAddPath = computed(() => `${mfaOverviewPath.value}/webauthn/add`)

onMounted(async () => {
  await refreshKeys()
})

function humanize(timestamp) {
  return new Date(timestamp * 1000).toLocaleString()
}

async function refreshKeys() {
  loading.value = true
  try {
    const response = await getAuthenticators()
    if (response.status === 200) {
      keys.value = response.data.filter(
        (authenticator) => authenticator.type === AuthenticatorType.WEBAUTHN,
      )
      if (!keys.value.length) {
        await router.replace(mfaOverviewPath.value)
      }
    }
  } finally {
    loading.value = false
  }
}

function startEdit(key) {
  editingId.value = key.id
  editingName.value = key.name
}

function cancelEdit() {
  editingId.value = null
  editingName.value = ''
}

async function saveName(key) {
  loading.value = true
  try {
    const response = await updateWebAuthnCredential(key.id, { name: editingName.value })
    if (response.status === 200) {
      key.name = editingName.value
      cancelEdit()
    }
  } finally {
    loading.value = false
  }
}

async function deleteKey(key) {
  loading.value = true
  try {
    const response = await deleteWebAuthnCredential([key.id])
    if (response.status === 200) {
      keys.value = keys.value.filter((entry) => entry.id !== key.id)
      if (!keys.value.length) {
        await router.replace(mfaOverviewPath.value)
      }
    }
  } finally {
    loading.value = false
  }
}
</script>
