<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <h3 class="text-lg font-semibold text-slate-900 dark:text-white">
          {{ category ? $t('categories.modal.editTitle') : $t('categories.modal.createTitle') }}
        </h3>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          @click="$emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <form class="p-6 space-y-4" @submit.prevent="submit">
        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('categories.modal.nameLabel') }}</label>
          <input
            v-model="form.name"
            type="text"
            required
            maxlength="60"
            :placeholder="$t('categories.modal.namePlaceholder')"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('categories.modal.iconLabel') }}</label>
          <div class="flex items-center gap-2">
            <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
              <CategoryIcon :icon="form.icon" icon-class="w-5 h-5" emoji-class="text-lg leading-none" />
            </div>
            <input
              v-model="form.icon"
              type="text"
              maxlength="60"
              :placeholder="$t('categories.modal.iconPlaceholder')"
              class="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div class="flex flex-wrap gap-1.5 mt-2">
            <button
              v-for="emoji in quickEmojis"
              :key="emoji"
              type="button"
              class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-base transition-colors"
              @click="form.icon = emoji"
            >
              {{ emoji }}
            </button>
          </div>
        </div>

        <div
          v-if="isAdmin"
          class="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800"
        >
          <input
            id="cat-shared"
            v-model="form.is_shared"
            type="checkbox"
            class="mt-1 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
          />
          <label for="cat-shared" class="text-sm cursor-pointer">
            <span class="font-medium text-slate-800 dark:text-slate-200 block">{{ $t('categories.modal.sharedLabel') }}</span>
            <span class="text-xs text-slate-500 dark:text-slate-400">
              {{ $t('categories.modal.sharedHint') }}
            </span>
          </label>
        </div>

        <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
          {{ error }}
        </p>

        <div class="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
            @click="$emit('close')"
          >
            {{ $t('common.cancel') }}
          </button>
          <button
            type="submit"
            :disabled="submitting"
            class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
          >
            {{ submitting ? $t('common.saving') : $t('common.save') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { X } from 'lucide-vue-next';
import CategoryIcon from './CategoryIcon.vue';
import { api } from '../api/client';
import { store, isAdmin, loadCategories, showToast } from '../stores/app';

const { t } = useI18n();

const props = defineProps({
  category: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(['close']);

const quickEmojis = ['🏠', '🖥️', '🎬', '🎮', '📚', '🛠️', '🎵', '🛒', '⚡', '⭐'];

const form = reactive({
  name: props.category?.name || '',
  icon: props.category?.icon || '',
  is_shared: props.category ? Boolean(props.category.is_shared) : false
});

const error = ref('');
const submitting = ref(false);

async function submit() {
  error.value = '';
  submitting.value = true;
  try {
    if (props.category) {
      await api.updateCategory(props.category.id, {
        name: form.name.trim(),
        icon: form.icon.trim(),
        is_shared: isAdmin.value ? form.is_shared : undefined,
        user_id: store.activeProfileId
      });
      showToast(t('categories.modal.updated'), 'success');
    } else {
      await api.createCategory({
        name: form.name.trim(),
        icon: form.icon.trim(),
        is_shared: isAdmin.value ? form.is_shared : false,
        user_id: store.activeProfileId
      });
      showToast(t('categories.modal.created'), 'success');
    }
    await loadCategories();
    emit('close');
  } catch (err) {
    error.value = err.message || t('categories.modal.saveError');
  } finally {
    submitting.value = false;
  }
}
</script>
