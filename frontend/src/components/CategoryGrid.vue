<template>
  <div>
    <!-- Chargement -->
    <div v-if="store.loadingCategories" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      <div
        v-for="n in 3"
        :key="n"
        class="h-48 sb-card sb-card-surface border border-slate-200 dark:border-slate-800 animate-pulse"
      />
    </div>

    <!-- Aucune catégorie, boîte de recherche, carte RSS ni widget -->
    <div
      v-else-if="visibleCategories.length === 0 && store.searchBoxes.length === 0 && store.rssCards.length === 0 && store.widgets.length === 0"
      class="text-center py-20 px-6 sb-card sb-card-surface border border-dashed border-slate-300 dark:border-slate-800"
    >
      <div class="flex justify-center mb-3 text-slate-400 dark:text-slate-500">
        <FolderOpen class="w-10 h-10" />
      </div>
      <h2 class="text-lg font-semibold text-slate-900 dark:text-white">{{ $t('grid.emptyTitle') }}</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
        {{
          canEditCurrentProfile
            ? $t('grid.emptyHintEditable')
            : $t('grid.emptyHintReadonly')
        }}
      </p>
      <div v-if="canEditCurrentProfile" class="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 font-semibold text-sm transition-colors"
          @click="$emit('add-card')"
        >
          <Plus class="w-4 h-4" />
          <span>{{ $t('grid.addCard') }}</span>
        </button>
      </div>
    </div>

    <div v-else class="space-y-5">
      <!-- Grille Masonry avec prise en charge de la largeur 1 à 3 colonnes -->
      <div
        ref="boardContainerRef"
        class="relative w-full"
        :style="{ height: `${boardLayout.totalHeight}px` }"
      >
          <template v-for="(boardItem, boardIdx) in boardItems" :key="boardItem.key">
            <!-- Boîte de recherche simplifiée -->
            <section
              v-if="boardItem.kind === 'searchBox'"
              :ref="(el) => observeCard(el, boardItem.key)"
              class="group/card absolute min-w-0 sb-card sb-card-surface border border-slate-200 dark:border-slate-800/90 transition-all duration-150 shadow-lg shadow-slate-900/5 dark:shadow-black/20"
              :style="cardPositionStyle(boardItem.key)"
            >
              <div
                v-if="!boardItem.data.minimal_mode"
                class="px-4 py-3.5 sb-card-header sb-card-header-surface border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <div
                    v-if="store.editMode && canEditCurrentProfile"
                    class="inline-flex items-center gap-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 px-1 py-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      :disabled="boardIdx === 0"
                      class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      :title="$t('grid.moveCardUp')"
                      @click.stop="moveCard(boardIdx, -1)"
                    >
                      <ChevronUp class="w-3.5 h-3.5" />
                    </button>
                    <input
                      v-if="editingOrderKey === boardItem.key"
                      :ref="(el) => { if (el) orderInputRef = el; }"
                      v-model="editingOrderValue"
                      type="number"
                      min="1"
                      :max="boardItems.length"
                      class="w-9 px-1 py-0 text-center text-[0.6875rem] font-semibold tabular-nums rounded bg-white dark:bg-slate-900 border border-sky-500 text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      @click.stop
                      @keydown.enter.prevent="commitEditOrder(boardIdx)"
                      @keydown.esc.prevent="cancelEditOrder"
                      @blur="commitEditOrder(boardIdx)"
                    />
                    <button
                      v-else
                      type="button"
                      class="text-[0.6875rem] font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 px-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700/60 cursor-text transition-colors"
                      :title="$t('grid.clickToEditOrder')"
                      @click.stop="startEditOrder(boardItem, boardIdx)"
                    >
                      {{ boardIdx + 1 }}
                    </button>
                    <button
                      type="button"
                      :disabled="boardIdx === boardItems.length - 1"
                      class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      :title="$t('grid.moveCardDown')"
                      @click.stop="moveCard(boardIdx, 1)"
                    >
                      <ChevronDown class="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div class="w-6 h-6 rounded-lg flex items-center justify-center overflow-hidden shrink-0 border border-slate-300/80 dark:border-slate-700/70">
                    <img
                      v-if="boardItem.data.favicon_url && !failedIcons[`sb-${boardItem.data.id}`]"
                      :src="boardItem.data.favicon_url"
                      :alt="boardItem.data.name"
                      class="w-full h-full object-cover"
                      loading="lazy"
                      @error="markIconFailed(`sb-${boardItem.data.id}`)"
                    />
                    <Search v-else class="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  </div>
                  <h2 class="text-base font-semibold text-slate-900 dark:text-white truncate">{{ boardItem.data.name }}</h2>
                </div>

                <button
                  v-if="store.editMode && canEditCurrentProfile"
                  type="button"
                  class="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                  :title="$t('grid.cardOptions')"
                  @click.stop="openCardMenu($event, 'search_box', boardItem.data)"
                >
                  <MoreVertical class="w-3.5 h-3.5" />
                </button>
              </div>

              <div
                v-if="boardItem.data.minimal_mode && store.editMode && canEditCurrentProfile"
                class="absolute top-1.5 right-1.5 z-20 flex items-center gap-1 transition-opacity opacity-100"
              >
                <div
                  v-if="store.editMode"
                  class="inline-flex items-center gap-0.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 px-1 py-0.5 shadow-sm"
                >
                  <button
                    type="button"
                    :disabled="boardIdx === 0"
                    class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    :title="$t('grid.moveCardUp')"
                    @click.stop="moveCard(boardIdx, -1)"
                  >
                    <ChevronUp class="w-3.5 h-3.5" />
                  </button>
                  <input
                    v-if="editingOrderKey === boardItem.key"
                    :ref="(el) => { if (el) orderInputRef = el; }"
                    v-model="editingOrderValue"
                    type="number"
                    min="1"
                    :max="boardItems.length"
                    class="w-9 px-1 py-0 text-center text-[0.6875rem] font-semibold tabular-nums rounded bg-white dark:bg-slate-900 border border-sky-500 text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    @click.stop
                    @keydown.enter.prevent="commitEditOrder(boardIdx)"
                    @keydown.esc.prevent="cancelEditOrder"
                    @blur="commitEditOrder(boardIdx)"
                  />
                  <button
                    v-else
                    type="button"
                    class="text-[0.6875rem] font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 px-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700/60 cursor-text transition-colors"
                    :title="$t('grid.clickToEditOrder')"
                    @click.stop="startEditOrder(boardItem, boardIdx)"
                  >
                    {{ boardIdx + 1 }}
                  </button>
                  <button
                    type="button"
                    :disabled="boardIdx === boardItems.length - 1"
                    class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    :title="$t('grid.moveCardDown')"
                    @click.stop="moveCard(boardIdx, 1)"
                  >
                    <ChevronDown class="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  class="p-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white shadow-sm transition-colors"
                  :title="$t('grid.cardOptions')"
                  @click.stop="openCardMenu($event, 'search_box', boardItem.data)"
                >
                  <MoreVertical class="w-3.5 h-3.5" />
                </button>
              </div>

              <form class="p-3 flex items-center gap-2" @submit.prevent="submitSearchBox(boardItem.data)">
                <div
                  v-if="boardItem.data.minimal_mode"
                  class="w-9 h-9 sb-control flex items-center justify-center overflow-hidden shrink-0 border border-slate-300/80 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-950/70"
                  :title="boardItem.data.name"
                >
                  <img
                    v-if="boardItem.data.favicon_url && !failedIcons[`sb-${boardItem.data.id}`]"
                    :src="boardItem.data.favicon_url"
                    :alt="boardItem.data.name"
                    class="w-full h-full object-cover"
                    loading="lazy"
                    @error="markIconFailed(`sb-${boardItem.data.id}`)"
                  />
                  <Search v-else class="w-4 h-4 text-slate-500 dark:text-slate-400" />
                </div>
                <input
                  v-model="searchQueries[boardItem.data.id]"
                  type="text"
                  :placeholder="$t('grid.searchPlaceholder')"
                  class="flex-1 min-w-0 px-3 py-2 sb-control bg-slate-50 dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  class="px-3.5 py-2 sb-control bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold shrink-0 transition-colors"
                >
                  {{ $t('grid.searchButton') }}
                </button>
              </form>
            </section>

            <!-- Carte RSS spéciale -->
            <section
              v-else-if="boardItem.kind === 'rssCard'"
              :ref="(el) => observeCard(el, boardItem.key)"
              class="absolute min-w-0 sb-card sb-card-surface border border-slate-200 dark:border-slate-800/90 transition-all duration-150 shadow-lg shadow-slate-900/5 dark:shadow-black/20"
              :style="cardPositionStyle(boardItem.key)"
            >
              <div class="px-4 py-3.5 sb-card-header sb-card-header-surface border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <div
                    v-if="store.editMode && canEditCurrentProfile"
                    class="inline-flex items-center gap-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 px-1 py-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      :disabled="boardIdx === 0"
                      class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      :title="$t('grid.moveCardUp')"
                      @click.stop="moveCard(boardIdx, -1)"
                    >
                      <ChevronUp class="w-3.5 h-3.5" />
                    </button>
                    <input
                      v-if="editingOrderKey === boardItem.key"
                      :ref="(el) => { if (el) orderInputRef = el; }"
                      v-model="editingOrderValue"
                      type="number"
                      min="1"
                      :max="boardItems.length"
                      class="w-9 px-1 py-0 text-center text-[0.6875rem] font-semibold tabular-nums rounded bg-white dark:bg-slate-900 border border-sky-500 text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      @click.stop
                      @keydown.enter.prevent="commitEditOrder(boardIdx)"
                      @keydown.esc.prevent="cancelEditOrder"
                      @blur="commitEditOrder(boardIdx)"
                    />
                    <button
                      v-else
                      type="button"
                      class="text-[0.6875rem] font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 px-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700/60 cursor-text transition-colors"
                      :title="$t('grid.clickToEditOrder')"
                      @click.stop="startEditOrder(boardItem, boardIdx)"
                    >
                      {{ boardIdx + 1 }}
                    </button>
                    <button
                      type="button"
                      :disabled="boardIdx === boardItems.length - 1"
                      class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      :title="$t('grid.moveCardDown')"
                      @click.stop="moveCard(boardIdx, 1)"
                    >
                      <ChevronDown class="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div class="w-6 h-6 rounded-lg flex items-center justify-center overflow-hidden shrink-0 border border-slate-300/80 dark:border-slate-700/70 bg-white dark:bg-slate-950">
                    <img
                      v-if="boardItem.data.favicon_url && !failedIcons[`rss-${boardItem.data.id}`]"
                      :src="boardItem.data.favicon_url"
                      :alt="boardItem.data.name"
                      class="w-full h-full object-cover"
                      loading="lazy"
                      @error="markIconFailed(`rss-${boardItem.data.id}`)"
                    />
                    <Rss v-else class="w-3.5 h-3.5 text-orange-500" />
                  </div>
                  <h2 class="text-base font-semibold text-slate-900 dark:text-white truncate">{{ boardItem.data.name }}</h2>
                </div>

                <div class="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    class="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 transition-colors"
                    :title="$t('grid.refreshRss')"
                    :disabled="rssFeedStates[boardItem.data.id]?.loading"
                    @click="fetchRssCardItems(boardItem.data, true)"
                  >
                    <RefreshCw
                      class="w-3.5 h-3.5"
                      :class="{ 'animate-spin': rssFeedStates[boardItem.data.id]?.loading }"
                    />
                  </button>
                  <button
                    v-if="store.editMode && canEditCurrentProfile"
                    type="button"
                    class="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                    :title="$t('grid.cardOptions')"
                    @click.stop="openCardMenu($event, 'rss', boardItem.data)"
                  >
                    <MoreVertical class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div class="p-3">
                <div
                  v-if="rssFeedStates[boardItem.data.id]?.loading && !(rssFeedStates[boardItem.data.id]?.items?.length)"
                  class="py-6 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  Chargement des articles...
                </div>

                <div
                  v-else-if="rssFeedStates[boardItem.data.id]?.error"
                  class="py-4 px-3 text-center text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl"
                >
                  {{ rssFeedStates[boardItem.data.id].error }}
                </div>

                <div
                  v-else-if="!(rssFeedStates[boardItem.data.id]?.items?.length)"
                  class="py-6 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  Aucun article disponible dans ce flux.
                </div>

                <ul v-else :class="['divide-y divide-slate-100 dark:divide-slate-800/70', rssCardListClass(boardItem.data)]">
                  <li
                    v-for="(article, idx) in rssFeedStates[boardItem.data.id].items"
                    :key="`${boardItem.data.id}-${idx}`"
                  >
                    <a
                      :href="article.link"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="group flex items-start justify-between gap-2 py-2 px-1.5 rounded-lg hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors"
                      :class="
                        isRssArticleVisited(article.link)
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-200 visited:text-slate-400 dark:visited:text-slate-500'
                      "
                      @click="onRssArticleClick($event, article)"
                      @auxclick="onRssArticleAuxClick($event, article)"
                    >
                      <span class="text-sm font-normal group-hover:text-orange-600 dark:group-hover:text-orange-400 leading-snug line-clamp-2">
                        {{ article.title }}
                      </span>
                      <ExternalLink
                        class="w-3.5 h-3.5 group-hover:text-orange-500 shrink-0 mt-1"
                        :class="isRssArticleVisited(article.link) ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'"
                      />
                    </a>
                  </li>
                </ul>
              </div>
            </section>

            <!-- Carte Widget (Horloge / Météo) -->
            <section
              v-else-if="boardItem.kind === 'widget'"
              :ref="(el) => observeCard(el, boardItem.key)"
              class="group/card absolute min-w-0 sb-card sb-card-surface border border-slate-200 dark:border-slate-800/90 transition-all duration-150 shadow-lg shadow-slate-900/5 dark:shadow-black/20"
              :style="cardPositionStyle(boardItem.key)"
            >
              <div
                v-if="!boardItem.data.minimal_mode"
                class="px-4 py-3.5 sb-card-header sb-card-header-surface border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <div
                    v-if="store.editMode && canEditCurrentProfile"
                    class="inline-flex items-center gap-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 px-1 py-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      :disabled="boardIdx === 0"
                      class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      :title="$t('grid.moveCardUp')"
                      @click.stop="moveCard(boardIdx, -1)"
                    >
                      <ChevronUp class="w-3.5 h-3.5" />
                    </button>
                    <input
                      v-if="editingOrderKey === boardItem.key"
                      :ref="(el) => { if (el) orderInputRef = el; }"
                      v-model="editingOrderValue"
                      type="number"
                      min="1"
                      :max="boardItems.length"
                      class="w-9 px-1 py-0 text-center text-[0.6875rem] font-semibold tabular-nums rounded bg-white dark:bg-slate-900 border border-sky-500 text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      @click.stop
                      @keydown.enter.prevent="commitEditOrder(boardIdx)"
                      @keydown.esc.prevent="cancelEditOrder"
                      @blur="commitEditOrder(boardIdx)"
                    />
                    <button
                      v-else
                      type="button"
                      class="text-[0.6875rem] font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 px-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700/60 cursor-text transition-colors"
                      :title="$t('grid.clickToEditOrder')"
                      @click.stop="startEditOrder(boardItem, boardIdx)"
                    >
                      {{ boardIdx + 1 }}
                    </button>
                    <button
                      type="button"
                      :disabled="boardIdx === boardItems.length - 1"
                      class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      :title="$t('grid.moveCardDown')"
                      @click.stop="moveCard(boardIdx, 1)"
                    >
                      <ChevronDown class="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border border-slate-300/80 dark:border-slate-700/70 bg-white dark:bg-slate-950">
                    <Clock v-if="boardItem.data.widget_type === 'clock'" class="w-3.5 h-3.5 text-violet-500" />
                    <CloudSun v-else class="w-3.5 h-3.5 text-amber-500" />
                  </div>
                  <h2 class="text-base font-semibold text-slate-900 dark:text-white truncate">
                    {{ boardItem.data.title || (boardItem.data.widget_type === 'clock' ? $t('grid.widgetClockDefault') : boardItem.data.config?.city || $t('grid.widgetWeatherDefault')) }}
                  </h2>
                </div>

                <button
                  v-if="store.editMode && canEditCurrentProfile"
                  type="button"
                  class="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                  :title="$t('grid.widgetOptions')"
                  @click.stop="openCardMenu($event, 'widget', boardItem.data)"
                >
                  <MoreVertical class="w-3.5 h-3.5" />
                </button>
              </div>

              <div
                v-if="boardItem.data.minimal_mode && store.editMode && canEditCurrentProfile"
                class="absolute top-1.5 right-1.5 z-20 flex items-center gap-1 transition-opacity opacity-100"
              >
                <div
                  v-if="store.editMode"
                  class="inline-flex items-center gap-0.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 px-1 py-0.5 shadow-sm"
                >
                  <button
                    type="button"
                    :disabled="boardIdx === 0"
                    class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    :title="$t('grid.moveCardUp')"
                    @click.stop="moveCard(boardIdx, -1)"
                  >
                    <ChevronUp class="w-3.5 h-3.5" />
                  </button>
                  <input
                    v-if="editingOrderKey === boardItem.key"
                    :ref="(el) => { if (el) orderInputRef = el; }"
                    v-model="editingOrderValue"
                    type="number"
                    min="1"
                    :max="boardItems.length"
                    class="w-9 px-1 py-0 text-center text-[0.6875rem] font-semibold tabular-nums rounded bg-white dark:bg-slate-900 border border-sky-500 text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    @click.stop
                    @keydown.enter.prevent="commitEditOrder(boardIdx)"
                    @keydown.esc.prevent="cancelEditOrder"
                    @blur="commitEditOrder(boardIdx)"
                  />
                  <button
                    v-else
                    type="button"
                    class="text-[0.6875rem] font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 px-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700/60 cursor-text transition-colors"
                    :title="$t('grid.clickToEditOrder')"
                    @click.stop="startEditOrder(boardItem, boardIdx)"
                  >
                    {{ boardIdx + 1 }}
                  </button>
                  <button
                    type="button"
                    :disabled="boardIdx === boardItems.length - 1"
                    class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    :title="$t('grid.moveCardDown')"
                    @click.stop="moveCard(boardIdx, 1)"
                  >
                    <ChevronDown class="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  class="p-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white shadow-sm transition-colors"
                  :title="$t('grid.widgetOptions')"
                  @click.stop="openCardMenu($event, 'widget', boardItem.data)"
                >
                  <MoreVertical class="w-3.5 h-3.5" />
                </button>
              </div>

              <ClockWidgetCard
                v-if="boardItem.data.widget_type === 'clock'"
                :widget="boardItem.data"
              />
              <WeatherWidgetCard
                v-else-if="boardItem.data.widget_type === 'weather'"
                :widget="boardItem.data"
                @loaded="scheduleBoardMeasure"
              />
            </section>

            <!-- Boîte de catégorie -->
            <section
              v-else
              v-for="category in [boardItem.data]"
              :key="category.id"
            :ref="(el) => observeCard(el, boardItem.key)"
            class="group/card absolute min-w-0 sb-card sb-card-surface border transition-all duration-150 shadow-lg shadow-slate-900/5 dark:shadow-black/20"
            :style="[categoryStyle(category), cardPositionStyle(boardItem.key)]"
            :class="[
              dragOverCategoryId === category.id && dragState.type === 'site'
                ? 'border-emerald-400 ring-2 ring-emerald-500/30'
                : 'border-slate-200 dark:border-slate-800/90'
            ]"
            @dragover.prevent="onCategoryDragOver($event, category)"
            @dragleave="onCategoryDragLeave($event, category)"
            @drop.prevent="onCategoryDrop($event, category)"
            @dragend="resetDragState"
          >
            <!-- En-tête de catégorie -->
            <div
              v-if="!category.minimal_mode"
              class="px-4 py-3.5 sb-card-header sb-card-header-surface border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2"
            >
              <div class="flex items-center gap-2 min-w-0">
                <div
                  v-if="store.editMode && canEditCurrentProfile"
                  class="inline-flex items-center gap-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 px-1 py-0.5 shrink-0"
                >
                  <button
                    type="button"
                    :disabled="boardIdx === 0"
                    class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    :title="$t('grid.moveCardUp')"
                    @click.stop="moveCard(boardIdx, -1)"
                  >
                    <ChevronUp class="w-3.5 h-3.5" />
                  </button>
                  <input
                    v-if="editingOrderKey === boardItem.key"
                    :ref="(el) => { if (el) orderInputRef = el; }"
                    v-model="editingOrderValue"
                    type="number"
                    min="1"
                    :max="boardItems.length"
                    class="w-9 px-1 py-0 text-center text-[0.6875rem] font-semibold tabular-nums rounded bg-white dark:bg-slate-900 border border-sky-500 text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    @click.stop
                    @keydown.enter.prevent="commitEditOrder(boardIdx)"
                    @keydown.esc.prevent="cancelEditOrder"
                    @blur="commitEditOrder(boardIdx)"
                  />
                  <button
                    v-else
                    type="button"
                    class="text-[0.6875rem] font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 px-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700/60 cursor-text transition-colors"
                    :title="$t('grid.clickToEditOrder')"
                    @click.stop="startEditOrder(boardItem, boardIdx)"
                  >
                    {{ boardIdx + 1 }}
                  </button>
                  <button
                    type="button"
                    :disabled="boardIdx === boardItems.length - 1"
                    class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    :title="$t('grid.moveCardDown')"
                    @click.stop="moveCard(boardIdx, 1)"
                  >
                    <ChevronDown class="w-3.5 h-3.5" />
                  </button>
                </div>
                <CategoryIcon :icon="category.icon" icon-class="w-4 h-4 text-slate-700 dark:text-slate-200 shrink-0" />
                <h2 class="text-base font-semibold text-slate-900 dark:text-white truncate">{{ category.name }}</h2>
                <span
                  v-if="category.is_shared && store.editMode"
                  class="shrink-0 text-[0.6875rem] font-medium px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30"
                >
                  {{ $t('common.shared') }}
                </span>
              </div>

              <div class="flex items-center gap-1 shrink-0">
                <button
                  v-if="store.editMode && canEditCurrentProfile"
                  type="button"
                  class="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                  :title="$t('grid.cardOptions')"
                  @click.stop="openCardMenu($event, 'category', category)"
                >
                  <MoreVertical class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <!-- Barre d'actions flottante en mode minimal -->
            <div
              v-if="category.minimal_mode && store.editMode && canEditCurrentProfile"
              class="absolute top-1.5 right-1.5 z-20 flex items-center gap-1 transition-opacity opacity-100"
            >
              <div
                v-if="store.editMode"
                class="inline-flex items-center gap-0.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 px-1 py-0.5 shadow-sm"
              >
                <button
                  type="button"
                  :disabled="boardIdx === 0"
                  class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  :title="$t('grid.moveCardUp')"
                  @click.stop="moveCard(boardIdx, -1)"
                >
                  <ChevronUp class="w-3.5 h-3.5" />
                </button>
                <input
                  v-if="editingOrderKey === boardItem.key"
                  :ref="(el) => { if (el) orderInputRef = el; }"
                  v-model="editingOrderValue"
                  type="number"
                  min="1"
                  :max="boardItems.length"
                  class="w-9 px-1 py-0 text-center text-[0.6875rem] font-semibold tabular-nums rounded bg-white dark:bg-slate-900 border border-sky-500 text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  @click.stop
                  @keydown.enter.prevent="commitEditOrder(boardIdx)"
                  @keydown.esc.prevent="cancelEditOrder"
                  @blur="commitEditOrder(boardIdx)"
                />
                <button
                  v-else
                  type="button"
                  class="text-[0.6875rem] font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 px-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700/60 cursor-text transition-colors"
                  :title="$t('grid.clickToEditOrder')"
                  @click.stop="startEditOrder(boardItem, boardIdx)"
                >
                  {{ boardIdx + 1 }}
                </button>
                <button
                  type="button"
                  :disabled="boardIdx === boardItems.length - 1"
                  class="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  :title="$t('grid.moveCardDown')"
                  @click.stop="moveCard(boardIdx, 1)"
                >
                  <ChevronDown class="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                class="p-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white shadow-sm transition-colors"
                :title="$t('grid.cardOptions')"
                @click.stop="openCardMenu($event, 'category', category)"
              >
                <MoreVertical class="w-3.5 h-3.5" />
              </button>
            </div>

            <!-- Grille responsive des tuiles -->
            <div class="p-3 sb-card-body flex flex-wrap gap-2 content-start min-h-[76px]">
              <div
                v-if="categoryItems(category).length === 0"
                class="w-full py-5 px-3 text-center sb-tile border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500"
              >
                {{
                  store.editMode && canEditCategory(category)
                    ? $t('grid.emptyCategoryEditable')
                    : category.is_shared && canEditCurrentProfile
                      ? $t('grid.emptyCategoryShared')
                      : $t('grid.emptyCategoryReadonly')
                }}
              </div>

              <div
                v-for="entry in categoryItems(category)"
                :key="`${entry.type}-${entry.item.id}`"
                :draggable="isEntryDraggable(entry, category)"
                class="group relative sb-tile sb-tile-surface border transition-all duration-150 overflow-hidden"
                :class="[
                  tileSizeClass(entry.item.tile_size, category, entry),
                  !(entry.type === 'site' && entry.item.is_rss)
                    ? `sb-tile-hover sb-tile-hover--${entry.item.tile_size || 'normal'}`
                    : '',
                  isEntryDraggable(entry, category)
                    ? 'border-slate-300 dark:border-slate-800 cursor-grab active:cursor-grabbing hover:border-slate-400 dark:hover:border-slate-600'
                    : 'border-slate-200 dark:border-slate-800/70 hover:border-sky-500/50',
                  (entry.type === 'site' && dragOverSiteId === entry.item.id && dragState.type === 'site' && dragState.sourceCategoryId === category.id) ||
                  (entry.type === 'tab' && dragOverTabId === entry.item.id && dragState.type === 'tab' && dragState.sourceCategoryId === category.id)
                    ? 'border-sky-400 ring-2 ring-sky-500/40'
                    : '',
                  dragState.type === entry.type && dragState.id === entry.item.id && dragState.sourceCategoryId === category.id
                    ? 'opacity-40'
                    : ''
                ]"
                :style="tileSizeStyle(entry.item.tile_size, category, entry)"
                :title="tileTooltip(entry)"
                @dragstart.stop="onEntryDragStart($event, entry, category)"
                @dragover.prevent.stop="onEntryDragOver($event, entry, category)"
                @dragleave.stop="onEntryDragLeave(entry)"
                @drop.prevent.stop="onEntryDrop($event, entry, category)"
                @dragend.stop="resetDragState"
              >
                <!-- Bouton menu contextuel de la tuile (mode édition uniquement) -->
                <button
                  v-if="store.editMode && canEditCurrentProfile"
                  type="button"
                  class="absolute top-1 right-1 z-10 w-5 h-5 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 hover:border-sky-400 flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm"
                  :class="tileMenu.open && tileMenu.itemKey === `${entry.type}-${category.id}-${entry.item.id}` ? '!opacity-100 border-sky-400 text-sky-600 dark:text-sky-300' : ''"
                  :title="$t('grid.cardOptions')"
                  @click.stop.prevent="openTileMenu($event, { type: entry.type, item: entry.item, category })"
                >
                  <MoreVertical class="w-3 h-3" />
                </button>

                <!-- TUILE FLUX RSS (toujours pleine largeur, hauteur adaptée au contenu) -->
            <div
              v-if="entry.type === 'site' && entry.item.is_rss"
              class="w-full p-2.5 space-y-2"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span
                    v-if="isEntryDraggable(entry, category)"
                    class="text-slate-400 dark:text-slate-500 select-none shrink-0"
                    :title="$t('grid.dragToReorder')"
                  >
                    <GripVertical class="w-3.5 h-3.5" />
                  </span>
                  <div class="w-6 h-6 rounded-lg flex items-center justify-center overflow-hidden shrink-0 border border-slate-300/80 dark:border-slate-700/70 bg-white dark:bg-slate-950">
                    <img
                      v-if="shouldShowSmallIcon(entry)"
                      :src="smallIconSrc(entry)"
                      :alt="entry.label"
                      class="w-full h-full object-cover"
                      loading="lazy"
                      @error="markIconFailed(smallIconKey(entry))"
                    />
                    <Rss v-else class="w-3.5 h-3.5 text-orange-500" />
                  </div>
                  <span class="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {{ entry.label }}
                  </span>
                  <template v-if="store.editMode">
                    <span
                      v-if="entry.item.effective_min_age"
                      class="shrink-0 text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                    >
                      {{ entry.item.effective_min_age }}+
                    </span>
                    <span
                      v-for="lang in (entry.item.languages || []).slice(0, 2)"
                      :key="lang"
                      class="shrink-0 text-[0.5625rem] font-semibold uppercase px-1 py-[1px] rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      {{ lang }}
                    </span>
                  </template>
                </div>

                <button
                  type="button"
                  class="p-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 transition-colors shrink-0"
                  :title="$t('grid.refreshRss')"
                  :disabled="rssSiteStates[entry.item.id]?.loading"
                  @click.stop="fetchRssSiteItems(entry.item, true)"
                >
                  <RefreshCw
                    class="w-3.5 h-3.5"
                    :class="{ 'animate-spin': rssSiteStates[entry.item.id]?.loading }"
                  />
                </button>
              </div>

              <div
                v-if="rssSiteStates[entry.item.id]?.loading && !(rssSiteStates[entry.item.id]?.items?.length)"
                class="py-3 text-center text-xs text-slate-500 dark:text-slate-400"
              >
                Chargement des articles...
              </div>
              <div
                v-else-if="rssSiteStates[entry.item.id]?.error"
                class="py-2 px-2.5 text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg"
              >
                {{ rssSiteStates[entry.item.id].error }}
              </div>
              <div
                v-else-if="!(rssSiteStates[entry.item.id]?.items?.length)"
                class="py-3 text-center text-xs text-slate-500 dark:text-slate-400"
              >
                Aucun article disponible dans ce flux.
              </div>
              <ul v-else :class="['divide-y divide-slate-200/70 dark:divide-slate-800/70', rssTileListClass(entry.item)]">
                <li
                  v-for="(article, idx) in rssSiteStates[entry.item.id].items"
                  :key="`${entry.item.id}-${idx}`"
                >
                  <a
                    :href="article.link"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="group/rss flex items-start justify-between gap-2 py-1.5 px-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors"
                    :class="
                      isRssArticleVisited(article.link)
                        ? 'text-slate-400 dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-200 visited:text-slate-400 dark:visited:text-slate-500'
                    "
                    @click="onRssArticleClick($event, article)"
                    @auxclick="onRssArticleAuxClick($event, article)"
                  >
                    <span class="text-xs font-medium group-hover/rss:text-orange-600 dark:group-hover/rss:text-orange-400 leading-snug line-clamp-2">
                      {{ article.title }}
                    </span>
                    <ExternalLink
                      class="w-3 h-3 group-hover/rss:text-orange-500 shrink-0 mt-0.5"
                      :class="isRssArticleVisited(article.link) ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'"
                    />
                  </a>
                </li>
              </ul>
            </div>

            <!-- TUILE ONGLET -->
            <button
              v-else-if="entry.type === 'tab' && entry.item.tile_size === 'mini'"
              type="button"
              class="w-full h-full flex items-center justify-center"
              :class="largeTileIcons ? 'p-0' : 'p-2'"
              @click="onTabTileClick(entry.item)"
            >
              <div
                class="flex items-center justify-center shrink-0 bg-sky-500/10 text-sky-600 dark:text-sky-400"
                :class="largeTileIcons ? 'w-full h-full' : 'w-9 h-9 rounded-xl border border-sky-500/30'"
              >
                <CategoryIcon
                  :icon="entry.item.icon || 'Home'"
                  :icon-class="largeTileIcons ? 'w-7 h-7' : 'w-5 h-5'"
                  :emoji-class="largeTileIcons ? 'text-2xl leading-none' : 'text-lg leading-none'"
                />
              </div>
            </button>

            <button
              v-else-if="entry.type === 'tab' && entry.item.tile_size === 'small'"
              type="button"
              class="w-full h-full flex items-center gap-2.5 text-left"
              :class="largeTileIcons ? 'pr-2.5' : 'px-2.5 py-2'"
              @click="onTabTileClick(entry.item)"
            >
              <div
                class="flex items-center justify-center shrink-0 bg-sky-500/10 text-sky-600 dark:text-sky-400"
                :class="largeTileIcons ? 'h-full aspect-square' : 'w-9 h-9 rounded-xl border border-sky-500/30'"
              >
                <CategoryIcon
                  :icon="entry.item.icon || 'Home'"
                  :icon-class="largeTileIcons ? 'w-7 h-7' : 'w-5 h-5'"
                  :emoji-class="largeTileIcons ? 'text-2xl leading-none' : 'text-lg leading-none'"
                />
              </div>
              <span class="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                {{ entry.label }}
              </span>
            </button>

            <div
              v-else-if="entry.type === 'tab' && (!entry.item.tile_size || entry.item.tile_size === 'normal')"
              class="w-full h-full flex items-center gap-2.5"
              :class="largeTileIcons ? 'pr-2.5' : 'px-2.5 py-2'"
            >
              <span
                v-if="isEntryDraggable(entry, category) && !largeTileIcons"
                class="text-slate-400 dark:text-slate-500 select-none shrink-0"
                :title="$t('grid.dragToReorderTab')"
              >
                <GripVertical class="w-3.5 h-3.5" />
              </span>
              <button
                type="button"
                class="flex items-center gap-3 min-w-0 flex-1 pr-4 text-left"
                :class="{ 'h-full': largeTileIcons }"
                @click="onTabTileClick(entry.item)"
              >
                <div
                  class="flex items-center justify-center shrink-0 bg-sky-500/10 text-sky-600 dark:text-sky-400"
                  :class="largeTileIcons ? 'h-full aspect-square' : 'w-9 h-9 rounded-xl border border-sky-500/30'"
                >
                  <CategoryIcon
                    :icon="entry.item.icon || 'Home'"
                    :icon-class="largeTileIcons ? 'w-7 h-7' : 'w-5 h-5'"
                    :emoji-class="largeTileIcons ? 'text-2xl leading-none' : 'text-lg leading-none'"
                  />
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                    {{ entry.label }}
                  </div>
                  <div class="text-xs text-slate-500 truncate">
                    {{ $t('grid.tabBadge') }}
                  </div>
                </div>
              </button>
              <span
                v-if="isEntryDraggable(entry, category) && largeTileIcons"
                class="text-slate-400 dark:text-slate-500 select-none shrink-0 mr-4"
                :title="$t('grid.dragToReorderTab')"
              >
                <GripVertical class="w-3.5 h-3.5" />
              </span>
            </div>

            <button
              v-else-if="entry.type === 'tab'"
              type="button"
              class="w-full h-full flex items-center gap-3 p-3 text-left"
              @click="onTabTileClick(entry.item)"
            >
              <div class="w-[72px] h-[72px] rounded-2xl flex items-center justify-center shrink-0 border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <CategoryIcon :icon="entry.item.icon || 'Home'" icon-class="w-9 h-9" emoji-class="text-3xl leading-none" />
              </div>
              <div class="min-w-0 flex-1 pr-5">
                <div class="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                  {{ entry.label }}
                </div>
                <div class="text-xs text-slate-500 truncate mt-0.5">
                  {{ $t('grid.switchToTab') }}
                </div>
              </div>
            </button>

            <!-- MINI : icône seule carrée (60x60) -->
            <a
              v-else-if="entry.item.tile_size === 'mini'"
              :href="entryUrl(entry)"
              target="_blank"
              rel="noopener noreferrer"
              class="w-full h-full flex items-center justify-center"
              :class="largeTileIcons ? 'p-0' : 'p-2'"
              @click="onLinkClick($event)"
            >
              <div
                class="flex items-center justify-center shrink-0 overflow-hidden"
                :class="[
                  largeTileIcons ? 'w-full h-full' : 'w-9 h-9 rounded-xl border border-slate-300/80 dark:border-slate-700/70',
                  shouldShowSmallIcon(entry) ? '' : getInitialColor(entry.label)
                ]"
              >
                <img
                  v-if="shouldShowSmallIcon(entry)"
                  :src="smallIconSrc(entry)"
                  :alt="entry.label"
                  class="w-full h-full object-cover"
                  loading="lazy"
                  @error="markIconFailed(smallIconKey(entry))"
                />
                <span
                  v-else
                  class="font-bold uppercase text-white select-none"
                  :class="largeTileIcons ? 'text-xl' : 'text-sm'"
                >
                  {{ getInitial(entry.label, entryUrl(entry)) }}
                </span>
              </div>
            </a>

            <!-- PETIT : icône + nom (2 par ligne, 60px de haut) -->
            <a
              v-else-if="entry.item.tile_size === 'small'"
              :href="entryUrl(entry)"
              target="_blank"
              rel="noopener noreferrer"
              class="w-full h-full flex items-center gap-2.5"
              :class="largeTileIcons ? 'pr-2.5' : 'px-2.5 py-2'"
              @click="onLinkClick($event)"
            >
              <div
                class="flex items-center justify-center shrink-0 overflow-hidden"
                :class="[
                  largeTileIcons ? 'h-full aspect-square' : 'w-9 h-9 rounded-xl border border-slate-300/80 dark:border-slate-700/70',
                  shouldShowSmallIcon(entry) ? '' : getInitialColor(entry.label)
                ]"
              >
                <img
                  v-if="shouldShowSmallIcon(entry)"
                  :src="smallIconSrc(entry)"
                  :alt="entry.label"
                  class="w-full h-full object-cover"
                  loading="lazy"
                  @error="markIconFailed(smallIconKey(entry))"
                />
                <span
                  v-else
                  class="font-bold uppercase text-white select-none"
                  :class="largeTileIcons ? 'text-xl' : 'text-sm'"
                >
                  {{ getInitial(entry.label, entryUrl(entry)) }}
                </span>
              </div>
              <span class="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                {{ entry.label }}
              </span>
            </a>

            <!-- NORMAL : affichage actuel (icône + nom + URL, 60px de haut) -->
            <div
              v-else-if="!entry.item.tile_size || entry.item.tile_size === 'normal'"
              class="w-full h-full flex items-center gap-2.5"
              :class="largeTileIcons ? 'pr-2.5' : 'px-2.5 py-2'"
            >
              <span
                v-if="isEntryDraggable(entry, category) && !largeTileIcons"
                class="text-slate-400 dark:text-slate-500 select-none shrink-0"
                :title="entry.type === 'site' ? $t('grid.dragToReorderSite') : $t('grid.dragToMoveLink')"
              >
                <GripVertical class="w-3.5 h-3.5" />
              </span>

              <a
                :href="entryUrl(entry)"
                target="_blank"
                rel="noopener noreferrer"
                class="flex items-center gap-3 min-w-0 flex-1 pr-4"
                :class="{ 'h-full': largeTileIcons }"
                @click="onLinkClick($event)"
              >
                <div
                  class="flex items-center justify-center shrink-0 overflow-hidden"
                  :class="[
                    largeTileIcons ? 'h-full aspect-square' : 'w-9 h-9 rounded-xl border border-slate-300/80 dark:border-slate-700/70',
                    shouldShowSmallIcon(entry) ? '' : getInitialColor(entry.label)
                  ]"
                >
                  <img
                    v-if="shouldShowSmallIcon(entry)"
                    :src="smallIconSrc(entry)"
                    :alt="entry.label"
                    class="w-full h-full object-cover"
                    loading="lazy"
                    @error="markIconFailed(smallIconKey(entry))"
                  />
                  <span
                    v-else
                    class="font-bold uppercase text-white select-none"
                    :class="largeTileIcons ? 'text-xl' : 'text-sm'"
                  >
                    {{ getInitial(entry.label, entryUrl(entry)) }}
                  </span>
                </div>

                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                      {{ entry.label }}
                    </span>
                    <template v-if="store.editMode">
                      <span
                        v-if="!entry.item.url && entry.item.lan_url"
                        class="shrink-0 text-[0.5625rem] font-semibold uppercase px-1 py-[1px] rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                      >
                        LAN
                      </span>
                      <span
                        v-for="lang in (entry.item.languages || []).slice(0, 2)"
                        :key="lang"
                        class="shrink-0 text-[0.5625rem] font-semibold uppercase px-1 py-[1px] rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {{ lang }}
                      </span>
                    </template>
                  </div>
                  <div class="text-xs text-slate-500 truncate">
                    {{ extractHost(entryUrl(entry)) }}
                  </div>
                </div>
              </a>

              <span
                v-if="isEntryDraggable(entry, category) && largeTileIcons"
                class="text-slate-400 dark:text-slate-500 select-none shrink-0"
                :class="{ 'mr-4': !(entry.item.effective_min_age && store.editMode) }"
                :title="entry.type === 'site' ? $t('grid.dragToReorderSite') : $t('grid.dragToMoveLink')"
              >
                <GripVertical class="w-3.5 h-3.5" />
              </span>

              <span
                v-if="entry.item.effective_min_age && store.editMode"
                class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 mr-4"
                :title="$t('grid.minAgeTitle', { age: entry.item.effective_min_age })"
              >
                {{ entry.item.effective_min_age }}+
              </span>
            </div>

            <!-- LARGE (hauteur x2 = 128px) & EXTRA-LARGE (hauteur x4 = 264px) -->
            <div v-else class="w-full h-full flex flex-col p-3">
              <!-- Partie haute : Grande icône x2 + Infos + Description Markdown -->
              <div class="flex items-start gap-3 min-h-0" :class="entry.item.tile_size === 'xlarge' ? 'h-[104px] shrink-0' : 'flex-1'">
                <a
                  :href="entryUrl(entry)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="w-[72px] h-[72px] rounded-2xl flex items-center justify-center shrink-0 overflow-hidden border border-slate-300/80 dark:border-slate-700/70 self-center"
                  :class="shouldShowLargeIcon(entry) ? '' : getInitialColor(entry.label)"
                  @click="onLinkClick($event)"
                >
                  <img
                    v-if="shouldShowLargeIcon(entry)"
                    :src="largeIconSrc(entry)"
                    :alt="entry.label"
                    class="w-full h-full object-cover"
                    loading="lazy"
                    @error="markIconFailed(largeIconKey(entry))"
                  />
                  <span v-else class="text-2xl font-bold uppercase text-white select-none">
                    {{ getInitial(entry.label, entryUrl(entry)) }}
                  </span>
                </a>

                <div class="min-w-0 flex-1 flex flex-col h-full">
                  <div class="flex items-start justify-between gap-2 pr-5">
                    <a
                      :href="entryUrl(entry)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="min-w-0 flex-1"
                      @click="onLinkClick($event)"
                    >
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                          {{ entry.label }}
                        </span>
                        <template v-if="store.editMode">
                          <span
                            v-if="!entry.item.url && entry.item.lan_url"
                            class="text-[0.625rem] font-semibold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                          >
                            LAN
                          </span>
                          <span
                            v-if="entry.item.effective_min_age"
                            class="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                          >
                            {{ entry.item.effective_min_age }}+
                          </span>
                          <span
                            v-for="lang in (entry.item.languages || [])"
                            :key="lang"
                            class="text-[0.625rem] font-semibold uppercase px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20"
                          >
                            {{ lang }}
                          </span>
                        </template>
                      </div>
                      <div class="text-xs text-slate-500 truncate">
                        {{ extractHost(entryUrl(entry)) }}
                      </div>
                    </a>
                  </div>

                  <!-- Description Markdown -->
                  <div
                    v-if="entry.item.description"
                    class="mt-1 flex-1 min-h-0 overflow-y-auto text-xs text-slate-600 dark:text-slate-300 markdown-body pr-1"
                    v-html="renderMarkdown(entry.item.description)"
                  />
                  <div v-else class="mt-1 text-[0.6875rem] italic text-slate-400 dark:text-slate-600">
                    {{ $t('grid.noDescription') }}
                  </div>
                </div>
              </div>

              <!-- Partie basse Extra-large : Screenshot -->
              <div
                v-if="entry.item.tile_size === 'xlarge'"
                class="mt-2 flex-1 min-h-0 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950"
              >
                <a
                  v-if="entry.item.screenshot_url"
                  :href="entryUrl(entry)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block w-full h-full"
                  @click="onLinkClick($event)"
                >
                  <img
                    :src="entry.item.screenshot_url"
                    :alt="$t('grid.screenshotAlt', { title: entry.label })"
                    class="w-full h-full object-cover object-top"
                    loading="lazy"
                  />
                </a>
                <div
                  v-else
                  class="w-full h-full flex items-center justify-center text-xs text-slate-400 dark:text-slate-600"
                >
                  {{ $t('grid.noScreenshot') }}
                </div>

                <button
                  v-if="entry.item.screenshot_url"
                  type="button"
                  class="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 hover:bg-black/85 text-white text-[0.6875rem] opacity-0 group-hover:opacity-100 transition-opacity"
                  :title="$t('grid.enlargeScreenshot')"
                  @click.stop.prevent="lightboxImage = { src: entry.item.screenshot_url, title: entry.label }"
                >
                  <ZoomIn class="w-3 h-3" />
                  <span>{{ $t('grid.enlarge') }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
          </section>
          </template>
      </div>
    </div>

    <!-- Menu contextuel unifié pour les cartes -->
    <Teleport to="body">
      <div
        v-if="cardMenu.open"
        class="fixed inset-0 z-40"
        @click="closeCardMenu"
        @contextmenu.prevent="closeCardMenu"
      />
      <div
        v-if="cardMenu.open"
        class="fixed z-50 w-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 text-xs"
        :style="{ top: `${cardMenu.top}px`, left: `${cardMenu.left}px` }"
      >
        <!-- En-tête avec badge discret du type + nom de la carte -->
        <div class="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1 flex items-center gap-2.5">
          <div
            v-if="cardMenuMeta"
            class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border"
            :class="cardMenuMeta.iconBg"
            :title="cardMenuMeta.typeLabel"
          >
            <component :is="cardMenuMeta.icon" class="w-3.5 h-3.5" :class="cardMenuMeta.iconColor" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {{ cardMenuMeta?.name }}
            </div>
            <div v-if="cardMenuMeta" class="text-[0.625rem] font-medium text-slate-500 dark:text-slate-400">
              {{ cardMenuMeta.typeLabel }}
            </div>
          </div>
        </div>

        <!-- Bloc 1 : Contenu -->
        <template v-if="hasCardMenuContentSection">
          <div class="px-3 pt-1 pb-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {{ $t('grid.menu.contentSection') }}
          </div>

          <!-- Entrée spécifique aux widgets -->
          <button
            v-if="cardMenu.cardType === 'widget' && cardMenu.data"
            type="button"
            class="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="onCardMenuEditWidget"
          >
            <Pencil class="w-3.5 h-3.5 text-sky-500" />
            <span>{{ $t('grid.menu.configureWidget') }}</span>
          </button>

          <!-- Entrées spécifiques aux cartes Catégorie -->
          <template v-if="cardMenu.cardType === 'category' && cardMenu.data">
            <button
              v-if="cardMenu.data.is_shared || canEditCategory(cardMenu.data)"
              type="button"
              class="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              @click="onCardMenuSelectSites"
            >
              <ListChecks class="w-3.5 h-3.5 text-slate-400" />
              <span>{{ $t('grid.menu.selectContent') }}</span>
            </button>

            <button
              v-if="canCreateSites && canEditCurrentProfile && (cardMenu.data.is_shared || canEditCategory(cardMenu.data))"
              type="button"
              class="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              @click="onCardMenuAddLink"
            >
              <Plus class="w-3.5 h-3.5 text-sky-500" />
              <span>{{ $t('grid.menu.addLink') }}</span>
            </button>

            <button
              v-if="canEditCategory(cardMenu.data)"
              type="button"
              class="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              @click="onCardMenuRename"
            >
              <Pencil class="w-3.5 h-3.5 text-slate-400" />
              <span>{{ $t('grid.menu.editCategory') }}</span>
            </button>
          </template>

          <!-- Entrée spécifique aux cartes RSS -->
          <div v-if="cardMenu.cardType === 'rss' && cardMenu.data" class="relative">
            <button
              type="button"
              class="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              @click="toggleCardRssLimitSubMenu()"
            >
              <span class="flex items-center gap-2">
                <Rss class="w-3.5 h-3.5 text-orange-500" />
                <span>{{ $t('grid.menu.rssItemCount', { count: cardMenu.data.max_items || 15 }) }}</span>
              </span>
              <ChevronRight class="w-3.5 h-3.5 text-slate-400" />
            </button>
            <div
              v-if="cardMenu.subMenu === 'rssLimit'"
              class="mx-2 my-1 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5"
              @click.stop
            >
              <div class="grid grid-cols-5 gap-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800/90 p-0.5">
                <button
                  v-for="n in [5, 10, 15, 20, 30]"
                  :key="n"
                  type="button"
                  class="py-1 rounded text-[0.6875rem] font-semibold tabular-nums transition-colors text-center"
                  :class="
                    (cardMenu.data.max_items || 15) === n
                      ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  "
                  @click="applyRssMaxItems(cardMenu.data, n)"
                >
                  {{ n }}
                </button>
              </div>
              <div class="flex items-center gap-1.5">
                <input
                  v-model.number="customRssLimit"
                  type="number"
                  min="1"
                  max="30"
                  step="1"
                  :placeholder="$t('grid.menu.customCount')"
                  :aria-label="$t('grid.menu.customCount')"
                  class="w-full min-w-0 px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[0.6875rem] font-medium tabular-nums text-slate-800 dark:text-slate-100 focus:outline-none focus:border-orange-500"
                  @keydown.enter.prevent="applyCustomRssCardLimit()"
                />
                <button
                  type="button"
                  class="px-2 py-1 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-[0.6875rem] font-semibold shrink-0 transition-colors"
                  @click="applyCustomRssCardLimit()"
                >
                  OK
                </button>
              </div>
            </div>
          </div>

          <div class="my-1 border-t border-slate-100 dark:border-slate-800" />
        </template>

        <!-- Bloc 2 : Apparence -->
        <div class="px-3 pt-1 pb-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {{ $t('grid.menu.appearanceSection') }}
        </div>

        <!-- Sous-menu Format des tuiles pour les catégories -->
        <div v-if="cardMenu.cardType === 'category' && cardMenu.data" class="relative">
          <button
            type="button"
            class="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="cardMenu.subMenu = cardMenu.subMenu === 'tileSize' ? null : 'tileSize'"
          >
            <span class="flex items-center gap-2">
              <LayoutGrid class="w-3.5 h-3.5 text-slate-400" />
              <span>{{ $t('grid.menu.tileSize') }}</span>
            </span>
            <ChevronRight class="w-3.5 h-3.5 text-slate-400" />
          </button>
          <div
            v-if="cardMenu.subMenu === 'tileSize'"
            class="mx-2 my-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 py-1"
          >
            <button
              v-for="opt in TILE_SIZE_OPTIONS"
              :key="opt.value"
              type="button"
              class="w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 transition-colors"
              :class="
                cardMenu.data.card_tile_size === opt.value
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-200 font-semibold'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              "
              @click="applyCardTileSize(cardMenu.data, opt.value)"
            >
              <span>{{ opt.label }}</span>
              <span class="text-[0.625rem] text-slate-400 dark:text-slate-500">{{ opt.hint }}</span>
            </button>
          </div>
        </div>

        <!-- Masquer l'en-tête (Recherche, Météo, Horloge, Liens) -->
        <button
          v-if="['search_box', 'widget', 'category'].includes(cardMenu.cardType) && cardMenu.data"
          type="button"
          role="switch"
          :aria-checked="Boolean(cardMenu.data.minimal_mode)"
          class="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          @click="toggleCardMinimalMode(cardMenu.cardType, cardMenu.data)"
        >
          <span class="flex items-center gap-2">
            <Minimize2 class="w-3.5 h-3.5 text-slate-400" />
            <span>{{ $t('grid.menu.hideHeader') }}</span>
          </span>
          <span
            class="relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150"
            :class="cardMenu.data.minimal_mode ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'"
          >
            <span
              class="inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform duration-150"
              :class="cardMenu.data.minimal_mode ? 'translate-x-3.5' : 'translate-x-0.5'"
            />
          </span>
        </button>

        <!-- Largeur (1 · 2 · 3 colonnes) -->
        <div class="px-3 py-1.5 flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
          <span class="flex items-center gap-2">
            <Columns3 class="w-3.5 h-3.5 text-slate-400" />
            <span>{{ $t('grid.menu.width') }}</span>
          </span>
          <div class="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800/90 p-0.5 border border-slate-200 dark:border-slate-700/80">
            <button
              v-for="w in [1, 2, 3]"
              :key="w"
              type="button"
              class="min-w-[1.625rem] px-1.5 py-0.5 rounded-md text-[0.6875rem] font-semibold tabular-nums transition-colors"
              :class="
                (cardMenu.data?.col_span || 1) === w
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              :title="$t('grid.menu.columnsCount', { count: w })"
              @click="applyCardWidth(cardMenu.cardType, cardMenu.data, w)"
            >
              {{ w }}
            </button>
          </div>
        </div>

        <!-- Hauteur (cartes RSS : Normal · Grand · Auto) -->
        <div
          v-if="cardMenu.cardType === 'rss' && cardMenu.data"
          class="px-3 py-1.5 flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200"
        >
          <span class="flex items-center gap-2">
            <ArrowUpDown class="w-3.5 h-3.5 text-slate-400" />
            <span>{{ $t('grid.menu.height') }}</span>
          </span>
          <div class="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800/90 p-0.5 border border-slate-200 dark:border-slate-700/80">
            <button
              v-for="opt in RSS_HEIGHT_OPTIONS"
              :key="opt.value"
              type="button"
              class="px-1.5 py-0.5 rounded-md text-[0.6875rem] font-semibold transition-colors"
              :class="
                (cardMenu.data?.height_mode || 'normal') === opt.value
                  ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              "
              @click="applyRssCardHeight(cardMenu.data, opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="my-1 border-t border-slate-100 dark:border-slate-800" />

        <!-- Bloc 3 : Organisation -->
        <div class="px-3 pt-1 pb-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {{ $t('grid.menu.organizationSection') }}
        </div>

        <!-- Dupliquer -->
        <button
          type="button"
          class="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          @click="duplicateCard(cardMenu.cardType, cardMenu.data)"
        >
          <Copy class="w-3.5 h-3.5 text-slate-400" />
          <span>{{ $t('grid.menu.duplicate') }}</span>
        </button>

        <!-- Déplacer vers... -->
        <div v-if="otherTabs.length > 0" class="relative">
          <button
            type="button"
            class="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="cardMenu.subMenu = cardMenu.subMenu === 'moveTab' ? null : 'moveTab'"
          >
            <span class="flex items-center gap-2">
              <FolderInput class="w-3.5 h-3.5 text-slate-400" />
              <span>{{ $t('grid.menu.moveTo') }}</span>
            </span>
            <ChevronRight class="w-3.5 h-3.5 text-slate-400" />
          </button>
          <div
            v-if="cardMenu.subMenu === 'moveTab'"
            class="mx-2 my-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 py-1 max-h-48 overflow-y-auto"
          >
            <button
              v-for="tab in otherTabs"
              :key="tab.id"
              type="button"
              class="w-full px-3 py-1.5 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              @click="moveCardToTab(cardMenu.cardType, cardMenu.data, tab)"
            >
              <CategoryIcon :icon="tab.icon || 'Home'" icon-class="w-3.5 h-3.5 text-sky-500 shrink-0" emoji-class="text-sm leading-none shrink-0" />
              <span class="truncate">{{ tab.name }}</span>
            </button>
          </div>
        </div>

        <!-- Retirer de l’onglet (sans jamais supprimer les liens) -->
        <button
          type="button"
          class="w-full px-3 py-2 text-left flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
          @click="onCardMenuDelete"
        >
          <Trash2 class="w-3.5 h-3.5" />
          <span>{{ $t('grid.menu.removeFromTab') }}</span>
        </button>
      </div>
    </Teleport>

    <!-- Menu contextuel unifié de la tuile -->
    <Teleport to="body">
      <div
        v-if="tileMenu.open"
        class="fixed inset-0 z-40"
        @click="closeTileMenu"
        @contextmenu.prevent="closeTileMenu"
      />
      <div
        v-if="tileMenu.open"
        class="fixed z-50 w-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 text-xs"
        :style="{ top: `${tileMenu.top}px`, left: `${tileMenu.left}px` }"
      >
        <!-- Nombre d'articles et Apparence / Hauteur pour les tuiles RSS -->
        <template v-if="tileMenu.type === 'site' && tileMenu.item?.is_rss">
          <div class="relative">
            <button
              type="button"
              class="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              @click="toggleTileRssLimitSubMenu()"
            >
              <span class="flex items-center gap-2">
                <Rss class="w-3.5 h-3.5 text-orange-500" />
                <span>{{ $t('grid.menu.rssItemCount', { count: tileMenu.item?.max_items || 5 }) }}</span>
              </span>
              <ChevronRight class="w-3.5 h-3.5 text-slate-400" />
            </button>
            <div
              v-if="tileMenu.subMenu === 'rssLimit'"
              class="mx-2 my-1 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5"
              @click.stop
            >
              <div class="grid grid-cols-5 gap-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800/90 p-0.5">
                <button
                  v-for="n in [5, 10, 15, 20, 30]"
                  :key="n"
                  type="button"
                  class="py-1 rounded text-[0.6875rem] font-semibold tabular-nums transition-colors text-center"
                  :class="
                    (tileMenu.item?.max_items || 5) === n
                      ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  "
                  @click="applyRssTileMaxItems(n)"
                >
                  {{ n }}
                </button>
              </div>
              <div class="flex items-center gap-1.5">
                <input
                  v-model.number="customRssLimit"
                  type="number"
                  min="1"
                  max="30"
                  step="1"
                  :placeholder="$t('grid.menu.customCount')"
                  :aria-label="$t('grid.menu.customCount')"
                  class="w-full min-w-0 px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[0.6875rem] font-medium tabular-nums text-slate-800 dark:text-slate-100 focus:outline-none focus:border-orange-500"
                  @keydown.enter.prevent="applyCustomRssTileLimit()"
                />
                <button
                  type="button"
                  class="px-2 py-1 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-[0.6875rem] font-semibold shrink-0 transition-colors"
                  @click="applyCustomRssTileLimit()"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
          <div class="my-1 border-t border-slate-100 dark:border-slate-800" />
          <div class="px-3 pt-1 pb-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {{ $t('grid.menu.appearanceSection') }}
          </div>
          <div class="px-3 py-1.5 flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
            <span class="flex items-center gap-2">
              <ArrowUpDown class="w-3.5 h-3.5 text-slate-400" />
              <span>{{ $t('grid.menu.height') }}</span>
            </span>
            <div class="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800/90 p-0.5 border border-slate-200 dark:border-slate-700/80">
              <button
                v-for="opt in RSS_HEIGHT_OPTIONS"
                :key="opt.value"
                type="button"
                class="px-1.5 py-0.5 rounded-md text-[0.6875rem] font-semibold transition-colors"
                :class="
                  (tileMenu.item?.height_mode || 'normal') === opt.value
                    ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                "
                @click="applyRssTileHeight(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </template>

        <!-- Taille de la tuile (sauf tuiles RSS) -->
        <div v-if="!(tileMenu.type === 'site' && tileMenu.item?.is_rss)" class="relative">
          <button
            type="button"
            class="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="tileMenu.subMenu = tileMenu.subMenu === 'tileSize' ? null : 'tileSize'"
          >
            <span class="flex items-center gap-2">
              <LayoutGrid class="w-3.5 h-3.5 text-slate-400" />
              <span>{{ $t('grid.sizeMenuItemTitle') }}</span>
            </span>
            <ChevronRight class="w-3.5 h-3.5 text-slate-400" />
          </button>
          <div
            v-if="tileMenu.subMenu === 'tileSize'"
            class="mx-2 my-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 py-1"
          >
            <button
              v-for="opt in TILE_SIZE_OPTIONS"
              :key="opt.value"
              type="button"
              class="w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 transition-colors"
              :class="
                (tileMenu.item?.tile_size || 'normal') === opt.value
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-200 font-semibold'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              "
              @click="applyTileSize(opt.value)"
            >
              <span>{{ opt.label }}</span>
              <span class="text-[0.625rem] text-slate-400 dark:text-slate-500">{{ opt.hint }}</span>
            </button>
          </div>
        </div>

        <template v-if="tileMenu.type === 'site' && canManageSite(tileMenu.item)">
          <div class="my-1 border-t border-slate-100 dark:border-slate-800" />

          <button
            type="button"
            class="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="onTileMenuEdit"
          >
            <Pencil class="w-3.5 h-3.5 text-slate-400" />
            <span>{{ $t('common.edit') }}</span>
          </button>
        </template>

        <template v-if="tileMenu.type === 'site' || tileMenu.type === 'tab'">
          <div
            v-if="!(tileMenu.type === 'site' && canManageSite(tileMenu.item))"
            class="my-1 border-t border-slate-100 dark:border-slate-800"
          />

          <button
            type="button"
            class="w-full px-3 py-2 text-left flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
            @click="onTileMenuRemoveFromCard"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span>{{ $t('grid.menu.removeFromCard') }}</span>
          </button>
        </template>
      </div>
    </Teleport>

    <!-- Lightbox Screenshot -->
    <Teleport to="body">
      <div
        v-if="lightboxImage"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        @click="lightboxImage = null"
      >
        <div class="relative max-w-5xl max-h-[90vh] flex flex-col items-center gap-2" @click.stop>
          <div class="w-full flex items-center justify-between text-white text-sm px-1">
            <span class="font-medium">{{ lightboxImage.title }}</span>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs"
              @click="lightboxImage = null"
            >
              <span>{{ $t('common.close') }}</span>
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
          <img
            :src="lightboxImage.src"
            :alt="lightboxImage.title"
            class="max-w-full max-h-[82vh] rounded-xl border border-slate-700 shadow-2xl object-contain bg-slate-950"
          />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Columns3,
  Copy,
  ExternalLink,
  FolderInput,
  FolderKanban,
  FolderOpen,
  LayoutGrid,
  Link2,
  ListChecks,
  Minimize2,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Rss,
  Search,
  Trash2,
  X,
  ZoomIn,
  Clock,
  CloudSun
} from 'lucide-vue-next';
import { api } from '../api/client';
import {
  store,
  isAdmin,
  canCreateSites,
  canEditCurrentProfile,
  canEditCategory,
  resolveItemUrl,
  isItemAvailableOnCurrentNetwork,
  loadCategories,
  loadSearchBoxes,
  loadRssCards,
  loadWidgets,
  selectTab,
  showToast
} from '../stores/app';
import { renderMarkdown } from '../utils/markdown';
import ClockWidgetCard from './ClockWidgetCard.vue';
import WeatherWidgetCard from './WeatherWidgetCard.vue';
import CategoryIcon from './CategoryIcon.vue';

