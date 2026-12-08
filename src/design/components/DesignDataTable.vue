<script setup>
defineOptions({ inheritAttrs: false })
defineProps({ label: { type: String, required: true } })
</script>
<template>
  <v-table v-bind="$attrs"
    ><template #wrapper
      ><div class="v-table__wrapper" tabindex="0" role="region" :aria-label="label">
        <table>
          <slot />
        </table></div></template
  ></v-table>
</template>
