<template>
  <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">{{ $t('sites.admin.title') }}</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {{ $t('sites.admin.subtitle') }}
        </p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button
          v-if="isAdmin"
          type="button"
          class="inline-flex items-center gap-2 px-3.5 py-2 sb-control bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          @click="showImportModal = true"
        >
          <Upload class="w-4 h-4" />
          <span>{{ $t('common.import') }}</span>
        </button>
        <button
          v-if="canCreateSites"
          type="button"
          class="inline-flex items-center gap-2 px-4 py-2 sb-control bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold shadow-sm transition-colors"
          @click="openAddModal"
        >
          <Plus class="w-4 h-4" />
          <span>{{ $t('common.add') }}</span>
        </button>
      </div>
    </div>

    <!-- Liste -->
    <div v-if="loading" class="text-sm text-slate-500 dark:text-slate-400">{{ $t('common.loading') }}</div>

    <div
      v-else-if="sites.length === 0 && searchEngines.length === 0 && managedCategories.length === 0 && typeFilter !== 'tags'"
      class="text-center py-12 px-6 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
    >
      {{ $t('sites.admin.emptyCatalog') }}
    </div>

    <div v-else class="space-y-5">
      <!-- Onglets principaux par type -->
      <nav class="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2.5">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 sb-control text-xs sm:text-sm font-medium transition-colors"
          :class="
            typeFilter === 'all'
              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white border border-transparent'
          "
          @click="typeFilter = 'all'"
        >
          <span>{{ $t('common.all') }}</span>
          <span class="px-1.5 py-0.5 rounded-full text-[0.6875rem] bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {{ sites.length + searchEngines.length }}
          </span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 sb-control text-xs sm:text-sm font-medium transition-colors"
          :class="
            typeFilter === 'links'
              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white border border-transparent'
          "
          @click="typeFilter = 'links'"
        >
          <Globe class="w-3.5 h-3.5" />
          <span>{{ $t('sites.admin.tabSites') }}</span>
          <span class="px-1.5 py-0.5 rounded-full text-[0.6875rem] bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {{ linksCount }}
          </span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 sb-control text-xs sm:text-sm font-medium transition-colors"
          :class="
            typeFilter === 'rss'
              ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-orange-600 dark:hover:text-orange-300 border border-transparent'
          "
          @click="typeFilter = 'rss'"
        >
          <Rss class="w-3.5 h-3.5" />
          <span>{{ $t('sites.admin.tabRss') }}</span>
          <span class="px-1.5 py-0.5 rounded-full text-[0.6875rem] bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {{ rssCount }}
          </span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 sb-control text-xs sm:text-sm font-medium transition-colors"
          :class="
            typeFilter === 'search'
              ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-violet-600 dark:hover:text-violet-300 border border-transparent'
          "
          @click="typeFilter = 'search'"
        >
          <Search class="w-3.5 h-3.5" />
          <span>{{ $t('sites.admin.tabSearch') }}</span>
          <span class="px-1.5 py-0.5 rounded-full text-[0.6875rem] bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {{ searchCount }}
          </span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 sb-control text-xs sm:text-sm font-medium transition-colors"
          :class="
            typeFilter === 'categories'
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-emerald-600 dark:hover:text-emerald-300 border border-transparent'
          "
          @click="typeFilter = 'categories'"
        >
          <FolderKanban class="w-3.5 h-3.5" />
          <span>{{ $t('sites.admin.tabCategories') }}</span>
          <span class="px-1.5 py-0.5 rounded-full text-[0.6875rem] bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {{ managedCategories.length }}
          </span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 sb-control text-xs sm:text-sm font-medium transition-colors"
          :class="
            typeFilter === 'tags'
              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-sky-600 dark:hover:text-sky-300 border border-transparent'
          "
          @click="typeFilter = 'tags'"
        >
          <Tag class="w-3.5 h-3.5" />
          <span>{{ $t('tags.tabLabel') }}</span>
          <span class="px-1.5 py-0.5 rounded-full text-[0.6875rem] bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {{ userTags.length }}
          </span>
        </button>
      </nav>

      <!-- Onglet Étiquettes (privées par utilisateur) -->
      <TagsAdminPanel
        v-if="typeFilter === 'tags'"
        :tags="userTags"
        @changed="onTagsChanged"
      />

      <!-- Barre de recherche dominante, filtres pertinents et mode d'affichage -->
      <div v-else class="p-3.5 sb-card sb-card-surface sb-card-border border shadow-sm space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <!-- Recherche dominante à gauche -->
          <div class="relative flex-1 min-w-[220px]">
            <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              v-model="searchQuery"
              type="search"
              :placeholder="$t('sites.admin.searchPlaceholder')"
              class="w-full pl-9 pr-3 py-2 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div class="flex flex-wrap items-center gap-2.5 shrink-0">
            <!-- Sélecteur d'affichage : masqué sur Moteurs de recherche et Catégories -->
            <div
              v-if="typeFilter !== 'search' && typeFilter !== 'categories'"
              class="inline-flex items-center sb-control bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5"
            >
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
                <span>{{ $t('sites.admin.byCategory') }}</span>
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
                <span>{{ $t('sites.admin.alphabetical') }}</span>
              </button>
            </div>

            <label
              v-if="isAdmin && typeFilter !== 'categories'"
              class="inline-flex items-center gap-2 px-2.5 py-1.5 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none"
            >
              <input
                type="checkbox"
                :checked="allVisibleSelected"
                :indeterminate.prop="someVisibleSelected && !allVisibleSelected"
                :disabled="visibleSelectableItems.length === 0"
                class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sky-500 focus:ring-sky-500"
                @change="toggleAllVisible"
              />
              <span>{{ $t('sites.admin.selectAllCount', { count: visibleSelectableItems.length }) }}</span>
            </label>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <!-- Filtre d'âge -->
          <div class="inline-flex items-center sb-control bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                ageFilter === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="ageFilter = 'all'"
            >
              {{ $t('sites.admin.allAges') }}
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                ageFilter === 'unassigned'
                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300'
              "
              @click="ageFilter = 'unassigned'"
            >
              {{ $t('sites.admin.allPublicCount', { count: unassignedCount }) }}
            </button>
          </div>

          <!-- Filtre Visibilité -->
          <div class="inline-flex items-center sb-control bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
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
              {{ $t('sites.admin.allVisibilities') }}
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                visibilityFilter === 'shared'
                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="visibilityFilter = 'shared'"
            >
              <Users class="w-3 h-3" />
              <span>{{ $t('sites.admin.sharedCount', { count: sharedCount }) }}</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
              :class="
                visibilityFilter === 'private'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300'
              "
              @click="visibilityFilter = 'private'"
            >
              <Lock class="w-3 h-3" />
              <span>{{ $t('sites.admin.privateCount', { count: privateCount }) }}</span>
            </button>
          </div>

          <!-- Filtres Catégorie, Étiquettes et Langue -->
          <select
            v-if="typeFilter !== 'search' && typeFilter !== 'categories'"
            v-model="categoryFilter"
            class="px-3 py-1.5 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">{{ $t('sites.admin.allCategories') }}</option>
            <option value="uncategorized">{{ $t('sites.admin.uncategorizedCount', { count: uncategorizedCount }) }}</option>
            <option v-for="cat in managedCategories" :key="cat.id" :value="String(cat.id)">
              {{ cat.icon && !isLucideIconName(cat.icon) ? `${cat.icon} ` : '' }}{{ cat.name }}
            </option>
          </select>

          <TagFilterDropdown
            v-if="typeFilter !== 'search'"
            v-model="tagFilter"
            :tags="userTags"
          />

          <select
            v-if="typeFilter !== 'search' && typeFilter !== 'categories' && availableLanguages.length > 0"
            v-model="languageFilter"
            class="px-3 py-1.5 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">{{ $t('sites.admin.allLanguages') }}</option>
            <option v-for="lang in availableLanguages" :key="lang" :value="lang">
              {{ lang.toUpperCase() }}
            </option>
          </select>
        </div>
      </div>

      <!-- Barre flottante d'actions par lot -->
      <div
        v-if="totalSelectedCount > 0"
        class="sticky top-16 z-20 p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-500/40 shadow-xl flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2.5">
          <span class="text-xs font-semibold text-sky-600 dark:text-sky-300">
            {{ $t('sites.admin.selectedCount', { count: totalSelectedCount }, totalSelectedCount) }}
          </span>
          <button
            type="button"
            class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
            @click="clearSelection"
          >
            {{ $t('sites.admin.unselect') }}
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <!-- Âge min -->
          <div
            class="flex items-center gap-1.5"
            :title="$t('sites.admin.batchAgeHint')"
          >
            <span class="text-xs font-medium text-slate-600 dark:text-slate-400">{{ $t('sites.admin.minAgeShort') }}</span>
            <input
              v-model="batchAgeInput"
              type="number"
              min="0"
              max="99"
              placeholder="—"
              :title="$t('sites.admin.batchAgeHint')"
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
              <span>{{ $t('sites.admin.categoryLabel') }}</span>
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
                {{ $t('sites.admin.noCategoryAvailable') }}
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
                  :title="$t('sites.admin.addThisCategory')"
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
                  :title="$t('sites.admin.removeThisCategory')"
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
              {{ $t('common.private') }}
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
              {{ $t('common.shared') }}
            </button>
          </div>

          <!-- Langue -->
          <div
            class="flex items-center gap-1.5"
            :title="$t('sites.admin.batchLangHint')"
          >
            <span class="text-xs font-medium text-slate-600 dark:text-slate-400">{{ $t('sites.admin.languageLabel') }}</span>
            <input
              v-model="batchLangInput"
              type="text"
              maxlength="32"
              placeholder="fr / -fr"
              :title="$t('sites.admin.batchLangHintShort')"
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
            {{ batchUpdating ? $t('sites.admin.applying') : $t('sites.admin.apply') }}
          </button>
        </div>
      </div>

      <i18n-t
        v-else-if="typeFilter !== 'categories'"
        keypath="sites.admin.batchTip"
        tag="p"
        class="text-xs text-slate-500 px-1"
      >
        <template #shift>
          <kbd class="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Shift</kbd>
        </template>
      </i18n-t>

      <!-- État vide -->
      <div
        v-if="activeSiteGroups.length === 0 && !showAlphaCategoriesSection"
        class="text-center py-10 px-6 sb-card bg-white/70 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
      >
        {{ $t('sites.admin.noMatchingItems') }}
      </div>

      <!-- Groupes (Par catégorie OU sections Sites / Flux RSS / Moteurs de recherche en mode alphabétique) -->
      <section
        v-for="group in activeSiteGroups"
        :key="group.key"
        class="sb-card sb-card-surface border shadow-sm"
        :style="group.color ? { borderColor: group.color + '80' } : {}"
        :class="group.color ? '' : 'sb-card-border'"
      >
        <header
          class="px-4 py-3 sb-card-header-surface flex flex-wrap items-center justify-between gap-2"
          :class="typeFilter === 'categories' || group.sites.length === 0 ? 'sb-card' : 'sb-card-header border-b border-slate-200 dark:border-slate-800/80'"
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
            <div
              class="w-7 h-7 sb-control flex items-center justify-center shrink-0 border"
              :style="group.color ? { backgroundColor: group.color + '20', borderColor: group.color + '45', color: group.color } : {}"
              :class="group.color ? '' : 'bg-slate-200/70 dark:bg-slate-800 border-slate-300/70 dark:border-slate-700 text-slate-700 dark:text-slate-200'"
            >
              <CategoryIcon :icon="group.icon" icon-class="w-4 h-4 shrink-0" emoji-class="text-sm leading-none" />
            </div>
            <h4 class="text-sm font-semibold text-slate-900 dark:text-white truncate">{{ group.name }}</h4>
            <span v-if="group.categoryObj" class="text-xs text-slate-500 dark:text-slate-400">
              {{ group.categoryObj.site_count }} site{{ group.categoryObj.site_count > 1 ? 's' : '' }} ·
              {{ group.categoryObj.link_count }} lien{{ group.categoryObj.link_count > 1 ? 's' : '' }}
            </span>
            <span v-else class="text-xs text-slate-500 dark:text-slate-400">{{ group.sites.length }}</span>
            <template v-if="group.categoryObj && (group.categoryObj.tags || []).length > 0">
              <span
                v-for="tg in group.categoryObj.tags"
                :key="`cat-tg-${tg.id}`"
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.6875rem] font-medium border"
                :style="tagChipStyle(tg.color)"
              >
                <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: tg.color || '#64748b' }" />
                <span>{{ tg.name }}</span>
              </span>
            </template>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <button
              v-if="group.categoryObj"
              type="button"
              class="p-1.5 sb-control bg-white dark:bg-slate-900 hover:bg-sky-500/10 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
              :title="$t('tags.editItemTags')"
              @click="openItemTags('category', group.categoryObj)"
            >
              <Tag class="w-3.5 h-3.5" />
            </button>
            <span
              v-if="group.min_age !== null && group.min_age !== undefined"
              class="shrink-0 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
              :title="$t('sites.admin.categoryDefaultAgeTitle')"
            >
              {{ $t('sites.admin.minAgeDefaultBadge', { age: group.min_age }) }}
            </span>

            <template v-if="group.categoryObj">
              <template v-if="canEditCat(group.categoryObj)">
                <button
                  type="button"
                  class="p-1.5 sb-control bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                  :title="$t('sites.admin.editCategory')"
                  @click="startEditCategory(group.categoryObj)"
                >
                  <Pencil class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  class="p-1.5 sb-control bg-white dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-rose-600 dark:text-rose-300 transition-colors"
                  :title="$t('sites.admin.deleteCategory')"
                  @click="removeCategory(group.categoryObj)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </template>
              <span
                v-else
                class="inline-flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
              >
                <Users class="w-3 h-3" />
                <span>{{ $t('common.sharedFem') }}</span>
              </span>
            </template>
          </div>
        </header>

        <ul
          v-if="typeFilter !== 'categories' && group.sites.length > 0"
          class="divide-y divide-slate-200 dark:divide-slate-800/80 sb-card-body"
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
              <div class="w-9 h-9 sb-tile bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700/70 flex items-center justify-center overflow-hidden shrink-0">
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
                    :title="$t('common.searchEngine')"
                  >
                    <Search class="w-2.5 h-2.5" />
                    <span>{{ $t('sites.admin.searchBadge') }}</span>
                  </span>
                  <span
                    v-else-if="site.is_rss"
                    class="shrink-0 inline-flex items-center gap-1 text-[0.625rem] font-semibold px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30"
                    :title="$t('common.rssFeed')"
                  >
                    <Rss class="w-2.5 h-2.5" />
                    <span>{{ $t('common.rss') }}</span>
                  </span>
                  <span
                    v-if="site.is_shared === false"
                    class="shrink-0 inline-flex items-center gap-1 text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                    :title="$t('sites.admin.privateItemTitle')"
                  >
                    <Lock class="w-2.5 h-2.5" />
                    <span>{{ $t('common.private') }}</span>
                  </span>
                  <span
                    v-if="!isAdmin && site.effective_min_age !== null && site.effective_min_age !== undefined && site.effective_min_age > 0"
                    class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                    :class="site.min_age === null ? 'border-dashed italic font-medium' : ''"
                    :title="site.min_age !== null ? $t('sites.admin.siteMinAgeTitle') : $t('sites.admin.inheritedMinAgeTitle')"
                  >
                    {{ site.effective_min_age }}+{{ site.min_age === null ? ` (${$t('sites.admin.inheritedTag')})` : '' }}
                  </span>
                </div>

                <div class="flex items-center gap-2 flex-wrap mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    v-if="site.url"
                    class="truncate max-w-[260px] sm:max-w-sm"
                    :title="site.url"
                  >
                    {{ formatShortUrl(site.url) }}
                  </span>
                  <span
                    v-if="site.lan_url"
                    class="inline-flex items-center gap-1 truncate max-w-[260px] sm:max-w-sm text-emerald-700 dark:text-emerald-300"
                    :title="site.lan_url"
                  >
                    <span class="text-[0.625rem] font-semibold uppercase px-1 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/30">LAN</span>
                    {{ formatShortUrl(site.lan_url) }}
                  </span>
                  <span
                    v-for="lang in (site.languages || [])"
                    :key="lang"
                    class="shrink-0 text-[0.625rem] font-semibold uppercase px-1.5 py-0.2 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20"
                  >
                    {{ lang }}
                  </span>
                  <span
                    v-for="cat in getSecondaryCategories(site, group)"
                    :key="cat.id"
                    class="shrink-0 inline-flex items-center gap-1 text-[0.625rem] px-1.5 py-0.2 rounded border"
                    :class="
                      cat.is_primary
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300 font-medium'
                        : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    "
                  >
                    <Star v-if="cat.is_primary" class="w-2.5 h-2.5 fill-current" />
                    <span>{{ cat.name }}</span>
                  </span>
                  <span
                    v-for="tg in (site.tags || [])"
                    :key="`site-tg-${tg.id}`"
                    class="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[0.625rem] font-medium border"
                    :style="tagChipStyle(tg.color)"
                  >
                    <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: tg.color || '#64748b' }" />
                    <span>{{ tg.name }}</span>
                  </span>
                  <span v-if="site.description" :title="$t('sites.admin.hasDescriptionTitle')" class="inline-flex items-center text-slate-400 dark:text-slate-500">
                    <FileText class="w-3.5 h-3.5" />
                  </span>
                  <span v-if="site.screenshot_url" :title="$t('sites.admin.hasScreenshotTitle')" class="inline-flex items-center text-slate-400 dark:text-slate-500">
                    <ImageIcon class="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <!-- Badge d'âge cliquable avec popover (admin) -->
              <div v-if="isAdmin" class="relative">
                <div
                  v-if="openAgePopoverKey === itemKey(site)"
                  class="fixed inset-0 z-30"
                  @click="closeAgePopover"
                />
                <button
                  type="button"
                  :disabled="savingSiteAgeId === itemKey(site)"
                  class="relative z-20 inline-flex items-center gap-1 px-2 py-1 sb-control text-xs font-medium border transition-colors disabled:opacity-50"
                  :class="ageBadgeClasses(site)"
                  :title="site.min_age === null && site.effective_min_age > 0 ? $t('sites.admin.ageInheritedClickHint') : $t('sites.admin.ageSetClickHint')"
                  @click="openAgePopover(site)"
                >
                  <span>{{ formatAgeLabel(site) }}</span>
                  <ChevronDown class="w-3 h-3 opacity-60" />
                </button>

                <div
                  v-if="openAgePopoverKey === itemKey(site)"
                  class="absolute right-0 mt-1.5 z-40 w-64 p-3 sb-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-2.5"
                >
                  <div class="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span>Âge minimum</span>
                    <button
                      type="button"
                      class="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      @click="closeAgePopover"
                    >
                      <X class="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div class="flex flex-wrap gap-1.5">
                    <button
                      v-if="!site.is_search && getSiteCategoryDefaultAge(site) !== null"
                      type="button"
                      class="px-2 py-1 rounded-lg text-xs font-medium border transition-colors"
                      :class="
                        site.min_age === null
                          ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      "
                      @click="setItemAge(site, null)"
                    >
                      {{ $t('sites.admin.inheritedWithAge', { age: getSiteCategoryDefaultAge(site) }) }}
                    </button>

                    <button
                      type="button"
                      class="px-2 py-1 rounded-lg text-xs font-medium border transition-colors"
                      :class="
                        isToutPublicActive(site)
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      "
                      @click="setItemAge(site, !site.is_search && getSiteCategoryDefaultAge(site) !== null ? 0 : null)"
                    >
                      {{ $t('sites.admin.allPublic') }}
                    </button>

                    <button
                      v-for="preset in AGE_PRESETS"
                      :key="preset"
                      type="button"
                      class="px-2 py-1 rounded-lg text-xs font-medium border transition-colors"
                      :class="
                        site.min_age === preset
                          ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      "
                      @click="setItemAge(site, preset)"
                    >
                      {{ preset }}+
                    </button>
                  </div>

                  <form class="flex items-center gap-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-800" @submit.prevent="submitCustomAge(site)">
                    <input
                      v-model="customAgeInput"
                      type="number"
                      min="0"
                      max="99"
                      :placeholder="$t('sites.admin.customAgePlaceholder')"
                      class="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="submit"
                      class="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold transition-colors"
                    >
                      OK
                    </button>
                  </form>
                </div>
              </div>

              <button
                v-if="!site.is_search"
                type="button"
                class="p-1.5 sb-control bg-slate-100 dark:bg-slate-900 hover:bg-sky-500/10 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
                :title="$t('tags.editItemTags')"
                @click="openItemTags('site', site)"
              >
                <Tag class="w-3.5 h-3.5" />
              </button>

              <a
                v-if="!site.is_search"
                :href="site.url || site.lan_url"
                target="_blank"
                rel="noopener noreferrer"
                class="p-1.5 sb-control bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
                :title="$t('sites.admin.openInNewTab')"
              >
                <ExternalLink class="w-3.5 h-3.5" />
              </a>

              <template v-if="canEditSite(site)">
                <button
                  type="button"
                  class="p-1.5 sb-control bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                  :title="$t('common.edit')"
                  @click="startEdit(site)"
                >
                  <Pencil class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  class="p-1.5 sb-control bg-slate-100 dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-rose-600 dark:text-rose-300 transition-colors"
                  :title="$t('common.delete')"
                  @click="removeSite(site)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </template>
              <span
                v-else
                class="inline-flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
              >
                <Users class="w-3 h-3" />
                <span>{{ $t('common.shared') }}</span>
              </span>
            </div>
          </li>
        </ul>
      </section>

      <!-- Section Catégories (en mode alphabétique) -->
      <section
        v-if="showAlphaCategoriesSection"
        class="sb-card sb-card-surface sb-card-border border overflow-hidden shadow-sm"
      >
        <header class="px-4 py-3 sb-card-header sb-card-header-surface border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-7 h-7 sb-control bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FolderKanban class="w-4 h-4 shrink-0" />
            </div>
            <h4 class="text-sm font-semibold text-slate-900 dark:text-white truncate">{{ $t('sites.admin.tabCategories') }}</h4>
            <span class="text-xs text-slate-500 dark:text-slate-400">{{ visibleAlphaCategories.length }}</span>
          </div>
        </header>

        <ul class="divide-y divide-slate-200 dark:divide-slate-800/80 sb-card-body">
          <li
            v-for="cat in visibleAlphaCategories"
            :key="cat.id"
            class="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <div
                class="w-7 h-7 sb-control flex items-center justify-center shrink-0 border"
                :style="cat.color ? { backgroundColor: cat.color + '20', borderColor: cat.color + '45', color: cat.color } : {}"
                :class="cat.color ? '' : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'"
              >
                <CategoryIcon :icon="cat.icon" icon-class="w-4 h-4 shrink-0" emoji-class="text-sm leading-none" />
              </div>
              <span class="text-sm font-semibold text-slate-900 dark:text-white truncate">{{ cat.name }}</span>
              <span class="text-xs text-slate-500 dark:text-slate-400">
                {{ $t('common.siteCount', { count: cat.site_count }, cat.site_count) }} ·
                {{ $t('common.linkCount', { count: cat.link_count }, cat.link_count) }}
              </span>
              <span
                v-for="tg in (cat.tags || [])"
                :key="`acat-tg-${tg.id}`"
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.6875rem] font-medium border"
                :style="tagChipStyle(tg.color)"
              >
                <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: tg.color || '#64748b' }" />
                <span>{{ tg.name }}</span>
              </span>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="p-1.5 sb-control bg-slate-100 dark:bg-slate-900 hover:bg-sky-500/10 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
                :title="$t('tags.editItemTags')"
                @click="openItemTags('category', cat)"
              >
                <Tag class="w-3.5 h-3.5" />
              </button>
              <span
                v-if="cat.min_age !== null && cat.min_age !== undefined"
                class="shrink-0 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
              >
                {{ $t('sites.admin.minAgeDefaultBadge', { age: cat.min_age }) }}
              </span>

              <template v-if="canEditCat(cat)">
                <button
                  type="button"
                  class="p-1.5 sb-control bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                  :title="$t('sites.admin.editCategory')"
                  @click="startEditCategory(cat)"
                >
                  <Pencil class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  class="p-1.5 sb-control bg-slate-100 dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-rose-600 dark:text-rose-300 transition-colors"
                  :title="$t('sites.admin.deleteCategory')"
                  @click="removeCategory(cat)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </template>
              <span
                v-else
                class="inline-flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
              >
                <Users class="w-3 h-3" />
                <span>{{ $t('common.sharedFem') }}</span>
              </span>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <!-- Modale d'étiquettes d'un élément (accessible à tous, y compris contrôle parental) -->
    <ItemTagsModal
      v-if="itemTagsModal.open"
      :item-type="itemTagsModal.itemType"
      :item-id="itemTagsModal.itemId"
      :item-name="itemTagsModal.itemName"
      :initial-tags="itemTagsModal.initialTags"
      :available-tags="userTags"
      @close="itemTagsModal.open = false"
      @saved="onTagsChanged"
    />

    <!-- Modale dédiée Ajouter / Modifier un élément -->
    <div
      v-if="isFormPanelOpen"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
      @click.self="closeAddPanel"
    >
      <div class="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 sb-card shadow-2xl overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white truncate">
            {{
              editingCategory
                ? $t('sites.admin.editCategoryModalTitle', { name: editingCategory.name })
                : editingSite
                  ? $t('sites.admin.editItemModalTitle', { name: editingSite.name })
                  : $t('sites.admin.addCatalogTitle')
            }}
          </h3>
          <button
            type="button"
            class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors shrink-0"
            :title="$t('common.close')"
            @click="closeAddPanel"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="p-6 overflow-y-auto space-y-4">
          <div
            v-if="!editingSite && !editingCategory"
            class="flex flex-wrap items-center gap-2"
          >
            <span class="text-xs font-medium text-slate-600 dark:text-slate-400">{{ $t('sites.admin.typeLabel') }}</span>
            <div class="inline-flex flex-wrap items-center sb-control bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 p-0.5">
              <button
                v-for="opt in ADD_TYPES"
                :key="opt.value"
                type="button"
                class="px-3 py-1 rounded-lg text-xs font-medium transition-colors"
                :class="
                  addFormType === opt.value
                    ? opt.activeClass
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                "
                @click="openAddForm(opt.value)"
              >
                {{ $t(opt.labelKey) }}
              </button>
            </div>
          </div>

          <!-- Formulaire Catégorie -->
          <form
            v-if="editingCategory || addFormType === 'category'"
            class="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800"
            @submit.prevent="submitCategory"
          >
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('sites.admin.catNameLabel') }}</label>
                <input
                  v-model="catForm.name"
                  type="text"
                  required
                  maxlength="60"
                  :placeholder="$t('sites.admin.catNamePlaceholder')"
                  class="w-full px-3 py-2 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('categories.admin.iconEmojiLabel') }}</label>
                <div class="flex items-center gap-2">
                  <div class="w-9 h-9 sb-control bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
                    <CategoryIcon :icon="catForm.icon" icon-class="w-4 h-4" emoji-class="text-base leading-none" />
                  </div>
                  <input
                    v-model="catForm.icon"
                    type="text"
                    maxlength="60"
                    :placeholder="$t('categories.admin.iconEmojiPlaceholder')"
                    class="flex-1 px-3 py-2 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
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
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('categories.admin.defaultMinAgeLabel') }}</label>
                <input
                  v-model="catForm.min_age"
                  type="number"
                  min="0"
                  max="99"
                  :placeholder="$t('categories.admin.noRestrictionPlaceholder')"
                  class="w-full px-3 py-2 sb-control bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
                <p class="text-[0.6875rem] text-slate-500 mt-1">
                  {{ $t('categories.admin.defaultMinAgeHint') }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('categories.admin.borderColorLabel') }}</label>
                <div class="flex items-center gap-2">
                  <input
                    type="color"
                    :value="catForm.color || '#38bdf8'"
                    class="h-10 w-14 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 cursor-pointer"
                    @input="catForm.color = $event.target.value"
                  />
                  <span class="text-xs text-slate-500 dark:text-slate-400 font-mono">{{ catForm.color || $t('common.noneFem') }}</span>
                  <button
                    v-if="catForm.color"
                    type="button"
                    class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
                    @click="catForm.color = ''"
                  >
                    {{ $t('common.remove') }}
                  </button>
                </div>
              </div>
            </div>

            <!-- Aperçu -->
            <div>
              <div class="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('common.preview') }}</div>
              <div
                class="max-w-xs sb-card bg-white dark:bg-slate-900/75 border overflow-hidden"
                :class="catForm.color ? '' : 'border-slate-200 dark:border-slate-800'"
                :style="catPreviewStyle"
              >
                <div class="px-4 py-3 flex items-center gap-2 bg-slate-50 dark:bg-slate-900/90">
                  <CategoryIcon :icon="catForm.icon" icon-class="w-4 h-4 text-slate-700 dark:text-slate-200 shrink-0" />
                  <span class="text-base font-semibold text-slate-900 dark:text-white truncate">{{ catForm.name || $t('categories.admin.previewPlaceholder') }}</span>
                  <span
                    v-if="catForm.min_age !== '' && catForm.min_age !== null"
                    class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                  >
                    {{ catForm.min_age }}+
                  </span>
                </div>
              </div>
            </div>

            <p v-if="catError" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 sb-control px-3.5 py-2">
              {{ catError }}
            </p>

            <div class="flex items-center justify-end gap-2">
              <button
                type="button"
                class="px-4 py-2 sb-control bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
                @click="closeAddPanel"
              >
                {{ $t('common.cancel') }}
              </button>
              <button
                type="submit"
                :disabled="catSubmitting"
                class="px-4 py-2 sb-control bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
              >
                {{ catSubmitting ? $t('common.saving') : editingCategory ? $t('common.update') : $t('categories.admin.createSubmit') }}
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
              @deleted="onSiteSaved"
              @cancel="closeAddPanel"
            />
          </div>
        </div>
      </div>
    </div>

    <SitesImportModal
      v-if="showImportModal"
      :categories="categories"
      :existing-urls="sites.map((s) => s.url || s.lan_url).filter(Boolean)"
      @close="showImportModal = false"
      @imported="onImported"
    />
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  ArrowDownAZ,
  ChevronDown,
  ExternalLink,
  FileText,
  FolderKanban,
  FolderTree,
  Globe,
  Image as ImageIcon,
  Lock,
  Pencil,
  Plus,
  Rss,
  Search,
  Star,
  Tag,
  Trash2,
  Upload,
  Users,
  X
} from 'lucide-vue-next';
import { api } from '../api/client';
import { getAppBcp47 } from '../i18n';
import { store, isAdmin, canCreateSites, loadCategories, loadSearchBoxes, loadUserTags, showToast } from '../stores/app';
import { resolveLucideIcon } from '../utils/icons';
import CategoryIcon from './CategoryIcon.vue';
import SitesImportModal from './SitesImportModal.vue';
import SiteForm from './SiteForm.vue';
import TagFilterDropdown from './TagFilterDropdown.vue';
import TagsAdminPanel from './TagsAdminPanel.vue';
import ItemTagsModal from './ItemTagsModal.vue';

