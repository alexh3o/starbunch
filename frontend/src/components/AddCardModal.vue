<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- En-tête -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div class="flex items-center gap-3 min-w-0">
          <button
            v-if="selectedType !== null"
            type="button"
            class="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors shrink-0"
            title="Retour au choix du type de carte"
            @click="goBack"
          >
            <ArrowLeft class="w-4 h-4" />
          </button>
          <div class="min-w-0">
            <h3 class="text-lg font-semibold text-slate-900 dark:text-white truncate">
              {{ headerTitle }}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">
              {{ headerSubtitle }}
            </p>
          </div>
        </div>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors shrink-0"
          @click="$emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Étape 1 : Choix du type de carte -->
      <div v-if="selectedType === null" class="p-6 overflow-y-auto">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            v-for="cardType in cardTypes"
            :key="cardType.id"
            type="button"
            class="flex items-start gap-3.5 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 hover:bg-sky-500/10 dark:hover:bg-sky-500/10 hover:border-sky-500/40 text-left transition-colors group"
            @click="selectType(cardType.id)"
          >
            <div
              class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
              :class="cardType.iconBg"
            >
              <component :is="cardType.icon" class="w-5 h-5" :class="cardType.iconColor" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-300 transition-colors">
                {{ cardType.label }}
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {{ cardType.description }}
              </p>
            </div>
          </button>
        </div>
      </div>

      <!-- Étape 2A : Liens (carte personnalisée) -->
      <template v-else-if="selectedType === 'links'">
        <div class="p-6 overflow-y-auto space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start">
            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nom de la carte
              </label>
              <input
                v-model="linksForm.name"
                type="text"
                maxlength="60"
                placeholder="ex: Mes favoris, École, Jeux..."
                class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div class="sm:w-36">
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Icône (emoji / Lucide)
              </label>
              <input
                v-model="linksForm.icon"
                type="text"
                maxlength="60"
                placeholder="ex: ⭐ ou Star"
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
              @click="linksForm.icon = emoji"
            >
              {{ emoji }}
            </button>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <select
              v-model="selectedCategoryFilterId"
              class="min-w-[160px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            >
              <option value="">Toutes les catégories</option>
              <option v-for="cat in availableCategories" :key="cat.id" :value="String(cat.id)">
                {{ cat.icon && !isLucideIconName(cat.icon) ? `${cat.icon} ` : '' }}{{ cat.name }}
              </option>
            </select>

            <input
              v-model="siteSearchQuery"
              type="search"
              placeholder="Filtrer les sites..."
              class="flex-1 min-w-[160px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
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

            <div class="max-h-60 overflow-y-auto space-y-1.5 pr-1">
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
                      class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                    >
                      Privé
                    </span>
                    <span
                      v-for="lang in (site.languages || [])"
                      :key="lang"
                      class="text-[0.625rem] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      {{ lang }}
                    </span>
                  </div>
                  <div class="text-xs text-slate-500 truncate">{{ host(site.url) }}</div>
                </div>
                <span
                  v-if="site.effective_min_age !== null && site.effective_min_age !== undefined"
                  class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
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
            @click="createLinksCard"
          >
            {{ saving ? 'Création...' : 'Créer la carte' }}
          </button>
        </div>
      </template>

      <!-- Étape 2B : Catégorie existante -->
      <template v-else-if="selectedType === 'category'">
        <div class="px-6 pt-4 pb-2 shrink-0">
          <input
            v-model="categorySearchQuery"
            type="search"
            placeholder="Filtrer les catégories..."
            class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div class="p-6 pt-3 overflow-y-auto space-y-2.5">
          <div v-if="loading" class="py-8 text-center text-sm text-slate-500">
            Chargement des catégories disponibles...
          </div>

          <div
            v-else-if="filteredAvailableCategories.length === 0"
            class="py-8 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
          >
            Aucune catégorie disponible.
          </div>

          <button
            v-for="cat in filteredAvailableCategories"
            :key="cat.id"
            type="button"
            :disabled="submittingId === cat.id"
            class="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 hover:bg-indigo-500/10 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40 text-left transition-colors disabled:opacity-50"
            @click="addCategory(cat)"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-base shrink-0 text-slate-700 dark:text-slate-200">
                <CategoryIcon v-if="cat.icon" :icon="cat.icon" icon-class="w-4 h-4" emoji-class="text-base leading-none" />
                <span v-else>📁</span>
              </div>
              <div class="min-w-0">
                <div class="text-sm font-medium text-slate-900 dark:text-white truncate">{{ cat.name }}</div>
                <div v-if="cat.min_age !== null && cat.min_age !== undefined" class="text-xs text-slate-500">
                  Âge minimum : {{ cat.min_age }}+
                </div>
              </div>
            </div>

            <span class="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
              <Plus class="w-4 h-4" />
              <span>Ajouter</span>
            </span>
          </button>

          <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
            {{ error }}
          </p>
        </div>
      </template>

      <!-- Étape 2C : Boîte de recherche -->
      <template v-else-if="selectedType === 'search_box'">
        <div class="p-6 overflow-y-auto space-y-2.5">
          <div v-if="loading" class="py-8 text-center text-sm text-slate-500">
            Chargement des moteurs disponibles...
          </div>

          <div
            v-else-if="engines.length === 0"
            class="py-8 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
          >
            Aucun moteur de recherche disponible pour ce profil.
            <span v-if="isAdmin" class="block text-xs mt-1 text-slate-400">
              Ajoutez-en dans Admin → Recherche.
            </span>
          </div>

          <button
            v-for="engine in engines"
            :key="engine.id"
            type="button"
            :disabled="submittingId === engine.id"
            class="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 hover:bg-sky-500/10 border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 text-left transition-colors disabled:opacity-50"
            @click="addSearchBox(engine)"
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
                <div class="text-xs text-slate-500 truncate">{{ host(String(engine.url_template || '').replace(/%s/g, 'test')) }}</div>
              </div>
            </div>

            <span class="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
              <Plus class="w-4 h-4" />
              <span>Ajouter</span>
            </span>
          </button>

          <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
            {{ error }}
          </p>
        </div>
      </template>

      <!-- Étape 2D : Flux RSS -->
      <template v-else-if="selectedType === 'rss'">
        <div class="px-6 pt-4 pb-2 flex flex-wrap items-center gap-2 shrink-0">
          <input
            v-model="rssSearchQuery"
            type="search"
            placeholder="Filtrer les flux RSS..."
            class="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />

          <button
            v-if="canCreateSites"
            type="button"
            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-700 dark:text-orange-300 text-xs font-semibold transition-colors shrink-0"
            @click="showNewRssSiteModal = true"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>Nouveau flux RSS</span>
          </button>
        </div>

        <div class="p-6 pt-2 overflow-y-auto space-y-2.5">
          <div v-if="loading" class="py-8 text-center text-sm text-slate-500">
            Chargement des flux RSS disponibles...
          </div>

          <div
            v-else-if="filteredFeeds.length === 0"
            class="py-8 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
          >
            Aucun flux RSS disponible pour ce profil.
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
                    Privé
                  </span>
                  <span
                    v-if="feed.effective_min_age !== null && feed.effective_min_age !== undefined"
                    class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                  >
                    {{ feed.effective_min_age }}+
                  </span>
                </div>
                <div class="text-xs text-slate-500 truncate">{{ host(feed.url) }}</div>
              </div>
            </div>

            <span class="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 dark:text-orange-400 shrink-0">
              <Plus class="w-4 h-4" />
              <span>Ajouter</span>
            </span>
          </button>

          <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
            {{ error }}
          </p>
        </div>
      </template>

      <!-- Étape 2E : Widget Horloge / Widget Météo -->
      <template v-else-if="selectedType === 'clock' || selectedType === 'weather'">
        <div class="p-6 overflow-y-auto space-y-4">
          <WidgetFormFields
            v-model="widgetForm"
            :widget-type="selectedType"
          />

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
            :disabled="saving"
            class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            @click="createWidget"
          >
            {{ saving ? 'Ajout...' : 'Ajouter le widget' }}
          </button>
        </div>
      </template>
    </div>

    <SiteFormModal
      v-if="showNewSiteModal"
      :categories="availableCategories"
      :default-shared="false"
      :target-user-id="store.activeProfileId"
      @close="showNewSiteModal = false"
      @created="onSiteCreated"
    />

    <SiteFormModal
      v-if="showNewRssSiteModal"
      :categories="rssCategories"
      :default-shared="false"
      :default-rss="true"
      :target-user-id="store.activeProfileId"
      @close="showNewRssSiteModal = false"
      @created="onFeedCreated"
    />
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import {
  ArrowLeft,
  Clock,
  CloudSun,
  FolderKanban,
  Link2,
  Plus,
  Rss,
  Search,
  X
} from 'lucide-vue-next';
import { api } from '../api/client';
import {
  store,
  isAdmin,
  canCreateSites,
  loadCategories,
  loadSearchBoxes,
  loadRssCards,
  loadWidgets,
  showToast
} from '../stores/app';
import SiteFormModal from './SiteFormModal.vue';
import WidgetFormFields from './WidgetFormFields.vue';
import CategoryIcon from './CategoryIcon.vue';
import { isLucideIconName } from '../utils/icons';

