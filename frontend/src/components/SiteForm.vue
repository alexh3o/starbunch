<template>
  <form class="space-y-4" @submit.prevent="submit">
    <!-- Sélecteur de type (Lien / Flux RSS / Moteur de recherche) -->
    <div v-if="!editingSite && !forcedType" class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-slate-600 dark:text-slate-400">{{ $t('sites.form.typeLabel') }}</span>
      <div class="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
        <button
          type="button"
          class="px-3 py-1 rounded-lg text-xs font-medium transition-colors"
          :class="
            itemType === 'link'
              ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          "
          @click="setItemType('link')"
        >
          {{ $t('sites.form.typeSite') }}
        </button>
        <button
          type="button"
          class="px-3 py-1 rounded-lg text-xs font-medium transition-colors"
          :class="
            itemType === 'rss'
              ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-orange-600 dark:hover:text-orange-300'
          "
          @click="setItemType('rss')"
        >
          {{ $t('common.rssFeed') }}
        </button>
        <button
          type="button"
          class="px-3 py-1 rounded-lg text-xs font-medium transition-colors"
          :class="
            itemType === 'search'
              ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-300'
          "
          @click="setItemType('search')"
        >
          {{ $t('common.searchEngine') }}
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          {{ itemType === 'search' ? $t('sites.form.engineNameLabel') : $t('sites.form.siteNameLabel') }}
        </label>
        <input
          v-model="form.name"
          type="text"
          required
          :maxlength="itemType === 'search' ? 60 : 100"
          :placeholder="itemType === 'search' ? $t('sites.form.engineNamePlaceholder') : $t('sites.form.siteNamePlaceholder')"
          class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />
      </div>

      <div>
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          {{ itemType === 'search' ? $t('sites.form.searchUrlLabel') : $t('sites.form.urlLabel') }}
        </label>
        <input
          v-model="form.url"
          type="text"
          :required="itemType === 'search'"
          :placeholder="itemType === 'search' ? $t('sites.form.searchUrlPlaceholder') : 'https://www.youtube.com'"
          class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />
        <i18n-t
          v-if="itemType === 'search'"
          keypath="sites.form.searchUrlHint"
          tag="p"
          class="text-[0.6875rem] text-slate-500 mt-1"
        >
          <template #token>
            <code class="text-sky-600 dark:text-sky-300">%s</code>
          </template>
        </i18n-t>
      </div>

      <div v-if="itemType !== 'search'" class="sm:col-span-2">
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          {{ $t('sites.form.lanUrlLabel') }}
        </label>
        <input
          v-model="form.lan_url"
          type="text"
          placeholder="http://192.168.1.50:8080"
          class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />
        <p class="text-[0.6875rem] text-slate-500 mt-1">
          {{ $t('sites.form.lanUrlHint') }}
        </p>
      </div>

      <div v-if="itemType !== 'search'">
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('sites.form.categoriesLabel') }}</label>
        <CategoryTagPicker
          v-model="form.categoryTags"
          :available-categories="categories"
          :allow-create="true"
          :placeholder="$t('sites.form.categoriesPlaceholder')"
        />
      </div>

      <div v-if="itemType !== 'search'">
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('tags.fieldLabel') }}</label>
        <TagPicker
          v-model="form.tagIds"
          :available-tags="store.userTags"
          :target-user-id="props.targetUserId ?? store.activeProfileId"
        />
      </div>

      <div>
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('sites.form.minAgeLabel') }}</label>
        <input
          v-model="form.min_age"
          type="number"
          min="0"
          max="99"
          :placeholder="itemType === 'search' ? $t('common.none') : categoryDefaultHint"
          class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />
        <p v-if="itemType !== 'search'" class="text-[0.6875rem] text-slate-500 mt-1">
          {{ $t('sites.form.minAgeHint') }}
        </p>
      </div>
    </div>

    <div v-if="itemType !== 'search'">
      <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('sites.form.languagesLabel') }}</label>
      <LanguagePicker v-model="form.languages" />
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div class="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
        <input
          :id="shareCheckboxId"
          v-model="form.is_shared"
          type="checkbox"
          class="mt-0.5 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
        />
        <label :for="shareCheckboxId" class="text-xs cursor-pointer">
          <span class="font-semibold text-slate-800 dark:text-slate-200 block">{{ $t('sites.form.shareLabel') }}</span>
          <span class="text-slate-500 dark:text-slate-400">
            {{
              form.is_shared
                ? $t('sites.form.shareSharedHint')
                : $t('sites.form.sharePrivateHint')
            }}
          </span>
        </label>
      </div>

      <div
        v-if="itemType !== 'search'"
        class="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800"
      >
        <input
          :id="rssCheckboxId"
          v-model="form.is_rss"
          type="checkbox"
          class="mt-0.5 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-orange-500 focus:ring-orange-500"
        />
        <label :for="rssCheckboxId" class="text-xs cursor-pointer">
          <span class="font-semibold text-slate-800 dark:text-slate-200 block">{{ $t('common.rssFeed') }}</span>
          <span class="text-slate-500 dark:text-slate-400">
            {{ $t('sites.form.rssHint') }}
          </span>
        </label>
      </div>
    </div>

    <SiteMediaFields
      v-if="itemType !== 'search'"
      v-model:description="form.description"
      v-model:large-icon-data="form.large_icon_data"
      v-model:large-icon-url="form.large_icon_url"
      v-model:remove-large-icon="form.remove_large_icon"
      v-model:small-icon-data="form.small_icon_data"
      v-model:small-icon-url="form.small_icon_url"
      v-model:remove-small-icon="form.remove_small_icon"
      v-model:screenshot-data="form.screenshot_data"
      v-model:remove-screenshot="form.remove_screenshot"
      :existing-large-icon-url="editingSite?.large_icon_url || null"
      :existing-small-icon-url="editingSite?.small_icon_url || null"
      :existing-screenshot-url="editingSite?.screenshot_url || null"
      @validation-change="mediaHasError = $event"
    />

    <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
      {{ error }}
    </p>

    <div class="flex items-center justify-between gap-2 pt-1">
      <div>
        <button
          v-if="editingSite && canDeleteEditingSite"
          type="button"
          :disabled="submitting"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          @click="deleteEditingItem"
        >
          <Trash2 class="w-4 h-4" />
          <span>{{ $t('common.delete') }}</span>
        </button>
      </div>

      <div class="flex items-center justify-end gap-2">
        <button
          v-if="showCancel || editingSite"
          type="button"
          class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          @click="onCancel"
        >
          {{ $t('common.cancel') }}
        </button>
        <button
          type="submit"
          :disabled="submitting || (itemType !== 'search' && mediaHasError)"
          class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
        >
          {{
            submitting
              ? $t('common.saving')
              : editingSite
                ? $t('common.update')
                : itemType === 'search'
                  ? $t('sites.form.addEngineSubmit')
                  : $t('sites.form.addSiteSubmit')
          }}
        </button>
      </div>
    </div>
  </form>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { Trash2 } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, showToast } from '../stores/app';
