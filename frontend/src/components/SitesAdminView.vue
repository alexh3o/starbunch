<template>
  <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Catalogue de sites</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Ajoutez les sites que les utilisateurs pourront choisir d’afficher dans chaque catégorie.
        </p>
      </div>
      <button
        v-if="isAdmin"
        type="button"
        class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold transition-colors shrink-0"
        @click="showImportModal = true"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5-5m0 0l5 5m-5-5v12" />
        </svg>
        <span>Uploader</span>
      </button>
    </div>

    <!-- Formulaire -->
    <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
      <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
        {{ editingSite ? `Modifier « ${editingSite.name} »` : 'Ajouter un site' }}
      </h3>
      <SiteForm
        :editing-site="editingSite"
        :categories="categories"
        :default-shared="isAdmin"
        @saved="onSiteSaved"
        @cancel="editingSite = null"
      />
    </div>

    <!-- Liste groupée par catégorie -->
    <div v-if="loading" class="text-sm text-slate-500 dark:text-slate-400">Chargement…</div>

    <div
      v-else-if="sites.length === 0 && searchEngines.length === 0"
      class="text-center py-12 px-6 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
    >
      Aucun site dans le catalogue pour le moment.
    </div>

    <div v-else class="space-y-5">
      <!-- Barre de filtres, recherche et sélection globale -->
      <div class="p-3.5 rounded-2xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors"
            :class="
              ageFilter === 'all'
                ? 'bg-sky-500/20 border-sky-400 text-sky-700 dark:text-sky-200'
                : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            "
            @click="ageFilter = 'all'"
          >
            Tous ({{ sites.length }})
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors"
            :class="
              ageFilter === 'unassigned'
                ? 'bg-amber-500/20 border-amber-400 text-amber-700 dark:text-amber-200'
                : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            "
            @click="ageFilter = 'unassigned'"
          >
            Sans âge ({{ unassignedCount }})
          </button>

          <!-- Filtre Type : Tous / Liens / RSS -->
          <div class="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                typeFilter === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="typeFilter = 'all'"
            >
              Tous
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                typeFilter === 'links'
                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="typeFilter = 'links'"
            >
              Liens ({{ linksCount }})
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                typeFilter === 'rss'
                  ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-orange-600 dark:hover:text-orange-300'
              "
              @click="typeFilter = 'rss'"
            >
              <Rss class="w-3 h-3" />
              <span>RSS ({{ rssCount }})</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                typeFilter === 'search'
                  ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-300'
              "
              @click="typeFilter = 'search'"
            >
              <Search class="w-3 h-3" />
              <span>Recherche ({{ searchCount }})</span>
            </button>
          </div>

          <!-- Filtre Visibilité : Tous / Partagés / Privés -->
          <div class="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                visibilityFilter === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="visibilityFilter = 'all'"
            >
              Tous
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                visibilityFilter === 'shared'
                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="visibilityFilter = 'shared'"
            >
              Partagés ({{ sharedCount }})
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                visibilityFilter === 'private'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300'
              "
              @click="visibilityFilter = 'private'"
            >
              Privés ({{ privateCount }})
            </button>
          </div>

          <select
            v-if="categories.length > 1"
            v-model="categoryFilter"
            class="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">Toutes les catégories</option>
            <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">
              {{ cat.icon ? `${cat.icon} ` : '' }}{{ cat.name }}
            </option>
          </select>

          <select
            v-if="availableLanguages.length > 0"
            v-model="languageFilter"
            class="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">Toutes les langues</option>
            <option v-for="lang in availableLanguages" :key="lang" :value="lang">
              {{ lang.toUpperCase() }}
            </option>
          </select>
        </div>

        <div class="flex flex-wrap items-center gap-3 flex-1 sm:flex-initial justify-end">
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Rechercher un site ou une URL..."
            class="w-full sm:w-56 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />

          <label class="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              :checked="allVisibleSelected"
              :indeterminate.prop="someVisibleSelected && !allVisibleSelected"
              :disabled="visibleSites.length === 0"
              class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sky-500 focus:ring-sky-500"
              @change="toggleAllVisible"
            />
            <span>Tout sélectionner ({{ visibleSites.length }})</span>
          </label>
        </div>
      </div>

      <!-- Barre flottante d'attribution d'âge par lot -->
      <div
        v-if="selectedIds.size > 0"
        class="sticky top-16 z-20 p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-500/40 shadow-xl flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2.5">
          <span class="text-xs font-semibold text-sky-600 dark:text-sky-300">
            {{ selectedIds.size }} site{{ selectedIds.size > 1 ? 's' : '' }} sélectionné{{ selectedIds.size > 1 ? 's' : '' }}
          </span>
          <button
            type="button"
            class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
            @click="clearSelection"
          >
            Désélectionner
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs text-slate-500 dark:text-slate-400 mr-1 hidden sm:inline">Âge min :</span>
          <button
            v-for="age in AGE_PRESETS"
            :key="age"
            type="button"
            :disabled="batchUpdating"
            class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-500 hover:text-white dark:hover:text-slate-950 disabled:opacity-50 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            @click="applyBatchAge(age)"
          >
            {{ age }}+
          </button>

          <form class="flex items-center gap-1 ml-1" @submit.prevent="applyCustomBatchAge">
            <input
              v-model="batchAgeInput"
              type="number"
              min="0"
              max="99"
              placeholder="Âge"
              class="w-16 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              :disabled="batchUpdating || batchAgeInput === ''"
              class="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-xs font-semibold transition-colors"
            >
              Appliquer
            </button>
          </form>

          <button
            type="button"
            :disabled="batchUpdating"
            class="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 disabled:opacity-50 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-xs text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 transition-colors"
            @click="applyBatchAge(null)"
          >
            Retirer l’âge
          </button>
        </div>
      </div>

      <p v-else class="text-xs text-slate-500 px-1">
        Astuce : cochez plusieurs sites (ou cliquez avec <kbd class="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Shift</kbd> pour une plage) pour leur attribuer un âge minimum par lot, ou saisissez directement l’âge sur chaque ligne.
      </p>

      <div
        v-if="groupedSites.length === 0"
        class="text-center py-10 px-6 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
      >
        Aucun site ne correspond aux filtres actuels.
      </div>

      <section
        v-for="group in groupedSites"
        :key="group.id"
        class="rounded-2xl bg-white dark:bg-slate-900/75 border overflow-hidden shadow-sm"
        :style="group.color ? { borderColor: group.color } : {}"
        :class="group.color ? '' : 'border-slate-200 dark:border-slate-800'"
      >
        <header class="px-4 py-3 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <input
              v-if="isAdmin && !group.isSearchGroup"
              type="checkbox"
              :checked="isGroupAllSelected(group)"
              :indeterminate.prop="isGroupPartiallySelected(group)"
              class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sky-500 focus:ring-sky-500"
              @change="toggleGroupSelection(group, $event)"
            />
            <span v-if="group.icon" class="text-lg leading-none">{{ group.icon }}</span>
            <h4 class="text-sm font-semibold text-slate-900 dark:text-white truncate">{{ group.name }}</h4>
            <span class="text-xs text-slate-500">{{ group.sites.length }}</span>
          </div>
          <span
            v-if="group.min_age !== null && group.min_age !== undefined"
            class="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
          >
            {{ group.min_age }}+ par défaut
          </span>
        </header>

        <ul class="divide-y divide-slate-200 dark:divide-slate-800/80">
          <li
            v-for="site in group.sites"
            :key="(site.is_search ? 'se-' : 'site-') + site.id"
            class="px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors"
            :class="
              site.is_rss
                ? selectedIds.has(site.id)
                  ? 'bg-orange-500/15 border-l-4 border-l-orange-500'
                  : 'bg-orange-50/70 dark:bg-orange-950/25 border-l-4 border-l-orange-500'
                : !site.is_search && selectedIds.has(site.id)
                  ? 'bg-sky-500/5'
                  : ''
            "
          >
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <input
                v-if="isAdmin && !site.is_search"
                type="checkbox"
                :checked="selectedIds.has(site.id)"
                class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sky-500 focus:ring-sky-500 shrink-0"
                @click="onSiteCheckboxClick(site.id, $event)"
              />
              <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700/70 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  v-if="site.large_icon_url || site.favicon_url"
                  :src="site.large_icon_url || site.favicon_url"
                  :alt="site.name"
                  class="w-full h-full object-cover"
                  loading="lazy"
                />
                <span v-else class="text-sm font-bold uppercase text-slate-600 dark:text-slate-300">{{ site.name[0] }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{{ site.name }}</span>
                  <span
                    v-if="site.is_search"
                    class="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30"
                    title="Moteur de recherche"
                  >
                    <Search class="w-2.5 h-2.5" />
                    <span>Recherche</span>
                  </span>
                  <span
                    v-else-if="site.is_rss"
                    class="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30"
                    title="Flux RSS"
                  >
                    <Rss class="w-2.5 h-2.5" />
                    <span>RSS</span>
                  </span>
                  <span
                    v-else
                    class="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                  >
                    Lien
                  </span>
                  <span
                    v-if="site.is_shared === false"
                    class="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                    title="Site privé (non partagé)"
                  >
                    Privé
                  </span>
                  <span
                    v-if="site.effective_min_age !== null && site.effective_min_age !== undefined"
                    class="shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                    :title="site.min_age !== null ? 'Âge minimum du site' : 'Âge minimum hérité de la catégorie'"
                  >
                    {{ site.effective_min_age }}+{{ site.min_age === null ? ' (cat.)' : '' }}
                  </span>
                  <span
                    v-for="lang in (site.languages || [])"
                    :key="lang"
                    class="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20"
                  >
                    {{ lang }}
                  </span>
                  <span
                    v-for="cat in (site.categories || [])"
                    :key="cat.id"
                    class="shrink-0 inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border"
                    :class="
                      cat.is_primary
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300 font-medium'
                        : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    "
                  >
                    <Star v-if="cat.is_primary" class="w-2.5 h-2.5 fill-current" />
                    <span>{{ cat.name }}</span>
                  </span>
                  <span v-if="site.description" title="Description Markdown renseignée" class="inline-flex items-center text-slate-500 dark:text-slate-400">
                    <FileText class="w-3.5 h-3.5" />
                  </span>
                  <span v-if="site.screenshot_url" title="Screenshot attaché" class="inline-flex items-center text-slate-500 dark:text-slate-400">
                    <ImageIcon class="w-3.5 h-3.5" />
                  </span>
                </div>
                <a
                  :href="site.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block text-xs text-slate-500 hover:text-sky-600 dark:hover:text-sky-300 truncate"
                >
                  {{ site.url }}
                </a>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <div
                v-if="isAdmin"
                class="flex items-center gap-1"
                title="Âge minimum du site (laisser vide pour hériter de la catégorie)"
              >
                <input
                  type="number"
                  min="0"
                  max="99"
                  :value="site.min_age === null || site.min_age === undefined ? '' : site.min_age"
                  :placeholder="site.effective_min_age !== null && site.effective_min_age !== undefined ? `${site.effective_min_age}` : 'Âge'"
                  :disabled="savingSiteAgeId === site.id"
                  class="w-16 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 disabled:opacity-50"
                  @change="onInlineAgeChange(site, $event)"
                  @keydown.enter="$event.target.blur()"
                />
              </div>
              <template v-if="canEditSite(site)">
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 transition-colors"
                  @click="startEdit(site)"
                >
                  Modifier
                </button>
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-xs text-rose-600 dark:text-rose-300 transition-colors"
                  @click="removeSite(site)"
                >
                  Supprimer
                </button>
              </template>
              <span
                v-else
                class="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
              >
                Partagé
              </span>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <SitesImportModal
      v-if="showImportModal"
      :categories="categories"
      :existing-urls="sites.map((s) => s.url)"
      @close="showImportModal = false"
      @imported="onImported"
    />
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { FileText, Image as ImageIcon, Rss, Search, Star } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, loadSearchBoxes, showToast } from '../stores/app';

function canEditSite(site) {
  if (isAdmin.value) return true;
  return !site.is_shared && Number(site.owner_user_id) === Number(store.user?.id);
}
import SitesImportModal from './SitesImportModal.vue';
import SiteForm from './SiteForm.vue';

const AGE_PRESETS = [6, 8, 10, 12, 14, 16, 18];

const loading = ref(true);
const sites = ref([]);
const searchEngines = ref([]);
const categories = ref([]);
const editingSite = ref(null);
const showImportModal = ref(false);

const ageFilter = ref('all');
const typeFilter = ref('all');
const visibilityFilter = ref('all');
const categoryFilter = ref('');
const languageFilter = ref('');
const searchQuery = ref('');
const selectedIds = ref(new Set());
const lastSelectedId = ref(null);
const batchAgeInput = ref('');
const batchUpdating = ref(false);
const savingSiteAgeId = ref(null);
let faviconRefreshTimer = null;

async function load(options = {}) {
  try {
    const [data, enginesData] = await Promise.all([
      api.getSites(),
      api.getSearchEngines({ all: true }).catch(() => ({ searchEngines: [] }))
    ]);
    sites.value = data.sites;
    categories.value = data.categories;
    searchEngines.value = (enginesData.searchEngines || []).map((e) => ({
      ...e,
      url: e.url_template,
      effective_min_age: e.min_age,
      is_search: true,
      is_rss: false,
      categories: [],
      languages: []
    }));

    const existingIds = new Set(data.sites.map((s) => s.id));
    const pruned = new Set([...selectedIds.value].filter((id) => existingIds.has(id)));
    selectedIds.value = pruned;
  } catch (err) {
    if (!options.silent) {
      showToast(err.message || 'Impossible de charger le catalogue.', 'error');
    }
  } finally {
    loading.value = false;
  }
}

onMounted(load);
onUnmounted(() => {
  if (faviconRefreshTimer) clearTimeout(faviconRefreshTimer);
});

const unassignedCount = computed(
  () =>
    sites.value.filter((s) => s.effective_min_age === null || s.effective_min_age === undefined).length +
    searchEngines.value.filter((e) => e.min_age === null || e.min_age === undefined).length
);

const rssCount = computed(() => sites.value.filter((s) => Boolean(s.is_rss)).length);
const linksCount = computed(() => sites.value.filter((s) => !s.is_rss).length);
const searchCount = computed(() => searchEngines.value.length);
const sharedCount = computed(
  () =>
    sites.value.filter((s) => s.is_shared !== false).length +
    searchEngines.value.filter((e) => e.is_shared !== false).length
);
const privateCount = computed(
  () =>
    sites.value.filter((s) => s.is_shared === false).length +
    searchEngines.value.filter((e) => e.is_shared === false).length
);

const availableLanguages = computed(() => {
  const set = new Set();
  for (const s of sites.value) {
    for (const l of s.languages || []) set.add(l);
  }
  return [...set].sort();
});

const visibleSites = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const catId = categoryFilter.value ? Number(categoryFilter.value) : null;
  const lang = languageFilter.value;

  return sites.value.filter((site) => {
    if (ageFilter.value === 'unassigned') {
      if (site.effective_min_age !== null && site.effective_min_age !== undefined) return false;
    }
    if (typeFilter.value === 'links' && site.is_rss) return false;
    if (typeFilter.value === 'rss' && !site.is_rss) return false;
    if (typeFilter.value === 'search') return false;
    if (visibilityFilter.value === 'shared' && site.is_shared === false) return false;
    if (visibilityFilter.value === 'private' && site.is_shared !== false) return false;
    if (catId) {
      const catIds = (site.categories || []).map((c) => c.id);
      if (site.category_id !== catId && !catIds.includes(catId)) return false;
    }
    if (lang && !(site.languages || []).includes(lang)) return false;
    if (q) {
      const matchName = site.name.toLowerCase().includes(q);
      const matchUrl = site.url.toLowerCase().includes(q);
      if (!matchName && !matchUrl) return false;
    }
    return true;
  });
});