const emit = defineEmits(['close']);

const cardTypes = [
  {
    id: 'links',
    label: 'Liens',
    description: 'Créez une carte personnalisée avec une sélection de sites.',
    icon: Link2,
    iconBg: 'bg-emerald-500/15 border-emerald-500/30',
    iconColor: 'text-emerald-600 dark:text-emerald-400'
  },
  {
    id: 'category',
    label: 'Catégorie',
    description: 'Ajoutez une catégorie existante du catalogue à votre page.',
    icon: FolderKanban,
    iconBg: 'bg-indigo-500/15 border-indigo-500/30',
    iconColor: 'text-indigo-600 dark:text-indigo-400'
  },
  {
    id: 'search_box',
    label: 'Boîte de recherche',
    description: 'Ajoutez une barre de recherche liée à un moteur.',
    icon: Search,
    iconBg: 'bg-sky-500/15 border-sky-500/30',
    iconColor: 'text-sky-600 dark:text-sky-400'
  },
  {
    id: 'rss',
    label: 'Flux RSS',
    description: 'Suivez les derniers articles d’un flux RSS dans une carte.',
    icon: Rss,
    iconBg: 'bg-orange-500/15 border-orange-500/30',
    iconColor: 'text-orange-600 dark:text-orange-400'
  },
  {
    id: 'clock',
    label: 'Widget Horloge',
    description: 'Horloge digitale ou analogique avec date et secondes.',
    icon: Clock,
    iconBg: 'bg-violet-500/15 border-violet-500/30',
    iconColor: 'text-violet-600 dark:text-violet-400'
  },
  {
    id: 'weather',
    label: 'Widget Météo',
    description: 'Température actuelle et prévisions pour la ville de votre choix.',
    icon: CloudSun,
    iconBg: 'bg-amber-500/15 border-amber-500/30',
    iconColor: 'text-amber-600 dark:text-amber-400'
  }
];