const emit = defineEmits(['add-card', 'add-category', 'add-search-box', 'edit-category', 'add-link', 'edit-site', 'select-sites', 'edit-widget']);

const { t } = useI18n();

const largeTileIcons = computed(() => Boolean(store.uiPreferences?.large_tile_icons));

const TILE_SIZE_OPTIONS = computed(() => [
  { value: 'mini', label: t('grid.tileSize.miniLabel'), hint: t('grid.tileSize.miniHint') },
  { value: 'small', label: t('grid.tileSize.smallLabel'), hint: t('grid.tileSize.smallHint') },
  { value: 'normal', label: t('grid.tileSize.normalLabel'), hint: t('grid.tileSize.normalHint') },
  { value: 'large', label: t('grid.tileSize.largeLabel'), hint: t('grid.tileSize.largeHint') },
  { value: 'xlarge', label: t('grid.tileSize.xlargeLabel'), hint: t('grid.tileSize.xlargeHint') }
]);

const RSS_HEIGHT_OPTIONS = computed(() => [
  { value: 'normal', label: t('grid.menu.heightNormal') },
  { value: 'large', label: t('grid.menu.heightLarge') },
  { value: 'auto', label: t('grid.menu.heightAuto') }
]);

const failedIcons = reactive({});
const lightboxImage = ref(null);