const visibleSearchEngines = computed(() => {
  if (typeFilter.value === 'links' || typeFilter.value === 'rss') return [];
  if (categoryFilter.value || languageFilter.value) return [];
  const q = searchQuery.value.trim().toLowerCase();

  return searchEngines.value.filter((engine) => {
    if (ageFilter.value === 'unassigned') {
      if (engine.min_age !== null && engine.min_age !== undefined) return false;
    }
    if (visibilityFilter.value === 'shared' && engine.is_shared === false) return false;
    if (visibilityFilter.value === 'private' && engine.is_shared !== false) return false;
    if (q) {
      const matchName = engine.name.toLowerCase().includes(q);
      const matchUrl = (engine.url_template || '').toLowerCase().includes(q);
      if (!matchName && !matchUrl) return false;
    }
    return true;
  });
});

const groupedSites = computed(() => {
  const groups = new Map();
  const activeCatFilter = categoryFilter.value ? Number(categoryFilter.value) : null;

  for (const site of visibleSites.value) {
    const groupCatId = activeCatFilter || site.primary_category_id || site.category_id;
    const cat = categories.value.find((c) => c.id === groupCatId);
    const groupName = cat?.name || site.category_name || 'Sans catégorie';

    if (!groups.has(groupCatId)) {
      groups.set(groupCatId, {
        id: groupCatId,
        name: groupName,
        icon: cat?.icon || '',
        color: cat?.color || '',
        min_age: cat?.min_age ?? null,
        sites: []
      });
    }
    groups.get(groupCatId).sites.push(site);
  }

  const result = [...groups.values()];
  if (visibleSearchEngines.value.length > 0) {
    result.push({
      id: 'search-engines',
      name: 'Moteurs de recherche',
      icon: '🔍',
      color: '',
      min_age: null,
      isSearchGroup: true,
      sites: visibleSearchEngines.value
    });
  }
  return result;
});

