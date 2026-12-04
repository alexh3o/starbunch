<template>
  <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Catalogue de contenus</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Gérez les sites, flux RSS, moteurs de recherche et catégories du catalogue.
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

    <!-- Bloc Ajouter / Modifier un élément (compact par défaut, dépliable) -->
    <div class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
            {{
              editingCategory
                ? `Modifier la catégorie « ${editingCategory.name} »`
                : editingSite
                  ? `Modifier « ${editingSite.name} »`
                  : 'Ajouter un élément'
            }}
          </h3>

          <div
            v-if="!editingSite && !editingCategory"
            class="flex flex-wrap items-center gap-2"
          >
            <span class="text-xs font-medium text-slate-600 dark:text-slate-400">Type</span>
            <div class="inline-flex flex-wrap items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
              <button
                v-for="opt in ADD_TYPES"
                :key="opt.value"
                type="button"
                class="px-3 py-1 rounded-lg text-xs font-medium transition-colors"
                :class="
                  addExpanded && addFormType === opt.value
                    ? opt.activeClass
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                "
                @click="openAddForm(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </div>

        <button
          v-if="isFormPanelOpen"
          type="button"
          class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          title="Fermer"
          @click="closeAddPanel"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <template v-if="isFormPanelOpen">
        <!-- Formulaire Catégorie -->
        <form
          v-if="editingCategory || addFormType === 'category'"
          class="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800"
          @submit.prevent="submitCategory"
        >
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nom</label>
              <input
                v-model="catForm.name"
                type="text"
                required
                maxlength="60"
                placeholder="ex: Vidéos, Jeux, École..."
                class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Icône (emoji ou nom Lucide)</label>
              <div class="flex items-center gap-2">
                <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
                  <CategoryIcon :icon="catForm.icon" icon-class="w-4 h-4" emoji-class="text-base leading-none" />
                </div>
                <input
                  v-model="catForm.icon"
                  type="text"
                  maxlength="60"
                  placeholder="ex: 🎬 ou Film"
                  class="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div class="flex flex-wrap gap-1.5 mt-2">
                <button
                  v-for="emoji in QUICK_EMOJIS"
                  :key="emoji"
                  type="button"
                  class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-base transition-colors"
                  @click="catForm.icon = emoji"
                >
                  {{ emoji }}
                </button>
              </div>
            </div>

            <div v-if="isAdmin">
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Âge minimum par défaut</label>
              <input
                v-model="catForm.min_age"
                type="number"
                min="0"
                max="99"
                placeholder="Aucune restriction"
                class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
              <p class="text-[0.6875rem] text-slate-500 mt-1">
                S’applique aux sites de la catégorie dont l’âge minimum n’est pas renseigné.
              </p>
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Couleur du cadre</label>
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  :value="catForm.color || '#38bdf8'"
                  class="h-10 w-14 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 cursor-pointer"
                  @input="catForm.color = $event.target.value"
                />
                <span class="text-xs text-slate-500 dark:text-slate-400 font-mono">{{ catForm.color || 'aucune' }}</span>
                <button
                  v-if="catForm.color"
                  type="button"
                  class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
                  @click="catForm.color = ''"
                >
                  Retirer
                </button>
              </div>
            </div>
          </div>

          <!-- Aperçu -->
          <div>
            <div class="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Aperçu</div>
            <div
              class="max-w-xs rounded-2xl bg-white dark:bg-slate-900/75 border overflow-hidden"
              :class="catForm.color ? '' : 'border-slate-200 dark:border-slate-800'"
              :style="catPreviewStyle"
            >
              <div class="px-4 py-3 flex items-center gap-2 bg-slate-50 dark:bg-slate-900/90">
                <CategoryIcon :icon="catForm.icon" icon-class="w-4 h-4 text-slate-700 dark:text-slate-200 shrink-0" />
                <span class="text-base font-semibold text-slate-900 dark:text-white truncate">{{ catForm.name || 'Nom de la catégorie' }}</span>
                <span
                  v-if="catForm.min_age !== '' && catForm.min_age !== null"
                  class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                >
                  {{ catForm.min_age }}+
                </span>
              </div>
            </div>
          </div>

          <p v-if="catError" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
            {{ catError }}
          </p>

          <div class="flex items-center justify-end gap-2">
            <button
              type="button"
              class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
              @click="closeAddPanel"
            >
              Annuler
            </button>
            <button
              type="submit"
              :disabled="catSubmitting"
              class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            >
              {{ catSubmitting ? 'Enregistrement...' : editingCategory ? 'Mettre à jour' : 'Créer la catégorie' }}
            </button>
          </div>
        </form>

        <!-- Formulaire Site / RSS / Moteur de recherche -->
        <div v-else class="pt-2 border-t border-slate-200 dark:border-slate-800">
          <SiteForm
            :editing-site="editingSite"
            :forced-type="editingSite ? null : addFormType"
            :categories="categories"
            :default-shared="isAdmin"
            :show-cancel="true"
            @saved="onSiteSaved"
            @cancel="closeAddPanel"
          />
        </div>
      </template>
    </div>

    <!-- Liste -->
    <div v-if="loading" class="text-sm text-slate-500 dark:text-slate-400">Chargement…</div>

    <div
      v-else-if="sites.length === 0 && searchEngines.length === 0 && managedCategories.length === 0"
      class="text-center py-12 px-6 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
    >
      Aucun contenu dans le catalogue pour le moment.
    </div>

    <div v-else class="space-y-5">
      <!-- Barre de filtres, mode d'affichage, recherche et sélection globale -->
      <div class="p-3.5 rounded-2xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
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

            <!-- Filtre Type : Tous / Liens / RSS / Recherche / Catégories -->
            <div class="inline-flex flex-wrap items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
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
              <button
                type="button"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
                :class="
                  typeFilter === 'categories'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300'
                "
                @click="typeFilter = 'categories'"
              >
                <FolderKanban class="w-3 h-3" />
                <span>Catégories ({{ managedCategories.length }})</span>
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
          </div>

          <!-- Sélecteur d'affichage : Par catégorie / Ordre alphabétique -->
          <div class="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5 shrink-0">
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                displayMode === 'categories'
                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="displayMode = 'categories'"
            >
              <FolderTree class="w-3.5 h-3.5" />
              <span>Par catégorie</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                displayMode === 'alpha'
                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="displayMode = 'alpha'"
            >
              <ArrowDownAZ class="w-3.5 h-3.5" />
              <span>Alphabétique</span>
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div class="flex flex-wrap items-center gap-2">
            <select
              v-model="categoryFilter"
              class="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="">Toutes les catégories</option>
              <option value="uncategorized">Sans catégorie ({{ uncategorizedCount }})</option>
              <option v-for="cat in managedCategories" :key="cat.id" :value="String(cat.id)">
                {{ cat.icon && !isLucideIconName(cat.icon) ? `${cat.icon} ` : '' }}{{ cat.name }}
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
              placeholder="Rechercher un élément ou une URL..."
              class="w-full sm:w-56 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />

            <label
              v-if="typeFilter !== 'categories'"
              class="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none"
            >
              <input
                type="checkbox"
                :checked="allVisibleSelected"
                :indeterminate.prop="someVisibleSelected && !allVisibleSelected"
                :disabled="visibleSelectableItems.length === 0"
                class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sky-500 focus:ring-sky-500"
                @change="toggleAllVisible"
              />
              <span>Tout sélectionner ({{ visibleSelectableItems.length }})</span>
            </label>
          </div>
        </div>
      </div>

      <!-- Barre flottante d'actions par lot -->
      <div
        v-if="totalSelectedCount > 0"
        class="sticky top-16 z-20 p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-500/40 shadow-xl flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2.5">
          <span class="text-xs font-semibold text-sky-600 dark:text-sky-300">
            {{ totalSelectedCount }} élément{{ totalSelectedCount > 1 ? 's' : '' }} sélectionné{{ totalSelectedCount > 1 ? 's' : '' }}
          </span>
          <button
            type="button"
            class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
            @click="clearSelection"
          >
            Désélectionner
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <!-- Âge min -->
          <div
            class="flex items-center gap-1.5"
            title="Saisir 0 pour retirer l'âge minimum"
          >
            <span class="text-xs font-medium text-slate-600 dark:text-slate-400">Âge min :</span>
            <input
              v-model="batchAgeInput"
              type="number"
              min="0"
              max="99"
              placeholder="—"
              title="Saisir 0 pour retirer l'âge minimum"
              class="w-16 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500"
            />
          </div>

          <!-- Catégorie (menu déroulant cumulable ajout / retrait) -->
          <div class="relative">
            <div
              v-if="batchCatMenuOpen"
              class="fixed inset-0 z-30"
              @click="batchCatMenuOpen = false"
            />
            <button
              type="button"
              class="relative z-40 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
              @click="batchCatMenuOpen = !batchCatMenuOpen"
            >
              <span>Catégorie</span>
              <span
                v-if="batchAddCatIds.size > 0"
                class="px-1 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[0.625rem] font-semibold"
              >
                +{{ batchAddCatIds.size }}
              </span>
              <span
                v-if="batchRemoveCatIds.size > 0"
                class="px-1 py-0.2 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[0.625rem] font-semibold"
              >
                -{{ batchRemoveCatIds.size }}
              </span>
              <ChevronDown class="w-3.5 h-3.5 text-slate-400" />
            </button>

            <div
              v-if="batchCatMenuOpen"
              class="absolute right-0 sm:left-0 mt-1.5 z-40 w-64 max-h-64 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl py-1"
            >
              <div
                v-if="managedCategories.length === 0"
                class="px-3 py-2 text-xs text-slate-500"
              >
                Aucune catégorie disponible
              </div>
              <div
                v-for="cat in managedCategories"
                :key="cat.id"
                class="flex items-center justify-between gap-1 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
              >
                <button
                  type="button"
                  class="flex-1 min-w-0 flex items-center gap-2 px-1.5 py-1 rounded-lg text-left text-xs transition-colors"
                  :class="
                    batchAddCatIds.has(cat.id)
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                      : batchRemoveCatIds.has(cat.id)
                        ? 'text-slate-400 dark:text-slate-500 line-through'
                        : 'text-slate-700 dark:text-slate-200'
                  "
                  title="Ajouter cette catégorie"
                  @click="toggleBatchAddCategory(cat.id)"
                >
                  <CategoryIcon :icon="cat.icon" icon-class="w-3.5 h-3.5 shrink-0" emoji-class="text-sm leading-none shrink-0" />
                  <span class="truncate">{{ cat.name }}</span>
                  <span v-if="batchAddCatIds.has(cat.id)" class="ml-auto text-[0.625rem] font-bold">+</span>
                </button>
                <button
                  type="button"
                  class="p-1 rounded-md transition-colors shrink-0"
                  :class="
                    batchRemoveCatIds.has(cat.id)
                      ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
                      : 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/10'
                  "
                  title="Retirer cette catégorie"
                  @click.stop="toggleBatchRemoveCategory(cat.id)"
                >
                  <X class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <!-- Privé | Partagé -->
          <div class="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
            <button
              type="button"
              class="px-2.5 py-1 rounded-md text-xs font-medium transition-colors"
              :class="
                batchVisibility === false
                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="batchVisibility = batchVisibility === false ? null : false"
            >
              Privé
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-md text-xs font-medium transition-colors"
              :class="
                batchVisibility === true
                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="batchVisibility = batchVisibility === true ? null : true"
            >
              Partagé
            </button>
          </div>

          <!-- Langue -->
          <div
            class="flex items-center gap-1.5"
            title="Code langue sur 2 lettres (ex: fr). Préfixez par - pour supprimer (ex: -fr). Séparez par des virgules pour plusieurs."
          >
            <span class="text-xs font-medium text-slate-600 dark:text-slate-400">Langue :</span>
            <input
              v-model="batchLangInput"
              type="text"
              maxlength="32"
              placeholder="fr / -fr"
              title="Code langue sur 2 lettres (ex: fr). Préfixez par - pour supprimer (ex: -fr)."
              class="w-20 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500"
            />
          </div>

          <!-- Bouton unique Appliquer -->
          <button
            type="button"
            :disabled="batchUpdating || !hasBatchChanges"
            class="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-xs font-semibold transition-colors shrink-0"
            @click="applyBatchActions"
          >
            {{ batchUpdating ? 'Application...' : 'Appliquer' }}
          </button>
        </div>
      </div>

      <p v-else-if="typeFilter !== 'categories'" class="text-xs text-slate-500 px-1">
        Astuce : cochez plusieurs éléments (ou cliquez avec <kbd class="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Shift</kbd> pour une plage) pour leur appliquer des modifications par lot, ou saisissez directement l’âge sur chaque ligne.
      </p>

      <!-- État vide -->
      <div
        v-if="activeSiteGroups.length === 0 && !showAlphaCategoriesSection"
        class="text-center py-10 px-6 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
      >
        Aucun élément ne correspond aux filtres actuels.
      </div>

      <!-- Groupes (Par catégorie OU sections Sites / Flux RSS / Moteurs de recherche en mode alphabétique) -->
      <section
        v-for="group in activeSiteGroups"
        :key="group.key"
        class="rounded-2xl bg-white dark:bg-slate-900/75 border overflow-hidden shadow-sm"
        :style="group.color ? { borderColor: group.color } : {}"
        :class="group.color ? '' : 'border-slate-200 dark:border-slate-800'"
      >
        <header
          class="px-4 py-3 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2"
          :class="typeFilter === 'categories' ? '' : 'border-b border-slate-200 dark:border-slate-800/80'"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <input
              v-if="isAdmin && group.sites.length > 0 && typeFilter !== 'categories'"
              type="checkbox"
              :checked="isGroupAllSelected(group)"
              :indeterminate.prop="isGroupPartiallySelected(group)"
              class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sky-500 focus:ring-sky-500"
              @change="toggleGroupSelection(group, $event)"
            />
            <CategoryIcon :icon="group.icon" icon-class="w-4 h-4 text-slate-700 dark:text-slate-200 shrink-0" />
            <h4 class="text-sm font-semibold text-slate-900 dark:text-white truncate">{{ group.name }}</h4>
            <span v-if="group.categoryObj" class="text-xs text-slate-500">
              {{ group.categoryObj.site_count }} site{{ group.categoryObj.site_count > 1 ? 's' : '' }} ·
              {{ group.categoryObj.link_count }} lien{{ group.categoryObj.link_count > 1 ? 's' : '' }}
            </span>
            <span v-else class="text-xs text-slate-500">{{ group.sites.length }}</span>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <span
              v-if="group.min_age !== null && group.min_age !== undefined"
              class="shrink-0 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
            >
              {{ group.min_age }}+ par défaut
            </span>

            <template v-if="group.categoryObj">
              <template v-if="canEditCat(group.categoryObj)">
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 transition-colors"
                  @click="startEditCategory(group.categoryObj)"
                >
                  Modifier
                </button>
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-xs text-rose-600 dark:text-rose-300 transition-colors"
                  @click="removeCategory(group.categoryObj)"
                >
                  Supprimer
                </button>
              </template>
              <span
                v-else
                class="text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
              >
                Partagée
              </span>
            </template>
          </div>
        </header>

        <ul
          v-if="typeFilter !== 'categories' && group.sites.length > 0"
          class="divide-y divide-slate-200 dark:divide-slate-800/80"
        >
          <li
            v-for="site in group.sites"
            :key="(site.is_search ? 'se-' : 'site-') + site.id"
            class="px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors"
            :class="
              site.is_rss
                ? isItemSelected(site)
                  ? 'bg-orange-500/15 border-l-4 border-l-orange-500'
                  : 'bg-orange-50/70 dark:bg-orange-950/25 border-l-4 border-l-orange-500'
                : isItemSelected(site)
                  ? 'bg-sky-500/5'
                  : ''
            "
          >
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <input
                v-if="isAdmin"
                type="checkbox"
                :checked="isItemSelected(site)"
                class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sky-500 focus:ring-sky-500 shrink-0"
                @click="onItemCheckboxClick(site, $event)"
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
                    class="shrink-0 inline-flex items-center gap-1 text-[0.625rem] font-semibold px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30"
                    title="Moteur de recherche"
                  >
                    <Search class="w-2.5 h-2.5" />
                    <span>Recherche</span>
                  </span>
                  <span
                    v-else-if="site.is_rss"
                    class="shrink-0 inline-flex items-center gap-1 text-[0.625rem] font-semibold px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30"
                    title="Flux RSS"
                  >
                    <Rss class="w-2.5 h-2.5" />
                    <span>RSS</span>
                  </span>
                  <span
                    v-else
                    class="shrink-0 text-[0.625rem] font-medium px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                  >
                    Lien
                  </span>
                  <span
                    v-if="site.is_shared === false"
                    class="shrink-0 text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                    title="Site privé (non partagé)"
                  >
                    Privé
                  </span>
                  <span
                    v-if="site.effective_min_age !== null && site.effective_min_age !== undefined"
                    class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                    :title="site.min_age !== null ? 'Âge minimum du site' : 'Âge minimum hérité de la catégorie'"
                  >
                    {{ site.effective_min_age }}+{{ site.min_age === null ? ' (cat.)' : '' }}
                  </span>
                  <span
                    v-for="lang in (site.languages || [])"
                    :key="lang"
                    class="shrink-0 text-[0.625rem] font-semibold uppercase px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20"
                  >
                    {{ lang }}
                  </span>
                  <span
                    v-for="cat in (site.categories || [])"
                    :key="cat.id"
                    class="shrink-0 inline-flex items-center gap-1 text-[0.625rem] px-1.5 py-0.5 rounded border"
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
                class="text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
              >
                Partagé
              </span>
            </div>
          </li>
        </ul>
      </section>

      <!-- Section Catégories (en mode alphabétique) -->
      <section
        v-if="showAlphaCategoriesSection"
        class="rounded-2xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm"
      >
        <header class="px-4 py-3 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <FolderKanban class="w-4 h-4 text-emerald-500 shrink-0" />
            <h4 class="text-sm font-semibold text-slate-900 dark:text-white truncate">Catégories</h4>
            <span class="text-xs text-slate-500">{{ visibleAlphaCategories.length }}</span>
          </div>
        </header>

        <ul class="divide-y divide-slate-200 dark:divide-slate-800/80">
          <li
            v-for="cat in visibleAlphaCategories"
            :key="cat.id"
            class="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <span
                v-if="cat.color"
                class="w-2.5 h-2.5 rounded-full shrink-0"
                :style="{ backgroundColor: cat.color }"
              />
              <CategoryIcon :icon="cat.icon" icon-class="w-4 h-4 text-slate-700 dark:text-slate-200 shrink-0" />
              <span class="text-sm font-semibold text-slate-900 dark:text-white truncate">{{ cat.name }}</span>
              <span class="text-xs text-slate-500">
                {{ cat.site_count }} site{{ cat.site_count > 1 ? 's' : '' }} ·
                {{ cat.link_count }} lien{{ cat.link_count > 1 ? 's' : '' }}
              </span>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <span
                v-if="cat.min_age !== null && cat.min_age !== undefined"
                class="shrink-0 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
              >
                {{ cat.min_age }}+ par défaut
              </span>

              <template v-if="canEditCat(cat)">
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 transition-colors"
                  @click="startEditCategory(cat)"
                >
                  Modifier
                </button>
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-xs text-rose-600 dark:text-rose-300 transition-colors"
                  @click="removeCategory(cat)"
                >
                  Supprimer
                </button>
              </template>
              <span
                v-else
                class="text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
              >
                Partagée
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
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import {
  ArrowDownAZ,
  ChevronDown,
  FileText,
  FolderKanban,
  FolderTree,
  Image as ImageIcon,
  Rss,
  Search,
  Star,
  X
} from 'lucide-vue-next';
import { api } from '../api/client';
import { store, isAdmin, loadCategories, loadSearchBoxes, showToast } from '../stores/app';
import { resolveLucideIcon } from '../utils/icons';
import CategoryIcon from './CategoryIcon.vue';
import SitesImportModal from './SitesImportModal.vue';
import SiteForm from './SiteForm.vue';

function isLucideIconName(icon) {
  return Boolean(resolveLucideIcon(icon));
}

const AGE_PRESETS = [6, 8, 10, 12, 14, 16, 18];
const QUICK_EMOJIS = ['🏠', '🖥️', '🎬', '🎮', '📚', '🛠️', '🎵', '🛒', '⚡', '⭐'];
const ADD_TYPES = [
  { value: 'link', label: 'Lien', activeClass: 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm' },
  { value: 'rss', label: 'Flux RSS', activeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 shadow-sm' },
  { value: 'search', label: 'Moteur de Recherche', activeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 shadow-sm' },
  { value: 'category', label: 'Catégorie', activeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-sm' }
];

function canEditSite(site) {
  if (isAdmin.value) return true;
  return !site.is_shared && Number(site.owner_user_id) === Number(store.user?.id);
}

function canEditCat(cat) {
  if (isAdmin.value) return true;
  if (cat.can_edit !== undefined) return Boolean(cat.can_edit);
  return !cat.is_shared && Number(cat.user_id) === Number(store.user?.id);
}

const loading = ref(true);
const sites = ref([]);
const searchEngines = ref([]);
const categories = ref([]);
const managedCategories = ref([]);

const addExpanded = ref(false);
const addFormType = ref('link');
const editingSite = ref(null);
const editingCategory = ref(null);
const showImportModal = ref(false);

const catSubmitting = ref(false);
const catError = ref('');
const catForm = reactive({
  name: '',
  icon: '',
  min_age: '',
  color: ''
});

const ageFilter = ref('all');
const typeFilter = ref('all');
const visibilityFilter = ref('all');
const displayMode = ref('categories');
const categoryFilter = ref('');
const languageFilter = ref('');
const searchQuery = ref('');
const selectedIds = ref(new Set());
const selectedSearchIds = ref(new Set());
const lastSelectedKey = ref(null);
const batchAgeInput = ref('');
const batchVisibility = ref(null);
const batchLangInput = ref('');
const batchAddCatIds = ref(new Set());
const batchRemoveCatIds = ref(new Set());
const batchCatMenuOpen = ref(false);
const batchUpdating = ref(false);
const savingSiteAgeId = ref(null);
let faviconRefreshTimer = null;

const isFormPanelOpen = computed(() => addExpanded.value || Boolean(editingSite.value) || Boolean(editingCategory.value));

const catPreviewStyle = computed(() =>
  catForm.color ? { borderColor: catForm.color, boxShadow: `0 0 0 1px ${catForm.color}55` } : {}
);

function resetCategoryForm() {
  editingCategory.value = null;
  catForm.name = '';
  catForm.icon = '';
  catForm.min_age = '';
  catForm.color = '';
  catError.value = '';
}

function openAddForm(type) {
  editingSite.value = null;
  resetCategoryForm();
  addFormType.value = type;
  addExpanded.value = true;
}

function closeAddPanel() {
  addExpanded.value = false;
  editingSite.value = null;
  resetCategoryForm();
}

async function load(options = {}) {
  try {
    const [data, enginesData, managedData] = await Promise.all([
      api.getSites(),
      api.getSearchEngines({ all: true }).catch(() => ({ searchEngines: [] })),
      api.getManagedCategories().catch(() => ({ categories: [] }))
    ]);
    sites.value = data.sites;
    categories.value = data.categories;
    managedCategories.value = managedData.categories || [];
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
    selectedIds.value = new Set([...selectedIds.value].filter((id) => existingIds.has(id)));
    const existingSearchIds = new Set((enginesData.searchEngines || []).map((e) => e.id));
    selectedSearchIds.value = new Set([...selectedSearchIds.value].filter((id) => existingSearchIds.has(id)));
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

const uncategorizedCount = computed(
  () => sites.value.filter((s) => (!s.categories || s.categories.length === 0) && !s.category_id).length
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
  if (typeFilter.value === 'categories' || typeFilter.value === 'search') return [];
  const q = searchQuery.value.trim().toLowerCase();
  const rawCat = categoryFilter.value;
  const catId = rawCat && rawCat !== 'uncategorized' ? Number(rawCat) : null;
  const lang = languageFilter.value;

  return sites.value.filter((site) => {
    if (ageFilter.value === 'unassigned') {
      if (site.effective_min_age !== null && site.effective_min_age !== undefined) return false;
    }
    if (typeFilter.value === 'links' && site.is_rss) return false;
    if (typeFilter.value === 'rss' && !site.is_rss) return false;
    if (visibilityFilter.value === 'shared' && site.is_shared === false) return false;
    if (visibilityFilter.value === 'private' && site.is_shared !== false) return false;
    if (rawCat === 'uncategorized') {
      const catIds = (site.categories || []).map((c) => c.id);
      if (site.category_id || catIds.length > 0) return false;
    } else if (catId) {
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
  if (typeFilter.value === 'links' || typeFilter.value === 'rss' || typeFilter.value === 'categories') return [];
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

const visibleCategories = computed(() => {
  if (typeFilter.value !== 'all' && typeFilter.value !== 'categories') return [];
  if (categoryFilter.value === 'uncategorized' || languageFilter.value) return [];
  const catId = categoryFilter.value ? Number(categoryFilter.value) : null;
  const q = searchQuery.value.trim().toLowerCase();

  return managedCategories.value.filter((cat) => {
    if (catId && cat.id !== catId) return false;
    if (ageFilter.value === 'unassigned' && cat.min_age !== null && cat.min_age !== undefined) return false;
    if (visibilityFilter.value === 'shared' && !cat.is_shared) return false;
    if (visibilityFilter.value === 'private' && cat.is_shared) return false;
    if (q && !cat.name.toLowerCase().includes(q)) return false;
    return true;
  });
});

const groupedSites = computed(() => {
  const managedMap = new Map(managedCategories.value.map((c) => [c.id, c]));

  if (typeFilter.value === 'categories') {
    return visibleCategories.value
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
      .map((cat) => ({
        key: `cat-${cat.id}`,
        id: cat.id,
        name: cat.name,
        icon: cat.icon || '',
        color: cat.color || '',
        min_age: cat.min_age ?? null,
        categoryObj: cat,
        sites: []
      }));
  }

  const groups = new Map();
  const rawCat = categoryFilter.value;
  const activeCatFilter = rawCat && rawCat !== 'uncategorized' ? Number(rawCat) : null;

  for (const site of visibleSites.value) {
    const groupCatId = activeCatFilter || site.primary_category_id || site.category_id || null;
    const key = groupCatId ? `cat-${groupCatId}` : 'uncategorized';
    const cat = groupCatId ? managedMap.get(groupCatId) || categories.value.find((c) => c.id === groupCatId) : null;
    const groupName = groupCatId ? (cat?.name || site.category_name || 'Sans catégorie') : 'Sans catégorie';

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        id: groupCatId || 'uncategorized',
        name: groupName,
        icon: cat?.icon || '',
        color: cat?.color || '',
        min_age: cat?.min_age ?? null,
        categoryObj: cat && managedMap.has(cat.id) ? managedMap.get(cat.id) : null,
        isUncategorized: !groupCatId,
        sites: []
      });
    }
    groups.get(key).sites.push(site);
  }

  // Inclure aussi les catégories vides quand aucun filtre restrictif n'est actif
  if (typeFilter.value === 'all' && !languageFilter.value && ageFilter.value === 'all') {
    for (const cat of visibleCategories.value) {
      const key = `cat-${cat.id}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          id: cat.id,
          name: cat.name,
          icon: cat.icon || '',
          color: cat.color || '',
          min_age: cat.min_age ?? null,
          categoryObj: cat,
          sites: []
        });
      }
    }
  }

  const allGroups = [...groups.values()];
  const uncategorizedGroup = allGroups.find((g) => g.isUncategorized);
  const categoryGroups = allGroups
    .filter((g) => !g.isUncategorized)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  const result = [];
  if (uncategorizedGroup) result.push(uncategorizedGroup);
  result.push(...categoryGroups);

  if (visibleSearchEngines.value.length > 0) {
    result.push({
      key: 'search-engines',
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

const alphaSiteGroups = computed(() => {
  const result = [];
  const normalSites = visibleSites.value
    .filter((s) => !s.is_rss)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const rssSites = visibleSites.value
    .filter((s) => Boolean(s.is_rss))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const engines = [...visibleSearchEngines.value].sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  if (normalSites.length > 0) {
    result.push({
      key: 'alpha-sites',
      id: 'alpha-sites',
      name: 'Sites',
      icon: '🌐',
      color: '',
      min_age: null,
      sites: normalSites
    });
  }
  if (rssSites.length > 0) {
    result.push({
      key: 'alpha-rss',
      id: 'alpha-rss',
      name: 'Flux RSS',
      icon: '📰',
      color: '',
      min_age: null,
      sites: rssSites
    });
  }
  if (engines.length > 0) {
    result.push({
      key: 'alpha-search',
      id: 'alpha-search',
      name: 'Moteurs de recherche',
      icon: '🔍',
      color: '',
      min_age: null,
      isSearchGroup: true,
      sites: engines
    });
  }
  return result;
});

const visibleAlphaCategories = computed(() =>
  [...visibleCategories.value].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
);

const showAlphaCategoriesSection = computed(
  () => displayMode.value === 'alpha' && visibleAlphaCategories.value.length > 0
);

const activeSiteGroups = computed(() => {
  if (displayMode.value === 'alpha') {
    return typeFilter.value === 'categories' ? [] : alphaSiteGroups.value;
  }
  return groupedSites.value;
});

const visibleSelectableItems = computed(() => [
  ...visibleSites.value,
  ...visibleSearchEngines.value
]);

const totalSelectedCount = computed(() => selectedIds.value.size + selectedSearchIds.value.size);

const hasBatchChanges = computed(() => {
  if (batchAgeInput.value !== '' && batchAgeInput.value !== null) return true;
  if (batchVisibility.value !== null) return true;
  if (batchAddCatIds.value.size > 0 || batchRemoveCatIds.value.size > 0) return true;
  if (batchLangInput.value.trim() !== '') return true;
  return false;
});

function itemKey(item) {
  return item.is_search ? `search:${item.id}` : `site:${item.id}`;
}

function isItemSelected(item) {
  return item.is_search ? selectedSearchIds.value.has(item.id) : selectedIds.value.has(item.id);
}

const allVisibleSelected = computed(
  () => visibleSelectableItems.value.length > 0 && visibleSelectableItems.value.every((s) => isItemSelected(s))
);
const someVisibleSelected = computed(
  () => visibleSelectableItems.value.some((s) => isItemSelected(s))
);

function toggleAllVisible(event) {
  const nextSites = new Set(selectedIds.value);
  const nextSearch = new Set(selectedSearchIds.value);
  if (event.target.checked) {
    for (const s of visibleSelectableItems.value) {
      if (s.is_search) nextSearch.add(s.id);
      else nextSites.add(s.id);
    }
  } else {
    for (const s of visibleSelectableItems.value) {
      if (s.is_search) nextSearch.delete(s.id);
      else nextSites.delete(s.id);
    }
  }
  selectedIds.value = nextSites;
  selectedSearchIds.value = nextSearch;
}

function clearSelection() {
  selectedIds.value = new Set();
  selectedSearchIds.value = new Set();
  lastSelectedKey.value = null;
}

function clearBatchInputs() {
  batchAgeInput.value = '';
  batchVisibility.value = null;
  batchLangInput.value = '';
  batchAddCatIds.value = new Set();
  batchRemoveCatIds.value = new Set();
  batchCatMenuOpen.value = false;
}

function toggleBatchAddCategory(catId) {
  const nextAdd = new Set(batchAddCatIds.value);
  const nextRem = new Set(batchRemoveCatIds.value);
  if (nextAdd.has(catId)) {
    nextAdd.delete(catId);
  } else {
    nextAdd.add(catId);
    nextRem.delete(catId);
  }
  batchAddCatIds.value = nextAdd;
  batchRemoveCatIds.value = nextRem;
}

function toggleBatchRemoveCategory(catId) {
  const nextAdd = new Set(batchAddCatIds.value);
  const nextRem = new Set(batchRemoveCatIds.value);
  if (nextRem.has(catId)) {
    nextRem.delete(catId);
  } else {
    nextRem.add(catId);
    nextAdd.delete(catId);
  }
  batchAddCatIds.value = nextAdd;
  batchRemoveCatIds.value = nextRem;
}

function isGroupAllSelected(group) {
  return group.sites.length > 0 && group.sites.every((s) => isItemSelected(s));
}

function isGroupPartiallySelected(group) {
  const count = group.sites.filter((s) => isItemSelected(s)).length;
  return count > 0 && count < group.sites.length;
}

function toggleGroupSelection(group, event) {
  const nextSites = new Set(selectedIds.value);
  const nextSearch = new Set(selectedSearchIds.value);
  if (event.target.checked) {
    for (const s of group.sites) {
      if (s.is_search) nextSearch.add(s.id);
      else nextSites.add(s.id);
    }
  } else {
    for (const s of group.sites) {
      if (s.is_search) nextSearch.delete(s.id);
      else nextSites.delete(s.id);
    }
  }
  selectedIds.value = nextSites;
  selectedSearchIds.value = nextSearch;
}

function onItemCheckboxClick(item, event) {
  const nextSites = new Set(selectedIds.value);
  const nextSearch = new Set(selectedSearchIds.value);
  const checked = event.target.checked;
  const key = itemKey(item);

  if (event.shiftKey && lastSelectedKey.value !== null) {
    const orderedItems = visibleSelectableItems.value;
    const orderedKeys = orderedItems.map(itemKey);
    const startIdx = orderedKeys.indexOf(lastSelectedKey.value);
    const endIdx = orderedKeys.indexOf(key);
    if (startIdx !== -1 && endIdx !== -1) {
      const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
      for (let i = from; i <= to; i += 1) {
        const target = orderedItems[i];
        if (target.is_search) {
          if (checked) nextSearch.add(target.id);
          else nextSearch.delete(target.id);
        } else {
          if (checked) nextSites.add(target.id);
          else nextSites.delete(target.id);
        }
      }
      selectedIds.value = nextSites;
      selectedSearchIds.value = nextSearch;
      lastSelectedKey.value = key;
      return;
    }
  }

  if (item.is_search) {
    if (checked) nextSearch.add(item.id);
    else nextSearch.delete(item.id);
  } else {
    if (checked) nextSites.add(item.id);
    else nextSites.delete(item.id);
  }
  selectedIds.value = nextSites;
  selectedSearchIds.value = nextSearch;
  lastSelectedKey.value = key;
}

async function applyBatchActions() {
  if (totalSelectedCount.value === 0 || !hasBatchChanges.value) return;

  const payload = {
    site_ids: [...selectedIds.value],
    search_engine_ids: [...selectedSearchIds.value]
  };

  if (batchAgeInput.value !== '' && batchAgeInput.value !== null) {
    const n = Number(batchAgeInput.value);
    if (!Number.isInteger(n) || n < 0 || n > 99) {
      showToast('L’âge minimum doit être un entier entre 0 et 99.', 'error');
      return;
    }
    payload.min_age = n === 0 ? null : n;
  }

  if (batchVisibility.value !== null) {
    payload.is_shared = batchVisibility.value;
  }

  if (batchAddCatIds.value.size > 0) {
    payload.add_category_ids = [...batchAddCatIds.value];
  }
  if (batchRemoveCatIds.value.size > 0) {
    payload.remove_category_ids = [...batchRemoveCatIds.value];
  }

  const rawLang = batchLangInput.value.trim();
  if (rawLang) {
    const tokens = rawLang.split(/[\s,;]+/).filter(Boolean);
    const addLangs = [];
    const removeLangs = [];
    for (const token of tokens) {
      if (token.startsWith('-')) {
        const code = token.slice(1).toLowerCase();
        if (!/^[a-z]{2}$/.test(code)) {
          showToast(`Code langue invalide : "${token}" (2 lettres attendues, ex: -fr).`, 'error');
          return;
        }
        removeLangs.push(code);
      } else {
        const code = token.toLowerCase();
        if (!/^[a-z]{2}$/.test(code)) {
          showToast(`Code langue invalide : "${token}" (2 lettres attendues, ex: fr).`, 'error');
          return;
        }
        addLangs.push(code);
      }
    }
    if (addLangs.length > 0) payload.add_languages = addLangs;
    if (removeLangs.length > 0) payload.remove_languages = removeLangs;
  }

  batchUpdating.value = true;
  try {
    const res = await api.bulkUpdateContent(payload);
    await Promise.all([load({ silent: true }), loadSearchBoxes(), loadCategories()]);
    clearSelection();
    clearBatchInputs();
    const total = (res.updated_sites || 0) + (res.updated_search_engines || 0);
    showToast(`Modifications appliquées à ${total} élément${total > 1 ? 's' : ''}.`, 'success');
  } catch (err) {
    showToast(err.message || 'Erreur lors de la mise à jour par lot.', 'error');
  } finally {
    batchUpdating.value = false;
  }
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
  resetCategoryForm();
  editingSite.value = site;
  addExpanded.value = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function startEditCategory(cat) {
  editingSite.value = null;
  editingCategory.value = cat;
  catForm.name = cat.name;
  catForm.icon = cat.icon || '';
  catForm.min_age = cat.min_age === null || cat.min_age === undefined ? '' : String(cat.min_age);
  catForm.color = cat.color || '';
  catError.value = '';
  addFormType.value = 'category';
  addExpanded.value = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function submitCategory() {
  catError.value = '';
  catSubmitting.value = true;

  const payload = {
    name: catForm.name.trim(),
    icon: catForm.icon.trim(),
    color: catForm.color
  };
  if (isAdmin.value) {
    payload.min_age = catForm.min_age === '' || catForm.min_age === null ? null : Number(catForm.min_age);
  }

  try {
    if (editingCategory.value) {
      await api.updateCategory(editingCategory.value.id, payload);
      showToast('Catégorie mise à jour.', 'success');
    } else {
      await api.createCategory({
        ...payload,
        is_shared: isAdmin.value,
        tab_id: isAdmin.value ? undefined : store.activeTabId
      });
      showToast('Catégorie créée.', 'success');
    }
    closeAddPanel();
    await Promise.all([load(), loadCategories()]);
  } catch (err) {
    catError.value = err.message || 'Erreur lors de l’enregistrement.';
  } finally {
    catSubmitting.value = false;
  }
}

async function removeCategory(cat) {
  const ok = window.confirm(
    `Supprimer la catégorie « ${cat.name} » ? Les sites qui n’appartiennent qu’à cette catégorie passeront en « Sans catégorie ».`
  );
  if (!ok) return;

  try {
    await api.deleteCategory(cat.id);
    if (editingCategory.value?.id === cat.id) closeAddPanel();
    if (categoryFilter.value === String(cat.id)) categoryFilter.value = '';
    showToast('Catégorie supprimée.', 'success');
    await Promise.all([load(), loadCategories()]);
  } catch (err) {
    showToast(err.message || 'Erreur lors de la suppression.', 'error');
  }
}

async function onSiteSaved() {
  closeAddPanel();
  await Promise.all([load(), loadSearchBoxes(), loadCategories()]);
}

async function removeSite(site) {
  if (site.is_search) {
    const ok = window.confirm(`Supprimer le moteur de recherche « ${site.name} » ?`);
    if (!ok) return;
    try {
      await api.deleteSearchEngine(site.id);
      if (editingSite.value?.id === site.id && editingSite.value?.is_search) closeAddPanel();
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
    if (editingSite.value?.id === site.id) closeAddPanel();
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
