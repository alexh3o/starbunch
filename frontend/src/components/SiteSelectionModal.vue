<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-lg max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div class="min-w-0">
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white truncate flex items-center gap-2">
            <CategoryIcon v-if="category.icon" :icon="category.icon" icon-class="w-5 h-5 shrink-0" emoji-class="text-lg leading-none" />
            <span class="truncate">{{ category.name }}</span>
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{ $t(category.is_shared ? 'sites.selection.subtitleCategory' : 'sites.selection.subtitleCard') }}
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

      <div class="p-4 overflow-y-auto space-y-3">
        <!-- Filtres et bouton Nouveau site -->
        <div class="flex flex-wrap items-center gap-2">
          <select
            v-if="tabs.length > 0 || (!category.is_shared && (availableCategories.length > 0 || sites.some((s) => (!s.categories || s.categories.length === 0) && !s.category_id)))"
            v-model="selectedCategoryId"
            class="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          >
            <option value="">{{ $t('common.all') }}</option>
            <option v-if="tabs.length > 0" value="tabs">{{ $t('sites.selection.tabs') }}</option>
            <template v-if="!category.is_shared">
              <option value="uncategorized">{{ $t('common.uncategorized') }}</option>
              <option v-for="cat in availableCategories" :key="cat.id" :value="String(cat.id)">
                {{ cat.icon && !isLucideIconName(cat.icon) ? `${cat.icon} ` : '' }}{{ cat.name }}
              </option>
            </template>
          </select>

          <TagFilterDropdown
            v-model="selectedTagFilters"
            :tags="store.userTags"
          />

          <input
            v-model="searchQuery"
            type="search"
            :placeholder="$t('sites.selection.filterPlaceholder')"
            class="flex-1 min-w-[150px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />

          <button
            v-if="canCreateSites"
            type="button"
            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors shrink-0"
            @click="showNewSiteModal = true"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>{{ $t('sites.selection.newSite') }}</span>
          </button>
        </div>

        <div v-if="loading" class="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{{ $t('common.loading') }}</div>

        <p
          v-else-if="filteredSites.length === 0 && filteredTabs.length === 0"
          class="py-8 text-center text-sm text-slate-500"
        >
          {{ $t('sites.selection.empty') }}
        </p>

        <template v-else>
          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-1">
            <span>{{ $t('sites.selection.selectedCount', { selected: selectedIds.size + selectedTabIds.size, total: sites.length + tabs.length }) }}</span>
            <button type="button" class="text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300" @click="toggleAll">
              {{ allFilteredSelected ? $t('sites.selection.uncheckAll') : $t('sites.selection.checkAll') }}
            </button>
          </div>

          <template v-if="filteredTabs.length > 0">
            <div
              v-if="filteredSites.length > 0"
              class="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-1"
            >
              {{ $t('sites.selection.tabs') }}
            </div>
            <label
              v-for="tab in filteredTabs"
              :key="`tab-${tab.id}`"
              class="flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-colors"
              :class="
                selectedTabIds.has(tab.id)
                  ? 'bg-sky-500/10 border-sky-500/40'
                  : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
              "
            >
              <input
                type="checkbox"
                :checked="selectedTabIds.has(tab.id)"
                class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
                @change="toggleTab(tab.id)"
              />
              <div class="w-7 h-7 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                <CategoryIcon :icon="tab.icon || 'Home'" icon-class="w-4 h-4 shrink-0" emoji-class="text-base leading-none" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{{ tab.name }}</span>
                  <span class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                    {{ $t('sites.selection.tabBadge') }}
                  </span>
                </div>
                <div class="text-xs text-slate-500 truncate">{{ $t('sites.selection.switchToTab') }}</div>
              </div>
            </label>
          </template>

          <div
            v-if="filteredTabs.length > 0 && filteredSites.length > 0"
            class="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-2"
          >
            {{ $t('sites.selection.sitesAndRss') }}
          </div>

          <label
            v-for="site in filteredSites"
            :key="site.id"
            class="flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-colors"
            :class="
              selectedIds.has(site.id)
                ? 'bg-sky-500/10 border-sky-500/40'
                : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
            "
          >
            <input
              type="checkbox"
              :checked="selectedIds.has(site.id)"
              class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
              @change="toggle(site.id)"
            />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{{ site.name }}</span>
                <span
                  v-if="site.is_rss"
                  class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30"
                >
                  {{ $t('common.rss') }}
                </span>
                <span
                  v-if="site.is_shared === false"
                  class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                >
                  {{ $t('common.private') }}
                </span>
                <span
                  v-for="lang in (site.languages || [])"
                  :key="lang"
                  class="text-[0.625rem] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  {{ lang }}
                </span>
              </div>
              <div class="text-xs text-slate-500 truncate">{{ host(site.url || site.lan_url) }}</div>
            </div>
            <span
              v-if="site.effective_min_age !== null && site.effective_min_age !== undefined"
              class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
            >
              {{ site.effective_min_age }}+
            </span>
          </label>
        </template>

        <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
          {{ error }}
        </p>
      </div>

      <div class="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
        <button
          type="button"
          class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          @click="$emit('close')"
        >
          {{ $t('common.cancel') }}
        </button>
        <button
          type="button"
          :disabled="saving || loading"
          class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
          @click="save"
        >
          {{ saving ? $t('common.saving') : $t('common.save') }}
        </button>
      </div>
    </div>

    <SiteFormModal
      v-if="showNewSiteModal"
      :categories="availableCategories"
      :default-shared="false"
      :target-user-id="store.activeProfileId"
      @close="showNewSiteModal = false"
      @created="onSiteCreated"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Plus, X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, canCreateSites, loadCategories, showToast } from '../stores/app';