const tileMenu = reactive({
  open: false,
  top: 0,
  left: 0,
  type: null,
  item: null,
  category: null,
  itemKey: '',
  subMenu: null
});

watch(
  () => store.categories,
  () => {
    for (const key of Object.keys(failedIcons)) {
      delete failedIcons[key];
    }
  }
);

const dragState = reactive({
  type: null,
  id: null,
  sourceCategoryId: null
});

const dragOverCategoryId = ref(null);
const dragOverSiteId = ref(null);
const dragOverTabId = ref(null);

// ============================================================================
// VISIBILITÉ & AGENCEMENT MASONRY (COLONNES INDÉPENDANTES)
// ============================================================================
const visibleCategories = computed(() => store.categories.filter((c) => !c.is_hidden));

function colSpanClass(colSpan) {
  const effective = Math.min(Math.max(1, Number(colSpan) || 1), columnCount.value);
  if (effective === 3) return 'col-span-3';
  if (effective === 2) return 'col-span-2';
  return 'col-span-1';
}

function getColumnCount() {
  if (typeof window === 'undefined') return 3;
  if (window.innerWidth >= 1280) return 3;
  if (window.innerWidth >= 768) return 2;
  return 1;
}

const columnCount = ref(getColumnCount());
const boardContainerRef = ref(null);
const boardWidth = ref(0);
const cardHeights = reactive({});
const observedElements = new Map();
let resizeObserver = null;

