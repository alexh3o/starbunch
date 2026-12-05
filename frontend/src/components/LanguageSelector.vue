<template>
  <div
    class="inline-flex items-center gap-1.5 sb-control bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
    :class="compact ? 'h-10 px-2.5' : 'h-10 px-3'"
    :title="$t('common.language')"
  >
    <Globe class="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
    <select
      :value="currentValue"
      :aria-label="$t('common.language')"
      class="bg-transparent text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer pr-1"
      @change="onChange"
    >
      <option
        v-for="loc in SUPPORTED_LOCALES"
        :key="loc.code"
        :value="loc.code"
        class="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
      >
        {{ compact ? loc.code.toUpperCase() : loc.label }}
      </option>
    </select>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Globe } from 'lucide-vue-next';
import { SUPPORTED_LOCALES } from '../locales';
import { store, changeLanguage, applyLanguage } from '../stores/app';

const props = defineProps({
  modelValue: {
    type: String,
    default: ''
  },
  compact: {
    type: Boolean,
    default: false
  },
  persist: {
    type: Boolean,
    default: true
  }
});

const emit = defineEmits(['update:modelValue', 'change']);

const currentValue = computed(() => props.modelValue || store.language);

async function onChange(event) {
  const next = event.target.value;
  emit('update:modelValue', next);
  emit('change', next);
  if (props.persist) {
    await changeLanguage(next);
  } else {
    applyLanguage(next);
  }
}
</script>