const allVisibleSelected = computed(
  () => visibleSites.value.length > 0 && visibleSites.value.every((s) => selectedIds.value.has(s.id))
);
const someVisibleSelected = computed(
  () => visibleSites.value.some((s) => selectedIds.value.has(s.id))
);

function toggleAllVisible(event) {
  const next = new Set(selectedIds.value);
  if (event.target.checked) {
    for (const s of visibleSites.value) next.add(s.id);
  } else {
    for (const s of visibleSites.value) next.delete(s.id);
  }
  selectedIds.value = next;
}

function clearSelection() {
  selectedIds.value = new Set();
  lastSelectedId.value = null;
}

function isGroupAllSelected(group) {
  return group.sites.length > 0 && group.sites.every((s) => selectedIds.value.has(s.id));
}

function isGroupPartiallySelected(group) {
  const count = group.sites.filter((s) => selectedIds.value.has(s.id)).length;
  return count > 0 && count < group.sites.length;
}

function toggleGroupSelection(group, event) {
  const next = new Set(selectedIds.value);
  if (event.target.checked) {
    for (const s of group.sites) next.add(s.id);
  } else {
    for (const s of group.sites) next.delete(s.id);
  }
  selectedIds.value = next;
}

function onSiteCheckboxClick(siteId, event) {
  const next = new Set(selectedIds.value);
  const checked = event.target.checked;

  if (event.shiftKey && lastSelectedId.value !== null) {
    const orderedIds = visibleSites.value.map((s) => s.id);
    const startIdx = orderedIds.indexOf(lastSelectedId.value);
    const endIdx = orderedIds.indexOf(siteId);
    if (startIdx !== -1 && endIdx !== -1) {
      const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
      for (let i = from; i <= to; i += 1) {
        if (checked) next.add(orderedIds[i]);
        else next.delete(orderedIds[i]);
      }
      selectedIds.value = next;
      lastSelectedId.value = siteId;
      return;
    }
  }

  if (checked) next.add(siteId);
  else next.delete(siteId);
  selectedIds.value = next;
  lastSelectedId.value = siteId;
}