function handleWindowResize() {
  const next = getColumnCount();
  if (next !== columnCount.value) {
    columnCount.value = next;
  }
  if (boardContainerRef.value) {
    boardWidth.value = boardContainerRef.value.clientWidth;
  }
}

function observeCard(el, cardKey) {
  const prevEl = observedElements.get(cardKey);
  if (prevEl && prevEl !== el && resizeObserver) {
    resizeObserver.unobserve(prevEl);
    observedElements.delete(cardKey);
  }
  if (el) {
    el.dataset.cardKey = String(cardKey);
    observedElements.set(cardKey, el);
    if (resizeObserver) {
      resizeObserver.observe(el);
    }
  }
}

watch(boardContainerRef, (el, prevEl) => {
  if (prevEl && resizeObserver) {
    resizeObserver.unobserve(prevEl);
  }
  if (el) {
    boardWidth.value = el.clientWidth;
    if (resizeObserver) {
      resizeObserver.observe(el);
    }
  }
});

function estimateCardHeight(category) {
  const items = categoryItems(category);
  if (items.length === 0) return 156;
  let total = 84;
  let smallRowCount = 0;
  let miniRowCount = 0;
  for (const entry of items) {
    const size = entry.item.tile_size || 'normal';
    if (size === 'mini') {
      miniRowCount += 1;
      if (miniRowCount === 1) total += 68;
      if (miniRowCount >= 5) miniRowCount = 0;
    } else if (size === 'small') {
      smallRowCount += 1;
      if (smallRowCount === 1) total += 68;
      if (smallRowCount >= 2) smallRowCount = 0;
    } else if (size === 'large') {
      miniRowCount = 0;
      smallRowCount = 0;
      total += 136;
    } else if (size === 'xlarge') {
      miniRowCount = 0;
      smallRowCount = 0;
      total += 272;
    } else {
      miniRowCount = 0;
      smallRowCount = 0;
      total += 68;
    }
  }
  return total;
}