import CategoryTagPicker from './CategoryTagPicker.vue';
import TagPicker from './TagPicker.vue';
import LanguagePicker from './LanguagePicker.vue';
import SiteMediaFields from './SiteMediaFields.vue';

const { t } = useI18n();

const props = defineProps({
  editingSite: {
    type: Object,
    default: null
  },
  categories: {
    type: Array,
    default: () => []
  },
  defaultShared: {
    type: Boolean,
    default: true
  },
  defaultRss: {
    type: Boolean,
    default: false
  },
  showCancel: {
    type: Boolean,
    default: false
  },
  forcedType: {
    type: String,
    default: null
  },
  targetUserId: {
    type: Number,
    default: null
  },
  defaultCategory: {
    type: Object,
    default: null
  },
  attachToCategoryId: {
    type: Number,
    default: null
  }
});

const emit = defineEmits(['saved', 'cancel', 'deleted']);

const canDeleteEditingSite = computed(() => {
  if (!props.editingSite) return false;
  if (isAdmin.value) return true;
  if (store.user?.parental_control || store.user?.is_locked) return false;
  return !props.editingSite.is_shared && Number(props.editingSite.owner_user_id) === Number(store.user?.id);
});

async function deleteEditingItem() {
  if (!props.editingSite || submitting.value) return;
  const isSearch = itemType.value === 'search';
  const confirmMsg = isSearch
    ? t('sites.admin.deleteSearchEngineConfirm', { name: props.editingSite.name })
    : t('sites.admin.deleteSiteConfirm', { name: props.editingSite.name });
  if (!window.confirm(confirmMsg)) return;

  error.value = '';
  submitting.value = true;
  try {
    if (isSearch) {
      await api.deleteSearchEngine(props.editingSite.id);
      showToast(t('sites.admin.searchEngineDeletedToast'), 'success');
    } else {
      await api.deleteSite(props.editingSite.id);
      showToast(t('sites.admin.siteDeletedToast'), 'success');
    }
    const deleted = props.editingSite;
    populateFromSite(null);
    emit('deleted', deleted);
  } catch (err) {
    error.value = err.message || t('common.deleteError');
  } finally {
    submitting.value = false;
  }
}