async function applyBatchAge(age) {
  const ids = [...selectedIds.value];
  if (ids.length === 0) return;

  batchUpdating.value = true;
  try {
    const res = await api.bulkUpdateSitesAge({ site_ids: ids, min_age: age });
    await load({ silent: true });
    clearSelection();
    batchAgeInput.value = '';
    const msg =
      age === null
        ? `Âge minimum retiré sur ${res.updated_count} site${res.updated_count > 1 ? 's' : ''}.`
        : `Âge ${age}+ appliqué à ${res.updated_count} site${res.updated_count > 1 ? 's' : ''}.`;
    showToast(msg, 'success');
  } catch (err) {
    showToast(err.message || 'Erreur lors de la mise à jour par lot.', 'error');
  } finally {
    batchUpdating.value = false;
  }
}

function applyCustomBatchAge() {
  if (batchAgeInput.value === '' || batchAgeInput.value === null) return;
  const n = Number(batchAgeInput.value);
  if (!Number.isInteger(n) || n < 0 || n > 99) {
    showToast('L’âge minimum doit être un entier entre 0 et 99.', 'error');
    return;
  }
  applyBatchAge(n);
}

async function onInlineAgeChange(site, event) {
  const raw = String(event.target.value ?? '').trim();
  const nextAge = raw === '' ? null : Number(raw);
  const currentAge = site.min_age === undefined ? null : site.min_age;

  if (nextAge === currentAge) return;
  if (nextAge !== null && (!Number.isInteger(nextAge) || nextAge < 0 || nextAge > 99)) {
    event.target.value = currentAge === null ? '' : String(currentAge);
    showToast('L’âge minimum doit être un entier entre 0 et 99.', 'error');
    return;
  }

  savingSiteAgeId.value = site.id;
  try {
    const res = await api.updateSite(site.id, { min_age: nextAge });
    const idx = sites.value.findIndex((s) => s.id === site.id);
    if (idx !== -1 && res?.site) {
      sites.value[idx] = res.site;
    }
    showToast(
      nextAge === null ? `Âge retiré pour « ${site.name} ».` : `Âge ${nextAge}+ enregistré pour « ${site.name} ».`,
      'success'
    );
  } catch (err) {
    event.target.value = currentAge === null ? '' : String(currentAge);
    showToast(err.message || 'Erreur lors de la mise à jour.', 'error');
  } finally {
    savingSiteAgeId.value = null;
  }
}