const boardItems = computed(() => {
  const items = [];
  let idx = 0;
  for (const sb of store.searchBoxes) {
    items.push({ kind: 'searchBox', cardType: 'search_box', key: `sb-${sb.id}`, data: sb, defaultOrder: idx++ });
  }
  for (const rss of store.rssCards) {
    items.push({ kind: 'rssCard', cardType: 'rss', key: `rss-${rss.id}`, data: rss, defaultOrder: idx++ });
  }
  for (const widget of store.widgets) {
    items.push({ kind: 'widget', cardType: 'widget', key: `widget-${widget.id}`, data: widget, defaultOrder: idx++ });
  }
  for (const cat of visibleCategories.value) {
    items.push({ kind: 'category', cardType: 'category', key: `cat-${cat.id}`, data: cat, defaultOrder: idx++ });
  }
  items.sort((a, b) => {
    const posA = a.data.card_position !== null && a.data.card_position !== undefined ? Number(a.data.card_position) : 100000 + a.defaultOrder;
    const posB = b.data.card_position !== null && b.data.card_position !== undefined ? Number(b.data.card_position) : 100000 + b.defaultOrder;
    return posA - posB || a.defaultOrder - b.defaultOrder;
  });
  return items;
});

const editingOrderKey = ref(null);
const editingOrderValue = ref('');
const orderInputRef = ref(null);

