<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-md max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">
            {{ isEditing ? $t('tabs.modal.editTitle', { name: tab.name }) : $t('tabs.newTab') }}
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{ $t('tabs.modal.subtitle') }}
          </p>
        </div>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          @click="$emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Formulaire -->
      <form class="p-6 overflow-y-auto space-y-4" @submit.prevent="submit">
        <div>
          <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('tabs.modal.nameLabel') }}</label>
          <input
            v-model="form.name"
            type="text"
            required
            maxlength="40"
            :placeholder="$t('tabs.modal.namePlaceholder')"
            class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            {{ $t('tabs.modal.iconLabel') }}
          </label>
          <div class="flex items-center gap-2">
            <div class="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <component :is="resolvedPreviewIcon" class="w-5 h-5" />
            </div>
            <input
              v-model="form.icon"
              type="text"
              maxlength="60"
              :placeholder="$t('tabs.modal.iconPlaceholder')"
              class="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          <i18n-t
            keypath="tabs.modal.iconHint"
            tag="p"
            class="text-[0.6875rem] text-slate-500 mt-1"
          >
            <template #home>
              <code class="font-mono">Home</code>
            </template>
            <template #code>
              <code class="font-mono">Code2</code>
            </template>
          </i18n-t>

          <div class="grid grid-cols-6 gap-1.5 mt-2">
            <button
              v-for="iconName in QUICK_ICONS"
              :key="iconName"
              type="button"
              :title="iconName"
              class="h-9 rounded-lg border flex items-center justify-center transition-colors"
              :class="
                form.icon.toLowerCase() === iconName.toLowerCase()
                  ? 'bg-sky-500/15 border-sky-500 text-sky-600 dark:text-sky-300'
                  : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
              "
              @click="form.icon = iconName"
            >
              <component :is="resolveLucideIcon(iconName)" class="w-4 h-4" />
            </button>
          </div>
        </div>

        <p
          v-if="error"
          class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2"
        >
          {{ error }}
        </p>

        <div class="pt-2 flex items-center justify-between gap-2">
          <button
            v-if="isEditing && store.tabs.length > 1"
            type="button"
            :disabled="submitting"
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 transition-colors"
            @click="removeTab"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span>{{ $t('common.delete') }}</span>
          </button>
          <span v-else />

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="px-4 py-2 rounded-xl text-sm font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              @click="$emit('close')"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              type="submit"
              :disabled="submitting"
              class="px-4 py-2 rounded-xl text-sm font-semibold bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-50 transition-colors"
            >
              {{ submitting ? $t('common.saving') : isEditing ? $t('common.save') : $t('common.create') }}
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import * as LucideIcons from 'lucide-vue-next';
import { Trash2, X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, loadTabs, loadCategories, selectTab, showToast } from '../stores/app';

const props = defineProps({
  tab: { type: Object, default: null }
});

const emit = defineEmits(['close']);
const { t } = useI18n();

const QUICK_ICONS = [
  'Home',
  'Folder',
  'Briefcase',
  'Code2',
  'Gamepad2',
  'Music',
  'Tv',
  'BookOpen',
  'Newspaper',
  'ShoppingBag',
  'Globe',
  'Compass',
  'Star',
  'Heart',
  'Sparkles',
  'Wrench',
  'GraduationCap',
  'Camera'
];

const isEditing = computed(() => Boolean(props.tab?.id));
const form = reactive({
  name: props.tab?.name || '',
  icon: props.tab?.icon || 'Folder'
});
const submitting = ref(false);
const error = ref('');

function resolveLucideIcon(name) {
  const raw = String(name || '').trim();
  if (!raw) return LucideIcons.Folder;
  if (LucideIcons[raw]) return LucideIcons[raw];
  const pascal = raw
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  if (LucideIcons[pascal]) return LucideIcons[pascal];
  const lower = raw.toLowerCase();
  const match = Object.keys(LucideIcons).find((k) => k.toLowerCase() === lower);
  return match ? LucideIcons[match] : LucideIcons.Folder;
}

const resolvedPreviewIcon = computed(() => resolveLucideIcon(form.icon));

async function submit() {
  const trimmedName = form.name.trim();
  if (!trimmedName) {
    error.value = t('tabs.errors.nameRequired');
    return;
  }
  submitting.value = true;
  error.value = '';
  try {
    const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
    if (isEditing.value) {
      await api.updateTab(props.tab.id, {
        name: trimmedName,
        icon: form.icon.trim() || 'Folder'
      });
      await Promise.all([loadTabs(), loadCategories()]);
      showToast(t('tabs.toast.updated'), 'success');
    } else {
      const res = await api.createTab({
        name: trimmedName,
        icon: form.icon.trim() || 'Folder',
        user_id: targetUserId
      });
      await loadTabs();
      if (res?.tab?.id) {
        await selectTab(res.tab.id);
      }
      showToast(t('tabs.toast.created', { name: trimmedName }), 'success');
    }
    emit('close');
  } catch (err) {
    error.value = err.message || t('tabs.errors.saveFailed');
  } finally {
    submitting.value = false;
  }
}

async function removeTab() {
  if (!props.tab?.id) return;
  if (!window.confirm(t('tabs.modal.confirmDelete', { name: props.tab.name }))) return;
  submitting.value = true;
  error.value = '';
  try {
    const wasActive = store.activeTabId === props.tab.id;
    await api.deleteTab(props.tab.id);
    await loadTabs();
    if (wasActive && store.tabs[0]?.id) {
      await selectTab(store.tabs[0].id);
    } else {
      await loadCategories();
    }
    showToast(t('tabs.toast.deleted', { name: props.tab.name }), 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || t('tabs.errors.deleteFailed');
  } finally {
    submitting.value = false;
  }
}
</script>
