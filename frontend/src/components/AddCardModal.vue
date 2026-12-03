<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- En-tête -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">Ajouter une carte</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Créez une carte personnalisée avec vos sites ou ajoutez une catégorie existante.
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

      <!-- Corps scrollable -->
      <div class="p-6 overflow-y-auto space-y-4">
        <!-- Nom + Icône de la carte -->
        <div class="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start">
          <div>
            <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nom de la carte
            </label>
            <input
              v-model="form.name"
              type="text"
              maxlength="60"
              placeholder="ex: Mes favoris, École, Jeux..."
              class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div class="sm:w-32">
            <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Icône (optionnel)
            </label>
            <input
              v-model="form.icon"
              type="text"
              maxlength="16"
              placeholder="ex: ⭐"
              class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="emoji in quickEmojis"
            :key="emoji"
            type="button"
            class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-sm transition-colors"
            @click="form.icon = emoji"
          >
            {{ emoji }}
          </button>
        </div>

        <!-- Filtre catégorie + bouton Ajouter la catégorie + filtre texte + bouton Nouveau site -->
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <select
              v-model="selectedCategoryId"
              class="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            >
              <option value="">Tous</option>
              <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">
                {{ cat.icon ? `${cat.icon} ` : '' }}{{ cat.name }}
              </option>
            </select>

            <button
              v-if="selectedCategoryId !== ''"
              type="button"
              :disabled="addingCategory"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white text-xs font-semibold transition-colors shrink-0"
              @click="addSelectedCategory"
            >
              <FolderPlus class="w-4 h-4" />
              <span>{{ addingCategory ? 'Ajout...' : 'Ajouter la catégorie' }}</span>
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <input
              v-model="searchQuery"
              type="search"
              placeholder="Filtrer les sites affichés..."
              class="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />

            <button
              v-if="canCreateSites"
              type="button"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors shrink-0"
              @click="showNewSiteModal = true"
            >
              <Plus class="w-4 h-4" />
              <span>Nouveau site</span>
            </button>
          </div>
        </div>

        <!-- Liste des sites disponibles -->
        <div v-if="loading" class="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Chargement des sites…
        </div>

        <p v-else-if="filteredSites.length === 0" class="py-6 text-center text-sm text-slate-500">
          Aucun site disponible pour ces critères.
        </p>

        <div v-else class="space-y-2">
          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
            <span>{{ selectedSiteIds.size }} site(s) sélectionné(s) · {{ filteredSites.length }} affiché(s)</span>
            <button
              type="button"
              class="text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300"
              @click="toggleAllFiltered"
            >
              {{ allFilteredSelected ? 'Tout décocher' : 'Tout cocher' }}
            </button>
          </div>

          <div class="max-h-64 overflow-y-auto space-y-1.5 pr-1">
            <label
              v-for="site in filteredSites"
              :key="site.id"
              class="flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-colors"
              :class="
                selectedSiteIds.has(site.id)
                  ? 'bg-sky-500/10 border-sky-500/40'
                  : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
              "
            >
              <input
                type="checkbox"
                :checked="selectedSiteIds.has(site.id)"
                class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
                @change="toggleSite(site.id)"
              />
              <div class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  v-if="site.large_icon_url || site.favicon_url"
                  :src="site.large_icon_url || site.favicon_url"
                  :alt="site.name"
                  class="w-full h-full object-cover"
                  loading="lazy"
                />
                <span v-else class="text-xs font-bold uppercase text-slate-500">{{ site.name[0] }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{{ site.name }}</span>
                  <span
                    v-if="site.is_shared === false"
                    class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                  >
                    Privé
                  </span>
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
                v-if="site.effective_min_age !== null && site.effective_min_age !== undefined"
                class="shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
              >
                {{ site.effective_min_age }}+
              </span>
            </label>
          </div>
        </div>

        <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
          {{ error }}
        </p>
      </div>

      <!-- Pied de modale -->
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
          @click="createCard"
        >
          {{ saving ? 'Création...' : 'Créer la carte' }}
        </button>
      </div>
    </div>

    <SiteFormModal
      v-if="showNewSiteModal"
      :categories="categories"
      :default-shared="false"
      :target-user-id="store.activeProfileId"
      @close="showNewSiteModal = false"
      @created="onSiteCreated"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { FolderPlus, Plus, X } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, canCreateSites, loadCategories, showToast } from '../stores/app';