function startEditOrder(boardItem, boardIdx) {
  editingOrderKey.value = boardItem.key;
  editingOrderValue.value = String(boardIdx + 1);
  nextTick(() => {
    orderInputRef.value?.focus?.();
    orderInputRef.value?.select?.();
  });
}

function cancelEditOrder() {
  editingOrderKey.value = null;
}

async function commitEditOrder(boardIdx) {
  if (editingOrderKey.value === null) return;
  const parsed = Number.parseInt(editingOrderValue.value, 10);
  editingOrderKey.value = null;
  if (!Number.isFinite(parsed)) return;
  const clamped = Math.min(boardItems.value.length, Math.max(1, parsed));
  const targetIdx = clamped - 1;
  if (targetIdx !== boardIdx) {
    await moveCardTo(boardIdx, targetIdx);
  }
}

async function moveCard(index, delta) {
  return moveCardTo(index, index + delta);
}

async function moveCardTo(index, targetIndex) {
  const list = [...boardItems.value];
  if (targetIndex < 0 || targetIndex >= list.length || index === targetIndex) return;

  const [moved] = list.splice(index, 1);
  list.splice(targetIndex, 0, moved);

  const prevPositions = list.map((item) => item.data.card_position);
  list.forEach((item, pos) => {
    item.data.card_position = pos;
  });

  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
  try {
    await api.reorderCards({
      user_id: targetUserId,
      tab_id: store.activeTabId,
      items: list.map((item, pos) => ({
        card_type: item.cardType,
        card_id: item.data.id,
        position: pos
      }))
    });
  } catch (err) {
    list.forEach((item, i) => {
      item.data.card_position = prevPositions[i];
    });
    showToast(err.message || t('grid.errors.reorderCards'), 'error');
  }
}

function estimateBoardItemHeight(boardItem) {
  if (boardItem.kind === 'searchBox') return 130;
  if (boardItem.kind === 'rssCard') {
    const mode = boardItem.data?.height_mode || 'normal';
    if (mode === 'large') return 460;
    if (mode === 'auto') return 500;
    return 320;
  }
  if (boardItem.kind === 'widget') {
    return boardItem.data?.widget_type === 'weather' ? 240 : 200;
  }
  return estimateCardHeight(boardItem.data);
}

const boardLayout = computed(() => {
  const count = columnCount.value;
  const gap = 24;
  const totalWidth = boardWidth.value || 1200;
  const colWidth = Math.max(200, (totalWidth - gap * (count - 1)) / count);
  const colHeights = new Array(count).fill(0);
  const positions = {};

  for (const boardItem of boardItems.value) {
    const span = Math.min(Math.max(1, Number(boardItem.data?.col_span) || 1), count);
    let bestCol = 0;
    let bestTop = Infinity;

    for (let c = 0; c <= count - span; c += 1) {
      let windowMax = 0;
      for (let k = c; k < c + span; k += 1) {
        if (colHeights[k] > windowMax) windowMax = colHeights[k];
      }
      if (windowMax < bestTop) {
        bestTop = windowMax;
        bestCol = c;
      }
    }

    const left = bestCol * (colWidth + gap);
    const width = span * colWidth + (span - 1) * gap;
    const h = cardHeights[boardItem.key] || estimateBoardItemHeight(boardItem);

    positions[boardItem.key] = {
      top: `${bestTop}px`,
      left: `${left}px`,
      width: `${width}px`
    };

    const nextBottom = bestTop + h + gap;
    for (let k = bestCol; k < bestCol + span; k += 1) {
      colHeights[k] = nextBottom;
    }
  }

  const maxH = Math.max(0, ...colHeights);
  return {
    positions,
    colWidth,
    totalHeight: maxH > gap ? maxH - gap : maxH
  };
});

function cardPositionStyle(key) {
  return boardLayout.value.positions[key] || { top: '0px', left: '0px', width: '100%' };
}

const searchQueries = reactive({});

function submitSearchBox(sb) {
  const query = String(searchQueries[sb.id] || '').trim();
  if (!query) return;
  const targetUrl = String(sb.url_template || '').replace(/%s/g, encodeURIComponent(query));
  if (targetUrl) {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  }
}

async function removeSearchBox(sb) {
  try {
    await api.deleteSearchBox(sb.id);
    await loadSearchBoxes();
    showToast(t('grid.toast.searchBoxRemoved', { name: sb.name }), 'success');
  } catch (err) {
    showToast(err.message || t('grid.errors.removeSearchBox'), 'error');
  }
}

const rssFeedStates = reactive({});
const rssSiteStates = reactive({});

// Suivi local des articles RSS déjà cliqués (par profil) pour les rendre visuellement distincts
const VISITED_RSS_MAX = 1000;
const visitedRssUrls = ref(new Set());

function visitedRssStorageKey() {
  const profileId = store.activeProfileId || store.user?.id || 'default';
  return `starbunch_visited_rss_links_${profileId}`;
}

function loadVisitedRssUrls() {
  try {
    const raw = localStorage.getItem(visitedRssStorageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    visitedRssUrls.value = new Set(Array.isArray(parsed) ? parsed.filter((u) => typeof u === 'string' && u) : []);
  } catch {
    visitedRssUrls.value = new Set();
  }
}

function isRssArticleVisited(url) {
  return Boolean(url && visitedRssUrls.value.has(url));
}

function markRssArticleVisited(url) {
  if (!url) return;
  const next = new Set(visitedRssUrls.value);
  if (next.has(url)) {
    next.delete(url);
  }
  next.add(url);
  if (next.size > VISITED_RSS_MAX) {
    const trimmed = Array.from(next).slice(-VISITED_RSS_MAX);
    visitedRssUrls.value = new Set(trimmed);
  } else {
    visitedRssUrls.value = next;
  }
  try {
    localStorage.setItem(visitedRssStorageKey(), JSON.stringify(Array.from(visitedRssUrls.value)));
  } catch {
    // Ignorer les erreurs de quota localStorage
  }
}

function onRssArticleClick(event, article) {
  if (store.editMode) {
    event.preventDefault();
    return;
  }
  markRssArticleVisited(article?.link);
}

function onRssArticleAuxClick(event, article) {
  if (store.editMode || event.button !== 1) return;
  markRssArticleVisited(article?.link);
}

watch(
  () => store.activeProfileId || store.user?.id,
  () => {
    loadVisitedRssUrls();
  },
  { immediate: true }
);

function rssCardListClass(rssCard) {
  const mode = rssCard?.height_mode || 'normal';
  if (mode === 'auto') return '';
  if (mode === 'large') return 'max-h-[27rem] overflow-y-auto pr-1';
  return 'max-h-72 overflow-y-auto pr-1';
}

function rssTileListClass(site) {
  const mode = site?.height_mode || 'normal';
  if (mode === 'auto') return '';
  if (mode === 'large') return 'max-h-[21rem] overflow-y-auto pr-1';
  return 'max-h-56 overflow-y-auto pr-1';
}

async function fetchRssCardItems(rssCard, forceRefresh = false) {
  if (!rssCard?.id) return;
  if (!rssFeedStates[rssCard.id]) {
    rssFeedStates[rssCard.id] = { loading: false, error: '', items: [] };
  }
  const state = rssFeedStates[rssCard.id];
  state.loading = true;
  state.error = '';
  try {
    const data = await api.getRssCardItems(rssCard.id, { refresh: forceRefresh });
    state.items = data.items || [];
  } catch (err) {
    state.error = err.message || t('grid.errors.loadRss');
  } finally {
    state.loading = false;
  }
}

async function fetchRssSiteItems(site, forceRefresh = false) {
  if (!site?.id) return;
  if (!rssSiteStates[site.id]) {
    rssSiteStates[site.id] = { loading: false, error: '', items: [] };
  }
  const state = rssSiteStates[site.id];
  state.loading = true;
  state.error = '';
  try {
    const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
    const data = await api.getRssSiteItems(site.id, {
      userId: targetUserId,
      refresh: forceRefresh,
      maxItems: Number(site.max_items) || 5
    });
    state.items = data.items || [];
  } catch (err) {
    state.error = err.message || t('grid.errors.loadRss');
  } finally {
    state.loading = false;
    scheduleBoardMeasure();
  }
}

async function removeWidget(widget) {
  try {
    await api.deleteWidget(widget.id);
    await loadWidgets();
    showToast(t('grid.toast.widgetRemoved'), 'success');
  } catch (err) {
    showToast(err.message || t('grid.errors.removeWidget'), 'error');
  }
}

async function removeRssCard(rssCard) {
  try {
    await api.deleteRssCard(rssCard.id);
    delete rssFeedStates[rssCard.id];
    await loadRssCards();
    showToast(t('grid.toast.rssCardRemoved', { name: rssCard.name }), 'success');
  } catch (err) {
    showToast(err.message || t('grid.errors.removeRssCard'), 'error');
  }
}

watch(
  () => store.rssCards,
  (cards) => {
    for (const card of cards || []) {
      if (!rssFeedStates[card.id]) {
        fetchRssCardItems(card, false);
      }
    }
  },
  { immediate: true }
);

watch(
  () => store.categories,
  (categories) => {
    for (const cat of categories || []) {
      for (const site of cat.sites || []) {
        if (site.is_rss && !rssSiteStates[site.id]) {
          fetchRssSiteItems(site, false);
        }
      }
    }
  },
  { immediate: true, deep: true }
);

onMounted(() => {
  window.addEventListener('resize', handleWindowResize);
  if (boardContainerRef.value) {
    boardWidth.value = boardContainerRef.value.clientWidth;
  }
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      if (dragState.type) return;
      for (const entry of entries) {
        if (entry.target === boardContainerRef.value) {
          const nextW = Math.round(entry.contentRect.width);
          if (nextW > 0 && nextW !== boardWidth.value) {
            boardWidth.value = nextW;
          }
          continue;
        }
        const key = entry.target.dataset.cardKey;
        if (!key) continue;
        const height = Math.round(entry.target.offsetHeight || entry.contentRect.height);
        if (height > 0 && Math.abs((cardHeights[key] || 0) - height) > 2) {
          cardHeights[key] = height;
        }
      }
    });
    if (boardContainerRef.value) {
      resizeObserver.observe(boardContainerRef.value);
    }
    for (const el of observedElements.values()) {
      resizeObserver.observe(el);
    }
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleWindowResize);
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
});

const cardMenu = reactive({
  open: false,
  top: 0,
  left: 0,
  cardType: null,
  data: null,
  subMenu: null
});

