<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-md max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">{{ $t('searchBox.modal.title') }}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{ $t('searchBox.modal.subtitle') }}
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

      <!-- Liste des moteurs -->
      <div class="p-5 overflow-y-auto space-y-2.5">
        <div v-if="loading" class="py-8 text-center text-sm text-slate-500">
          {{ $t('searchBox.modal.loading') }}
        </div>

        <div
          v-else-if="engines.length === 0"
          class="py-8 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
        >
          {{ $t('searchBox.modal.empty') }}
          <span v-if="isAdmin" class="block text-xs mt-1 text-slate-400">
            {{ $t('searchBox.modal.emptyAdminHint') }}
          </span>
        </div>

        <button
          v-for="engine in engines"
          :key="engine.id"
          type="button"
          :disabled="submittingId === engine.id"
          class="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 hover:bg-sky-500/10 border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 text-left transition-colors disabled:opacity-50"
          @click="addBox(engine)"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center overflow-hidden shrink-0 border border-slate-300/80 dark:border-slate-700/70">
              <img
                v-if="engine.favicon_url"
                :src="engine.favicon_url"
                :alt="engine.name"
                class="w-full h-full object-cover"
              />
              <Search v-else class="w-4 h-4 text-slate-500 dark:text-slate-400" />
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-sm font-medium text-slate-900 dark:text-white truncate">{{ engine.name }}</span>
                <span
                  v-if="engine.min_age !== null && engine.min_age !== undefined"
                  class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                >
                  {{ engine.min_age }}+
                </span>
              </div>
              <div class="text-xs text-slate-500 truncate">{{ extractHost(engine.url_template) }}</div>
            </div>
          </div>

          <span class="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
            <Plus class="w-4 h-4" />
            <span>{{ $t('common.add') }}</span>
          </span>
        </button>

        <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
          {{ error }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Plus, Search, X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, loadSearchBoxes, showToast } from '../stores/app';

const { t } = useI18n();

const emit = defineEmits(['close']);

const engines = ref([]);
const loading = ref(true);
const submittingId = ref(null);
const error = ref('');

function extractHost(urlTemplate) {
  try {
    return new URL(String(urlTemplate).replace(/%s/g, 'test')).hostname.replace(/^www\./, '');
  } catch {
    return urlTemplate;
  }
}

async function fetchEngines() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api.getSearchEngines({
      userId: isAdmin.value ? store.activeProfileId : undefined
    });
    engines.value = data.searchEngines || [];
  } catch (err) {
    error.value = err.message || t('searchBox.modal.loadError');
  } finally {
    loading.value = false;
  }
}

async function addBox(engine) {
  submittingId.value = engine.id;
  error.value = '';
  try {
    await api.createSearchBox({
      search_engine_id: engine.id,
      user_id: isAdmin.value ? store.activeProfileId : undefined
    });
    await loadSearchBoxes();
    showToast(t('searchBox.modal.added', { name: engine.name }), 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || t('searchBox.modal.addError');
  } finally {
    submittingId.value = null;
  }
}

onMounted(fetchEngines);
</script>