const quickEmojis = ['🏠', '🖥️', '🎬', '🎮', '📚', '🛠️', '🎵', '🛒', '⚡', '⭐'];

const selectedType = ref(null);
const loading = ref(false);
const saving = ref(false);
const submittingId = ref(null);
const error = ref('');

// État pour Liens & Catégorie
const availableCategories = ref([]);
const sites = ref([]);
const selectedCategoryFilterId = ref('');
const siteSearchQuery = ref('');
const categorySearchQuery = ref('');
const selectedSiteIds = ref(new Set());
const showNewSiteModal = ref(false);
const linksForm = reactive({ name: '', icon: '' });

// État pour Boîte de recherche
const engines = ref([]);

// État pour Flux RSS
const rssCategories = ref([]);
const feeds = ref([]);
const rssSearchQuery = ref('');
const showNewRssSiteModal = ref(false);

// État pour Widgets
const widgetForm = ref({ title: '', config: {} });

const headerTitle = computed(() => {
  switch (selectedType.value) {
    case 'links': return 'Nouvelle carte de liens';
    case 'category': return 'Ajouter une catégorie';
    case 'search_box': return 'Ajouter une boîte de recherche';
    case 'rss': return 'Ajouter un flux RSS';
    case 'clock': return 'Ajouter un widget Horloge';
    case 'weather': return 'Ajouter un widget Météo';
    default: return 'Ajouter une carte';
  }
});

const headerSubtitle = computed(() => {
  switch (selectedType.value) {
    case 'links': return 'Nommez votre carte et sélectionnez les sites à y inclure.';
    case 'category': return 'Choisissez une catégorie du catalogue à afficher sur votre page.';
    case 'search_box': return 'Choisissez un moteur de recherche à ajouter sur votre page.';
    case 'rss': return 'Choisissez un flux RSS à afficher dans une carte dédiée.';
    case 'clock': return 'Personnalisez le format, la date et les secondes.';
    case 'weather': return 'Choisissez une ville et les options d’affichage.';
    default: return 'Choisissez le type de carte à ajouter sur votre page.';
  }
});