const cardMenuMeta = computed(() => {
  const { cardType, data } = cardMenu;
  if (!cardType || !data) return null;
  if (cardType === 'category') {
    const isShared = Boolean(data.is_shared);
    return {
      icon: isShared ? FolderKanban : Link2,
      iconBg: isShared ? 'bg-indigo-500/15 border-indigo-500/30' : 'bg-emerald-500/15 border-emerald-500/30',
      iconColor: isShared ? 'text-indigo-600 dark:text-indigo-400' : 'text-emerald-600 dark:text-emerald-400',
      typeLabel: isShared ? t('grid.cardType.category') : t('grid.cardType.links'),
      name: data.name || t('grid.untitled')
    };
  }
  if (cardType === 'search_box') {
    return {
      icon: Search,
      iconBg: 'bg-sky-500/15 border-sky-500/30',
      iconColor: 'text-sky-600 dark:text-sky-400',
      typeLabel: t('grid.cardType.searchBox'),
      name: data.name || t('grid.cardType.searchDefaultName')
    };
  }
  if (cardType === 'rss') {
    return {
      icon: Rss,
      iconBg: 'bg-orange-500/15 border-orange-500/30',
      iconColor: 'text-orange-600 dark:text-orange-400',
      typeLabel: t('grid.cardType.rss'),
      name: data.name || t('grid.cardType.rss')
    };
  }
  if (cardType === 'widget') {
    const isClock = data.widget_type === 'clock';
    return {
      icon: isClock ? Clock : CloudSun,
      iconBg: isClock ? 'bg-violet-500/15 border-violet-500/30' : 'bg-amber-500/15 border-amber-500/30',
      iconColor: isClock ? 'text-violet-600 dark:text-violet-400' : 'text-amber-600 dark:text-amber-400',
      typeLabel: isClock ? t('grid.cardType.widgetClock') : t('grid.cardType.widgetWeather'),
      name: data.title || (isClock ? t('grid.widgetClockDefault') : data.config?.city || t('grid.widgetWeatherDefault'))
    };
  }
  return null;
});

const hasCardMenuContentSection = computed(() => {
  const { cardType, data } = cardMenu;
  if (!cardType || !data) return false;
  if (cardType === 'widget' || cardType === 'rss') return true;
  if (cardType === 'category') {
    return Boolean(data.is_shared || canEditCategory(data));
  }
  return false;
});

function openCardMenu(event, cardType, data) {
  const rect = event.currentTarget.getBoundingClientRect();
  const menuWidth = 256;
  const menuHeight = 360;
  cardMenu.left = Math.min(Math.max(8, rect.right - menuWidth), window.innerWidth - menuWidth - 8);
  cardMenu.top =
    rect.bottom + 6 + menuHeight > window.innerHeight
      ? Math.max(8, rect.top - menuHeight - 6)
      : rect.bottom + 6;
  cardMenu.cardType = cardType;
  cardMenu.data = data;
  cardMenu.subMenu = null;
  cardMenu.open = true;
}

function closeCardMenu() {
  cardMenu.open = false;
  cardMenu.subMenu = null;
}

function onCardMenuSelectSites() {
  const cat = cardMenu.data;
  closeCardMenu();
  if (cat) emit('select-sites', cat);
}

function onCardMenuAddLink() {
  const cat = cardMenu.data;
  closeCardMenu();
  if (cat) emit('add-link', cat);
}

function onCardMenuRename() {
  const cat = cardMenu.data;
  closeCardMenu();
  if (cat) emit('edit-category', cat);
}

function onCardMenuEditWidget() {
  const widget = cardMenu.data;
  closeCardMenu();
  if (widget) emit('edit-widget', widget);
}

async function applyCardTileSize(category, nextSize) {
  closeCardMenu();
  if (!category) return;
  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
  const prevCardSize = category.card_tile_size;
  const prevSites = (category.sites || []).map((s) => s.tile_size);
  const prevTabs = (category.tabs || []).map((t) => t.tile_size);

  category.card_tile_size = nextSize;
  for (const s of category.sites || []) s.tile_size = nextSize;
  for (const t of category.tabs || []) t.tile_size = nextSize;

  try {
    await Promise.all([
      api.setCardPreferences({
        card_type: 'category',
        card_id: category.id,
        tile_size: nextSize,
        user_id: targetUserId,
        tab_id: store.activeTabId
      }),
      api.setCategoryTileSize({
        category_id: category.id,
        tile_size: nextSize,
        user_id: targetUserId
      })
    ]);
  } catch (err) {
    category.card_tile_size = prevCardSize;
    (category.sites || []).forEach((s, i) => { s.tile_size = prevSites[i]; });
    (category.tabs || []).forEach((t, i) => { t.tile_size = prevTabs[i]; });
    showToast(err.message || t('grid.errors.updateSize'), 'error');
  }
}

async function toggleCardMinimalMode(cardType, data) {
  closeCardMenu();
  if (!data) return;
  const prev = Boolean(data.minimal_mode);
  const next = !prev;
  data.minimal_mode = next;
  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
  try {
    await api.setCardPreferences({
      card_type: cardType,
      card_id: data.id,
      minimal_mode: next,
      user_id: targetUserId,
      tab_id: store.activeTabId
    });
    if (typeof scheduleBoardMeasure === 'function') {
      scheduleBoardMeasure();
    }
  } catch (err) {
    data.minimal_mode = prev;
    showToast(err.message || t('grid.errors.updateMinimalMode'), 'error');
  }
}

async function applyCardWidth(cardType, data, colSpan) {
  closeCardMenu();
  if (!data) return;
  const prev = data.col_span;
  data.col_span = colSpan;
  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
  try {
    await api.setCardPreferences({
      card_type: cardType,
      card_id: data.id,
      col_span: colSpan,
      user_id: targetUserId,
      tab_id: store.activeTabId
    });
  } catch (err) {
    data.col_span = prev;
    showToast(err.message || t('grid.errors.updateWidth'), 'error');
  }
}

async function applyRssCardHeight(rssCard, heightMode) {
  closeCardMenu();
  if (!rssCard) return;
  const prev = rssCard.height_mode || 'normal';
  rssCard.height_mode = heightMode;
  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
  try {
    await api.setCardPreferences({
      card_type: 'rss',
      card_id: rssCard.id,
      height_mode: heightMode,
      user_id: targetUserId,
      tab_id: store.activeTabId
    });
    if (typeof scheduleBoardMeasure === 'function') {
      scheduleBoardMeasure();
    }
  } catch (err) {
    rssCard.height_mode = prev;
    showToast(err.message || t('grid.errors.updateHeight'), 'error');
  }
}

const customRssLimit = ref(15);

function normalizeCustomRssLimit(raw) {
  const num = Math.round(Number(raw));
  if (!Number.isFinite(num)) return null;
  return Math.min(30, Math.max(1, num));
}

function toggleCardRssLimitSubMenu() {
  if (cardMenu.subMenu === 'rssLimit') {
    cardMenu.subMenu = null;
    return;
  }
  customRssLimit.value = Number(cardMenu.data?.max_items) || 15;
  cardMenu.subMenu = 'rssLimit';
}

function toggleTileRssLimitSubMenu() {
  if (tileMenu.subMenu === 'rssLimit') {
    tileMenu.subMenu = null;
    return;
  }
  customRssLimit.value = Number(tileMenu.item?.max_items) || 5;
  tileMenu.subMenu = 'rssLimit';
}

function applyCustomRssCardLimit() {
  const value = normalizeCustomRssLimit(customRssLimit.value);
  if (!value || !cardMenu.data) return;
  applyRssMaxItems(cardMenu.data, value);
}

function applyCustomRssTileLimit() {
  const value = normalizeCustomRssLimit(customRssLimit.value);
  if (!value) return;
  applyRssTileMaxItems(value);
}

async function applyRssMaxItems(rssCard, maxItems) {
  closeCardMenu();
  if (!rssCard) return;
  const prev = rssCard.max_items;
  rssCard.max_items = maxItems;
  try {
    await api.updateRssCard(rssCard.id, { max_items: maxItems });
    await fetchRssCardItems(rssCard, false);
  } catch (err) {
    rssCard.max_items = prev;
    showToast(err.message || t('grid.errors.updateRssMaxItems'), 'error');
  }
}

async function detachCategoryCard(category) {
  if (!category) return;
  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
  try {
    await api.removeSharedCategoryFromPage(category.id, targetUserId, store.activeTabId);
    await loadCategories();
    showToast(t('grid.toast.cardRemoved', { name: category.name }), 'success');
  } catch (err) {
    showToast(err.message || t('grid.errors.removeCard'), 'error');
  }
}

const otherTabs = computed(() => (store.tabs || []).filter((t) => t.id !== store.activeTabId));

async function reloadCardsByType(cardType) {
  if (cardType === 'category') await loadCategories();
  else if (cardType === 'search_box') await loadSearchBoxes();
  else if (cardType === 'rss') await loadRssCards();
  else if (cardType === 'widget') await loadWidgets();
}

async function duplicateCard(cardType, data) {
  closeCardMenu();
  if (!data) return;
  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
  try {
    await api.duplicateCard({
      card_type: cardType,
      card_id: data.id,
      tab_id: store.activeTabId,
      user_id: targetUserId
    });
    await reloadCardsByType(cardType);
    showToast(t('grid.toast.cardDuplicated'), 'success');
  } catch (err) {
    showToast(err.message || t('grid.errors.duplicateCard'), 'error');
  }
}

async function moveCardToTab(cardType, data, targetTab) {
  closeCardMenu();
  if (!data || !targetTab?.id) return;
  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
  try {
    await api.moveCardToTab({
      card_type: cardType,
      card_id: data.id,
      source_tab_id: store.activeTabId,
      target_tab_id: targetTab.id,
      user_id: targetUserId
    });
    await reloadCardsByType(cardType);
    showToast(t('grid.toast.cardMoved', { tab: targetTab.name }), 'success');
  } catch (err) {
    showToast(err.message || t('grid.errors.moveCard'), 'error');
  }
}

function onCardMenuDelete() {
  const { cardType, data } = cardMenu;
  closeCardMenu();
  if (!data) return;
  if (cardType === 'category') {
    detachCategoryCard(data);
  } else if (cardType === 'rss') {
    removeRssCard(data);
  } else if (cardType === 'search_box') {
    removeSearchBox(data);
  } else if (cardType === 'widget') {
    removeWidget(data);
  }
}

function isEntryDraggable(entry, category) {
  if (!store.editMode) return false;
  if (entry.type === 'site' || entry.type === 'tab') return canEditCurrentProfile.value;
  return false;
}

function entryUrl(entry) {
  return resolveItemUrl(entry?.item) || entry?.item?.lan_url || entry?.item?.url || '';
}

function categoryItems(category) {
  const siteEntries = (category.sites || [])
    .filter((site) => store.editMode || isItemAvailableOnCurrentNetwork(site))
    .map((site) => ({
      type: 'site',
      item: site,
      label: site.name
    }));
  const tabEntries = (category.tabs || []).map((tab) => ({
    type: 'tab',
    item: tab,
    label: tab.name
  }));
  return [...siteEntries, ...tabEntries];
}

function effectiveCardSpan(category) {
  return Math.min(Math.max(1, Number(category?.col_span) || 1), columnCount.value);
}

function tileSizeClass(size, category, entry = null) {
  if (entry?.type === 'site' && entry?.item?.is_rss) {
    return 'w-full';
  }
  const isWide = effectiveCardSpan(category) > 1;
  switch (size) {
    case 'mini':
      return 'w-[60px] h-[60px] shrink-0';
    case 'small':
      return isWide ? 'h-[60px] shrink-0' : 'w-[calc(50%-0.25rem)] h-[60px] shrink-0';
    case 'large':
      return isWide ? 'h-[128px] shrink-0' : 'w-full h-[128px]';
    case 'xlarge':
      return isWide ? 'h-[264px] shrink-0' : 'w-full h-[264px]';
    default:
      return isWide ? 'h-[60px] shrink-0' : 'w-full h-[60px]';
  }
}

function tileSizeStyle(size, category, entry = null) {
  if (entry?.type === 'site' && entry?.item?.is_rss) return {};
  if (effectiveCardSpan(category) <= 1 || size === 'mini') return {};
  const singleColInnerWidth = Math.max(160, (boardLayout.value.colWidth || 360) - 26);
  if (size === 'small') {
    return { width: `${Math.floor((singleColInnerWidth - 8) / 2)}px` };
  }
  return { width: `${Math.floor(singleColInnerWidth)}px` };
}

function tileTooltip(entry) {
  if (entry.type === 'tab') {
    return t('grid.goToTab', { name: entry.label });
  }
  const langs = (entry.item.languages || []).map((l) => l.toUpperCase()).join(', ');
  const host = extractHost(entryUrl(entry));
  return langs ? `${entry.label} (${host}) [${langs}]` : `${entry.label} (${host})`;
}

function smallIconSrc(entry) {
  return entry.item.small_icon_url || entry.item.favicon_url || '';
}

function smallIconKey(entry) {
  return `small-${entry.type}-${entry.item.id}`;
}

function shouldShowSmallIcon(entry) {
  return Boolean(smallIconSrc(entry)) && !failedIcons[smallIconKey(entry)];
}

function largeIconSrc(entry) {
  return entry.item.large_icon_url || entry.item.favicon_url || '';
}

function largeIconKey(entry) {
  return `large-${entry.type}-${entry.item.id}`;
}

function shouldShowLargeIcon(entry) {
  return Boolean(largeIconSrc(entry)) && !failedIcons[largeIconKey(entry)];
}

function markIconFailed(key) {
  failedIcons[key] = true;
}

