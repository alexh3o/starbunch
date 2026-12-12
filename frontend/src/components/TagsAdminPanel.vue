<template>
  <div class="space-y-4">
    <!-- Formulaire de création d'étiquette -->
    <form
      class="p-4 sb-card sb-card-surface sb-card-border border shadow-sm space-y-3"
      @submit.prevent="createTag"
    >
      <div class="flex flex-wrap items-center gap-2.5">
        <input
          v-model="newTag.name"
          type="text"
          maxlength="40"
          :placeholder="$t('tags.admin.namePlaceholder')"
          class="flex-1 min-w-[200px] px-3.5 py-2 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            v-for="swatch in TAG_COLORS"
            :key="swatch"
            type="button"
            class="w-5 h-5 rounded-full border-2 transition-transform"
            :class="newTag.color === swatch ? 'scale-110 border-slate-900 dark:border-white' : 'border-transparent opacity-80 hover:opacity-100'"
            :style="{ backgroundColor: swatch }"
            @click="newTag.color = swatch"
          />
          <input
            v-model="newTag.color"
            type="color"
            class="w-6 h-6 rounded cursor-pointer bg-transparent border border-slate-300 dark:border-slate-700"
            :title="$t('tags.colorLabel')"
          />
        </div>
        <button
          type="submit"
          :disabled="saving || !newTag.name.trim()"
          class="inline-flex items-center gap-1.5 px-4 py-2 sb-control bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors shrink-0"
        >
          <Plus class="w-4 h-4" />
          <span>{{ $t('common.add') }}</span>
        </button>
      </div>
      <p v-if="error" class="text-xs text-rose-600 dark:text-rose-400">{{ error }}</p>
    </form>

    <!-- Liste des étiquettes -->
    <div
      v-if="tags.length === 0"
      class="py-10 px-6 text-center sb-card sb-card-surface sb-card-border border border-dashed text-sm text-slate-500 dark:text-slate-400"
    >
      {{ $t('tags.admin.empty') }}
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <div
        v-for="tag in tags"
        :key="tag.id"
        class="p-3.5 sb-card sb-card-surface sb-card-border border shadow-sm flex flex-col gap-2.5"
      >
        <template v-if="editingId === tag.id">
          <div class="space-y-2">
            <input
              v-model="editForm.name"
              type="text"
              maxlength="40"
              class="w-full px-3 py-1.5 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              @keydown.enter.prevent="saveEdit(tag)"
              @keydown.esc.prevent="cancelEdit"
            />
            <div class="flex items-center gap-1.5 flex-wrap">
              <button
                v-for="swatch in TAG_COLORS"
                :key="swatch"
                type="button"
                class="w-4 h-4 rounded-full border-2 transition-transform"
                :class="editForm.color === swatch ? 'scale-110 border-slate-900 dark:border-white' : 'border-transparent opacity-80 hover:opacity-100'"
                :style="{ backgroundColor: swatch }"
                @click="editForm.color = swatch"
              />
              <input
                v-model="editForm.color"
                type="color"
                class="w-5 h-5 rounded cursor-pointer bg-transparent border border-slate-300 dark:border-slate-700"
              />
            </div>
            <div class="flex items-center justify-end gap-1.5">
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium"
                @click="cancelEdit"
              >
                {{ $t('common.cancel') }}
              </button>
              <button
                type="button"
                :disabled="saving || !editForm.name.trim()"
                class="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold disabled:opacity-50"
                @click="saveEdit(tag)"
              >
                {{ $t('common.save') }}
              </button>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="flex items-center justify-between gap-2">
            <span
              class="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-sm font-medium border min-w-0"
              :style="chipStyle(tag.color)"
            >
              <span
                class="w-2.5 h-2.5 rounded-full shrink-0"
                :style="{ backgroundColor: tag.color || '#64748b' }"
              />
              <span class="truncate">{{ tag.name }}</span>
            </span>

            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                class="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                :title="$t('common.edit')"
                @click="startEdit(tag)"
              >
                <Pencil class="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                class="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                :title="$t('common.delete')"
                @click="removeTag(tag)"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>{{ $t('tags.admin.siteCount', { count: tag.site_count || 0 }, tag.site_count || 0) }}</span>
            <span>·</span>
            <span>{{ $t('tags.admin.categoryCount', { count: tag.category_count || 0 }, tag.category_count || 0) }}</span>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, showToast } from '../stores/app';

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
  tags: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['changed']);
const { t } = useI18n();

const newTag = reactive({ name: '', color: '#0ea5e9' });
const editingId = ref(null);
const editForm = reactive({ name: '', color: '#0ea5e9' });
const saving = ref(false);
const error = ref('');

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

async function createTag() {
  const name = newTag.name.trim();
  if (!name || saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    await api.createTag({
      name,
      color: newTag.color || '',
      user_id: isAdmin.value ? store.activeProfileId : undefined
    });
    newTag.name = '';
    showToast(t('tags.toast.created'), 'success');
    emit('changed');
  } catch (err) {
    error.value = err.message || t('common.saveError');
  } finally {
    saving.value = false;
  }
}

function startEdit(tag) {
  editingId.value = tag.id;
  editForm.name = tag.name;
  editForm.color = tag.color || '#64748b';
  error.value = '';
}

function cancelEdit() {
  editingId.value = null;
}

async function saveEdit(tag) {
  const name = editForm.name.trim();
  if (!name || saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    await api.updateTag(tag.id, {
      name,
      color: editForm.color || ''
    });
    editingId.value = null;
    showToast(t('tags.toast.updated'), 'success');
    emit('changed');
  } catch (err) {
    error.value = err.message || t('common.updateError');
  } finally {
    saving.value = false;
  }
}

async function removeTag(tag) {
  if (!window.confirm(t('tags.admin.confirmDelete', { name: tag.name }))) return;
  try {
    await api.deleteTag(tag.id, isAdmin.value ? store.activeProfileId : undefined);
    showToast(t('tags.toast.deleted'), 'success');
    emit('changed');
  } catch (err) {
    showToast(err.message || t('common.deleteError'), 'error');
  }
}
</script>
