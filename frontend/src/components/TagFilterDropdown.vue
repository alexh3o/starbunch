<template>
  <div ref="rootRef" class="relative inline-block">
    <button
      type="button"
      class="inline-flex items-center gap-1.5 px-3 py-1.5 sb-control border text-xs font-medium transition-colors whitespace-nowrap"
      :class="
        modelValue.length > 0
          ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
          : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'
      "
      @click.stop="open = !open"
    >
      <Tag class="w-3.5 h-3.5 shrink-0" />
      <span>{{ buttonLabel }}</span>
      <ChevronDown class="w-3.5 h-3.5 opacity-70 shrink-0" />
    </button>

    <div
      v-if="open"
      class="absolute left-0 mt-1.5 z-40 w-60 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-2 space-y-1.5"
      @click.stop
    >
      <div class="flex items-center justify-between px-1 pb-1 border-b border-slate-100 dark:border-slate-800">
        <span class="text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {{ $t('tags.filterTitle') }}
        </span>
        <button
          v-if="modelValue.length > 0"
          type="button"
          class="text-[0.6875rem] font-medium text-sky-600 dark:text-sky-400 hover:underline"
          @click="clearAll"
        >
          {{ $t('tags.clearFilter') }}
        </button>
      </div>

      <div class="max-h-52 overflow-y-auto space-y-0.5">
        <label
          class="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <input
            type="checkbox"
            :checked="selectedSet.has(UNTAGGED_VALUE)"
            class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
            @change="toggle(UNTAGGED_VALUE)"
          />
          <span class="italic text-slate-500 dark:text-slate-400">{{ $t('tags.untagged') }}</span>
        </label>

        <label
          v-for="tag in tags"
          :key="tag.id"
          class="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <input
            type="checkbox"
            :checked="selectedSet.has(String(tag.id))"
            class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
            @change="toggle(String(tag.id))"
          />
          <span
            class="w-2.5 h-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: tag.color || '#64748b' }"
          />
          <span class="truncate flex-1">{{ tag.name }}</span>
        </label>

        <p v-if="tags.length === 0" class="px-2 py-2 text-xs text-slate-500 text-center">
          {{ $t('tags.emptyShort') }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ChevronDown, Tag } from 'lucide-vue-next';

const UNTAGGED_VALUE = '__untagged__';
const { t } = useI18n();

const props = defineProps({
  modelValue: {
    type: Array,
    default: () => []
  },
  tags: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['update:modelValue']);

const rootRef = ref(null);
const open = ref(false);

const selectedSet = computed(() => new Set((props.modelValue || []).map(String)));

const buttonLabel = computed(() => {
  const count = (props.modelValue || []).length;
  if (count === 0) return t('tags.allTags');
  if (count === 1) {
    const val = String(props.modelValue[0]);
    if (val === UNTAGGED_VALUE) return t('tags.untagged');
    const found = (props.tags || []).find((tg) => String(tg.id) === val);
    return found ? found.name : t('tags.selectedCount', { count });
  }
  return t('tags.selectedCount', { count });
});

function toggle(val) {
  const next = new Set(selectedSet.value);
  if (next.has(val)) next.delete(val);
  else next.add(val);
  emit('update:modelValue', [...next]);
}

function clearAll() {
  emit('update:modelValue', []);
}

function onClickOutside(event) {
  if (rootRef.value && !rootRef.value.contains(event.target)) {
    open.value = false;
  }
}

onMounted(() => document.addEventListener('click', onClickOutside));
onBeforeUnmount(() => document.removeEventListener('click', onClickOutside));
</script>