const { t } = useI18n();

function isLucideIconName(icon) {
  return Boolean(resolveLucideIcon(icon));
}

const AGE_PRESETS = [6, 8, 10, 12, 14, 16, 18];
const QUICK_EMOJIS = ['🏠', '🖥️', '🎬', '🎮', '📚', '🛠️', '🎵', '🛒', '⚡', '⭐'];
const ADD_TYPES = [
  { value: 'link', labelKey: 'sites.form.typeSite', activeClass: 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm' },
  { value: 'rss', labelKey: 'common.rssFeed', activeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 shadow-sm' },
  { value: 'search', labelKey: 'common.searchEngine', activeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 shadow-sm' },
  { value: 'category', labelKey: 'sites.admin.categoryLabel', activeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-sm' }
];

function canEditSite(site) {
  if (isAdmin.value) return true;
  if (!canCreateSites.value) return false;
  return !site.is_shared && Number(site.owner_user_id) === Number(store.user?.id);
}

function canEditCat(cat) {
  if (isAdmin.value) return true;
  if (!canCreateSites.value) return false;
  if (cat.can_edit !== undefined) return Boolean(cat.can_edit);
  return !cat.is_shared && Number(cat.user_id) === Number(store.user?.id);
}

const loading = ref(true);
const sites = ref([]);
const searchEngines = ref([]);
const categories = ref([]);
const managedCategories = ref([]);
const userTags = ref([]);
const tagFilter = ref([]);
const itemTagsModal = reactive({
  open: false,
  itemType: 'site',
  itemId: 0,
  itemName: '',
  initialTags: []
});

function tagChipStyle(color) {
  if (!color) {
    return {
      backgroundColor: 'rgba(100, 116, 139, 0.14)',
      borderColor: 'rgba(100, 116, 139, 0.35)'
    };
  }
  return {
    backgroundColor: `${color}1f`,
    borderColor: `${color}55`
  };
}

function openItemTags(itemType, item) {
  itemTagsModal.itemType = itemType;
  itemTagsModal.itemId = item.id;
  itemTagsModal.itemName = item.name || '';
  itemTagsModal.initialTags = item.tags || [];
  itemTagsModal.open = true;
}

function matchesTagFilter(itemTags) {
  if (!tagFilter.value.length) return true;
  const list = itemTags || [];
  if (tagFilter.value.includes('__untagged__') && list.length === 0) return true;
  const ids = new Set(list.map((tg) => String(tg.id)));
  return tagFilter.value.some((val) => val !== '__untagged__' && ids.has(String(val)));
}

async function onTagsChanged() {
  await Promise.all([load({ silent: true }), loadUserTags()]);
}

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
const openAgePopoverKey = ref(null);
const customAgeInput = ref('');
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

function openAddModal() {
  const defaultType =
    typeFilter.value === 'rss'
      ? 'rss'
      : typeFilter.value === 'search'
        ? 'search'
        : typeFilter.value === 'categories'
          ? 'category'
          : 'link';
  openAddForm(defaultType);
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
    const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
    const [data, enginesData, managedData, tagsData] = await Promise.all([
      api.getSites(targetUserId),
      api.getSearchEngines({ all: true }).catch(() => ({ searchEngines: [] })),
      api.getManagedCategories(targetUserId).catch(() => ({ categories: [] })),
      api.getTags(targetUserId).catch(() => ({ tags: [] }))
    ]);
    sites.value = data.sites;
    categories.value = data.categories;
    managedCategories.value = managedData.categories || [];
    userTags.value = tagsData.tags || [];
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
      showToast(err.message || t('sites.admin.loadError'), 'error');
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
    sites.value.filter(
      (s) => s.effective_min_age === null || s.effective_min_age === undefined || s.effective_min_age === 0
    ).length +
    searchEngines.value.filter((e) => e.min_age === null || e.min_age === undefined || e.min_age === 0).length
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
  if (typeFilter.value === 'categories' || typeFilter.value === 'search' || typeFilter.value === 'tags') return [];
  const q = searchQuery.value.trim().toLowerCase();
  const rawCat = categoryFilter.value;
  const catId = rawCat && rawCat !== 'uncategorized' ? Number(rawCat) : null;
  const lang = languageFilter.value;

  return sites.value.filter((site) => {
    if (ageFilter.value === 'unassigned') {
      if (site.effective_min_age !== null && site.effective_min_age !== undefined && site.effective_min_age !== 0) {
        return false;
      }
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
    if (!matchesTagFilter(site.tags)) return false;
    if (q) {
      const matchName = site.name.toLowerCase().includes(q);
      const matchUrl = (site.url || '').toLowerCase().includes(q) || (site.lan_url || '').toLowerCase().includes(q);
      const matchTag = (site.tags || []).some((tg) => tg.name.toLowerCase().includes(q));
      if (!matchName && !matchUrl && !matchTag) return false;
    }
    return true;
  });
});

const visibleSearchEngines = computed(() => {
  if (typeFilter.value === 'links' || typeFilter.value === 'rss' || typeFilter.value === 'categories' || typeFilter.value === 'tags') return [];
  if (typeFilter.value !== 'search' && (categoryFilter.value || languageFilter.value)) return [];
  const q = searchQuery.value.trim().toLowerCase();

  return searchEngines.value.filter((engine) => {
    if (ageFilter.value === 'unassigned') {
      if (engine.min_age !== null && engine.min_age !== undefined && engine.min_age !== 0) return false;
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
  if (typeFilter.value !== 'categories' && (categoryFilter.value === 'uncategorized' || languageFilter.value)) return [];
  const catId = typeFilter.value !== 'categories' && categoryFilter.value ? Number(categoryFilter.value) : null;
  const q = searchQuery.value.trim().toLowerCase();

  return managedCategories.value.filter((cat) => {
    if (catId && cat.id !== catId) return false;
    if (ageFilter.value === 'unassigned' && cat.min_age !== null && cat.min_age !== undefined && cat.min_age !== 0) {
      return false;
    }
    if (visibilityFilter.value === 'shared' && !cat.is_shared) return false;
    if (visibilityFilter.value === 'private' && cat.is_shared) return false;
    if (!matchesTagFilter(cat.tags)) return false;
    if (q) {
      const matchName = cat.name.toLowerCase().includes(q);
      const matchTag = (cat.tags || []).some((tg) => tg.name.toLowerCase().includes(q));
      if (!matchName && !matchTag) return false;
    }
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
    const groupName = groupCatId ? (cat?.name || site.category_name || t('common.uncategorized')) : t('common.uncategorized');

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
    .sort((a, b) => a.name.localeCompare(b.name, getAppBcp47()));

  const result = [];
  if (uncategorizedGroup) result.push(uncategorizedGroup);
  result.push(...categoryGroups);

  if (visibleSearchEngines.value.length > 0) {
    result.push({
      key: 'search-engines',
      id: 'search-engines',
      name: t('sites.admin.tabSearch'),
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
    .sort((a, b) => a.name.localeCompare(b.name, getAppBcp47()));
  const rssSites = visibleSites.value
    .filter((s) => Boolean(s.is_rss))
    .sort((a, b) => a.name.localeCompare(b.name, getAppBcp47()));
  const engines = [...visibleSearchEngines.value].sort((a, b) => a.name.localeCompare(b.name, getAppBcp47()));

  if (normalSites.length > 0) {
    result.push({
      key: 'alpha-sites',
      id: 'alpha-sites',
      name: t('sites.admin.tabSites'),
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
      name: t('sites.admin.tabRss'),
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
      name: t('sites.admin.tabSearch'),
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
      showToast(t('sites.admin.invalidMinAgeError'), 'error');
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
          showToast(t('sites.admin.invalidRemoveLangError', { token }), 'error');
          return;
        }
        removeLangs.push(code);
      } else {
        const code = token.toLowerCase();
        if (!/^[a-z]{2}$/.test(code)) {
          showToast(t('sites.admin.invalidAddLangError', { token }), 'error');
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
    showToast(t('sites.admin.batchUpdatedToast', { count: total }, total), 'success');
  } catch (err) {
    showToast(err.message || t('sites.admin.batchUpdateError'), 'error');
  } finally {
    batchUpdating.value = false;
  }
}

function formatShortUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '');
    const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.replace(/\/$/, '') : '';
    return `${host}${path}`;
  } catch {
    return rawUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  }
}

function getSecondaryCategories(site, group) {
  const cats = site.categories || [];
  if (displayMode.value === 'categories' && group && !group.isUncategorized && !group.isSearchGroup) {
    return cats.filter((c) => Number(c.id) !== Number(group.id));
  }
  return cats;
}

function getSiteCategoryDefaultAge(site) {
  if (site.is_search) return null;
  const catId = site.primary_category_id || site.category_id;
  if (!catId) return null;
  const cat =
    managedCategories.value.find((c) => Number(c.id) === Number(catId)) ||
    categories.value.find((c) => Number(c.id) === Number(catId));
  return cat && cat.min_age !== null && cat.min_age !== undefined ? cat.min_age : null;
}

function isToutPublicActive(site) {
  if (site.min_age === 0) return true;
  if (site.min_age === null || site.min_age === undefined) {
    return site.effective_min_age === null || site.effective_min_age === undefined || site.effective_min_age === 0;
  }
  return false;
}

function formatAgeLabel(site) {
  if (site.min_age !== null && site.min_age !== undefined) {
    return site.min_age === 0 ? t('sites.admin.allPublic') : `${site.min_age}+`;
  }
  if (site.effective_min_age !== null && site.effective_min_age !== undefined && site.effective_min_age > 0) {
    return `${site.effective_min_age}+ (${t('sites.admin.inheritedTag')})`;
  }
  return t('sites.admin.allPublic');
}

function ageBadgeClasses(site) {
  if (site.min_age !== null && site.min_age !== undefined && site.min_age > 0) {
    return 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-sky-500/60';
  }
  if (site.min_age === null && site.effective_min_age !== null && site.effective_min_age !== undefined && site.effective_min_age > 0) {
    return 'bg-slate-50 dark:bg-slate-900 border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 italic hover:border-sky-500/60';
  }
  return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500/60';
}

function openAgePopover(site) {
  const key = itemKey(site);
  if (openAgePopoverKey.value === key) {
    closeAgePopover();
    return;
  }
  openAgePopoverKey.value = key;
  customAgeInput.value = site.min_age !== null && site.min_age !== undefined ? String(site.min_age) : '';
}

function closeAgePopover() {
  openAgePopoverKey.value = null;
  customAgeInput.value = '';
}

async function setItemAge(site, nextAge) {
  const currentAge = site.min_age === undefined ? null : site.min_age;
  closeAgePopover();
  if (nextAge === currentAge) return;

  const key = itemKey(site);
  savingSiteAgeId.value = key;
  try {
    if (site.is_search) {
      const res = await api.updateSearchEngine(site.id, { min_age: nextAge });
      const idx = searchEngines.value.findIndex((e) => e.id === site.id);
      if (idx !== -1 && res?.searchEngine) {
        searchEngines.value[idx] = {
          ...res.searchEngine,
          url: res.searchEngine.url_template,
          effective_min_age: res.searchEngine.min_age,
          is_search: true,
          is_rss: false,
          categories: [],
          languages: []
        };
      }
    } else {
      const res = await api.updateSite(site.id, { min_age: nextAge });
      const idx = sites.value.findIndex((s) => s.id === site.id);
      if (idx !== -1 && res?.site) {
        sites.value[idx] = res.site;
      }
    }
    showToast(
      nextAge === null
        ? t('sites.admin.ageResetToast', { name: site.name })
        : nextAge === 0
          ? t('sites.admin.ageAllPublicToast', { name: site.name })
          : t('sites.admin.ageSavedToast', { age: nextAge, name: site.name }),
      'success'
    );
  } catch (err) {
    showToast(err.message || t('common.updateError'), 'error');
  } finally {
    savingSiteAgeId.value = null;
  }
}

function submitCustomAge(site) {
  const raw = String(customAgeInput.value ?? '').trim();
  const nextAge = raw === '' ? null : Number(raw);
  if (nextAge !== null && (!Number.isInteger(nextAge) || nextAge < 0 || nextAge > 99)) {
    showToast(t('sites.admin.invalidMinAgeError'), 'error');
    return;
  }
  setItemAge(site, nextAge);
}

async function onImported({ createdCount, updatedCount = 0, skippedCount, defaultMinAge }) {
  const parts = [];
  if (createdCount > 0) {
    parts.push(t('admin.importSummaryCreated', { count: createdCount }, createdCount));
  }
  if (updatedCount > 0) {
    parts.push(t('admin.importSummaryUpdated', { count: updatedCount }, updatedCount));
  }
  if (skippedCount > 0) {
    parts.push(t('admin.importSummarySkipped', { count: skippedCount }, skippedCount));
  }
  if (parts.length === 0) {
    parts.push(t('common.noChanges'));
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
      showToast(t('categories.admin.updatedToast'), 'success');
    } else {
      await api.createCategory({
        ...payload,
        is_shared: isAdmin.value,
        tab_id: isAdmin.value ? undefined : store.activeTabId
      });
      showToast(t('categories.admin.createdToast'), 'success');
    }
    closeAddPanel();
    await Promise.all([load(), loadCategories()]);
  } catch (err) {
    catError.value = err.message || t('common.saveError');
  } finally {
    catSubmitting.value = false;
  }
}

async function removeCategory(cat) {
  const ok = window.confirm(
    t('sites.admin.deleteCategoryConfirm', { name: cat.name })
  );
  if (!ok) return;

  try {
    await api.deleteCategory(cat.id);
    if (editingCategory.value?.id === cat.id) closeAddPanel();
    if (categoryFilter.value === String(cat.id)) categoryFilter.value = '';
    showToast(t('categories.admin.deletedToast'), 'success');
    await Promise.all([load(), loadCategories()]);
  } catch (err) {
    showToast(err.message || t('common.deleteError'), 'error');
  }
}

async function onSiteSaved() {
  closeAddPanel();
  await Promise.all([load(), loadSearchBoxes(), loadCategories()]);
}

async function removeSite(site) {
  if (site.is_search) {
    const ok = window.confirm(t('sites.admin.deleteSearchEngineConfirm', { name: site.name }));
    if (!ok) return;
    try {
      await api.deleteSearchEngine(site.id);
      if (editingSite.value?.id === site.id && editingSite.value?.is_search) closeAddPanel();
      showToast(t('sites.admin.searchEngineDeletedToast'), 'success');
      await Promise.all([load(), loadSearchBoxes()]);
    } catch (err) {
      showToast(err.message || t('common.deleteError'), 'error');
    }
    return;
  }

  const ok = window.confirm(t('sites.admin.deleteSiteConfirm', { name: site.name }));
  if (!ok) return;

  try {
    await api.deleteSite(site.id);
    if (editingSite.value?.id === site.id) closeAddPanel();
    if (selectedIds.value.has(site.id)) {
      const next = new Set(selectedIds.value);
      next.delete(site.id);
      selectedIds.value = next;
    }
    showToast(t('sites.admin.siteDeletedToast'), 'success');
    await load();
  } catch (err) {
    showToast(err.message || t('common.deleteError'), 'error');
  }
}
</script>