import SiteFormModal from './SiteFormModal.vue';
import CategoryIcon from './CategoryIcon.vue';
import TagFilterDropdown from './TagFilterDropdown.vue';
import { isLucideIconName } from '../utils/icons';

const { t } = useI18n();

const props = defineProps({
  category: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

const loading = ref(true);
const saving = ref(false);
const showNewSiteModal = ref(false);
const error = ref('');
const sites = ref([]);
const tabs = ref([]);
const availableCategories = ref([]);
const selectedCategoryId = ref('');
const selectedTagFilters = ref([]);
const searchQuery = ref('');
const selectedIds = ref(new Set());
const selectedTabIds = ref(new Set());

function host(rawUrl) {
  try {
    return new URL(rawUrl).host.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

const filteredTabs = computed(() => {
  const rawCat = selectedCategoryId.value;
  if (rawCat !== '' && rawCat !== 'tabs') return [];
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return tabs.value;
  return tabs.value.filter((tab) => tab.name.toLowerCase().includes(q));
});

const filteredSites = computed(() => {
  const rawCat = selectedCategoryId.value;
  if (rawCat === 'tabs') return [];
  const catId = rawCat && rawCat !== 'uncategorized' ? Number(rawCat) : null;
  const q = searchQuery.value.trim().toLowerCase();

  return sites.value.filter((site) => {
    if (rawCat === 'uncategorized') {
      const catIds = (site.categories || []).map((c) => c.id);
      if (site.category_id || catIds.length > 0) return false;
    } else if (catId) {
      const catIds = (site.categories || []).map((c) => c.id);
      if (site.category_id !== catId && !catIds.includes(catId)) return false;
    }
    if (selectedTagFilters.value.length > 0) {
      const list = site.tags || [];
      const matchUntagged = selectedTagFilters.value.includes('__untagged__') && list.length === 0;
      const ids = new Set(list.map((tg) => String(tg.id)));
      const matchAny = selectedTagFilters.value.some((val) => val !== '__untagged__' && ids.has(String(val)));
      if (!matchUntagged && !matchAny) return false;
    }
    if (q) {
      const matchName = site.name.toLowerCase().includes(q);
      const matchUrl = (site.url || '').toLowerCase().includes(q) || (site.lan_url || '').toLowerCase().includes(q);
      const matchTag = (site.tags || []).some((tg) => tg.name.toLowerCase().includes(q));
      if (!matchName && !matchUrl && !matchTag) return false;
    }
    return true;
  });
});

const allFilteredSelected = computed(
  () =>
    filteredTabs.value.length + filteredSites.value.length > 0 &&
    filteredTabs.value.every((t) => selectedTabIds.value.has(t.id)) &&
    filteredSites.value.every((s) => selectedIds.value.has(s.id))
);

function toggle(id) {
  const next = new Set(selectedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selectedIds.value = next;
}

function toggleTab(id) {
  const next = new Set(selectedTabIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selectedTabIds.value = next;
}

function toggleAll() {
  const nextSites = new Set(selectedIds.value);
  const nextTabs = new Set(selectedTabIds.value);
  if (allFilteredSelected.value) {
    for (const s of filteredSites.value) nextSites.delete(s.id);
    for (const t of filteredTabs.value) nextTabs.delete(t.id);
  } else {
    for (const s of filteredSites.value) nextSites.add(s.id);
    for (const t of filteredTabs.value) nextTabs.add(t.id);
  }
  selectedIds.value = nextSites;
  selectedTabIds.value = nextTabs;
}

async function loadData(preserveSelection = false) {
  loading.value = true;
  try {
    const data = await api.getAvailableSites(isAdmin.value ? store.activeProfileId : undefined, { rss: 'all' });
    availableCategories.value = data.categories || [];
    tabs.value = data.tabs || store.tabs || [];
    if (!preserveSelection) {
      selectedTabIds.value = new Set((props.category.tabs || []).map((t) => t.id));
    }
    if (props.category.is_shared) {
      const match = availableCategories.value.find((c) => c.id === props.category.id);
      sites.value = match ? match.sites : [];
      if (!preserveSelection) {
        selectedIds.value = new Set(sites.value.filter((s) => s.selected).map((s) => s.id));
      }
    } else {
      sites.value = data.sites || [];
      if (!preserveSelection) {
        selectedIds.value = new Set((props.category.sites || []).map((s) => s.id));
      }
    }
  } catch (err) {
    error.value = err.message || t('sites.selection.loadError');
  } finally {
    loading.value = false;
  }
}

onMounted(() => loadData(false));

async function onSiteCreated(newSite) {
  await loadData(true);
  if (newSite?.id) {
    const next = new Set(selectedIds.value);
    next.add(newSite.id);
    selectedIds.value = next;
  }
}

async function save() {
  error.value = '';
  saving.value = true;
  try {
    await api.saveSiteSelection({
      user_id: store.activeProfileId,
      category_id: props.category.id,
      site_ids: [...selectedIds.value],
      tab_ids: [...selectedTabIds.value]
    });
    await loadCategories();
    showToast(t('sites.selection.updatedToast'), 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || t('common.saveError');
  } finally {
    saving.value = false;
  }
}
</script>
