<script setup>
import { computed, nextTick, ref, useId } from 'vue'
const props = defineProps({
  modelValue: { type: String, required: true },
  label: { type: String, required: true },
  title: { type: String, required: true },
  icon: { type: String, required: true },
  items: { type: Array, required: true },
  mobile: Boolean,
})
const emit = defineEmits(['update:modelValue'])
const open = ref(false)
const button = ref(null)
const menuId = `design-settings-${useId()}`
const selected = computed(() => props.items.find((item) => item.value === props.modelValue))
function choose(value) {
  emit('update:modelValue', value)
  close()
}
async function close() {
  open.value = false
  await nextTick()
  button.value?.$el?.focus()
}
</script>
<template>
  <div class="design-setting-dropdown" :class="{ 'is-mobile': mobile }">
    <template v-if="mobile">
      <v-btn
        ref="button"
        variant="text"
        class="design-settings-button"
        :aria-label="label"
        :aria-controls="menuId"
        :aria-expanded="open"
        @click="open = !open"
      >
        <span class="design-setting-title">{{ title }}</span
        ><span
          class="design-control-icon angle-down"
          :class="{ 'is-open': open }"
          aria-hidden="true"
        />
      </v-btn>
      <v-list
        v-if="open"
        :id="menuId"
        role="menu"
        :aria-label="title"
        class="design-settings-options"
        @keydown.esc.stop="close"
      >
        <v-list-item
          v-for="item in items"
          :key="item.value"
          role="menuitemradio"
          :aria-checked="modelValue === item.value"
          :lang="item.lang"
          :active="modelValue === item.value"
          @click="choose(item.value)"
        >
          <v-list-item-title>{{ item.title }}</v-list-item-title>
        </v-list-item>
      </v-list>
    </template>
    <v-menu v-else v-model="open" attach=".design-appbar" location="bottom center" :offset="20">
      <template #activator="{ props: menuProps }">
        <v-btn v-bind="menuProps" variant="text" class="design-settings-button" :aria-label="label">
          <span class="design-control-icon" :class="icon" aria-hidden="true" /><span>{{
            selected?.short || selected?.title
          }}</span
          ><span
            class="design-control-icon angle-down"
            :class="{ 'is-open': open }"
            aria-hidden="true"
          />
        </v-btn>
      </template>
      <v-list role="menu" :aria-label="title" class="design-settings-options">
        <v-list-item
          v-for="item in items"
          :key="item.value"
          role="menuitemradio"
          :aria-checked="modelValue === item.value"
          :lang="item.lang"
          :active="modelValue === item.value"
          @click="choose(item.value)"
        >
          <template #prepend
            ><span class="design-control-icon" :class="item.icon" aria-hidden="true"
          /></template>
          <v-list-item-title>{{ item.title }}</v-list-item-title>
          <template #append
            ><span class="design-control-icon angle-down design-option-arrow" aria-hidden="true"
          /></template>
        </v-list-item>
      </v-list>
    </v-menu>
  </div>
</template>
