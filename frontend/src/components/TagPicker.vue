<template>
  <div class="space-y-2">
    <!-- Étiquettes sélectionnées -->
    <div v-if="selectedTags.length > 0" class="flex flex-wrap gap-1.5">
      <span
        v-for="tag in selectedTags"
        :key="tag.id"
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors"
        :style="chipStyle(tag.color)"
      >
        <span
          class="w-2 h-2 rounded-full shrink-0"
          :style="{ backgroundColor: tag.color || '#64748b' }"
        />
        <span class="truncate max-w-[160px]">{{ tag.name }}</span>
        <button
          type="button"
          class="opacity-70 hover:opacity-100 transition-opacity"
          :title="$t('tags.removeFromItem')"
          @click="removeTag(tag.id)"
        >
          <X class="w-3 h-3" />
        </button>
      </span>
    </div>

    <!-- Recherche + création rapide -->
    <div class="relative">
      <div class="flex items-center gap-1.5">
        <input
          v-model="query"
          type="text"
          maxlength="40"
          :placeholder="$t('tags.pickerPlaceholder')"
          class="flex-1 min-w-0 px-3 py-1.5 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          @focus="open = true"
          @keydown.enter.prevent="onEnter"
          @keydown.esc="open = false"
        />
        <button
          v-if="open"
          type="button"
          class="px-2 py-1.5 sb-control text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          @click="open = false"
        >
          {{ $t('common.close') }}
        </button>
      </div>

      <div
        v-if="open"
        class="mt-1.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg space-y-2 max-h-56 overflow-y-auto"
      >
        <div v-if="filteredAvailable.length > 0" class="flex flex-wrap gap-1.5">
          <button
            v-for="tag in filteredAvailable"
            :key="tag.id"
            type="button"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-sky-400 text-slate-700 dark:text-slate-200 transition-colors"
            @click="addTag(tag.id)"
          >
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: tag.color || '#64748b' }"
            />
            <span>{{ tag.name }}</span>
          </button>
        </div>

        <p v-else-if="!canCreateQuery" class="text-xs text-slate-500 px-1 py-0.5">
          {{ $t('tags.emptyAvailable') }}
        </p>

        <!-- Création rapide d'une nouvelle étiquette -->
        <div v-if="canCreateQuery" class="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[0.6875rem] text-slate-500 dark:text-slate-400 mr-1">{{ $t('tags.colorLabel') }}</span>
            <button
              v-for="swatch in TAG_COLORS"
              :key="swatch"
              type="button"
              class="w-4 h-4 rounded-full border transition-transform"
              :class="newColor === swatch ? 'scale-125 border-slate-900 dark:border-white' : 'border-transparent opacity-80 hover:opacity-100'"
              :style="{ backgroundColor: swatch }"
              @click="newColor = newColor === swatch ? '' : swatch"
            />
          </div>
          <button
            type="button"
            :disabled="creating"
            class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-semibold transition-colors disabled:opacity-50"
            @click="createAndSelect"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>{{ $t('tags.createQuery', { name: query.trim() }) }}</span>
          </button>
        </div>

        <p v-if="error" class="text-xs text-rose-600 dark:text-rose-400 px-1">
          {{ error }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Plus, X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, loadUserTags } from '../stores/app';

const TAG_COLORS = [
  '#0ea5e9',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#64748b'
];

const props = defineProps({
  modelValue: {
    type: Array,
    default: () => []
  },
  availableTags: {
    type: Array,
    default: () => []
  },
  targetUserId: {
    type: Number,
    default: null
  }
});

const emit = defineEmits(['update:modelValue', 'created']);

const query = ref('');
const open = ref(false);
const creating = ref(false);
const newColor = ref('#0ea5e9');
const error = ref('');

const selectedSet = computed(() => new Set((props.modelValue || []).map(Number)));

const selectedTags = computed(() => {
  const byId = new Map((props.availableTags || []).map((t) => [Number(t.id), t]));
  return (props.modelValue || [])
    .map((id) => byId.get(Number(id)))
    .filter(Boolean);
});

const filteredAvailable = computed(() => {
  const q = query.value.trim().toLowerCase();
  return (props.availableTags || []).filter((t) => {
    if (selectedSet.value.has(Number(t.id))) return false;
    if (!q) return true;
    return t.name.toLowerCase().includes(q);
  });
});

const canCreateQuery = computed(() => {
  const trimmed = query.value.trim();
  if (!trimmed) return false;
  return !(props.availableTags || []).some((t) => t.name.toLowerCase() === trimmed.toLowerCase());
});

function chipStyle(color) {
  if (!color) {
    return {
      backgroundColor: 'rgba(100, 116, 139, 0.14)',
      borderColor: 'rgba(100, 116, 139, 0.35)'
    };
  }
  return {
    backgroundColor: `${color}1f`,
    borderColor: `${color}55`
  };
}

function addTag(id) {
  const next = new Set(props.modelValue || []);
  next.add(Number(id));
  emit('update:modelValue', [...next]);
  query.value = '';
  error.value = '';
}

function removeTag(id) {
  const next = (props.modelValue || []).filter((v) => Number(v) !== Number(id));
  emit('update:modelValue', next);
}

async function onEnter() {
  if (filteredAvailable.value.length > 0 && !canCreateQuery.value) {
    addTag(filteredAvailable.value[0].id);
    return;
  }
  if (canCreateQuery.value) {
    await createAndSelect();
  }
}

async function createAndSelect() {
  const name = query.value.trim();
  if (!name || creating.value) return;
  error.value = '';
  creating.value = true;
  try {
    const userId = isAdmin.value ? (props.targetUserId || store.activeProfileId) : undefined;
    const res = await api.createTag({
      name,
      color: newColor.value || '',
      user_id: userId
    });
    const created = res?.tag;
    await loadUserTags();
    if (created?.id) {
      emit('created', created);
      addTag(created.id);
    }
  } catch (err) {
    error.value = err.message || '';
  } finally {
    creating.value = false;
  }
}
</script>
