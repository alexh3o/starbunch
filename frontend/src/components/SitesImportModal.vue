<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">
            {{ targetUser ? `Importer pour ${targetUser.display_name} (JSON)` : 'Importer des sites (JSON)' }}
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{
              targetUser
                ? 'Importez des sites et flux RSS au format JSON sur la page de ce membre (dédoublonnage et fusion par URL).'
                : 'Chargez un fichier JSON contenant une liste de sites (ex : familylink-sites.json).'
            }}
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

      <!-- Contenu scrollable -->
      <div class="p-6 overflow-y-auto space-y-5 flex-1">
        <input
          ref="fileInput"
          type="file"
          accept=".json,application/json"
          class="hidden"
          @change="onFileSelected"
        />

        <!-- Zone de dépôt si aucun fichier n'est encore chargé -->
        <div
          v-if="rows.length === 0"
          class="rounded-2xl border-2 border-dashed p-10 text-center transition-colors cursor-pointer"
          :class="
            isDragging
              ? 'border-sky-400 bg-sky-500/10'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-slate-400 dark:hover:border-slate-500'
          "
          @click="triggerFilePicker"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="onDrop"
        >
          <div class="mx-auto w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-300 mb-3">
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5-5m0 0l5 5m-5-5v12" />
            </svg>
          </div>
          <p class="text-sm font-medium text-slate-900 dark:text-white">
            Glissez-déposez votre fichier JSON ici
          </p>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
            ou cliquez pour sélectionner un fichier sur votre ordinateur
          </p>
          <button
            type="button"
            class="mt-4 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            @click.stop="triggerFilePicker"
          >
            Choisir un fichier JSON
          </button>
          <p class="text-[11px] text-slate-500 mt-4">
            Format attendu : <code class="text-slate-700 dark:text-slate-300">[{ "nom": "...", "url": "..." }]</code>
            (supporte aussi <code class="text-slate-700 dark:text-slate-300">name</code>, <code class="text-slate-700 dark:text-slate-300">categorie</code>/<code class="text-slate-700 dark:text-slate-300">categories</code>, <code class="text-slate-700 dark:text-slate-300">languages</code>, <code class="text-slate-700 dark:text-slate-300">min_age</code>)
          </p>
        </div>

        <!-- Aperçu & Configuration -->
        <template v-else>
          <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="font-semibold text-slate-900 dark:text-white">{{ fileName }}</span>
              <span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                {{ readyCount }} prêt{{ readyCount > 1 ? 's' : '' }}
              </span>
              <span
                v-if="duplicateCount > 0"
                class="px-2 py-0.5 rounded-md border"
                :class="
                  duplicateMode === 'merge'
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                "
              >
                {{ duplicateCount }} {{ duplicateMode === 'merge' ? `à fusionner` : `doublon${duplicateCount > 1 ? 's' : ''}` }}
              </span>
              <span
                v-if="invalidCount > 0"
                class="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
              >
                {{ invalidCount }} invalide{{ invalidCount > 1 ? 's' : '' }}
              </span>
            </div>

            <button
              type="button"
              class="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-200 font-medium transition-colors"
              @click="triggerFilePicker"
            >
              Changer de fichier
            </button>
          </div>

          <!-- Options globales -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div class="relative">
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Catégorie par défaut</label>
              <input
                v-model="defaultCategory"
                type="text"
                maxlength="60"
                autocomplete="off"
                placeholder="ex: Éducation, Importés..."
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                @focus="openCatSuggestions"
                @input="openCatSuggestions"
                @blur="catSuggestionsOpen = false"
                @keydown.down.prevent="moveCatHighlight(1)"
                @keydown.up.prevent="moveCatHighlight(-1)"
                @keydown.enter="onCatEnter"
                @keydown.esc="catSuggestionsOpen = false"
              />

              <ul
                v-if="catSuggestionsOpen && catSuggestions.length > 0"
                class="absolute z-20 mt-1 w-full max-h-48 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1"
              >
                <li
                  v-for="(cat, idx) in catSuggestions"
                  :key="cat.id"
                  class="px-3 py-2 flex items-center justify-between gap-2 text-sm cursor-pointer"
                  :class="idx === catHighlighted ? 'bg-sky-500/20 text-sky-900 dark:text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'"
                  @mousedown.prevent="pickCategory(cat)"
                  @mouseenter="catHighlighted = idx"
                >
                  <span class="truncate">{{ cat.icon }} {{ cat.name }}</span>
                  <span class="shrink-0 text-xs text-slate-500">
                    {{ cat.site_count }} site{{ cat.site_count > 1 ? 's' : '' }}
                  </span>
                </li>
              </ul>

              <p v-if="isNewDefaultCategory" class="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
                Nouvelle catégorie : « {{ defaultCategory.trim() }} » sera créée.
              </p>
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Âge minimum par défaut (optionnel)
              </label>
              <input
                v-model="defaultMinAge"
                type="number"
                min="0"
                max="99"
                placeholder="Aucun (à définir ensuite par lot)"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
              <div class="flex flex-wrap items-center gap-1.5 mt-2">
                <button
                  type="button"
                  class="px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors"
                  :class="
                    defaultMinAge === ''
                      ? 'bg-sky-500/20 border-sky-400 text-sky-700 dark:text-sky-200'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  "
                  @click="defaultMinAge = ''"
                >
                  Aucun
                </button>
                <button
                  v-for="age in AGE_PRESETS"
                  :key="age"
                  type="button"
                  class="px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors"
                  :class="
                    String(defaultMinAge) === String(age)
                      ? 'bg-sky-500/20 border-sky-400 text-sky-700 dark:text-sky-200'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  "
                  @click="defaultMinAge = String(age)"
                >
                  {{ age }}+
                </button>
              </div>
            </div>

            <div class="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
              <label class="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  v-model="duplicateMode"
                  type="radio"
                  value="merge"
                  class="border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
                  @change="onDuplicateModeChange"
                />
                <span>Fusionner les doublons par URL (Partagé, âge max, toutes catégories/langues, champs remplis)</span>
              </label>
              <label class="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  v-model="duplicateMode"
                  type="radio"
                  value="skip"
                  class="border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
                  @change="onDuplicateModeChange"
                />
                <span>Ignorer les doublons déjà présents</span>
              </label>
            </div>
          </div>

          <!-- Tableau d'aperçu -->
          <div class="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950/50">
            <div class="max-h-72 overflow-y-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead class="sticky top-0 z-10 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th class="py-2.5 pl-3 pr-2 w-8">
                      <input
                        type="checkbox"
                        :checked="allSelectableChecked"
                        :indeterminate.prop="someSelectableChecked && !allSelectableChecked"
                        :disabled="selectableRows.length === 0"
                        class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
                        @change="toggleAllRows"
                      />
                    </th>
                    <th class="py-2.5 px-2">Nom</th>
                    <th class="py-2.5 px-2">URL</th>
                    <th class="py-2.5 px-2 w-24">Âge min</th>
                    <th class="py-2.5 pl-2 pr-3 w-32 text-right">Statut</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 dark:divide-slate-800/70">
                  <tr
                    v-for="row in rows"
                    :key="row.uid"
                    :class="row.invalidReason ? 'opacity-55' : ''"
                  >
                    <td class="py-2 pl-3 pr-2">
                      <input
                        v-model="row.selected"
                        type="checkbox"
                        :disabled="!isRowSelectable(row)"
                        class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500 disabled:opacity-40"
                      />
                    </td>
                    <td class="py-2 px-2">
                      <input
                        v-model="row.name"
                        type="text"
                        maxlength="100"
                        :disabled="Boolean(row.invalidReason)"
                        class="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                      />
                    </td>
                    <td class="py-2 px-2 max-w-[220px]">
                      <span class="block truncate text-slate-500 dark:text-slate-400" :title="row.url">{{ row.url }}</span>
                    </td>
                    <td class="py-2 px-2">
                      <input
                        v-model="row.min_age"
                        type="number"
                        min="0"
                        max="99"
                        :disabled="Boolean(row.invalidReason)"
                        :placeholder="defaultMinAge !== '' ? `${defaultMinAge}` : '—'"
                        class="w-16 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                      />
                    </td>
                    <td class="py-2 pl-2 pr-3 text-right">
                      <span
                        v-if="row.invalidReason"
                        class="inline-block px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                        :title="row.invalidReason"
                      >
                        Invalide
                      </span>
                      <span
                        v-else-if="row.duplicateReason"
                        class="inline-block px-2 py-0.5 rounded-md border"
                        :class="
                          duplicateMode === 'merge'
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        "
                      >
                        {{ duplicateMode === 'merge' ? 'À fusionner' : row.duplicateReason }}
                      </span>
                      <span
                        v-else
                        class="inline-block px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                      >
                        Prêt
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
          {{ error }}
        </p>
      </div>

      <!-- Footer -->
      <div class="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0 bg-white dark:bg-slate-900">
        <button
          type="button"
          class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          @click="$emit('close')"
        >
          Annuler
        </button>
        <button
          v-if="rows.length > 0"
          type="button"
          :disabled="importing || selectedRows.length === 0"
          class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
          @click="submitImport"
        >
          {{
            importing
              ? 'Importation...'
              : `Importer ${selectedRows.length} site${selectedRows.length > 1 ? 's' : ''}`
          }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { X } from 'lucide-vue-next';
import { api } from '../api/client';

const AGE_PRESETS = [6, 8, 10, 12, 14, 16, 18];

const props = defineProps({
  categories: {
    type: Array,
    default: () => []
  },
  existingUrls: {
    type: Array,
    default: () => []
  },
  targetUser: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(['close', 'imported']);

const fileInput = ref(null);
const isDragging = ref(false);
const fileName = ref('');
const rows = ref([]);
const error = ref('');
const importing = ref(false);

const defaultCategory = ref(props.categories[0]?.name || 'Importés');
const defaultMinAge = ref('');
const duplicateMode = ref('merge');

const catSuggestionsOpen = ref(false);
const catHighlighted = ref(-1);

function normalizeAndValidateUrl(rawUrl) {
  let trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeUrlKey(normalizedUrl) {
  return String(normalizedUrl || '').replace(/\/+$/, '').toLowerCase();
}

const existingUrlKeys = computed(() => {
  const keys = new Set();
  for (const url of props.existingUrls) {
    const normalized = normalizeAndValidateUrl(url) || url;
    keys.add(normalizeUrlKey(normalized));
  }
  return keys;
});

const catSuggestions = computed(() => {
  const q = defaultCategory.value.trim().toLowerCase();
  return props.categories
    .filter((c) => !q || c.name.toLowerCase().includes(q))
    .slice()
    .sort((a, b) => b.site_count - a.site_count || a.name.localeCompare(b.name, 'fr'));
});

const isNewDefaultCategory = computed(() => {
  const q = defaultCategory.value.trim().toLowerCase();
  return q !== '' && !props.categories.some((c) => c.name.toLowerCase() === q);
});

function openCatSuggestions() {
  catSuggestionsOpen.value = true;
  catHighlighted.value = -1;
}

function moveCatHighlight(delta) {
  if (!catSuggestionsOpen.value) {
    catSuggestionsOpen.value = true;
    return;
  }
  const count = catSuggestions.value.length;
  if (count === 0) return;
  catHighlighted.value = (catHighlighted.value + delta + count) % count;
}

function pickCategory(cat) {
  defaultCategory.value = cat.name;
  catSuggestionsOpen.value = false;
}

function onCatEnter(event) {
  if (catSuggestionsOpen.value && catHighlighted.value >= 0 && catSuggestions.value[catHighlighted.value]) {
    event.preventDefault();
    pickCategory(catSuggestions.value[catHighlighted.value]);
  }
}

function triggerFilePicker() {
  fileInput.value?.click();
}

function onFileSelected(event) {
  const file = event.target.files?.[0];
  if (file) parseFile(file);
  event.target.value = '';
}

function onDrop(event) {
  isDragging.value = false;
  const file = event.dataTransfer?.files?.[0];
  if (file) parseFile(file);
}

async function parseFile(file) {
  error.value = '';
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const items = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.sites)
        ? parsed.sites
        : Array.isArray(parsed?.items)
          ? parsed.items
          : null;

    if (!items) {
      error.value = 'Format JSON non reconnu : un tableau de sites est attendu.';
      return;
    }
    if (items.length === 0) {
      error.value = 'Le fichier JSON ne contient aucun site.';
      return;
    }

    const seenInFile = new Set();
    const parsedRows = items.map((item, idx) => {
      const rawUrl = item?.url ?? item?.href ?? item?.link ?? '';
      const normalizedUrl = normalizeAndValidateUrl(rawUrl);
      let name = String(item?.name ?? item?.nom ?? item?.title ?? '').trim();
      if (!name && normalizedUrl) {
        name = new URL(normalizedUrl).hostname.replace(/^www\./, '');
      }
      const rawCategories = item?.categories ?? item?.tags;
      const categories = Array.isArray(rawCategories)
        ? rawCategories.map((c) => String(c || '').trim()).filter(Boolean)
        : typeof rawCategories === 'string'
          ? rawCategories.split(',').map((c) => c.trim()).filter(Boolean)
          : [];
      const category = String(item?.category ?? item?.categorie ?? '').trim();
      const rawLangs = item?.languages ?? item?.langues ?? item?.lang;
      const languages = Array.isArray(rawLangs)
        ? rawLangs.map((l) => String(l || '').trim().toLowerCase()).filter(Boolean)
        : typeof rawLangs === 'string'
          ? rawLangs.split(/[;,]/).map((l) => l.trim().toLowerCase()).filter(Boolean)
          : [];
      const rawAge = item?.min_age ?? item?.age_min ?? item?.age;
      const minAgeStr =
        rawAge !== undefined && rawAge !== null && rawAge !== '' ? String(rawAge) : '';
      const primaryCategory = item?.primary_category ? String(item.primary_category).trim() : '';
      const description = typeof item?.description === 'string' ? item.description : '';
      const isShared = item?.is_shared;
      const isRss = Boolean(item?.is_rss) || item?.type === 'rss';
      const maxItems = item?.max_items;
      const rawTabs = item?.tabs ?? item?.tab;
      const tabs = Array.isArray(rawTabs)
        ? rawTabs.map((t) => String(t || '').trim()).filter(Boolean)
        : typeof rawTabs === 'string'
          ? rawTabs.split(',').map((t) => t.trim()).filter(Boolean)
          : [];

      let invalidReason = '';
      if (!item || typeof item !== 'object') {
        invalidReason = 'Entrée invalide';
      } else if (!normalizedUrl) {
        invalidReason = 'URL invalide';
      } else if (!name || name.length > 100) {
        invalidReason = 'Nom invalide';
      }

      let duplicateReason = '';
      if (!invalidReason) {
        const key = normalizeUrlKey(normalizedUrl);
        if (existingUrlKeys.value.has(key)) {
          duplicateReason = 'Déjà présent';
        } else if (seenInFile.has(key)) {
          duplicateReason = 'Doublon fichier';
        } else {
          seenInFile.add(key);
        }
      }

      const isDup = Boolean(duplicateReason);
      return {
        uid: idx,
        name,
        url: normalizedUrl || String(rawUrl),
        category,
        categories,
        primary_category: primaryCategory,
        languages,
        min_age: minAgeStr,
        description,
        is_shared: isShared,
        is_rss: isRss,
        max_items: maxItems,
        tabs,
        invalidReason,
        duplicateReason,
        selected: !invalidReason && (duplicateMode.value === 'merge' || !isDup)
      };
    });

    fileName.value = file.name;
    rows.value = parsedRows;
  } catch {
    error.value = 'Impossible de lire ce fichier JSON (syntaxe invalide).';
  }
}

function isRowSelectable(row) {
  if (row.invalidReason) return false;
  if (duplicateMode.value === 'skip' && row.duplicateReason) return false;
  return true;
}

function onDuplicateModeChange() {
  for (const row of rows.value) {
    if (row.invalidReason) {
      row.selected = false;
    } else if (duplicateMode.value === 'skip' && row.duplicateReason) {
      row.selected = false;
    } else {
      row.selected = true;
    }
  }
}

const readyCount = computed(
  () => rows.value.filter((r) => !r.invalidReason && !r.duplicateReason).length
);
const duplicateCount = computed(
  () => rows.value.filter((r) => !r.invalidReason && Boolean(r.duplicateReason)).length
);
const invalidCount = computed(() => rows.value.filter((r) => Boolean(r.invalidReason)).length);

const selectableRows = computed(() => rows.value.filter((r) => isRowSelectable(r)));
const selectedRows = computed(() => rows.value.filter((r) => r.selected && isRowSelectable(r)));

const allSelectableChecked = computed(
  () => selectableRows.value.length > 0 && selectedRows.value.length === selectableRows.value.length
);
const someSelectableChecked = computed(() => selectedRows.value.length > 0);

function toggleAllRows(event) {
  const checked = event.target.checked;
  for (const row of selectableRows.value) {
    row.selected = checked;
  }
}

async function submitImport() {
  error.value = '';
  const catName = defaultCategory.value.trim();
  const needsDefaultCategory = selectedRows.value.some((r) => !r.category && (!r.categories || r.categories.length === 0));
  if (needsDefaultCategory && !catName) {
    error.value = 'Veuillez indiquer une catégorie par défaut.';
    return;
  }

  let parsedDefaultAge = null;
  if (defaultMinAge.value !== '' && defaultMinAge.value !== null) {
    const n = Number(defaultMinAge.value);
    if (!Number.isInteger(n) || n < 0 || n > 99) {
      error.value = 'L’âge minimum par défaut doit être un entier entre 0 et 99.';
      return;
    }
    parsedDefaultAge = n;
  }

  const payloadSites = selectedRows.value.map((r) => {
    const item = {
      name: r.name.trim(),
      url: r.url
    };
    if (r.categories && r.categories.length > 0) item.categories = r.categories;
    else if (r.category) item.category = r.category;
    if (r.primary_category) item.primary_category = r.primary_category;
    if (r.languages && r.languages.length > 0) item.languages = r.languages;
    if (r.min_age !== '' && r.min_age !== null) {
      item.min_age = Number(r.min_age);
    }
    if (r.description) item.description = r.description;
    if (r.is_shared !== undefined) item.is_shared = r.is_shared;
    if (r.is_rss) item.is_rss = true;
    if (r.max_items !== undefined && r.max_items !== null) item.max_items = r.max_items;
    if (r.tabs && r.tabs.length > 0) item.tabs = r.tabs;
    return item;
  });

  importing.value = true;
  try {
    const requestPayload = {
      sites: payloadSites,
      default_category: catName,
      default_min_age: parsedDefaultAge,
      duplicate_mode: duplicateMode.value
    };
    const res = props.targetUser
      ? await api.importUserSites(props.targetUser.id, requestPayload)
      : await api.bulkImportSites(requestPayload);

    emit('imported', {
      createdCount: res.created_count || 0,
      updatedCount: res.updated_count || 0,
      skippedCount: res.skipped_count || 0,
      defaultMinAge: parsedDefaultAge
    });
    emit('close');
  } catch (err) {
    error.value = err.message || 'Erreur lors de l’importation.';
  } finally {
    importing.value = false;
  }
}
</script>