async function onImported({ createdCount, updatedCount = 0, skippedCount, defaultMinAge }) {
  const parts = [];
  if (createdCount > 0) {
    parts.push(`${createdCount} site${createdCount > 1 ? 's' : ''} créé${createdCount > 1 ? 's' : ''}`);
  }
  if (updatedCount > 0) {
    parts.push(`${updatedCount} site${updatedCount > 1 ? 's' : ''} fusionné${updatedCount > 1 ? 's' : ''}`);
  }
  if (skippedCount > 0) {
    parts.push(`${skippedCount} doublon${skippedCount > 1 ? 's' : ''} ignoré${skippedCount > 1 ? 's' : ''}`);
  }
  if (parts.length === 0) {
    parts.push('Aucun changement');
  }
  showToast(`${parts.join(' · ')}.`, 'success');

  await load({ silent: true });
  if (defaultMinAge === null && unassignedCount.value > 0) {
    ageFilter.value = 'unassigned';
  }

  if (faviconRefreshTimer) clearTimeout(faviconRefreshTimer);
  faviconRefreshTimer = setTimeout(() => {
    load({ silent: true });
  }, 4500);
}

function startEdit(site) {
  editingSite.value = site;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function onSiteSaved() {
  editingSite.value = null;
  await Promise.all([load(), loadSearchBoxes()]);
}

async function removeSite(site) {
  if (site.is_search) {
    const ok = window.confirm(`Supprimer le moteur de recherche « ${site.name} » ?`);
    if (!ok) return;
    try {
      await api.deleteSearchEngine(site.id);
      if (editingSite.value?.id === site.id && editingSite.value?.is_search) editingSite.value = null;
      showToast('Moteur de recherche supprimé.', 'success');
      await Promise.all([load(), loadSearchBoxes()]);
    } catch (err) {
      showToast(err.message || 'Erreur lors de la suppression.', 'error');
    }
    return;
  }

  const ok = window.confirm(`Supprimer « ${site.name} » du catalogue ? Il disparaîtra de tous les profils.`);
  if (!ok) return;

  try {
    await api.deleteSite(site.id);
    if (editingSite.value?.id === site.id) editingSite.value = null;
    if (selectedIds.value.has(site.id)) {
      const next = new Set(selectedIds.value);
      next.delete(site.id);
      selectedIds.value = next;
    }
    showToast('Site supprimé.', 'success');
    await load();
  } catch (err) {
    showToast(err.message || 'Erreur lors de la suppression.', 'error');
  }
}
</script>
