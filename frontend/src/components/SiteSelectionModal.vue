<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-md max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div class="min-w-0">
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white truncate">
            {{ category.icon }} {{ category.name }}
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">Cochez les sites à afficher dans cette catégorie.</p>
        </div>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          @click="$emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <div class="p-4 overflow-y-auto space-y-2">
        <div v-if="loading" class="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Chargement…</div>

        <p
          v-else-if="sites.length === 0"
          class="py-8 text-center text-sm text-slate-500"
        >
          Aucun site disponible dans cette catégorie.
        </p>

        <template v-else>
          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-1">
            <span>{{ selectedIds.size }} / {{ sites.length }} sélectionné(s)</span>
            <button type="button" class="text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300" @click="toggleAll">
              {{ selectedIds.size === sites.length ? 'Tout décocher' : 'Tout cocher' }}
            </button>
          </div>

          <label
            v-for="site in sites"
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
                  v-for="lang in (site.languages || [])"
                  :key="lang"
                  class="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  {{ lang }}
                </span>
              </div>
              <div class="text-xs text-slate-500 truncate">{{ host(site.url) }}</div>
            </div>
            <span
              v-if="site.effective_min_age"
              class="shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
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
          Annuler
        </button>
        <button
          type="button"
          :disabled="saving || loading"
          class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
          @click="save"
        >
          {{ saving ? 'Enregistrement...' : 'Enregistrer' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, loadCategories, showToast } from '../stores/app';

const props = defineProps({
  category: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

const loading = ref(true);
const saving = ref(false);
const error = ref('');
const sites = ref([]);
const selectedIds = ref(new Set());

function host(rawUrl) {
  try {
    return new URL(rawUrl).host.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

function toggle(id) {
  const next = new Set(selectedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selectedIds.value = next;
}

function toggleAll() {
  selectedIds.value =
    selectedIds.value.size === sites.value.length
      ? new Set()
      : new Set(sites.value.map((s) => s.id));
}

onMounted(async () => {
  try {
    const data = await api.getAvailableSites(isAdmin.value ? store.activeProfileId : undefined);
    const match = data.categories.find((c) => c.id === props.category.id);
    sites.value = match ? match.sites : [];
    selectedIds.value = new Set(sites.value.filter((s) => s.selected).map((s) => s.id));
  } catch (err) {
    error.value = err.message || 'Impossible de charger les sites.';
  } finally {
    loading.value = false;
  }
});

async function save() {
  error.value = '';
  saving.value = true;
  try {
    await api.saveSiteSelection({
      user_id: store.activeProfileId,
      category_id: props.category.id,
      site_ids: [...selectedIds.value]
    });
    await loadCategories();
    showToast('Sites mis à jour.', 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || 'Erreur lors de l’enregistrement.';
  } finally {
    saving.value = false;
  }
}
</script>
