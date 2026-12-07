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
            {{ targetUser ? $t('sites.import.memberTitle', { name: targetUser.display_name }) : $t('sites.import.catalogTitle') }}
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{
              targetUser
                ? $t('sites.import.memberSubtitle')
                : $t('sites.import.catalogSubtitle')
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

      <!-- Sélecteur Importer / Exporter pour un membre -->
      <div
        v-if="targetUser"
        class="px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 shrink-0 bg-slate-50/60 dark:bg-slate-950/40"
      >
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-t-xl border-b-2 transition-colors -mb-px"
          :class="
            activeMode === 'import'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 bg-white dark:bg-slate-900'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          "
          @click="activeMode = 'import'"
        >
          <Upload class="w-4 h-4" />
          <span>{{ $t('common.import') }}</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-t-xl border-b-2 transition-colors -mb-px"
          :class="
            activeMode === 'export'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 bg-white dark:bg-slate-900'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          "
          @click="activeMode = 'export'"
        >
          <Download class="w-4 h-4" />
          <span>{{ $t('common.export') }}</span>
        </button>
      </div>

      <!-- Contenu scrollable -->
      <div class="p-6 overflow-y-auto space-y-5 flex-1">
        <!-- Mode Export membre -->
        <div v-if="targetUser && activeMode === 'export'" class="space-y-4">
          <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-6 text-center space-y-3">
            <div class="mx-auto w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-300">
              <Download class="w-6 h-6" />
            </div>
            <h4 class="text-sm font-semibold text-slate-900 dark:text-white">
              {{ $t('sites.import.exportHeading', { name: targetUser.display_name }) }}
            </h4>
            <i18n-t
              keypath="sites.import.exportDescription"
              tag="p"
              class="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto"
            >
              <template #token>
                <code class="text-sky-600 dark:text-sky-300">%s</code>
              </template>
            </i18n-t>
            <button
              type="button"
              :disabled="exporting"
              class="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
              @click="exportMemberJson"
            >
              <Download class="w-4 h-4" />
              <span>{{ exporting ? $t('sites.import.exporting') : $t('sites.import.downloadFile', { filename: `starbunch-${targetUser.username}.json` }) }}</span>
            </button>
          </div>
        </div>

        <template v-else>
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
            {{ $t('sites.import.dropTitle') }}
          </p>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {{ $t('sites.import.dropSubtitle') }}
          </p>
          <button
            type="button"
            class="mt-4 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            @click.stop="triggerFilePicker"
          >
            {{ $t('sites.import.chooseFile') }}
          </button>
          <i18n-t keypath="sites.import.expectedFormat" tag="p" class="text-[0.6875rem] text-slate-500 mt-4">
            <template #sample>
              <code class="text-slate-700 dark:text-slate-300">[{ "nom": "...", "url": "..." }]</code>
            </template>
            <template #name>
              <code class="text-slate-700 dark:text-slate-300">name</code>
            </template>
            <template #category>
              <code class="text-slate-700 dark:text-slate-300">categorie</code>
            </template>
            <template #categories>
              <code class="text-slate-700 dark:text-slate-300">categories</code>
            </template>
            <template #languages>
              <code class="text-slate-700 dark:text-slate-300">languages</code>
            </template>
            <template #minAge>
              <code class="text-slate-700 dark:text-slate-300">min_age</code>
            </template>
          </i18n-t>
        </div>

        <!-- Aperçu & Configuration -->
        <template v-else>
          <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="font-semibold text-slate-900 dark:text-white">{{ fileName }}</span>
              <span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                {{ $t('sites.import.readyCount', { count: readyCount }, readyCount) }}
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
                {{
                  duplicateMode === 'merge'
                    ? $t('sites.import.toMergeCount', { count: duplicateCount }, duplicateCount)
                    : $t('sites.import.duplicateCount', { count: duplicateCount }, duplicateCount)
                }}
              </span>
              <span
                v-if="invalidCount > 0"
                class="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
              >
                {{ $t('sites.import.invalidCount', { count: invalidCount }, invalidCount) }}
              </span>
            </div>

            <button
              type="button"
              class="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-200 font-medium transition-colors"
              @click="triggerFilePicker"
            >
              {{ $t('sites.import.changeFile') }}
            </button>
          </div>

          <!-- Options globales -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div class="relative">
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('sites.import.defaultCategoryLabel') }}</label>
              <input
                v-model="defaultCategory"
                type="text"
                maxlength="60"
                autocomplete="off"
                :placeholder="$t('sites.import.defaultCategoryPlaceholder')"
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
                    {{ $t('sites.import.categorySiteCount', { count: cat.site_count }, cat.site_count) }}
                  </span>
                </li>
              </ul>

              <p v-if="isNewDefaultCategory" class="text-[0.6875rem] text-emerald-600 dark:text-emerald-400 mt-1">
                {{ $t('sites.import.newCategoryHint', { name: defaultCategory.trim() }) }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {{ $t('sites.import.defaultMinAgeLabel') }}
              </label>
              <input
                v-model="defaultMinAge"
                type="number"
                min="0"
                max="99"
                :placeholder="$t('sites.import.defaultMinAgePlaceholder')"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
              <div class="flex flex-wrap items-center gap-1.5 mt-2">
                <button
                  type="button"
                  class="px-2 py-0.5 rounded-md text-[0.6875rem] font-medium border transition-colors"
                  :class="
                    defaultMinAge === ''
                      ? 'bg-sky-500/20 border-sky-400 text-sky-700 dark:text-sky-200'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  "
                  @click="defaultMinAge = ''"
                >
                  {{ $t('common.none') }}
                </button>
                <button
                  v-for="age in AGE_PRESETS"
                  :key="age"
                  type="button"
                  class="px-2 py-0.5 rounded-md text-[0.6875rem] font-medium border transition-colors"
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
                <span>{{ $t('sites.import.mergeDuplicates') }}</span>
              </label>
              <label class="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  v-model="duplicateMode"
                  type="radio"
                  value="skip"
                  class="border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
                  @change="onDuplicateModeChange"
                />
                <span>{{ $t('sites.import.skipDuplicates') }}</span>
              </label>
            </div>

            <div
              v-if="targetUser && parsedLayout"
              class="sm:col-span-2 flex items-start gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800"
            >
              <input
                id="import-layout-checkbox"
                v-model="importLayout"
                type="checkbox"
                class="mt-0.5 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
              />
              <label for="import-layout-checkbox" class="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <span class="font-semibold text-slate-900 dark:text-white block">{{ $t('sites.import.importLayoutLabel') }}</span>
                <span class="text-slate-500 dark:text-slate-400">
                  {{ $t('sites.import.importLayoutHint', { name: targetUser.display_name }) }}
                </span>
              </label>
            </div>

            <div
              v-if="targetUser"
              class="sm:col-span-2 flex items-start gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800"
            >
              <input
                id="replace-user-content-checkbox"
                v-model="replaceUserContent"
                type="checkbox"
                class="mt-0.5 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-rose-500 focus:ring-rose-500"
              />
              <label for="replace-user-content-checkbox" class="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <span class="font-semibold text-rose-700 dark:text-rose-300 block">{{ $t('sites.import.replaceUserContentLabel') }}</span>
                <span class="text-slate-500 dark:text-slate-400">
                  {{ $t('sites.import.replaceUserContentHint', { name: targetUser.display_name }) }}
                </span>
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
                    <th class="py-2.5 px-2">{{ $t('sites.import.colName') }}</th>
                    <th class="py-2.5 px-2">{{ $t('sites.import.colUrl') }}</th>
                    <th class="py-2.5 px-2 w-24">{{ $t('sites.import.colMinAge') }}</th>
                    <th class="py-2.5 pl-2 pr-3 w-32 text-right">{{ $t('sites.import.colStatus') }}</th>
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
                      <span class="block truncate text-slate-500 dark:text-slate-400" :title="row.url || row.lan_url">{{ row.url || row.lan_url }}</span>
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
                        {{ $t('sites.import.statusInvalid') }}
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
                        {{ duplicateMode === 'merge' ? $t('sites.import.statusToMerge') : row.duplicateReason }}
                      </span>
                      <span
                        v-else
                        class="inline-block px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                      >
                        {{ $t('sites.import.statusReady') }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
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
          {{ targetUser && activeMode === 'export' ? $t('common.close') : $t('common.cancel') }}
        </button>
        <button
          v-if="activeMode === 'import' && (rows.length > 0 || (targetUser && importLayout && parsedLayout))"
          type="button"
          :disabled="importing || (selectedRows.length === 0 && !(targetUser && importLayout && parsedLayout))"
          class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
          @click="submitImport"
        >
          {{
            importing
              ? $t('sites.import.importing')
              : $t('sites.import.importCount', { count: selectedRows.length }, selectedRows.length)
          }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Download, Upload, X } from 'lucide-vue-next';
import { api } from '../api/client';
import { showToast } from '../stores/app';
import { getAppBcp47 } from '../i18n';

const { t } = useI18n();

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

const activeMode = ref('import');
const exporting = ref(false);
const fileInput = ref(null);
const isDragging = ref(false);
const fileName = ref('');
const rows = ref([]);
const parsedLayout = ref(null);
const importLayout = ref(true);
const replaceUserContent = ref(false);
const error = ref('');
const importing = ref(false);

async function exportMemberJson() {
  if (!props.targetUser) return;
  exporting.value = true;
  error.value = '';
  try {
    const data = await api.exportUserSites(props.targetUser.id);
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `starbunch-${props.targetUser.username}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    const count = Array.isArray(data?.sites) ? data.sites.length : 0;
    showToast(t('sites.import.exportedToast', { count, name: props.targetUser.display_name }, count), 'success');
  } catch (err) {
    error.value = err.message || t('sites.import.exportError');
  } finally {
    exporting.value = false;
  }
}

const defaultCategory = ref(props.categories[0]?.name || t('sites.import.defaultCategoryFallback'));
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
    .sort((a, b) => a.name.localeCompare(b.name, getAppBcp47()));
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

    if (!items && !(props.targetUser && parsed?.layout)) {
      error.value = t('sites.import.invalidFormatError');
      return;
    }
    const list = Array.isArray(items) ? items : [];
    if (list.length === 0 && !(props.targetUser && parsed?.layout)) {
      error.value = t('sites.import.emptyFileError');
      return;
    }

    parsedLayout.value = parsed?.layout && typeof parsed.layout === 'object' ? parsed.layout : null;
    importLayout.value = Boolean(parsedLayout.value);

    const seenInFile = new Set();
    const parsedRows = list.map((item, idx) => {
      const rawUrl = item?.url_template ?? item?.url ?? item?.href ?? item?.link ?? '';
      const rawLanUrl = item?.lan_url ?? item?.lanUrl ?? '';
      const hasUrl = rawUrl !== undefined && rawUrl !== null && String(rawUrl).trim() !== '';
      const hasLanUrl = rawLanUrl !== undefined && rawLanUrl !== null && String(rawLanUrl).trim() !== '';
      const isSearch = item?.type === 'search' || Boolean(item?.is_search) || String(rawUrl).includes('%s');
      const normalizedUrl = isSearch
        ? (normalizeAndValidateUrl(String(rawUrl).replace(/%s/g, 'test')) ? String(rawUrl).trim() : null)
        : (hasUrl ? normalizeAndValidateUrl(rawUrl) : '');
      const normalizedLanUrl = !isSearch && hasLanUrl ? normalizeAndValidateUrl(rawLanUrl) : null;
      const effectiveDisplayUrl = isSearch
        ? normalizedUrl
        : ((!hasUrl || normalizedUrl) && (!hasLanUrl || normalizedLanUrl) ? (normalizedUrl || normalizedLanUrl) : null);

      let name = String(item?.name ?? item?.nom ?? item?.title ?? '').trim();
      if (!name && effectiveDisplayUrl) {
        const sample = isSearch ? effectiveDisplayUrl.replace(/%s/g, 'test') : effectiveDisplayUrl;
        name = new URL(sample).hostname.replace(/^www\./, '');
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
        invalidReason = t('sites.import.invalidEntry');
      } else if (!effectiveDisplayUrl) {
        invalidReason = t('sites.import.invalidUrl');
      } else if (!name || name.length > 100) {
        invalidReason = t('sites.import.invalidName');
      }

      let duplicateReason = '';
      if (!invalidReason) {
        const key = normalizeUrlKey(effectiveDisplayUrl);
        if (existingUrlKeys.value.has(key)) {
          duplicateReason = t('sites.import.alreadyExists');
        } else if (seenInFile.has(key)) {
          duplicateReason = t('sites.import.duplicateInFile');
        } else {
          seenInFile.add(key);
        }
      }

      const isDup = Boolean(duplicateReason);
      return {
        uid: idx,
        name,
        url: normalizedUrl || (isSearch ? String(rawUrl) : ''),
        lan_url: normalizedLanUrl || (hasLanUrl && !effectiveDisplayUrl ? String(rawLanUrl) : null),
        category,
        categories,
        primary_category: primaryCategory,
        languages,
        min_age: minAgeStr,
        description,
        is_shared: isShared,
        is_rss: isRss,
        is_search: isSearch,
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
    error.value = t('sites.import.parseError');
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
  const needsDefaultCategory = selectedRows.value.some(
    (r) => !r.is_search && !r.category && (!r.categories || r.categories.length === 0)
  );
  if (needsDefaultCategory && !catName) {
    error.value = t('sites.import.defaultCategoryRequired');
    return;
  }

  let parsedDefaultAge = null;
  if (defaultMinAge.value !== '' && defaultMinAge.value !== null) {
    const n = Number(defaultMinAge.value);
    if (!Number.isInteger(n) || n < 0 || n > 99) {
      error.value = t('sites.import.invalidDefaultMinAge');
      return;
    }
    parsedDefaultAge = n;
  }

  const payloadSites = selectedRows.value.map((r) => {
    const item = {
      name: r.name.trim(),
      url: r.url || ''
    };
    if (r.lan_url) item.lan_url = r.lan_url;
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
    if (r.is_search) item.is_search = true;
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
    if (props.targetUser && importLayout.value && parsedLayout.value) {
      requestPayload.import_layout = true;
      requestPayload.layout = parsedLayout.value;
    }
    if (props.targetUser && replaceUserContent.value) {
      requestPayload.replace_user_content = true;
    }
    const res = props.targetUser
      ? await api.importUserSites(props.targetUser.id, requestPayload)
      : await api.bulkImportSites(requestPayload);

    emit('imported', {
      createdCount: res.created_count || 0,
      updatedCount: res.updated_count || 0,
      skippedCount: res.skipped_count || 0,
      layoutImported: Boolean(res.layout_imported),
      defaultMinAge: parsedDefaultAge
    });
    emit('close');
  } catch (err) {
    error.value = err.message || t('sites.import.importError');
  } finally {
    importing.value = false;
  }
}
</script>
