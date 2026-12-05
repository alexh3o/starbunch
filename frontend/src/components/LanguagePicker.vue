<template>
  <div class="space-y-2">
    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="lang in allOptions"
        :key="lang.code"
        type="button"
        class="px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors"
        :class="
          selectedSet.has(lang.code)
            ? 'bg-sky-500/20 border-sky-500/60 text-sky-700 dark:text-sky-200'
            : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        "
        :title="lang.label"
        @click="toggle(lang.code)"
      >
        {{ lang.code.toUpperCase() }}
        <span class="hidden sm:inline text-[0.6875rem] opacity-75 ml-0.5">{{ lang.label !== lang.code.toUpperCase() ? `· ${lang.label}` : '' }}</span>
      </button>
    </div>

    <div class="flex items-center gap-2">
      <input
        v-model="customCode"
        type="text"
        maxlength="10"
        :placeholder="$t('languages.picker.otherPlaceholder')"
        class="w-48 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        @keydown.enter.prevent="addCustom"
      />
      <button
        type="button"
        class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
        @click="addCustom"
      >
        {{ $t('languages.picker.addCustom') }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { store } from '../stores/app';
import { LANGUAGE_PRESETS, getLanguageName } from '../utils/languages';

const props = defineProps({
  modelValue: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['update:modelValue']);
const customCode = ref('');

const selectedSet = computed(() => new Set(props.modelValue.map((c) => String(c).toLowerCase())));

const baseOptions = computed(() => {
  if (Array.isArray(store.languageTags) && store.languageTags.length > 0) {
    return store.languageTags.map((l) => ({ code: l.code.toLowerCase(), label: l.name }));
  }
  return LANGUAGE_PRESETS;
});

const allOptions = computed(() => {
  const presetCodes = new Set(baseOptions.value.map((l) => l.code));
  const extras = props.modelValue
    .map((c) => String(c).toLowerCase())
    .filter((c) => c && !presetCodes.has(c))
    .map((c) => ({ code: c, label: getLanguageName(c) }));
  return [...baseOptions.value, ...extras];
});

function toggle(code) {
  const normalized = code.toLowerCase();
  const next = selectedSet.value.has(normalized)
    ? props.modelValue.filter((c) => c.toLowerCase() !== normalized)
    : [...props.modelValue, normalized];
  emit('update:modelValue', next);
}

function addCustom() {
  const code = customCode.value.trim().toLowerCase();
  if (!code || !/^[a-z]{2,5}(-[a-z0-9]{2,4})?$/.test(code)) return;
  if (!selectedSet.value.has(code)) {
    emit('update:modelValue', [...props.modelValue, code]);
  }
  customCode.value = '';
}
</script>