const shareCheckboxId = `site-shared-${Math.random().toString(36).slice(2, 8)}`;
const rssCheckboxId = `site-rss-${Math.random().toString(36).slice(2, 8)}`;
const submitting = ref(false);
const error = ref('');
const mediaHasError = ref(false);
const itemType = ref(props.defaultRss ? 'rss' : 'link');

function setItemType(nextType) {
  itemType.value = nextType;
  form.is_rss = nextType === 'rss';
  error.value = '';
}

const form = reactive({
  name: '',
  url: '',
  lan_url: '',
  min_age: '',
  categoryTags: [],
  tagIds: [],
  languages: [],
  is_shared: props.defaultShared,
  is_rss: props.defaultRss,
  description: '',
  large_icon_data: '',
  large_icon_url: '',
  remove_large_icon: false,
  small_icon_data: '',
  small_icon_url: '',
  remove_small_icon: false,
  screenshot_data: '',
  remove_screenshot: false
});

function populateFromSite(site) {
  if (!site) {
    const nextType = props.forcedType || (props.defaultRss ? 'rss' : 'link');
    itemType.value = nextType;
    form.name = '';
    form.url = '';
    form.lan_url = '';
    form.min_age = '';
    form.categoryTags = props.defaultCategory
      ? [{
          id: props.defaultCategory.id,
          name: props.defaultCategory.name,
          icon: props.defaultCategory.icon || '',
          color: props.defaultCategory.color || '',
          is_shared: props.defaultCategory.is_shared,
          is_primary: true
        }]
      : [];
    form.tagIds = [];
    form.languages = [];
    form.is_shared = props.defaultShared;
    form.is_rss = nextType === 'rss';
    form.description = '';
    form.large_icon_data = '';
    form.large_icon_url = '';
    form.remove_large_icon = false;
    form.small_icon_data = '';
    form.small_icon_url = '';
    form.remove_small_icon = false;
    form.screenshot_data = '';
    form.remove_screenshot = false;
    error.value = '';
    return;
  }
  const isSearch = Boolean(site.is_search || site.url_template !== undefined);
  itemType.value = isSearch ? 'search' : site.is_rss ? 'rss' : 'link';
  form.name = site.name;
  form.url = isSearch ? (site.url_template || site.url || '') : (site.url || '');
  form.lan_url = isSearch ? '' : (site.lan_url || '');
  form.min_age = site.min_age === null || site.min_age === undefined ? '' : String(site.min_age);
  form.categoryTags =
    !isSearch && Array.isArray(site.categories) && site.categories.length > 0
      ? site.categories.map((c) => ({ ...c }))
      : !isSearch && site.category_name
        ? [{ id: site.category_id, name: site.category_name, is_primary: true }]
        : [];
  form.tagIds = !isSearch && Array.isArray(site.tags) ? site.tags.map((t) => Number(t.id)) : [];
  form.languages = Array.isArray(site.languages) ? [...site.languages] : [];
  form.is_shared = site.is_shared === undefined ? true : Boolean(site.is_shared);
  form.is_rss = Boolean(site.is_rss);
  form.description = site.description || '';
  form.large_icon_data = '';
  form.large_icon_url = '';
  form.remove_large_icon = false;
  form.small_icon_data = '';
  form.small_icon_url = '';
  form.remove_small_icon = false;
  form.screenshot_data = '';
  form.remove_screenshot = false;
  error.value = '';
}

watch(
  () => props.editingSite,
  (site) => populateFromSite(site),
  { immediate: true }
);

watch(
  () => props.forcedType,
  (nextType) => {
    if (!props.editingSite && nextType) {
      setItemType(nextType);
    }
  }
);

const primaryTag = computed(
  () => form.categoryTags.find((t) => t.is_primary) || form.categoryTags[0] || null
);

const categoryDefaultHint = computed(() => {
  if (!primaryTag.value) return t('common.none');
  const matched = props.categories.find(
    (c) => c.name.toLowerCase() === primaryTag.value.name.toLowerCase()
  );
  const age = matched?.min_age;
  return age !== null && age !== undefined ? t('sites.form.categoryAgeHint', { age }) : t('common.none');
});

