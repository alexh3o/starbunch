<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <h3 class="text-lg font-semibold text-slate-900 dark:text-white">
          {{ link ? $t('links.modal.editTitle') : $t('links.modal.createTitle') }}
        </h3>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          @click="$emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <form class="p-6 space-y-4 overflow-y-auto flex-1" @submit.prevent="submit">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('links.modal.titleLabel') }}</label>
            <input
              v-model="form.title"
              type="text"
              required
              maxlength="100"
              :placeholder="$t('links.modal.titlePlaceholder')"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('links.modal.urlLabel') }}</label>
            <input
              v-model="form.url"
              type="text"
              required
              :placeholder="$t('links.modal.urlPlaceholder')"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('links.modal.categoriesLabel') }}</label>
          <CategoryTagPicker
            v-model="form.categoryTags"
            :available-categories="editableCategories"
            :allow-create="false"
            :placeholder="$t('categories.picker.placeholder')"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('links.modal.languagesLabel') }}</label>
          <LanguagePicker v-model="form.languages" />
        </div>

        <SiteMediaFields
          v-model:description="form.description"
          v-model:large-icon-data="form.large_icon_data"
          v-model:large-icon-url="form.large_icon_url"
          v-model:remove-large-icon="form.remove_large_icon"
          v-model:screenshot-data="form.screenshot_data"
          v-model:remove-screenshot="form.remove_screenshot"
          :existing-large-icon-url="link?.large_icon_url || null"
          :existing-screenshot-url="link?.screenshot_url || null"
          @validation-change="mediaHasError = $event"
        />

        <div v-if="link" class="flex items-center gap-2.5">
          <input
            id="refresh-favicon"
            v-model="form.refresh_favicon"
            type="checkbox"
            class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
          />
          <label for="refresh-favicon" class="text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            {{ $t('links.modal.refreshFavicon') }}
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
            :disabled="submitting || mediaHasError"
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
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, canEditCategory, loadCategories, showToast } from '../stores/app';
import { getAppBcp47 } from '../i18n';
import CategoryTagPicker from './CategoryTagPicker.vue';
import LanguagePicker from './LanguagePicker.vue';
import SiteMediaFields from './SiteMediaFields.vue';

const { t } = useI18n();

const props = defineProps({
  link: {
    type: Object,
    default: null
  },
  defaultCategoryId: {
    type: Number,
    default: null
  }
});

const emit = defineEmits(['close']);

const editableCategories = computed(() =>
  store.categories
    .filter((cat) => canEditCategory(cat))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, getAppBcp47()))
);

function buildInitialCategoryTags() {
  if (props.link?.categories && props.link.categories.length > 0) {
    return props.link.categories.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon || '',
      color: c.color || '',
      is_primary: Boolean(c.is_primary)
    }));
  }
  const fallbackId = props.link?.category_id || props.defaultCategoryId || editableCategories.value[0]?.id;
  const cat = editableCategories.value.find((c) => c.id === fallbackId);
  return cat
    ? [{ id: cat.id, name: cat.name, icon: cat.icon || '', color: cat.color || '', is_primary: true }]
    : [];
}

const form = reactive({
  title: props.link?.title || '',
  url: props.link?.url || '',
  categoryTags: buildInitialCategoryTags(),
  languages: Array.isArray(props.link?.languages) ? [...props.link.languages] : [],
  description: props.link?.description || '',
  large_icon_data: '',
  large_icon_url: '',
  remove_large_icon: false,
  screenshot_data: '',
  remove_screenshot: false,
  refresh_favicon: false
});

const error = ref('');
const submitting = ref(false);
const mediaHasError = ref(false);

async function submit() {
  error.value = '';
  if (form.categoryTags.length === 0) {
    error.value = t('links.modal.categoryRequired');
    return;
  }

  const categoryIds = form.categoryTags.map((t) => Number(t.id)).filter((id) => id > 0);
  const primaryTag = form.categoryTags.find((t) => t.is_primary);
  const primaryCategoryId = primaryTag ? Number(primaryTag.id) : null;

  const payload = {
    title: form.title.trim(),
    url: form.url.trim(),
    category_ids: categoryIds,
    primary_category_id: primaryCategoryId,
    languages: form.languages,
    description: form.description,
    large_icon_data: form.large_icon_data || undefined,
    large_icon_url: form.large_icon_url || undefined,
    remove_large_icon: form.remove_large_icon || undefined,
    screenshot_data: form.screenshot_data || undefined,
    remove_screenshot: form.remove_screenshot || undefined
  };

  submitting.value = true;
  try {
    if (props.link) {
      await api.updateLink(props.link.id, {
        ...payload,
        refresh_favicon: form.refresh_favicon
      });
      showToast(t('links.modal.updated'), 'success');
    } else {
      await api.createLink(payload);
      showToast(t('links.modal.created'), 'success');
    }
    await loadCategories();
    emit('close');
  } catch (err) {
    error.value = err.message || t('links.modal.saveError');
  } finally {
    submitting.value = false;
  }
}
</script>
