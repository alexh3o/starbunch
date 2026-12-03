<template>
  <div>
    <!-- Chargement -->
    <div v-if="store.loadingCategories" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      <div
        v-for="n in 3"
        :key="n"
        class="h-48 rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 animate-pulse"
      />
    </div>

    <!-- Aucune catégorie -->
    <div
      v-else-if="store.categories.length === 0"
      class="text-center py-20 px-6 rounded-2xl bg-white/80 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800"
    >
      <div class="text-4xl mb-3">📂</div>
      <h2 class="text-lg font-semibold text-slate-900 dark:text-white">Aucune catégorie pour le moment</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
        {{
          canEditCurrentProfile
            ? 'Activez le mode édition pour créer votre première catégorie et ajouter vos sites favoris.'
            : 'Votre administrateur n’a pas encore ajouté de liens à ce profil.'
        }}
      </p>
      <button
        v-if="canEditCurrentProfile"
        type="button"
        class="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 font-semibold text-sm transition-colors"
        @click="$emit('add-category')"
      >
        + Créer une catégorie
      </button>
    </div>

    <!-- Grille de catégories -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-start">
      <section
        v-for="category in store.categories"
        :key="category.id"
        :draggable="store.editMode && canEditCategory(category)"
        class="rounded-2xl bg-white/90 dark:bg-slate-900/75 border transition-all duration-150 shadow-lg shadow-slate-900/5 dark:shadow-black/20"
        :style="categoryStyle(category)"
        :class="[
          dragOverCategoryId === category.id && dragState.type === 'category'
            ? 'border-sky-400 ring-2 ring-sky-500/40 scale-[1.01]'
            : dragOverCategoryId === category.id && dragState.type === 'link'
              ? 'border-emerald-400 ring-2 ring-emerald-500/30'
              : 'border-slate-200 dark:border-slate-800/90',
          dragState.type === 'category' && dragState.id === category.id ? 'opacity-50' : ''
        ]"
        @dragstart="onCategoryDragStart($event, category)"
        @dragover.prevent="onCategoryDragOver($event, category)"
        @dragleave="onCategoryDragLeave($event, category)"
        @drop.prevent="onCategoryDrop($event, category)"
        @dragend="resetDragState"
      >
        <!-- En-tête de catégorie -->
        <div
          class="px-4 py-3.5 rounded-t-2xl border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 bg-slate-50/90 dark:bg-slate-900/90"
          :class="store.editMode && canEditCategory(category) ? 'cursor-grab active:cursor-grabbing' : ''"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span
              v-if="store.editMode && canEditCategory(category)"
              class="text-slate-400 dark:text-slate-500 select-none text-sm"
              title="Glisser pour réordonner la catégorie"
            >
              ⋮⋮
            </span>
            <span v-if="category.icon" class="text-lg leading-none shrink-0">{{ category.icon }}</span>
            <h2 class="text-base font-semibold text-slate-900 dark:text-white truncate">{{ category.name }}</h2>
            <span
              v-if="category.is_shared"
              class="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30"
            >
              Partagée
            </span>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <!-- Taille globale des tuiles de la catégorie -->
            <button
              v-if="categoryItems(category).length > 0"
              type="button"
              class="p-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white text-xs leading-none transition-colors"
              title="Taille d'affichage de toute la catégorie"
              @click.stop="openSizeMenu($event, { kind: 'category', category })"
            >
              ⊞
            </button>

            <!-- Choix des sites du catalogue visibles -->
            <button
              v-if="canEditCurrentProfile && category.is_shared"
              type="button"
              class="px-2 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white text-xs font-medium transition-colors"
              title="Choisir les sites visibles dans cette catégorie"
              @click.stop="$emit('select-sites', category)"
            >
              ☑️ Sites
            </button>

            <!-- Boutons d'édition catégorie -->
            <template v-if="store.editMode && canEditCategory(category)">
              <button
                type="button"
                class="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 text-xs font-medium transition-colors"
                title="Ajouter un lien"
                @click.stop="$emit('add-link', category)"
              >
                + Lien
              </button>
              <button
                type="button"
                class="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs transition-colors"
                title="Modifier la catégorie"
                @click.stop="$emit('edit-category', category)"
              >
                ✏️
              </button>
              <button
                type="button"
                class="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 text-xs transition-colors"
                title="Supprimer la catégorie"
                @click.stop="confirmDeleteCategory(category)"
              >
                🗑️
              </button>
            </template>
          </div>
        </div>

        <!-- Grille responsive des tuiles -->
        <div class="p-3 rounded-b-2xl flex flex-wrap gap-2 content-start min-h-[76px]">
          <div
            v-if="categoryItems(category).length === 0"
            class="w-full py-5 px-3 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500"
          >
            {{
              store.editMode && canEditCategory(category)
                ? 'Glissez un lien ici ou cliquez sur "+ Lien"'
                : category.is_shared && canEditCurrentProfile
                  ? 'Cliquez sur "Sites" pour choisir les sites à afficher'
                  : 'Aucun lien dans cette catégorie'
            }}
          </div>

          <div
            v-for="entry in categoryItems(category)"
            :key="`${entry.type}-${entry.item.id}`"
            :draggable="entry.type === 'link' && store.editMode && canEditCategory(category)"
            class="group relative rounded-xl border transition-all duration-150 overflow-hidden"
            :class="[
              tileSizeClass(entry.item.tile_size),
              entry.type === 'link' && store.editMode && canEditCategory(category)
                ? 'bg-slate-50 dark:bg-slate-950/60 border-slate-300 dark:border-slate-800 cursor-grab active:cursor-grabbing hover:border-slate-400 dark:hover:border-slate-600'
                : 'bg-slate-50/80 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:border-sky-500/50',
              entry.type === 'link' && dragOverLinkId === entry.item.id && dragState.type === 'link'
                ? 'border-sky-400 ring-2 ring-sky-500/40'
                : '',
              entry.type === 'link' && dragState.type === 'link' && dragState.id === entry.item.id ? 'opacity-40' : ''
            ]"
            :title="tileTooltip(entry)"
            @dragstart.stop="entry.type === 'link' && onLinkDragStart($event, entry.item, category)"
            @dragover.prevent.stop="entry.type === 'link' && onLinkDragOver($event, entry.item, category)"
            @dragleave.stop="entry.type === 'link' && onLinkDragLeave(entry.item)"
            @drop.prevent.stop="entry.type === 'link' && onLinkDrop($event, entry.item, category)"
            @dragend.stop="resetDragState"
          >
            <!-- Bouton de changement de taille (toujours accessible au survol/focus) -->
            <button
              type="button"
              class="absolute top-1 right-1 z-10 w-5 h-5 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 hover:border-sky-400 flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm"
              :class="sizeMenu.open && sizeMenu.itemKey === `${entry.type}-${category.id}-${entry.item.id}` ? '!opacity-100 border-sky-400 text-sky-600 dark:text-sky-300' : ''"
              title="Changer la taille de la tuile"
              @click.stop.prevent="openSizeMenu($event, { kind: 'item', type: entry.type, item: entry.item, category })"
            >
              ⊞
            </button>

            <!-- Barre d'actions édition compacte pour Mini et Petit -->
            <div
              v-if="entry.type === 'link' && store.editMode && canEditCategory(category) && (entry.item.tile_size === 'mini' || entry.item.tile_size === 'small')"
              class="absolute top-1 left-1 z-10 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity bg-white/95 dark:bg-slate-900/95 rounded-md border border-slate-300 dark:border-slate-700 px-0.5 py-0.5 shadow-sm"
            >
              <button
                type="button"
                class="p-0.5 text-[10px] leading-none text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-white"
                title="Modifier le lien"
                @click.stop="$emit('edit-link', { link: entry.item, category })"
              >
                ✏️
              </button>
              <button
                type="button"
                class="p-0.5 text-[10px] leading-none text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300"
                title="Supprimer le lien"
                @click.stop="confirmDeleteLink(entry.item)"
              >
                🗑️
              </button>
            </div>

            <!-- MINI : icône seule carrée (60x60) -->
            <a
              v-if="entry.item.tile_size === 'mini'"
              :href="entry.item.url"
              target="_blank"
              rel="noopener noreferrer"
              class="w-full h-full flex items-center justify-center p-2"
              @click="onLinkClick($event)"
            >
              <div
                class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 overflow-hidden border border-slate-300/80 dark:border-slate-700/70"
                :class="shouldShowSmallIcon(entry) ? 'bg-white dark:bg-slate-900 p-1' : getInitialColor(entry.label)"
              >
                <img
                  v-if="shouldShowSmallIcon(entry)"
                  :src="smallIconSrc(entry)"
                  :alt="entry.label"
                  class="w-full h-full object-contain"
                  loading="lazy"
                  @error="markIconFailed(smallIconKey(entry))"
                />
                <span v-else class="text-sm font-bold uppercase text-white select-none">
                  {{ getInitial(entry.label, entry.item.url) }}
                </span>
              </div>
            </a>

            <!-- PETIT : icône + nom (2 par ligne, 60px de haut) -->
            <a
              v-else-if="entry.item.tile_size === 'small'"
              :href="entry.item.url"
              target="_blank"
              rel="noopener noreferrer"
              class="w-full h-full flex items-center gap-2.5 px-2.5 py-2"
              @click="onLinkClick($event)"
            >
              <div
                class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 overflow-hidden border border-slate-300/80 dark:border-slate-700/70"
                :class="shouldShowSmallIcon(entry) ? 'bg-white dark:bg-slate-900 p-1' : getInitialColor(entry.label)"
              >
                <img
                  v-if="shouldShowSmallIcon(entry)"
                  :src="smallIconSrc(entry)"
                  :alt="entry.label"
                  class="w-full h-full object-contain"
                  loading="lazy"
                  @error="markIconFailed(smallIconKey(entry))"
                />
                <span v-else class="text-sm font-bold uppercase text-white select-none">
                  {{ getInitial(entry.label, entry.item.url) }}
                </span>
              </div>
              <span class="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                {{ entry.label }}
              </span>
            </a>

            <!-- NORMAL : affichage actuel (icône + nom + URL, 60px de haut) -->
            <div
              v-else-if="!entry.item.tile_size || entry.item.tile_size === 'normal'"
              class="w-full h-full flex items-center gap-2.5 px-2.5 py-2"
            >
              <span
                v-if="entry.type === 'link' && store.editMode && canEditCategory(category)"
                class="text-slate-400 dark:text-slate-500 select-none text-xs shrink-0"
                title="Glisser pour déplacer le lien"
              >
                ⋮⋮
              </span>

              <a
                :href="entry.item.url"
                target="_blank"
                rel="noopener noreferrer"
                class="flex items-center gap-3 min-w-0 flex-1 pr-4"
                @click="onLinkClick($event)"
              >
                <div
                  class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 overflow-hidden border border-slate-300/80 dark:border-slate-700/70"
                  :class="shouldShowSmallIcon(entry) ? 'bg-white dark:bg-slate-900 p-1' : getInitialColor(entry.label)"
                >
                  <img
                    v-if="shouldShowSmallIcon(entry)"
                    :src="smallIconSrc(entry)"
                    :alt="entry.label"
                    class="w-full h-full object-contain"
                    loading="lazy"
                    @error="markIconFailed(smallIconKey(entry))"
                  />
                  <span v-else class="text-sm font-bold uppercase text-white select-none">
                    {{ getInitial(entry.label, entry.item.url) }}
                  </span>
                </div>

                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                      {{ entry.label }}
                    </span>
                    <span
                      v-for="lang in (entry.item.languages || []).slice(0, 2)"
                      :key="lang"
                      class="shrink-0 text-[9px] font-semibold uppercase px-1 py-[1px] rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      {{ lang }}
                    </span>
                  </div>
                  <div class="text-xs text-slate-500 truncate">
                    {{ extractHost(entry.item.url) }}
                  </div>
                </div>
              </a>

              <span
                v-if="entry.item.effective_min_age"
                class="shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 mr-4"
                :title="`Âge minimum : ${entry.item.effective_min_age} ans`"
              >
                {{ entry.item.effective_min_age }}+
              </span>

              <div
                v-if="entry.type === 'link' && store.editMode && canEditCategory(category)"
                class="flex items-center gap-1 shrink-0 mr-4"
              >
                <button
                  type="button"
                  class="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs transition-colors"
                  title="Modifier le lien"
                  @click.stop="$emit('edit-link', { link: entry.item, category })"
                >
                  ✏️
                </button>
                <button
                  type="button"
                  class="p-1 rounded-lg hover:bg-rose-500/20 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 text-xs transition-colors"
                  title="Supprimer le lien"
                  @click.stop="confirmDeleteLink(entry.item)"
                >
                  🗑️
                </button>
              </div>
            </div>

            <!-- LARGE (hauteur x2 = 128px) & EXTRA-LARGE (hauteur x4 = 264px) -->
            <div v-else class="w-full h-full flex flex-col p-3">
              <!-- Partie haute : Grande icône x2 + Infos + Description Markdown -->
              <div class="flex items-start gap-3 min-h-0" :class="entry.item.tile_size === 'xlarge' ? 'h-[104px] shrink-0' : 'flex-1'">
                <a
                  :href="entry.item.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="w-[72px] h-[72px] rounded-2xl flex items-center justify-center shrink-0 overflow-hidden border border-slate-300/80 dark:border-slate-700/70 self-center"
                  :class="shouldShowLargeIcon(entry) ? 'bg-white dark:bg-slate-900 p-1.5' : getInitialColor(entry.label)"
                  @click="onLinkClick($event)"
                >
                  <img
                    v-if="shouldShowLargeIcon(entry)"
                    :src="largeIconSrc(entry)"
                    :alt="entry.label"
                    class="w-full h-full object-contain"
                    loading="lazy"
                    @error="markIconFailed(largeIconKey(entry))"
                  />
                  <span v-else class="text-2xl font-bold uppercase text-white select-none">
                    {{ getInitial(entry.label, entry.item.url) }}
                  </span>
                </a>

                <div class="min-w-0 flex-1 flex flex-col h-full">
                  <div class="flex items-start justify-between gap-2 pr-5">
                    <a
                      :href="entry.item.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="min-w-0 flex-1"
                      @click="onLinkClick($event)"
                    >
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                          {{ entry.label }}
                        </span>
                        <span
                          v-if="entry.item.effective_min_age"
                          class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                        >
                          {{ entry.item.effective_min_age }}+
                        </span>
                        <span
                          v-for="lang in (entry.item.languages || [])"
                          :key="lang"
                          class="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20"
                        >
                          {{ lang }}
                        </span>
                      </div>
                      <div class="text-xs text-slate-500 truncate">
                        {{ extractHost(entry.item.url) }}
                      </div>
                    </a>

                    <div
                      v-if="entry.type === 'link' && store.editMode && canEditCategory(category)"
                      class="flex items-center gap-1 shrink-0"
                    >
                      <button
                        type="button"
                        class="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs transition-colors"
                        title="Modifier le lien"
                        @click.stop="$emit('edit-link', { link: entry.item, category })"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        class="p-1 rounded-lg hover:bg-rose-500/20 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 text-xs transition-colors"
                        title="Supprimer le lien"
                        @click.stop="confirmDeleteLink(entry.item)"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  <!-- Description Markdown -->
                  <div
                    v-if="entry.item.description"
                    class="mt-1 flex-1 min-h-0 overflow-y-auto text-xs text-slate-600 dark:text-slate-300 markdown-body pr-1"
                    v-html="renderMarkdown(entry.item.description)"
                  />
                  <div v-else class="mt-1 text-[11px] italic text-slate-400 dark:text-slate-600">
                    Aucune description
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
                  :href="entry.item.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block w-full h-full"
                  @click="onLinkClick($event)"
                >
                  <img
                    :src="entry.item.screenshot_url"
                    :alt="`Screenshot ${entry.label}`"
                    class="w-full h-full object-cover object-top"
                    loading="lazy"
                  />
                </a>
                <div
                  v-else
                  class="w-full h-full flex items-center justify-center text-xs text-slate-400 dark:text-slate-600"
                >
                  Aucun screenshot disponible
                </div>

                <button
                  v-if="entry.item.screenshot_url"
                  type="button"
                  class="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-black/65 hover:bg-black/85 text-white text-[11px] opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Agrandir le screenshot"
                  @click.stop.prevent="lightboxImage = { src: entry.item.screenshot_url, title: entry.label }"
                >
                  🔍 Agrandir
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- Menu flottant de sélection de taille -->
    <Teleport to="body">
      <div
        v-if="sizeMenu.open"
        class="fixed inset-0 z-40"
        @click="closeSizeMenu"
        @contextmenu.prevent="closeSizeMenu"
      />
      <div
        v-if="sizeMenu.open"
        class="fixed z-50 w-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 text-xs"
        :style="{ top: `${sizeMenu.top}px`, left: `${sizeMenu.left}px` }"
      >
        <div class="px-3 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 mb-1">
          {{ sizeMenu.kind === 'category' ? 'Taille pour toute la catégorie' : 'Taille de la tuile' }}
        </div>
        <button
          v-for="opt in TILE_SIZE_OPTIONS"
          :key="opt.value"
          type="button"
          class="w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 transition-colors"
          :class="
            sizeMenu.currentSize === opt.value
              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-200 font-semibold'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          "
          @click="applyTileSize(opt.value)"
        >
          <span>{{ opt.label }}</span>
          <span class="text-[10px] text-slate-400 dark:text-slate-500">{{ opt.hint }}</span>
        </button>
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
              class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs"
              @click="lightboxImage = null"
            >
              Fermer ×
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
import { reactive, ref, watch } from 'vue';
import { api } from '../api/client';
import {
  store,
  isAdmin,
  canEditCurrentProfile,
  canEditCategory,
  loadCategories,
  showToast
} from '../stores/app';
import { renderMarkdown } from '../utils/markdown';