function host(rawUrl) {
  try {
    return new URL(rawUrl).host.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

function goBack() {
  selectedType.value = null;
  error.value = '';
}

async function selectType(type) {
  selectedType.value = type;
  error.value = '';

  if (type === 'links' || type === 'category') {
    await loadAvailableSitesAndCategories();
  } else if (type === 'search_box') {
    await fetchEngines();
  } else if (type === 'rss') {
    await fetchFeeds();
  } else if (type === 'clock') {
    widgetForm.value = {
      title: 'Horloge',
      config: {
        format: 'digital',
        show_date: true,
        date_format: 'long',
        show_seconds: true,
        timezone: ''
      }
    };
  } else if (type === 'weather') {
    widgetForm.value = {
      title: '',
      config: {
        city: '',
        latitude: null,
        longitude: null,
        unit: 'celsius',
        display_mode: 'forecast',
        forecast_days: 3,
        show_details: true
      }
    };
  }
}

async function loadAvailableSitesAndCategories() {
  loading.value = true;
  try {
    const data = await api.getAvailableSites(isAdmin.value ? store.activeProfileId : undefined);
    availableCategories.value = data.categories || [];
    sites.value = data.sites || [];
  } catch (err) {
    error.value = err.message || 'Impossible de charger les données.';
  } finally {
    loading.value = false;
  }
}

async function fetchEngines() {
  loading.value = true;
  try {
    const data = await api.getSearchEngines({
      userId: isAdmin.value ? store.activeProfileId : undefined
    });
    engines.value = data.searchEngines || [];
  } catch (err) {
    error.value = err.message || 'Impossible de charger les moteurs de recherche.';
  } finally {
    loading.value = false;
  }
}

async function fetchFeeds() {
  loading.value = true;
  try {
    const data = await api.getAvailableSites(
      isAdmin.value ? store.activeProfileId : undefined,
      { rss: true }
    );
    rssCategories.value = data.categories || [];
    feeds.value = data.sites || [];
  } catch (err) {
    error.value = err.message || 'Impossible de charger les flux RSS.';
  } finally {
    loading.value = false;
  }
}

const filteredSites = computed(() => {
  const catId = selectedCategoryFilterId.value ? Number(selectedCategoryFilterId.value) : null;
  const q = siteSearchQuery.value.trim().toLowerCase();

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

const filteredAvailableCategories = computed(() => {
  const q = categorySearchQuery.value.trim().toLowerCase();
  if (!q) return availableCategories.value;
  return availableCategories.value.filter((c) => c.name.toLowerCase().includes(q));
});

const filteredFeeds = computed(() => {
  const q = rssSearchQuery.value.trim().toLowerCase();
  if (!q) return feeds.value;
  return feeds.value.filter(
    (f) => f.name.toLowerCase().includes(q) || f.url.toLowerCase().includes(q)
  );
});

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
  await loadAvailableSitesAndCategories();
  if (newSite?.id) {
    const next = new Set(selectedSiteIds.value);
    next.add(newSite.id);
    selectedSiteIds.value = next;
  }
}

async function createLinksCard() {
  error.value = '';
  const name = linksForm.name.trim();
  if (!name) {
    error.value = 'Veuillez saisir un nom pour la carte.';
    return;
  }

  saving.value = true;
  try {
    const res = await api.createCategory({
      name,
      icon: linksForm.icon.trim(),
      is_shared: false,
      user_id: store.activeProfileId,
      tab_id: store.activeTabId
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

async function addCategory(cat) {
  submittingId.value = cat.id;
  error.value = '';
  try {
    await api.addSharedCategoryToPage(
      cat.id,
      isAdmin.value ? store.activeProfileId : undefined,
      store.activeTabId
    );
    await loadCategories();
    showToast(`Catégorie "${cat.name}" ajoutée à votre page.`, 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || 'Impossible d’ajouter cette catégorie.';
  } finally {
    submittingId.value = null;
  }
}

async function addSearchBox(engine) {
  submittingId.value = engine.id;
  error.value = '';
  try {
    await api.createSearchBox({
      search_engine_id: engine.id,
      user_id: isAdmin.value ? store.activeProfileId : undefined,
      tab_id: store.activeTabId
    });
    await loadSearchBoxes();
    showToast(`Boîte de recherche "${engine.name}" ajoutée.`, 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || 'Impossible d’ajouter la boîte de recherche.';
  } finally {
    submittingId.value = null;
  }
}

async function addRssCard(feed) {
  submittingId.value = feed.id;
  error.value = '';
  try {
    await api.createRssCard({
      site_id: feed.id,
      user_id: isAdmin.value ? store.activeProfileId : undefined,
      tab_id: store.activeTabId
    });
    await loadRssCards();
    showToast(`Carte RSS "${feed.name}" ajoutée.`, 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || 'Impossible d’ajouter la carte RSS.';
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

async function createWidget() {
  error.value = '';
  if (selectedType.value === 'weather' && !widgetForm.value.config?.city) {
    error.value = 'Veuillez sélectionner une ville.';
    return;
  }

  saving.value = true;
  try {
    await api.createWidget({
      widget_type: selectedType.value,
      title: widgetForm.value.title,
      config: widgetForm.value.config,
      user_id: isAdmin.value ? store.activeProfileId : undefined,
      tab_id: store.activeTabId
    });
    await loadWidgets();
    showToast(
      selectedType.value === 'clock' ? 'Widget Horloge ajouté.' : 'Widget Météo ajouté.',
      'success'
    );
    emit('close');
  } catch (err) {
    error.value = err.message || 'Impossible d’ajouter le widget.';
  } finally {
    saving.value = false;
  }
}
</script>