function canManageSite(site) {
  if (!site) return false;
  if (isAdmin.value) return true;
  if (store.user?.parental_control || store.user?.is_locked) return false;
  return !site.is_shared && Number(site.owner_user_id) === Number(store.user?.id);
}

function openTileMenu(event, target) {
  const rect = event.currentTarget.getBoundingClientRect();
  const menuWidth = 224;
  const menuHeight = 200;
  const left = Math.min(Math.max(8, rect.right - menuWidth), window.innerWidth - menuWidth - 8);
  const top =
    rect.bottom + 6 + menuHeight > window.innerHeight
      ? Math.max(8, rect.top - menuHeight - 6)
      : rect.bottom + 6;

  tileMenu.top = top;
  tileMenu.left = left;
  tileMenu.type = target.type;
  tileMenu.item = target.item;
  tileMenu.category = target.category;
  tileMenu.itemKey = `${target.type}-${target.category.id}-${target.item.id}`;
  tileMenu.subMenu = null;
  tileMenu.open = true;
}

function closeTileMenu() {
  tileMenu.open = false;
  tileMenu.subMenu = null;
}

function onTileMenuEdit() {
  const item = tileMenu.item;
  closeTileMenu();
  if (item) emit('edit-site', item);
}

function onTileMenuRemoveFromCard() {
  const type = tileMenu.type;
  const item = tileMenu.item;
  const category = tileMenu.category;
  closeTileMenu();
  if (item && category) removeItemFromCard(type, item, category);
}

async function applyRssTileMaxItems(maxItems) {
  const category = tileMenu.category;
  const item = tileMenu.item;
  closeTileMenu();

  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;

  if (item && category) {
    const prevMaxItems = item.max_items;
    item.max_items = maxItems;
    try {
      await api.setTileSize({
        item_type: 'site',
        item_id: item.id,
        category_id: category.id,
        max_items: maxItems,
        user_id: targetUserId
      });
      await fetchRssSiteItems(item, false);
    } catch (err) {
      item.max_items = prevMaxItems;
      showToast(err.message || t('grid.errors.updateRssMaxItems'), 'error');
    }
  }
}

async function applyRssTileHeight(heightMode) {
  const category = tileMenu.category;
  const item = tileMenu.item;
  closeTileMenu();

  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;

  if (item && category) {
    const prevHeight = item.height_mode || 'normal';
    item.height_mode = heightMode;
    try {
      await api.setTileSize({
        item_type: 'site',
        item_id: item.id,
        category_id: category.id,
        height_mode: heightMode,
        user_id: targetUserId
      });
      if (typeof scheduleBoardMeasure === 'function') {
        scheduleBoardMeasure();
      }
    } catch (err) {
      item.height_mode = prevHeight;
      showToast(err.message || t('grid.errors.updateHeight'), 'error');
    }
  }
}

async function applyTileSize(nextSize) {
  const category = tileMenu.category;
  const item = tileMenu.item;
  const type = tileMenu.type;
  closeTileMenu();

  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;

  if (item && category) {
    const prevSize = item.tile_size;
    item.tile_size = nextSize;
    try {
      await api.setTileSize({
        item_type: type,
        item_id: item.id,
        category_id: category.id,
        tile_size: nextSize,
        user_id: targetUserId
      });
    } catch (err) {
      item.tile_size = prevSize;
      showToast(err.message || t('grid.errors.updateTileSize'), 'error');
    }
  }
}

function categoryStyle(category) {
  if (!category.color) return {};
  if (dragOverCategoryId.value === category.id) return {};
  return {
    borderColor: category.color,
    boxShadow: `0 0 0 1px ${category.color}55, 0 10px 15px -3px rgba(0, 0, 0, 0.12)`
  };
}

function getInitial(title, url) {
  const cleanTitle = (title || '').trim();
  if (cleanTitle) return cleanTitle[0].toUpperCase();
  const host = extractHost(url);
  return host ? host[0].toUpperCase() : '?';
}

const INITIAL_PALETTE = [
  'bg-sky-600/90',
  'bg-indigo-600/90',
  'bg-violet-600/90',
  'bg-emerald-600/90',
  'bg-teal-600/90',
  'bg-amber-600/90',
  'bg-rose-600/90',
  'bg-cyan-600/90'
];

function getInitialColor(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return INITIAL_PALETTE[Math.abs(hash) % INITIAL_PALETTE.length];
}

function extractHost(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.host.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

function onLinkClick(event) {
  if (store.editMode) {
    event.preventDefault();
  }
}

function onTabTileClick(tab) {
  if (store.editMode || !tab?.id) return;
  selectTab(tab.id);
}

async function confirmDeleteCategory(category) {
  const ok = window.confirm(
    t('grid.confirmDeleteCategory', {
      name: category.name,
      count: (category.sites || []).length + (category.tabs || []).length
    })
  );
  if (!ok) return;

  try {
    await api.deleteCategory(category.id);
    await loadCategories();
    showToast(t('grid.toast.categoryDeleted'), 'success');
  } catch (err) {
    showToast(err.message || t('grid.errors.delete'), 'error');
  }
}

async function removeItemFromCard(type, item, category) {
  const nextSiteIds = (category.sites || [])
    .filter((s) => !(type === 'site' && s.id === item.id))
    .map((s) => s.id);
  const nextTabIds = (category.tabs || [])
    .filter((t) => !(type === 'tab' && t.id === item.id))
    .map((t) => t.id);

  try {
    await api.saveSiteSelection({
      user_id: store.activeProfileId,
      category_id: category.id,
      site_ids: nextSiteIds,
      tab_ids: nextTabIds
    });
    await loadCategories();
    showToast(t('grid.toast.removedFromCard', { name: item.name }), 'success');
  } catch (err) {
    showToast(err.message || t('grid.errors.delete'), 'error');
  }
}

// ============================================================================
// DRAG & DROP : CATÉGORIES
// ============================================================================
function onCategoryDragStart(event, category) {
  if (!store.editMode || !canEditCategory(category)) {
    event.preventDefault();
    return;
  }
  dragState.type = 'category';
  dragState.id = category.id;
  dragState.sourceCategoryId = category.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', `category:${category.id}`);
}

function onCategoryDragOver(event, targetCategory) {
  if (!store.editMode) return;
  if (dragState.type === 'category' && dragState.id !== targetCategory.id && canEditCategory(targetCategory)) {
    dragOverCategoryId.value = targetCategory.id;
  } else if (
    (dragState.type === 'site' || dragState.type === 'tab') &&
    dragState.sourceCategoryId === targetCategory.id &&
    canEditCurrentProfile.value
  ) {
    dragOverCategoryId.value = targetCategory.id;
  }
}

function onCategoryDragLeave(event, targetCategory) {
  if (dragOverCategoryId.value === targetCategory.id && !event.currentTarget.contains(event.relatedTarget)) {
    dragOverCategoryId.value = null;
  }
}

async function onCategoryDrop(event, targetCategory) {
  if (!store.editMode) {
    resetDragState();
    return;
  }

  if (dragState.type === 'category' && dragState.id !== targetCategory.id && canEditCategory(targetCategory)) {
    const list = [...store.categories];
    const fromIdx = list.findIndex((c) => c.id === dragState.id);
    const toIdx = list.findIndex((c) => c.id === targetCategory.id);

    if (fromIdx !== -1 && toIdx !== -1) {
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      store.categories = list;

      const editableOrderedIds = list.filter((c) => canEditCategory(c)).map((c) => c.id);
      resetDragState();
      try {
        await api.reorderCategories(editableOrderedIds);
      } catch (err) {
        showToast(err.message || t('grid.errors.reorderCategories'), 'error');
        await loadCategories();
      }
      return;
    }
  }

  if (
    dragState.type === 'site' &&
    dragState.sourceCategoryId === targetCategory.id &&
    canEditCurrentProfile.value
  ) {
    await moveSiteInCategory(dragState.id, targetCategory.id, null);
    return;
  }

  if (
    dragState.type === 'tab' &&
    dragState.sourceCategoryId === targetCategory.id &&
    canEditCurrentProfile.value
  ) {
    await moveTabInCategory(dragState.id, targetCategory.id, null);
    return;
  }

  resetDragState();
}

// ============================================================================
// DRAG & DROP : LIENS & SITES
// ============================================================================
function onEntryDragStart(event, entry, category) {
  if (!isEntryDraggable(entry, category)) {
    event.preventDefault();
    return;
  }
  dragState.type = entry.type;
  dragState.id = entry.item.id;
  dragState.sourceCategoryId = category.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', `${entry.type}:${entry.item.id}`);
}

function onEntryDragOver(event, targetEntry, targetCategory) {
  if (!store.editMode) return;
  if (
    dragState.type === 'site' &&
    targetEntry.type === 'site' &&
    dragState.sourceCategoryId === targetCategory.id &&
    canEditCurrentProfile.value
  ) {
    if (dragState.id !== targetEntry.item.id) {
      dragOverSiteId.value = targetEntry.item.id;
      dragOverCategoryId.value = targetCategory.id;
    }
  } else if (
    dragState.type === 'tab' &&
    targetEntry.type === 'tab' &&
    dragState.sourceCategoryId === targetCategory.id &&
    canEditCurrentProfile.value
  ) {
    if (dragState.id !== targetEntry.item.id) {
      dragOverTabId.value = targetEntry.item.id;
      dragOverCategoryId.value = targetCategory.id;
    }
  }
}

function onEntryDragLeave(targetEntry) {
  if (targetEntry.type === 'site' && dragOverSiteId.value === targetEntry.item.id) {
    dragOverSiteId.value = null;
  } else if (targetEntry.type === 'tab' && dragOverTabId.value === targetEntry.item.id) {
    dragOverTabId.value = null;
  }
}

async function onEntryDrop(event, targetEntry, targetCategory) {
  if (!store.editMode) {
    resetDragState();
    return;
  }

  if (
    dragState.type === 'site' &&
    targetEntry.type === 'site' &&
    dragState.sourceCategoryId === targetCategory.id &&
    canEditCurrentProfile.value
  ) {
    if (dragState.id === targetEntry.item.id) {
      resetDragState();
      return;
    }
    await moveSiteInCategory(dragState.id, targetCategory.id, targetEntry.item.id);
    return;
  }

  if (
    dragState.type === 'tab' &&
    targetEntry.type === 'tab' &&
    dragState.sourceCategoryId === targetCategory.id &&
    canEditCurrentProfile.value
  ) {
    if (dragState.id === targetEntry.item.id) {
      resetDragState();
      return;
    }
    await moveTabInCategory(dragState.id, targetCategory.id, targetEntry.item.id);
    return;
  }

  resetDragState();
}

async function moveSiteInCategory(siteId, categoryId, beforeSiteId) {
  const category = store.categories.find((c) => c.id === categoryId);
  if (!category || !Array.isArray(category.sites) || !canEditCurrentProfile.value) {
    resetDragState();
    return;
  }

  const fromIdx = category.sites.findIndex((s) => s.id === siteId);
  if (fromIdx === -1) {
    resetDragState();
    return;
  }

  const [movedSite] = category.sites.splice(fromIdx, 1);
  if (beforeSiteId !== null) {
    const targetIdx = category.sites.findIndex((s) => s.id === beforeSiteId);
    if (targetIdx !== -1) {
      category.sites.splice(targetIdx, 0, movedSite);
    } else {
      category.sites.push(movedSite);
    }
  } else {
    category.sites.push(movedSite);
  }

  category.sites.forEach((s, idx) => {
    s.position = idx;
  });

  const orderedIds = category.sites.map((s) => s.id);
  resetDragState();

  try {
    await api.reorderSites({
      category_id: category.id,
      ordered_site_ids: orderedIds,
      user_id: isAdmin.value ? store.activeProfileId : undefined
    });
  } catch (err) {
    showToast(err.message || t('grid.errors.reorderSites'), 'error');
    await loadCategories();
  }
}

async function moveTabInCategory(tabId, categoryId, beforeTabId) {
  const category = store.categories.find((c) => c.id === categoryId);
  if (!category || !Array.isArray(category.tabs) || !canEditCurrentProfile.value) {
    resetDragState();
    return;
  }

  const fromIdx = category.tabs.findIndex((t) => t.id === tabId);
  if (fromIdx === -1) {
    resetDragState();
    return;
  }

  const [movedTab] = category.tabs.splice(fromIdx, 1);
  if (beforeTabId !== null) {
    const targetIdx = category.tabs.findIndex((t) => t.id === beforeTabId);
    if (targetIdx !== -1) {
      category.tabs.splice(targetIdx, 0, movedTab);
    } else {
      category.tabs.push(movedTab);
    }
  } else {
    category.tabs.push(movedTab);
  }

  category.tabs.forEach((t, idx) => {
    t.position = idx;
  });

  const orderedIds = category.tabs.map((t) => t.id);
  resetDragState();

  try {
    await api.reorderCategoryTabs({
      category_id: category.id,
      ordered_tab_ids: orderedIds,
      user_id: isAdmin.value ? store.activeProfileId : undefined
    });
  } catch (err) {
    showToast(err.message || t('grid.errors.reorderTabs'), 'error');
    await loadCategories();
  }
}

function resetDragState() {
  dragState.type = null;
  dragState.id = null;
  dragState.sourceCategoryId = null;
  dragOverCategoryId.value = null;
  dragOverSiteId.value = null;
  dragOverTabId.value = null;
}
</script>