defineEmits(['add-category', 'edit-category', 'add-link', 'edit-link', 'select-sites']);

const TILE_SIZE_OPTIONS = [
  { value: 'mini', label: 'Mini', hint: 'Icône seule' },
  { value: 'small', label: 'Petit', hint: '2 par ligne' },
  { value: 'normal', label: 'Normal', hint: 'Icône + URL' },
  { value: 'large', label: 'Large', hint: 'Icône ×2 + desc.' },
  { value: 'xlarge', label: 'Extra-large', hint: '+ Screenshot' }
];

const failedIcons = reactive({});
const lightboxImage = ref(null);

const sizeMenu = reactive({
  open: false,
  top: 0,
  left: 0,
  kind: 'item',
  type: null,
  item: null,
  category: null,
  itemKey: '',
  currentSize: 'normal'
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
const dragOverLinkId = ref(null);

function categoryItems(category) {
  const linkEntries = (category.links || []).map((link) => ({
    type: 'link',
    item: link,
    label: link.title
  }));
  const siteEntries = (category.sites || []).map((site) => ({
    type: 'site',
    item: site,
    label: site.name
  }));
  return [...linkEntries, ...siteEntries];
}

function tileSizeClass(size) {
  switch (size) {
    case 'mini':
      return 'w-[60px] h-[60px] shrink-0';
    case 'small':
      return 'w-[calc(50%-0.25rem)] h-[60px] shrink-0';
    case 'large':
      return 'w-full h-[128px]';
    case 'xlarge':
      return 'w-full h-[264px]';
    default:
      return 'w-full h-[60px]';
  }
}

function tileTooltip(entry) {
  const langs = (entry.item.languages || []).map((l) => l.toUpperCase()).join(', ');
  const host = extractHost(entry.item.url);
  return langs ? `${entry.label} (${host}) [${langs}]` : `${entry.label} (${host})`;
}

function smallIconSrc(entry) {
  return entry.item.favicon_url || entry.item.large_icon_url || '';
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

function openSizeMenu(event, target) {
  const rect = event.currentTarget.getBoundingClientRect();
  const menuWidth = 224;
  const menuHeight = 200;
  const left = Math.min(Math.max(8, rect.right - menuWidth), window.innerWidth - menuWidth - 8);
  const top =
    rect.bottom + 6 + menuHeight > window.innerHeight
      ? Math.max(8, rect.top - menuHeight - 6)
      : rect.bottom + 6;

  sizeMenu.top = top;
  sizeMenu.left = left;
  sizeMenu.kind = target.kind;
  sizeMenu.category = target.category;
  if (target.kind === 'item') {
    sizeMenu.type = target.type;
    sizeMenu.item = target.item;
    sizeMenu.itemKey = `${target.type}-${target.category.id}-${target.item.id}`;
    sizeMenu.currentSize = target.item.tile_size || 'normal';
  } else {
    sizeMenu.type = null;
    sizeMenu.item = null;
    sizeMenu.itemKey = `cat-${target.category.id}`;
    sizeMenu.currentSize = '';
  }
  sizeMenu.open = true;
}

function closeSizeMenu() {
  sizeMenu.open = false;
}

async function applyTileSize(nextSize) {
  const category = sizeMenu.category;
  const kind = sizeMenu.kind;
  const item = sizeMenu.item;
  const type = sizeMenu.type;
  closeSizeMenu();

  const targetUserId = isAdmin.value ? store.activeProfileId : undefined;

  if (kind === 'category' && category) {
    const prevLinks = (category.links || []).map((l) => l.tile_size);
    const prevSites = (category.sites || []).map((s) => s.tile_size);
    for (const l of category.links || []) l.tile_size = nextSize;
    for (const s of category.sites || []) s.tile_size = nextSize;

    try {
      await api.setCategoryTileSize({
        category_id: category.id,
        tile_size: nextSize,
        user_id: targetUserId
      });
    } catch (err) {
      (category.links || []).forEach((l, i) => { l.tile_size = prevLinks[i]; });
      (category.sites || []).forEach((s, i) => { s.tile_size = prevSites[i]; });
      showToast(err.message || 'Impossible de modifier la taille.', 'error');
    }
    return;
  }

  if (kind === 'item' && item && category) {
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
      showToast(err.message || 'Impossible de modifier la taille de la tuile.', 'error');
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

async function confirmDeleteCategory(category) {
  const ok = window.confirm(
    `Supprimer la catégorie "${category.name}" et tous ses liens (${category.links.length}) ?`
  );
  if (!ok) return;

  try {
    await api.deleteCategory(category.id);
    await loadCategories();
    showToast('Catégorie supprimée.', 'success');
  } catch (err) {
    showToast(err.message || 'Erreur lors de la suppression.', 'error');
  }
}

async function confirmDeleteLink(link) {
  const ok = window.confirm(`Supprimer le lien "${link.title}" ?`);
  if (!ok) return;

  try {
    await api.deleteLink(link.id);
    await loadCategories();
    showToast('Lien supprimé.', 'success');
  } catch (err) {
    showToast(err.message || 'Erreur lors de la suppression.', 'error');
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
  if (!store.editMode || !canEditCategory(targetCategory)) return;
  if (dragState.type === 'category' && dragState.id !== targetCategory.id) {
    dragOverCategoryId.value = targetCategory.id;
  } else if (dragState.type === 'link') {
    dragOverCategoryId.value = targetCategory.id;
  }
}

function onCategoryDragLeave(event, targetCategory) {
  if (dragOverCategoryId.value === targetCategory.id && !event.currentTarget.contains(event.relatedTarget)) {
    dragOverCategoryId.value = null;
  }
}

async function onCategoryDrop(event, targetCategory) {
  if (!store.editMode || !canEditCategory(targetCategory)) {
    resetDragState();
    return;
  }

  if (dragState.type === 'category' && dragState.id !== targetCategory.id) {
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
        showToast(err.message || 'Impossible de réordonner les catégories.', 'error');
        await loadCategories();
      }
      return;
    }
  }

  if (dragState.type === 'link') {
    await moveLinkToCategory(dragState.id, dragState.sourceCategoryId, targetCategory.id, null);
    return;
  }

  resetDragState();
}

// ============================================================================
// DRAG & DROP : LIENS (MÊME CATÉGORIE OU INTER-CATÉGORIES)
// ============================================================================
function onLinkDragStart(event, link, category) {
  if (!store.editMode || !canEditCategory(category)) {
    event.preventDefault();
    return;
  }
  dragState.type = 'link';
  dragState.id = link.id;
  dragState.sourceCategoryId = category.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', `link:${link.id}`);
}

function onLinkDragOver(event, targetLink, targetCategory) {
  if (!store.editMode || dragState.type !== 'link' || !canEditCategory(targetCategory)) return;
  if (dragState.id !== targetLink.id) {
    dragOverLinkId.value = targetLink.id;
    dragOverCategoryId.value = targetCategory.id;
  }
}

function onLinkDragLeave(targetLink) {
  if (dragOverLinkId.value === targetLink.id) {
    dragOverLinkId.value = null;
  }
}

async function onLinkDrop(event, targetLink, targetCategory) {
  if (!store.editMode || dragState.type !== 'link' || !canEditCategory(targetCategory)) {
    resetDragState();
    return;
  }
  if (dragState.id === targetLink.id) {
    resetDragState();
    return;
  }

  await moveLinkToCategory(dragState.id, dragState.sourceCategoryId, targetCategory.id, targetLink.id);
}

async function moveLinkToCategory(linkId, sourceCategoryId, targetCategoryId, beforeLinkId) {
  const sourceCat = store.categories.find((c) => c.id === sourceCategoryId);
  const targetCat = store.categories.find((c) => c.id === targetCategoryId);

  if (!sourceCat || !targetCat || !canEditCategory(sourceCat) || !canEditCategory(targetCat)) {
    resetDragState();
    return;
  }

  const fromIdx = sourceCat.links.findIndex((l) => l.id === linkId);
  if (fromIdx === -1) {
    resetDragState();
    return;
  }

  const [movedLink] = sourceCat.links.splice(fromIdx, 1);
  movedLink.category_id = targetCat.id;

  if (beforeLinkId !== null) {
    const targetIdx = targetCat.links.findIndex((l) => l.id === beforeLinkId);
    if (targetIdx !== -1) {
      targetCat.links.splice(targetIdx, 0, movedLink);
    } else {
      targetCat.links.push(movedLink);
    }
  } else {
    targetCat.links.push(movedLink);
  }

  const items = [];
  const affectedCats = sourceCat.id === targetCat.id ? [sourceCat] : [sourceCat, targetCat];
  for (const cat of affectedCats) {
    cat.links.forEach((lnk, idx) => {
      lnk.position = idx;
      items.push({
        id: lnk.id,
        category_id: cat.id,
        source_category_id: lnk.id === linkId ? sourceCategoryId : cat.id,
        position: idx
      });
    });
  }

  resetDragState();

  try {
    await api.reorderLinks(items);
  } catch (err) {
    showToast(err.message || 'Impossible de déplacer le lien.', 'error');
    await loadCategories();
  }
}

function resetDragState() {
  dragState.type = null;
  dragState.id = null;
  dragState.sourceCategoryId = null;
  dragOverCategoryId.value = null;
  dragOverLinkId.value = null;
}
</script>
