<template>
  <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-white">Catalogue de sites</h2>
        <p class="text-sm text-slate-400 mt-1">
          Ajoutez les sites que les utilisateurs pourront choisir d’afficher dans chaque catégorie.
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors shrink-0"
        @click="showImportModal = true"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5-5m0 0l5 5m-5-5v12" />
        </svg>
        <span>Uploader</span>
      </button>
    </div>

    <!-- Formulaire -->
    <form
      class="p-5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-4"
      @submit.prevent="submit"
    >
      <h3 class="text-sm font-semibold text-white">
        {{ editingSite ? `Modifier « ${editingSite.name} »` : 'Ajouter un site' }}
      </h3>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-medium text-slate-300 mb-1">Nom du site</label>
          <input
            v-model="form.name"
            type="text"
            required
            maxlength="100"
            placeholder="ex: YouTube"
            class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label class="block text-xs font-medium text-slate-300 mb-1">URL</label>
          <input
            v-model="form.url"
            type="text"
            required
            placeholder="https://www.youtube.com"
            class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <!-- Catégorie : saisie libre + suggestions triées par fréquence d'utilisation -->
        <div class="relative">
          <label class="block text-xs font-medium text-slate-300 mb-1">Catégorie</label>
          <input
            v-model="form.category"
            type="text"
            required
            maxlength="60"
            autocomplete="off"
            placeholder="Choisir ou saisir une catégorie"
            class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            @focus="openSuggestions"
            @input="openSuggestions"
            @blur="closeSuggestions"
            @keydown.down.prevent="moveHighlight(1)"
            @keydown.up.prevent="moveHighlight(-1)"
            @keydown.enter="onCategoryEnter"
            @keydown.esc="suggestionsOpen = false"
          />

          <ul
            v-if="suggestionsOpen && suggestions.length > 0"
            class="absolute z-20 mt-1 w-full max-h-56 overflow-y-auto rounded-xl bg-slate-900 border border-slate-700 shadow-xl py-1"
          >
            <li
              v-for="(cat, idx) in suggestions"
              :key="cat.id"
              class="px-3 py-2 flex items-center justify-between gap-2 text-sm cursor-pointer"
              :class="idx === highlighted ? 'bg-sky-500/20 text-white' : 'text-slate-200 hover:bg-slate-800'"
              @mousedown.prevent="pickCategory(cat)"
              @mouseenter="highlighted = idx"
            >
              <span class="truncate">{{ cat.icon }} {{ cat.name }}</span>
              <span class="shrink-0 text-xs text-slate-500">
                {{ cat.site_count }} site{{ cat.site_count > 1 ? 's' : '' }}
              </span>
            </li>
          </ul>

          <p v-if="isNewCategory" class="text-[11px] text-emerald-400 mt-1">
            Nouvelle catégorie : « {{ form.category.trim() }} » sera créée.
          </p>
        </div>

        <div>
          <label class="block text-xs font-medium text-slate-300 mb-1">Âge minimum requis</label>
          <input
            v-model="form.min_age"
            type="number"
            min="0"
            max="99"
            :placeholder="categoryDefaultHint"
            class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
          <p class="text-[11px] text-slate-500 mt-1">
            Laissez vide pour utiliser l’âge minimum de la catégorie.
          </p>
        </div>
      </div>

      <p v-if="error" class="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
        {{ error }}
      </p>

      <div class="flex items-center justify-end gap-2">
        <button
          v-if="editingSite"
          type="button"
          class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors"
          @click="resetForm"
        >
          Annuler
        </button>
        <button
          type="submit"
          :disabled="submitting"
          class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold transition-colors"
        >
          {{ submitting ? 'Enregistrement...' : editingSite ? 'Mettre à jour' : 'Ajouter le site' }}
        </button>
      </div>
    </form>

    <!-- Liste groupée par catégorie -->
    <div v-if="loading" class="text-sm text-slate-400">Chargement…</div>

    <div
      v-else-if="sites.length === 0"
      class="text-center py-12 px-6 rounded-2xl bg-slate-900/50 border border-dashed border-slate-800 text-sm text-slate-400"
    >
      Aucun site dans le catalogue pour le moment.
    </div>

    <div v-else class="space-y-5">
      <!-- Barre de filtres, recherche et sélection globale -->
      <div class="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors"
            :class="
              ageFilter === 'all'
                ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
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
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
            "
            @click="ageFilter = 'unassigned'"
          >
            Sans âge ({{ unassignedCount }})
          </button>

          <select
            v-if="categories.length > 1"
            v-model="categoryFilter"
            class="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">Toutes les catégories</option>
            <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">
              {{ cat.icon ? `${cat.icon} ` : '' }}{{ cat.name }}
            </option>
          </select>
        </div>

        <div class="flex flex-wrap items-center gap-3 flex-1 sm:flex-initial justify-end">
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Rechercher un site ou une URL..."
            class="w-full sm:w-56 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />

          <label class="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              :checked="allVisibleSelected"
              :indeterminate.prop="someVisibleSelected && !allVisibleSelected"
              :disabled="visibleSites.length === 0"
              class="rounded border-slate-600 bg-slate-950 text-sky-500 focus:ring-sky-500"
              @change="toggleAllVisible"
            />
            <span>Tout sélectionner ({{ visibleSites.length }})</span>
          </label>
        </div>
      </div>

      <!-- Barre flottante d'attribution d'âge par lot -->
      <div
        v-if="selectedIds.size > 0"
        class="sticky top-16 z-20 p-3.5 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-sky-500/40 shadow-xl flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2.5">
          <span class="text-xs font-semibold text-sky-300">
            {{ selectedIds.size }} site{{ selectedIds.size > 1 ? 's' : '' }} sélectionné{{ selectedIds.size > 1 ? 's' : '' }}
          </span>
          <button
            type="button"
            class="text-xs text-slate-400 hover:text-white underline underline-offset-2"
            @click="clearSelection"
          >
            Désélectionner
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs text-slate-400 mr-1 hidden sm:inline">Âge min :</span>
          <button
            v-for="age in AGE_PRESETS"
            :key="age"
            type="button"
            :disabled="batchUpdating"
            class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-50 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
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
              class="w-16 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              :disabled="batchUpdating || batchAgeInput === ''"
              class="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors"
            >
              Appliquer
            </button>
          </form>

          <button
            type="button"
            :disabled="batchUpdating"
            class="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-rose-500/20 disabled:opacity-50 border border-slate-700 hover:border-rose-500/40 text-xs text-slate-300 hover:text-rose-300 transition-colors"
            @click="applyBatchAge(null)"
          >
            Retirer l’âge
          </button>
        </div>
      </div>

      <p v-else class="text-xs text-slate-500 px-1">
        Astuce : cochez plusieurs sites (ou cliquez avec <kbd class="px-1 py-0.5 rounded bg-slate-800 text-slate-300">Shift</kbd> pour une plage) pour leur attribuer un âge minimum par lot, ou saisissez directement l’âge sur chaque ligne.
      </p>

      <div
        v-if="groupedSites.length === 0"
        class="text-center py-10 px-6 rounded-2xl bg-slate-900/50 border border-dashed border-slate-800 text-sm text-slate-400"
      >
        Aucun site ne correspond aux filtres actuels.
      </div>

      <section
        v-for="group in groupedSites"
        :key="group.id"
        class="rounded-2xl bg-slate-900/75 border overflow-hidden"
        :style="group.color ? { borderColor: group.color } : {}"
        :class="group.color ? '' : 'border-slate-800'"
      >
        <header class="px-4 py-3 bg-slate-900/90 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <input
              type="checkbox"
              :checked="isGroupAllSelected(group)"
              :indeterminate.prop="isGroupPartiallySelected(group)"
              class="rounded border-slate-600 bg-slate-950 text-sky-500 focus:ring-sky-500"
              @change="toggleGroupSelection(group, $event)"
            />
            <span v-if="group.icon" class="text-lg leading-none">{{ group.icon }}</span>
            <h4 class="text-sm font-semibold text-white truncate">{{ group.name }}</h4>
            <span class="text-xs text-slate-500">{{ group.sites.length }}</span>
          </div>
          <span
            v-if="group.min_age !== null && group.min_age !== undefined"
            class="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700"
          >
            {{ group.min_age }}+ par défaut
          </span>
        </header>

        <ul class="divide-y divide-slate-800/80">
          <li
            v-for="site in group.sites"
            :key="site.id"
            class="px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors"
            :class="selectedIds.has(site.id) ? 'bg-sky-500/5' : ''"
          >
            <div class="flex items-center gap-3 min-w-0">
              <input
                type="checkbox"
                :checked="selectedIds.has(site.id)"
                class="rounded border-slate-600 bg-slate-950 text-sky-500 focus:ring-sky-500 shrink-0"
                @click="onSiteCheckboxClick(site.id, $event)"
              />
              <div class="w-9 h-9 rounded-xl bg-slate-950 border border-slate-700/70 flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                <img
                  v-if="site.favicon_url"
                  :src="site.favicon_url"
                  :alt="site.name"
                  class="w-full h-full object-contain"
                  loading="lazy"
                />
                <span v-else class="text-sm font-bold uppercase text-slate-300">{{ site.name[0] }}</span>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-medium text-slate-100 truncate">{{ site.name }}</span>
                  <span
                    v-if="site.effective_min_age !== null && site.effective_min_age !== undefined"
                    class="shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700"
                    :title="site.min_age !== null ? 'Âge minimum du site' : 'Âge minimum hérité de la catégorie'"
                  >
                    {{ site.effective_min_age }}+{{ site.min_age === null ? ' (cat.)' : '' }}
                  </span>
                </div>
                <a
                  :href="site.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block text-xs text-slate-500 hover:text-sky-300 truncate"
                >
                  {{ site.url }}
                </a>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <div class="flex items-center gap-1" title="Âge minimum du site (laisser vide pour hériter de la catégorie)">
                <input
                  type="number"
                  min="0"
                  max="99"
                  :value="site.min_age === null || site.min_age === undefined ? '' : site.min_age"
                  :placeholder="site.effective_min_age !== null && site.effective_min_age !== undefined ? `${site.effective_min_age}` : 'Âge'"
                  :disabled="savingSiteAgeId === site.id"
                  class="w-16 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 disabled:opacity-50"
                  @change="onInlineAgeChange(site, $event)"
                  @keydown.enter="$event.target.blur()"
                />
              </div>
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 transition-colors"
                @click="startEdit(site)"
              >
                Modifier
              </button>
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-xs text-rose-300 transition-colors"
                @click="removeSite(site)"
              >
                Supprimer
              </button>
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
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { api } from '../api/client';
import { showToast } from '../stores/app';
import SitesImportModal from './SitesImportModal.vue';

