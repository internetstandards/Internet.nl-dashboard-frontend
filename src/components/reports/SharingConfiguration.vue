<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <b-button
    size="sm" :variant="report.is_publicly_shared ? 'outline-success' : 'outline-secondary'"
    :aria-label="sharingTitle" aria-haspopup="dialog" @click="openSettings"
  >
    <i-bi-share class="me-1" aria-hidden="true" />
    {{ $t('domain.list.status.sharing') }} · {{ sharingStatus }}
  </b-button>
  <b-modal v-model="showSettings" scrollable>
    <template #title>
      {{ $t('domain.list.status.sharing') }} · {{ $t('chart.timeline.report') }} #{{ report.id }}
      <b-badge class="ms-1" :variant="report.is_publicly_shared ? 'success' : 'secondary'">
        {{ sharingStatus }}
      </b-badge>
    </template>

    <div ref="feedback">
      <server-response v-if="response && !loading" compact :message="success_message" :response="response" />
    </div>

    <fieldset :disabled="loading">
      <div v-if="report.is_publicly_shared" class="border-bottom pb-3 mb-3">
        <b-form-group
          class="mb-2" label-class="fw-semibold"
          :label="$t('report.sharing_configuration.shared_at_url')" :label-for="`share-url-${report.id}`"
        >
          <b-form-textarea
            :id="`share-url-${report.id}`" :model-value="shareUrl" readonly no-resize rows="2"
            @focus="$event.target.select()"
          />
        </b-form-group>
        <div class="d-flex flex-wrap gap-2">
          <router-link class="btn btn-outline-primary" :to="shareRoute" target="_blank">
            <i-bi-box-arrow-up-right aria-hidden="true" class="me-1" />
            {{ $t('report.sharing_configuration.open') }}
          </router-link>
          <b-button variant="outline-secondary" @click="update_report_code">
            <i-bi-arrow-repeat aria-hidden="true" class="me-1" />
            {{ $t('report.sharing_configuration.change_link') }}
          </b-button>
        </div>
        <small class="d-block mt-2">{{ $t('report.sharing_configuration.refresh_hint') }}</small>
      </div>

      <b-form-group
        class="mb-3" label-class="fw-semibold"
        :label="$t('report.sharing_configuration.configure_password')" :label-for="`share-code-${report.id}`"
        :description="passwordDescription"
      >
        <b-form-input :id="`share-code-${report.id}`" v-model="password" maxlength="64" />
      </b-form-group>
      <div v-if="report.is_publicly_shared" class="d-flex flex-wrap gap-2">
        <b-button
          variant="outline-primary" :disabled="!password || password === report.public_share_code"
          @click="update_share_code(password)"
        >
          {{ $t('report.sharing_configuration.set_password') }}
        </b-button>
        <b-button v-if="report.public_share_code" variant="outline-secondary" @click="update_share_code('')">
          {{ $t('report.sharing_configuration.remove_password') }}
        </b-button>
      </div>
      <b-button v-else variant="warning" @click="share">
        <i-bi-share class="me-1" aria-hidden="true" />
        {{ $t('report.sharing_configuration.share_to_anyone_with_url') }}
        {{ password ? $t('report.sharing_configuration.and_password') : '' }}
      </b-button>
    </fieldset>

    <template #footer="{ok}">
      <b-button v-if="report.is_publicly_shared" class="me-auto" variant="outline-danger" :disabled="loading" @click="unshare">
        {{ $t('report.sharing_configuration.stop_sharing') }}
      </b-button>
      <b-spinner v-if="loading" small :label="$t('app.loading.loading')" />
      <b-button variant="warning" class="px-4" :disabled="loading" @click="ok">OK</b-button>
    </template>
  </b-modal>
</template>
<script lang="ts">
import {requestError} from "@/requestError";
import http from "@/httpclient";

export default {
  props: {
    initialReport: {type: Object, required: true}
  },

  data() {
    return {
      report: {...this.initialReport},
      password: '',
      showSettings: false,
      loading: false,
      success_message: "",
      response: null,
    }
  },

  computed: {
    passwordDescription() {
      if (!this.report.is_publicly_shared) return this.$t('report.sharing_configuration.password_description')
      return this.report.public_share_code
        ? this.$t('report.sharing_configuration.with_password')
        : this.$t('report.sharing_configuration.without_password')
    },
    sharingStatus() {
      return this.report.is_publicly_shared
        ? this.$t('report.sharing_configuration.shared')
        : this.$t('report.sharing_configuration.not_shared')
    },
    sharingTitle() {
      return this.$t('report.sharing_configuration.title', [this.report.id, this.sharingStatus])
    },
    shareRoute() {
      return {name: 'shared_report', params: {report: this.report.public_report_code}}
    },
    shareUrl() {
      return new URL(this.$router.resolve(this.shareRoute).href, window.location.origin).href
    },
  },
  watch: {
    response: {
      flush: 'post',
      handler(response) {
        if (response) this.$refs.feedback?.scrollIntoView({block: 'nearest'})
      },
    },
  },
  methods: {
    openSettings() {
      this.password = this.report.public_share_code || ''
      this.response = null
      this.showSettings = true
    },
    share() {
      this.loading = true;
      const password = this.password
      http.post(`/api/v1/reports/${this.report.id}/share`, {
        'public_share_code': password
      }).then(data => {
        this.response = data;
        this.success_message = this.$t("report.sharing_configuration.response_shared");
        this.report.is_publicly_shared = data.data.is_publicly_shared;
        this.report.public_report_code = data.data.public_report_code;
        this.report.public_share_code = password;
        this.loading = false;
      }).catch(error => { this.response = requestError(error); this.loading = false; });
    },
    unshare() {
      this.loading = true;
      http.delete(`/api/v1/reports/${this.report.id}/share`).then(data => {
        this.response = data;
        this.success_message = this.$t("report.sharing_configuration.response_unshared");
        this.report.is_publicly_shared = data.data.is_publicly_shared;
        this.loading = false;
      }).catch(error => { this.response = requestError(error); this.loading = false; });
    },
    update_share_code(password) {
      this.loading = true;
      http.put(`/api/v1/reports/${this.report.id}/share/share-code`, {
        'public_share_code': password
      }).then(data => {
        this.response = data;
        this.success_message = this.$t("report.sharing_configuration.response_updated_share_code");
        this.report.public_share_code = data.data.public_share_code;
        this.password = this.report.public_share_code;
        this.loading = false;
      }).catch(error => { this.response = requestError(error); this.loading = false; });
    },
    update_report_code() {
      this.loading = true;
      http.put(`/api/v1/reports/${this.report.id}/share/report-code`, {'report_id': this.report.id}).then(data => {
        this.response = data;
        this.success_message = this.$t("report.sharing_configuration.response_updated_report_code");
        this.report.public_report_code = data.data.public_report_code;
        this.loading = false;
      }).catch(error => { this.response = requestError(error); this.loading = false; });
    }
  }
}
</script>