import SiteFormModal from './SiteFormModal.vue';

const emit = defineEmits(['close']);

const quickEmojis = ['🏠', '🖥️', '🎬', '🎮', '📚', '🛠️', '🎵', '🛒', '⚡', '⭐'];

const loading = ref(true);
const saving = ref(false);
const addingCategory = ref(false);
const showNewSiteModal = ref(false);
const error = ref('');

const categories = ref([]);
const sites = ref([]);
const selectedCategoryId = ref('');
const searchQuery = ref('');
const selectedSiteIds = ref(new Set());

const form = reactive({
  name: '',
  icon: ''
});

function host(rawUrl) {
  try {
    return new URL(rawUrl).host.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

async function loadAvailable() {
  loading.value = true;
  try {
    const data = await api.getAvailableSites(isAdmin.value ? store.activeProfileId : undefined);
    categories.value = data.categories || [];
    sites.value = data.sites || [];
  } catch (err) {
    error.value = err.message || 'Impossible de charger les sites.';
  } finally {
    loading.value = false;
  }
}

onMounted(loadAvailable);

const filteredSites = computed(() => {
  const catId = selectedCategoryId.value ? Number(selectedCategoryId.value) : null;
  const q = searchQuery.value.trim().toLowerCase();

  return sites.value.filter((site) => {
    if (catId) {
      const catIds = (site.categories || []).map((c) => c.id);
      if (site.category_id !== catId && !catIds.includes(catId)) return false;
    }
    if (q) {
      const matchName = site.name.toLowerCase().includes(q);
      const matchUrl = site.url.toLowerCase().includes(q);
      const matchDesc = (site.description || '').toLowerCase().includes(q);
      if (!matchName && !matchUrl && !matchDesc) return false;
    }
    return true;
  });
});

const allFilteredSelected = computed(
  () => filteredSites.value.length > 0 && filteredSites.value.every((s) => selectedSiteIds.value.has(s.id))
);

function toggleSite(id) {
  const next = new Set(selectedSiteIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selectedSiteIds.value = next;
}

function toggleAllFiltered() {
  const next = new Set(selectedSiteIds.value);
  if (allFilteredSelected.value) {
    for (const s of filteredSites.value) next.delete(s.id);
  } else {
    for (const s of filteredSites.value) next.add(s.id);
  }
  selectedSiteIds.value = next;
}

async function onSiteCreated(newSite) {
  await loadAvailable();
  if (newSite?.id) {
    const next = new Set(selectedSiteIds.value);
    next.add(newSite.id);
    selectedSiteIds.value = next;
  }
}

async function addSelectedCategory() {
  if (!selectedCategoryId.value) return;
  error.value = '';
  addingCategory.value = true;
  try {
    await api.addSharedCategoryToPage(
      Number(selectedCategoryId.value),
      isAdmin.value ? store.activeProfileId : undefined
    );
    await loadCategories();
    showToast('Catégorie ajoutée à votre page.', 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || 'Impossible d’ajouter cette catégorie.';
  } finally {
    addingCategory.value = false;
  }
}

async function createCard() {
  error.value = '';
  const name = form.name.trim();
  if (!name) {
    error.value = 'Veuillez saisir un nom pour la carte.';
    return;
  }

  saving.value = true;
  try {
    const res = await api.createCategory({
      name,
      icon: form.icon.trim(),
      is_shared: false,
      user_id: store.activeProfileId
    });
    const createdCat = res?.category;
    if (createdCat && selectedSiteIds.value.size > 0) {
      await api.saveSiteSelection({
        user_id: store.activeProfileId,
        category_id: createdCat.id,
        site_ids: [...selectedSiteIds.value]
      });
    }
    await loadCategories();
    showToast('Carte créée.', 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || 'Erreur lors de la création de la carte.';
  } finally {
    saving.value = false;
  }
}
</script>
