<template>
  <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div>
      <h2 class="text-xl font-bold text-white">Catalogue de sites</h2>
      <p class="text-sm text-slate-400 mt-1">
        Ajoutez les sites que les utilisateurs pourront choisir d’afficher dans chaque catégorie.
      </p>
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
      <section
        v-for="group in groupedSites"
        :key="group.name"
        class="rounded-2xl bg-slate-900/75 border overflow-hidden"
        :style="group.color ? { borderColor: group.color } : {}"
        :class="group.color ? '' : 'border-slate-800'"
      >
        <header class="px-4 py-3 bg-slate-900/90 border-b border-slate-800/80 flex items-center gap-2">
          <span v-if="group.icon" class="text-lg leading-none">{{ group.icon }}</span>
          <h4 class="text-sm font-semibold text-white">{{ group.name }}</h4>
          <span class="text-xs text-slate-500">{{ group.sites.length }}</span>
        </header>

        <ul class="divide-y divide-slate-800/80">
          <li
            v-for="site in group.sites"
            :key="site.id"
            class="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3 min-w-0">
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
                    v-if="site.effective_min_age"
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
  </main>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { api } from '../api/client';
import { showToast } from '../stores/app';

const loading = ref(true);
const submitting = ref(false);
const error = ref('');
const sites = ref([]);
const categories = ref([]);
const editingSite = ref(null);

const form = reactive({
  name: '',
  url: '',
  min_age: '',
  category: ''
});

const suggestionsOpen = ref(false);
const highlighted = ref(-1);

async function load() {
  try {
    const data = await api.getSites();
    sites.value = data.sites;
    categories.value = data.categories;
  } catch (err) {
    showToast(err.message || 'Impossible de charger le catalogue.', 'error');
  } finally {
    loading.value = false;
  }
}

onMounted(load);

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
  for (const site of sites.value) {
    if (!groups.has(site.category_id)) {
      const cat = categories.value.find((c) => c.id === site.category_id);
      groups.set(site.category_id, {
        name: site.category_name,
        icon: cat?.icon || '',
        color: cat?.color || '',
        sites: []
      });
    }
    groups.get(site.category_id).sites.push(site);
  }
  return [...groups.values()];
});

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
    showToast('Site supprimé.', 'success');
    await load();
  } catch (err) {
    showToast(err.message || 'Erreur lors de la suppression.', 'error');
  }
}
</script>
