<template>
  <div class="space-y-2">
    <!-- Étiquettes sélectionnées -->
    <div v-if="modelValue.length > 0" class="flex flex-wrap gap-1.5">
      <span
        v-for="(tag, idx) in modelValue"
        :key="tag.id || tag.name"
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors"
        :class="
          tag.is_primary
            ? 'bg-sky-500/15 border-sky-500/50 text-sky-700 dark:text-sky-200'
            : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
        "
      >
        <button
          type="button"
          class="inline-flex items-center transition-colors"
          :class="
            tag.is_primary
              ? 'text-amber-500 dark:text-amber-300'
              : 'text-slate-400 hover:text-amber-500 dark:hover:text-amber-300'
          "
          :title="tag.is_primary ? $t('categories.picker.primaryActive') : $t('categories.picker.setPrimary')"
          @click="togglePrimary(idx)"
        >
          <Star class="w-3.5 h-3.5" :class="tag.is_primary ? 'fill-current' : ''" />
        </button>
        <CategoryIcon v-if="tag.icon" :icon="tag.icon" icon-class="w-3.5 h-3.5 shrink-0" emoji-class="text-xs leading-none" />
        <span>{{ tag.name }}</span>
        <button
          type="button"
          class="ml-0.5 text-slate-400 hover:text-rose-500 dark:hover:text-rose-300 inline-flex items-center"
          :title="$t('categories.picker.removeTag')"
          @click="removeTag(idx)"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </span>
    </div>

    <!-- Champ de recherche / ajout -->
    <div class="relative">
      <input
        v-model="query"
        type="text"
        maxlength="60"
        autocomplete="off"
        :placeholder="placeholder || $t('categories.picker.placeholder')"
        class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        @focus="openDropdown"
        @input="openDropdown"
        @blur="closeDropdown"
        @keydown.down.prevent="moveHighlight(1)"
        @keydown.up.prevent="moveHighlight(-1)"
        @keydown.enter="onEnter"
        @keydown.esc="dropdownOpen = false"
      />

      <ul
        v-if="dropdownOpen && (suggestions.length > 0 || canCreateFromQuery)"
        class="absolute z-30 mt-1 w-full max-h-56 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1"
      >
        <li
          v-for="(cat, idx) in suggestions"
          :key="cat.id || cat.name"
          class="px-3 py-2 flex items-center justify-between gap-2 text-sm cursor-pointer"
          :class="
            idx === highlighted
              ? 'bg-sky-500/15 text-sky-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          "
          @mousedown.prevent="addCategory(cat)"
          @mouseenter="highlighted = idx"
        >
          <span class="truncate inline-flex items-center gap-1.5">
            <CategoryIcon v-if="cat.icon" :icon="cat.icon" icon-class="w-3.5 h-3.5 shrink-0" emoji-class="text-sm leading-none" />
            <span>{{ cat.name }}</span>
          </span>
          <span v-if="cat.site_count !== undefined" class="shrink-0 text-xs text-slate-400 dark:text-slate-500">
            {{ $t('categories.picker.siteCount', { count: cat.site_count }) }}
          </span>
        </li>

        <li
          v-if="canCreateFromQuery"
          class="px-3 py-2 flex items-center gap-2 text-sm cursor-pointer border-t border-slate-100 dark:border-slate-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
          @mousedown.prevent="createFromQuery"
        >
          <span>{{ $t('categories.picker.createQuery', { name: query.trim() }) }}</span>
        </li>
      </ul>
    </div>

    <p class="text-[0.6875rem] text-slate-500 dark:text-slate-500 inline-flex items-center gap-1 flex-wrap">
      <span>{{ $t('categories.picker.primaryHintPrefix') }}</span>
      <Star class="w-3 h-3 inline text-amber-500 fill-current" />
      <span>{{ $t('categories.picker.primaryHintSuffix') }}</span>
    </p>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Star, X } from 'lucide-vue-next';
import CategoryIcon from './CategoryIcon.vue';
import { getAppBcp47 } from '../i18n';

const props = defineProps({
  modelValue: {
    type: Array,
    default: () => []
  },
  availableCategories: {
    type: Array,
    default: () => []
  },
  allowCreate: {
    type: Boolean,
    default: true
  },
  placeholder: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['update:modelValue']);

const query = ref('');
const dropdownOpen = ref(false);
const highlighted = ref(-1);

const selectedNamesLower = computed(() =>
  new Set(props.modelValue.map((t) => String(t.name || '').trim().toLowerCase()))
);

const suggestions = computed(() => {
  const q = query.value.trim().toLowerCase();
  return props.availableCategories
    .filter((c) => {
      const nameLower = String(c.name || '').trim().toLowerCase();
      if (selectedNamesLower.value.has(nameLower)) return false;
      return !q || nameLower.includes(q);
    })
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, getAppBcp47()));
});

const canCreateFromQuery = computed(() => {
  if (!props.allowCreate) return false;
  const trimmed = query.value.trim();
  if (!trimmed || trimmed.length > 60) return false;
  const lower = trimmed.toLowerCase();
  if (selectedNamesLower.value.has(lower)) return false;
  return !props.availableCategories.some((c) => c.name.toLowerCase() === lower);
});

function openDropdown() {
  dropdownOpen.value = true;
  highlighted.value = -1;
}

function closeDropdown() {
  dropdownOpen.value = false;
}

function moveHighlight(delta) {
  if (!dropdownOpen.value) {
    dropdownOpen.value = true;
    return;
  }
  const count = suggestions.value.length;
  if (count === 0) return;
  highlighted.value = (highlighted.value + delta + count) % count;
}

function addCategory(cat) {
  const next = props.modelValue.map((t) => ({ ...t }));
  const hasPrimary = next.some((t) => t.is_primary);
  next.push({
    id: cat.id || null,
    name: cat.name,
    icon: cat.icon || '',
    color: cat.color || '',
    is_primary: !hasPrimary && next.length === 0
  });
  emit('update:modelValue', next);
  query.value = '';
  dropdownOpen.value = false;
}

function createFromQuery() {
  const trimmed = query.value.trim();
  if (!trimmed) return;
  addCategory({ id: null, name: trimmed, icon: '', color: '' });
}

function onEnter(event) {
  if (dropdownOpen.value && highlighted.value >= 0 && suggestions.value[highlighted.value]) {
    event.preventDefault();
    addCategory(suggestions.value[highlighted.value]);
    return;
  }
  if (canCreateFromQuery.value) {
    event.preventDefault();
    createFromQuery();
  } else if (suggestions.value.length === 1 && query.value.trim() !== '') {
    event.preventDefault();
    addCategory(suggestions.value[0]);
  }
}

function togglePrimary(idx) {
  const currentlyPrimary = Boolean(props.modelValue[idx]?.is_primary);
  const next = props.modelValue.map((t, i) => ({
    ...t,
    is_primary: currentlyPrimary ? false : i === idx
  }));
  emit('update:modelValue', next);
}

function removeTag(idx) {
  const next = props.modelValue.filter((_, i) => i !== idx).map((t) => ({ ...t }));
  emit('update:modelValue', next);
}
</script>