const AGE_PRESETS = [6, 8, 10, 12, 14, 16, 18];

const loading = ref(true);
const submitting = ref(false);
const error = ref('');
const sites = ref([]);
const categories = ref([]);
const editingSite = ref(null);
const showImportModal = ref(false);

const ageFilter = ref('all');
const categoryFilter = ref('');
const searchQuery = ref('');
const selectedIds = ref(new Set());
const lastSelectedId = ref(null);
const batchAgeInput = ref('');
const batchUpdating = ref(false);
const savingSiteAgeId = ref(null);
let faviconRefreshTimer = null;

const form = reactive({
  name: '',
  url: '',
  min_age: '',
  category: ''
});

const suggestionsOpen = ref(false);
const highlighted = ref(-1);

async function load(options = {}) {
  try {
    const data = await api.getSites();
    sites.value = data.sites;
    categories.value = data.categories;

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
  () => sites.value.filter((s) => s.effective_min_age === null || s.effective_min_age === undefined).length
);

const visibleSites = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const catId = categoryFilter.value ? Number(categoryFilter.value) : null;

  return sites.value.filter((site) => {
    if (ageFilter.value === 'unassigned') {
      if (site.effective_min_age !== null && site.effective_min_age !== undefined) return false;
    }
    if (catId && site.category_id !== catId) return false;
    if (q) {
      const matchName = site.name.toLowerCase().includes(q);
      const matchUrl = site.url.toLowerCase().includes(q);
      if (!matchName && !matchUrl) return false;
    }
    return true;
  });
});

