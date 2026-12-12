<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <h3 class="text-base font-semibold text-slate-900 dark:text-white truncate flex items-center gap-2">
            <Tag class="w-4 h-4 text-sky-500 shrink-0" />
            <span class="truncate">{{ $t('tags.itemModalTitle', { name: itemName }) }}</span>
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {{ $t('tags.privateHint') }}
          </p>
        </div>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors shrink-0"
          @click="$emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <div class="p-6 space-y-4">
        <TagPicker
          v-model="selectedTagIds"
          :available-tags="localTags"
          :target-user-id="store.activeProfileId"
          @created="onTagCreated"
        />

        <p v-if="error" class="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
          {{ error }}
        </p>

        <div class="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
            @click="$emit('close')"
          >
            {{ $t('common.cancel') }}
          </button>
          <button
            type="button"
            :disabled="saving"
            class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            @click="save"
          >
            {{ saving ? $t('common.saving') : $t('common.save') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Tag, X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, showToast } from '../stores/app';
import TagPicker from './TagPicker.vue';

const props = defineProps({
  itemType: {
    type: String,
    required: true
  },
  itemId: {
    type: Number,
    required: true
  },
  itemName: {
    type: String,
    default: ''
  },
  initialTags: {
    type: Array,
    default: () => []
  },
  availableTags: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['close', 'saved']);
const { t } = useI18n();

const localTags = ref([...props.availableTags]);
const selectedTagIds = ref((props.initialTags || []).map((tg) => Number(tg.id)));
const saving = ref(false);
const error = ref('');

function onTagCreated(tag) {
  if (tag && !localTags.value.some((t) => Number(t.id) === Number(tag.id))) {
    localTags.value = [...localTags.value, tag];
  }
}

async function save() {
  saving.value = true;
  error.value = '';
  try {
    await api.setItemTags({
      item_type: props.itemType,
      item_id: props.itemId,
      tag_ids: selectedTagIds.value,
      user_id: isAdmin.value ? store.activeProfileId : undefined
    });
    showToast(t('tags.toast.assigned'), 'success');
    emit('saved');
    emit('close');
  } catch (err) {
    error.value = err.message || t('common.saveError');
  } finally {
    saving.value = false;
  }
}
</script>