function onCancel() {
  populateFromSite(null);
  emit('cancel');
}

async function submit() {
  error.value = '';

  if (itemType.value === 'search') {
    const urlTemplate = form.url.trim();
    if (!urlTemplate.includes('%s')) {
      error.value = t('sites.form.searchUrlMissingPlaceholder');
      return;
    }

    submitting.value = true;
    const payload = {
      name: form.name.trim(),
      url_template: urlTemplate,
      min_age: form.min_age === '' || form.min_age === null ? null : Number(form.min_age),
      is_shared: form.is_shared
    };

    try {
      let savedEngine = null;
      if (props.editingSite) {
        const res = await api.updateSearchEngine(props.editingSite.id, payload);
        savedEngine = res?.searchEngine || null;
        showToast(t('sites.form.engineUpdatedToast'), 'success');
      } else {
        const res = await api.createSearchEngine(payload);
        savedEngine = res?.searchEngine || null;
        showToast(t('sites.form.engineCreatedToast'), 'success');
      }
      populateFromSite(null);
      emit('saved', savedEngine);
    } catch (err) {
      error.value = err.message || t('common.saveError');
    } finally {
      submitting.value = false;
    }
    return;
  }

  const urlVal = form.url.trim();
  const lanUrlVal = form.lan_url.trim();
  if (!urlVal && !lanUrlVal) {
    error.value = t('sites.form.urlOrLanRequired');
    return;
  }

  submitting.value = true;
  const primary = form.categoryTags.find((t) => t.is_primary) || form.categoryTags[0] || null;
  const categoryIds = form.categoryTags
    .map((t) => Number(t.id))
    .filter((id) => Number.isInteger(id) && id > 0);
  const extraCategoryNames = form.categoryTags
    .filter((t) => !t.id)
    .map((t) => t.name.trim())
    .filter(Boolean);

  const payload = {
    name: form.name.trim(),
    url: urlVal,
    lan_url: lanUrlVal,
    category_ids: categoryIds,
    primary_category_id: primary?.id ? Number(primary.id) : null,
    categories: extraCategoryNames,
    primary_category: primary && !primary.id ? primary.name.trim() : null,
    min_age: form.min_age === '' || form.min_age === null ? null : Number(form.min_age),
    languages: form.languages,
    is_shared: form.is_shared,
    is_rss: form.is_rss,
    user_id: props.targetUserId ?? store.activeProfileId ?? undefined,
    attach_to_category_id: !props.editingSite && props.attachToCategoryId ? props.attachToCategoryId : undefined,
    description: form.description,
    large_icon_data: form.large_icon_data || undefined,
    large_icon_url: form.large_icon_url || undefined,
    remove_large_icon: form.remove_large_icon || undefined,
    small_icon_data: form.small_icon_data || undefined,
    small_icon_url: form.small_icon_url || undefined,
    remove_small_icon: form.remove_small_icon || undefined,
    screenshot_data: form.screenshot_data || undefined,
    remove_screenshot: form.remove_screenshot || undefined
  };

  try {
    let savedSite = null;
    if (props.editingSite) {
      const res = await api.updateSite(props.editingSite.id, payload);
      savedSite = res?.site || null;
      if (savedSite?.id) {
        await api.setItemTags({
          item_type: 'site',
          item_id: savedSite.id,
          tag_ids: form.tagIds,
          user_id: isAdmin.value ? (props.targetUserId ?? store.activeProfileId ?? undefined) : undefined
        }).catch(() => {});
      }
      showToast(t('sites.form.siteUpdatedToast'), 'success');
    } else {
      const res = await api.createSite(payload);
      savedSite = res?.site || null;
      if (savedSite?.id && form.tagIds.length > 0) {
        await api.setItemTags({
          item_type: 'site',
          item_id: savedSite.id,
          tag_ids: form.tagIds,
          user_id: isAdmin.value ? (props.targetUserId ?? store.activeProfileId ?? undefined) : undefined
        }).catch(() => {});
      }
      showToast(t('sites.form.siteCreatedToast'), 'success');
    }
    populateFromSite(null);
    emit('saved', savedSite);
  } catch (err) {
    error.value = err.message || t('common.saveError');
  } finally {
    submitting.value = false;
  }
}
</script>
