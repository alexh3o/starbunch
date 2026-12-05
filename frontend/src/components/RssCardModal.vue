<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-lg max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">{{ $t('rss.modal.title') }}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{ $t('rss.modal.subtitle') }}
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

      <!-- Filtre + bouton Nouveau flux RSS -->
      <div class="px-5 pt-4 pb-2 flex flex-wrap items-center gap-2 shrink-0">
        <input
          v-model="searchQuery"
          type="search"
          :placeholder="$t('rss.modal.filterPlaceholder')"
          class="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />

        <button
          v-if="canCreateSites"
          type="button"
          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-700 dark:text-orange-300 text-xs font-semibold transition-colors shrink-0"
          @click="showNewSiteModal = true"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>{{ $t('rss.modal.newFeed') }}</span>
        </button>
      </div>

      <!-- Liste des flux -->
      <div class="p-5 pt-2 overflow-y-auto space-y-2.5">
        <div v-if="loading" class="py-8 text-center text-sm text-slate-500">
          {{ $t('rss.modal.loading') }}
        </div>

        <div
          v-else-if="filteredFeeds.length === 0"
          class="py-8 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
        >
          {{ $t('rss.modal.empty') }}
        </div>

        <button
          v-for="feed in filteredFeeds"
          :key="feed.id"
          type="button"
          :disabled="submittingId === feed.id"
          class="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 hover:bg-orange-500/10 border border-slate-200 dark:border-slate-800 hover:border-orange-500/40 text-left transition-colors disabled:opacity-50"
          @click="addRssCard(feed)"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center overflow-hidden shrink-0 border border-slate-300/80 dark:border-slate-700/70 bg-white dark:bg-slate-900">
              <img
                v-if="feed.large_icon_url || feed.favicon_url"
                :src="feed.large_icon_url || feed.favicon_url"
                :alt="feed.name"
                class="w-full h-full object-cover"
              />
              <Rss v-else class="w-4 h-4 text-orange-500" />
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-sm font-medium text-slate-900 dark:text-white truncate">{{ feed.name }}</span>
                <span
                  v-if="feed.is_shared === false"
                  class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                >
                  {{ $t('common.private') }}
                </span>
                <span
                  v-if="feed.effective_min_age !== null && feed.effective_min_age !== undefined"
                  class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                >
                  {{ feed.effective_min_age }}+
                </span>
              </div>
              <div class="text-xs text-slate-500 truncate">{{ extractHost(feed.url) }}</div>
            </div>
          </div>

          <span class="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 dark:text-orange-400 shrink-0">
            <Plus class="w-4 h-4" />
            <span>{{ $t('common.add') }}</span>
          </span>
        </button>

        <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
          {{ error }}
        </p>
      </div>
    </div>

    <SiteFormModal
      v-if="showNewSiteModal"
      :categories="categories"
      :default-shared="false"
      :default-rss="true"
      :target-user-id="store.activeProfileId"
      @close="showNewSiteModal = false"
      @created="onFeedCreated"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Plus, Rss, X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, canCreateSites, loadRssCards, showToast } from '../stores/app';
import SiteFormModal from './SiteFormModal.vue';

const { t } = useI18n();

const emit = defineEmits(['close']);

const categories = ref([]);
const feeds = ref([]);
const searchQuery = ref('');
const loading = ref(true);
const submittingId = ref(null);
const showNewSiteModal = ref(false);
const error = ref('');

function extractHost(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

const filteredFeeds = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return feeds.value;
  return feeds.value.filter(
    (f) => f.name.toLowerCase().includes(q) || f.url.toLowerCase().includes(q)
  );
});

async function fetchFeeds() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api.getAvailableSites(
      isAdmin.value ? store.activeProfileId : undefined,
      { rss: true }
    );
    categories.value = data.categories || [];
    feeds.value = data.sites || [];
  } catch (err) {
    error.value = err.message || t('rss.modal.loadError');
  } finally {
    loading.value = false;
  }
}

async function addRssCard(feed) {
  submittingId.value = feed.id;
  error.value = '';
  try {
    await api.createRssCard({
      site_id: feed.id,
      user_id: isAdmin.value ? store.activeProfileId : undefined
    });
    await loadRssCards();
    showToast(t('rss.modal.added', { name: feed.name }), 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || t('rss.modal.addError');
  } finally {
    submittingId.value = null;
  }
}

async function onFeedCreated(newSite) {
  if (newSite?.is_rss) {
    await addRssCard(newSite);
  } else {
    await fetchFeeds();
  }
}

onMounted(fetchFeeds);
</script>