// Catégories existantes correspondant à la saisie, déjà triées par fréquence côté serveur
const suggestions = computed(() => {
  const q = form.category.trim().toLowerCase();
  const list = categories.value
    .filter((c) => !q || c.name.toLowerCase().includes(q))
    .slice()
    .sort((a, b) => b.site_count - a.site_count || a.name.localeCompare(b.name, 'fr'));
  return list;
});

const matchedCategory = computed(() => {
  const q = form.category.trim().toLowerCase();
  return categories.value.find((c) => c.name.toLowerCase() === q) || null;
});

const isNewCategory = computed(() => form.category.trim() !== '' && !matchedCategory.value);

const categoryDefaultHint = computed(() => {
  const age = matchedCategory.value?.min_age;
  return age !== null && age !== undefined ? `Catégorie : ${age} ans` : 'Aucun';
});

const groupedSites = computed(() => {
  const groups = new Map();
  for (const site of visibleSites.value) {
    if (!groups.has(site.category_id)) {
      const cat = categories.value.find((c) => c.id === site.category_id);
      groups.set(site.category_id, {
        id: site.category_id,
        name: site.category_name,
        icon: cat?.icon || '',
        color: cat?.color || '',
        min_age: cat?.min_age ?? null,
        sites: []
      });
    }
    groups.get(site.category_id).sites.push(site);
  }
  return [...groups.values()];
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

async function onImported({ createdCount, skippedCount, defaultMinAge }) {
  const parts = [`${createdCount} site${createdCount > 1 ? 's' : ''} importé${createdCount > 1 ? 's' : ''}`];
  if (skippedCount > 0) {
    parts.push(`${skippedCount} doublon${skippedCount > 1 ? 's' : ''} ignoré${skippedCount > 1 ? 's' : ''}`);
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

function openSuggestions() {
  suggestionsOpen.value = true;
  highlighted.value = -1;
}

function closeSuggestions() {
  suggestionsOpen.value = false;
}

function moveHighlight(delta) {
  if (!suggestionsOpen.value) {
    suggestionsOpen.value = true;
    return;
  }
  const count = suggestions.value.length;
  if (count === 0) return;
  highlighted.value = (highlighted.value + delta + count) % count;
}

function pickCategory(cat) {
  form.category = cat.name;
  suggestionsOpen.value = false;
}

function onCategoryEnter(event) {
  if (suggestionsOpen.value && highlighted.value >= 0 && suggestions.value[highlighted.value]) {
    event.preventDefault();
    pickCategory(suggestions.value[highlighted.value]);
  }
}

function resetForm() {
  editingSite.value = null;
  form.name = '';
  form.url = '';
  form.min_age = '';
  form.category = '';
  error.value = '';
}

function startEdit(site) {
  editingSite.value = site;
  form.name = site.name;
  form.url = site.url;
  form.min_age = site.min_age === null ? '' : String(site.min_age);
  form.category = site.category_name;
  error.value = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function submit() {
  error.value = '';
  submitting.value = true;

  const payload = {
    name: form.name.trim(),
    url: form.url.trim(),
    category: form.category.trim(),
    min_age: form.min_age === '' || form.min_age === null ? null : Number(form.min_age)
  };

  try {
    if (editingSite.value) {
      await api.updateSite(editingSite.value.id, payload);
      showToast('Site mis à jour.', 'success');
    } else {
      await api.createSite(payload);
      showToast('Site ajouté.', 'success');
    }
    resetForm();
    await load();
  } catch (err) {
    error.value = err.message || 'Erreur lors de l’enregistrement.';
  } finally {
    submitting.value = false;
  }
}

async function removeSite(site) {
  const ok = window.confirm(`Supprimer « ${site.name} » du catalogue ? Il disparaîtra de tous les profils.`);
  if (!ok) return;

  try {
    await api.deleteSite(site.id);
    if (editingSite.value?.id === site.id) resetForm();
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
