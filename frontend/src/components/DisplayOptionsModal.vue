<template>
  <div
    class="fixed inset-0 z-50 flex justify-end bg-black/20 dark:bg-black/40 transition-opacity"
    @click.self="cancel"
  >
    <aside
      class="w-full max-w-[440px] h-full flex flex-col bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-l border-slate-200 dark:border-slate-800 shadow-2xl"
      role="dialog"
      aria-modal="true"
      aria-label="Options d'affichage"
    >
      <!-- En-tête -->
      <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
            <SlidersHorizontal class="w-4 h-4" />
          </div>
          <div class="min-w-0">
            <h3 class="text-base font-semibold text-slate-900 dark:text-white truncate">
              Options d'affichage
            </h3>
            <p class="text-[0.7rem] text-slate-500 dark:text-slate-400 truncate">
              Aperçu en direct sur votre page
            </p>
          </div>
        </div>
        <button
          type="button"
          title="Fermer"
          class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          @click="cancel"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Navigation par onglets -->
      <div class="px-5 pt-3 pb-2 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <div class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <button
            v-for="tab in TABS"
            :key="tab.id"
            type="button"
            class="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-all"
            :class="
              activeTab === tab.id
                ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            "
            @click="activeTab = tab.id"
          >
            <component :is="tab.icon" class="w-3.5 h-3.5 shrink-0" />
            <span class="truncate">{{ tab.label }}</span>
          </button>
        </div>
      </div>

      <!-- Contenu de l'onglet actif -->
      <div class="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        <!-- ONGLET 1 : COULEURS & FOND -->
        <template v-if="activeTab === 'appearance'">
          <!-- Sélecteur Thème Clair / Sombre intégré -->
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-medium text-slate-700 dark:text-slate-300">
                Thème en cours d'édition
              </span>
              <span class="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                Couleurs &amp; fond propres à chaque thème
              </span>
            </div>
            <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                class="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium transition-colors"
                :class="
                  store.theme === 'light'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                "
                @click="switchPreviewTheme('light')"
              >
                <Sun class="w-3.5 h-3.5" />
                <span>Thème clair</span>
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium transition-colors"
                :class="
                  store.theme === 'dark'
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                "
                @click="switchPreviewTheme('dark')"
              >
                <Moon class="w-3.5 h-3.5" />
                <span>Thème sombre</span>
              </button>
            </div>
          </div>

          <!-- Couleur de fond (pastilles graphiques) -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Arrière-plan
              </span>
              <span class="text-xs font-medium text-slate-700 dark:text-slate-200">
                {{ activeBgColor.label }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                v-for="color in activeThemeColors"
                :key="`bg-${color.value}`"
                type="button"
                :title="color.label"
                class="relative w-9 h-9 rounded-full border transition-transform hover:scale-105 flex items-center justify-center"
                :class="
                  draft[bgColorKey] === color.value
                    ? 'border-sky-500 ring-2 ring-sky-500/40 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105'
                    : 'border-slate-300 dark:border-slate-700'
                "
                :style="{ backgroundColor: color.hex }"
                @click="draft[bgColorKey] = color.value"
              >
                <Check
                  v-if="draft[bgColorKey] === color.value"
                  class="w-4 h-4"
                  :class="store.theme === 'light' ? 'text-sky-600' : 'text-sky-400'"
                />
              </button>
            </div>
          </div>

          <!-- Couleur des cartes (pastilles graphiques) -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Fond des cartes
              </span>
              <span class="text-xs font-medium text-slate-700 dark:text-slate-200">
                {{ activeCardColor.label }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                v-for="color in activeThemeColors"
                :key="`card-${color.value}`"
                type="button"
                :title="color.label"
                class="relative w-9 h-9 rounded-full border transition-transform hover:scale-105 flex items-center justify-center"
                :class="
                  draft[cardColorKey] === color.value
                    ? 'border-sky-500 ring-2 ring-sky-500/40 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105'
                    : 'border-slate-300 dark:border-slate-700'
                "
                :style="{ backgroundColor: color.hex }"
                @click="draft[cardColorKey] = color.value"
              >
                <Check
                  v-if="draft[cardColorKey] === color.value"
                  class="w-4 h-4"
                  :class="store.theme === 'light' ? 'text-sky-600' : 'text-sky-400'"
                />
              </button>
            </div>
          </div>

          <!-- Opacité des cartes -->
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-xs font-medium text-slate-800 dark:text-slate-200">Opacité des cartes</div>
                <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                  Laisse transparaître le fond derrière les cartes
                </div>
              </div>
              <span class="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                {{ draft.card_opacity }} %
              </span>
            </div>
            <input
              v-model.number="draft.card_opacity"
              type="range"
              min="20"
              max="100"
              step="1"
              class="w-full accent-sky-500 cursor-pointer"
            />
          </div>

          <!-- Image de fond en mosaïque -->
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="text-xs font-medium text-slate-800 dark:text-slate-200">
                  Motif de fond ({{ store.theme === 'light' ? 'clair' : 'sombre' }})
                </div>
                <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                  PNG, JPG, GIF ou WebP · 4 Mo max.
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  v-if="draft[bgImageKey]"
                  type="button"
                  class="px-2 py-1 rounded-lg text-[0.7rem] font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  @click="draft[bgImageKey] = null"
                >
                  Retirer
                </button>
                <button
                  type="button"
                  :disabled="uploadingBg"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[0.7rem] font-medium bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-700 dark:text-sky-300 disabled:opacity-50 transition-colors"
                  @click="fileInputRef?.click()"
                >
                  <ImagePlus class="w-3.5 h-3.5" />
                  <span>{{ uploadingBg ? 'Envoi...' : 'Importer' }}</span>
                </button>
                <input
                  ref="fileInputRef"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  class="hidden"
                  @change="onBgFileSelected"
                />
              </div>
            </div>

            <div v-if="loadingBgImages" class="text-xs text-slate-500 dark:text-slate-400 py-1">
              Chargement des images...
            </div>
            <div v-else-if="bgImages.length > 0" class="grid grid-cols-5 gap-2">
              <div
                v-for="img in bgImages"
                :key="img.id"
                class="group relative aspect-square rounded-lg border overflow-hidden cursor-pointer transition-all"
                :class="
                  draft[bgImageKey] === img.filename
                    ? 'border-sky-500 ring-2 ring-sky-500/40'
                    : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                "
                :title="img.original_name || 'Sélectionner ce fond'"
                :style="{
                  backgroundColor: activeBgColor.hex,
                  backgroundImage: `url('${img.url}')`,
                  backgroundRepeat: 'repeat',
                  backgroundSize: '28px auto'
                }"
                @click="draft[bgImageKey] = img.filename"
              >
                <button
                  type="button"
                  title="Supprimer cette image"
                  class="absolute top-1 right-1 p-0.5 rounded bg-slate-950/75 text-white opacity-0 group-hover:opacity-100 hover:bg-rose-600 transition-opacity"
                  @click.stop="removeBgImage(img)"
                >
                  <Trash2 class="w-3 h-3" />
                </button>
              </div>
            </div>
            <p v-else class="text-[0.6875rem] text-slate-400 dark:text-slate-500 italic">
              Aucune image importée pour le moment.
            </p>

            <!-- Réglages du motif actif -->
            <div v-if="draft[bgImageKey]" class="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[0.7rem]">
                  <span class="font-medium text-slate-700 dark:text-slate-300">Opacité</span>
                  <span class="font-semibold tabular-nums text-sky-600 dark:text-sky-400">{{ draft.bg_image_opacity }} %</span>
                </div>
                <input
                  v-model.number="draft.bg_image_opacity"
                  type="range"
                  min="5"
                  max="100"
                  step="1"
                  class="w-full accent-sky-500 cursor-pointer"
                />
              </div>
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[0.7rem]">
                  <span class="font-medium text-slate-700 dark:text-slate-300">Échelle</span>
                  <span class="font-semibold tabular-nums text-sky-600 dark:text-sky-400">{{ draft.bg_image_scale }} px</span>
                </div>
                <input
                  v-model.number="draft.bg_image_scale"
                  type="range"
                  min="32"
                  max="512"
                  step="8"
                  class="w-full accent-sky-500 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </template>

        <!-- ONGLET 2 : FORMES & TEXTE -->
        <template v-else-if="activeTab === 'shapes'">
          <!-- Préréglages visuels d'arrondis -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Style des arrondis
              </span>
              <span class="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                Cartes, tuiles &amp; boutons
              </span>
            </div>
            <div class="grid grid-cols-5 gap-2">
              <button
                v-for="preset in PRESETS"
                :key="preset.label"
                type="button"
                class="flex flex-col items-center gap-2 p-2.5 rounded-xl border transition-all"
                :class="
                  isPresetActive(preset)
                    ? 'bg-sky-500/15 border-sky-500/60 text-sky-700 dark:text-sky-300 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-600'
                "
                @click="applyPreset(preset)"
              >
                <!-- Aperçu graphique du coin -->
                <div
                  class="w-9 h-7 border-2 transition-colors"
                  :class="
                    isPresetActive(preset)
                      ? 'border-sky-500 bg-sky-500/20'
                      : 'border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-900'
                  "
                  :style="{ borderRadius: `${Math.min(14, Math.round(preset.card_radius * 0.55))}px` }"
                />
                <span class="text-[0.6875rem] font-medium leading-tight text-center">
                  {{ preset.label }}
                </span>
              </button>
            </div>
          </div>

          <!-- Accordéon réglages avancés des arrondis -->
          <div class="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
              @click="showAdvancedRadius = !showAdvancedRadius"
            >
              <span>Personnaliser chaque élément</span>
              <ChevronDown
                class="w-4 h-4 text-slate-400 transition-transform duration-200"
                :class="{ 'rotate-180': showAdvancedRadius }"
              />
            </button>

            <div v-if="showAdvancedRadius" class="p-3.5 space-y-3.5 bg-white dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800">
              <div v-for="field in FIELDS" :key="field.key" class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <div class="text-xs font-medium text-slate-800 dark:text-slate-200">{{ field.label }}</div>
                    <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400">{{ field.description }}</div>
                  </div>
                  <span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                    {{ draft[field.key] }} px
                  </span>
                </div>
                <input
                  v-model.number="draft[field.key]"
                  type="range"
                  min="0"
                  max="32"
                  step="1"
                  class="w-full accent-sky-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <!-- Taille du texte -->
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Taille du texte
                </div>
                <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
                  Échelle globale de l'interface
                </div>
              </div>
              <span class="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                {{ draft.text_scale }} %
              </span>
            </div>

            <!-- Paliers rapides visuels -->
            <div class="grid grid-cols-4 gap-1.5">
              <button
                v-for="scaleOpt in TEXT_SCALE_PRESETS"
                :key="scaleOpt.value"
                type="button"
                class="flex flex-col items-center justify-center py-2 px-1 rounded-lg border transition-colors"
                :class="
                  draft.text_scale === scaleOpt.value
                    ? 'bg-sky-500/15 border-sky-500/60 text-sky-700 dark:text-sky-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-600'
                "
                @click="draft.text_scale = scaleOpt.value"
              >
                <span class="font-semibold leading-none mb-1" :style="{ fontSize: scaleOpt.previewSize }">
                  Aa
                </span>
                <span class="text-[0.65rem] font-medium">{{ scaleOpt.label }}</span>
              </button>
            </div>

            <!-- Ajustement fin -->
            <div class="flex items-center gap-2 pt-1">
              <button
                type="button"
                title="Réduire"
                :disabled="draft.text_scale <= 75"
                class="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                @click="draft.text_scale = Math.max(75, draft.text_scale - 5)"
              >
                <Minus class="w-3.5 h-3.5" />
              </button>
              <input
                v-model.number="draft.text_scale"
                type="range"
                min="75"
                max="135"
                step="5"
                class="flex-1 accent-sky-500 cursor-pointer"
              />
              <button
                type="button"
                title="Agrandir"
                :disabled="draft.text_scale >= 135"
                class="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                @click="draft.text_scale = Math.min(135, draft.text_scale + 5)"
              >
                <Plus class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </template>

        <!-- ONGLET 3 : DISPOSITION -->
        <template v-else-if="activeTab === 'layout'">
          <!-- Barre latérale gauche avec mini-wireframes -->
          <div class="space-y-2.5">
            <div>
              <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Barre latérale gauche
              </div>
              <div class="text-[0.7rem] text-slate-500 dark:text-slate-400 mt-0.5">
                Comportement de la barre des onglets et de navigation
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2.5">
              <button
                v-for="opt in SIDEBAR_MODES"
                :key="opt.value"
                type="button"
                :title="opt.title"
                class="flex flex-col items-center gap-2 p-2.5 rounded-xl border transition-all"
                :class="
                  draft.sidebar_mode === opt.value
                    ? 'bg-sky-500/15 border-sky-500/60 text-sky-700 dark:text-sky-300 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-600'
                "
                @click="draft.sidebar_mode = opt.value"
              >
                <!-- Mini-schéma de layout -->
                <div class="w-full h-12 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 flex gap-1 overflow-hidden">
                  <div
                    v-if="opt.value === 'always'"
                    class="w-3.5 h-full rounded-sm shrink-0"
                    :class="draft.sidebar_mode === opt.value ? 'bg-sky-500/60' : 'bg-slate-300 dark:bg-slate-700'"
                  />
                  <div
                    v-else-if="opt.value === 'auto'"
                    class="w-1 h-full rounded-sm shrink-0 border-r border-dashed border-sky-500/70"
                    :class="draft.sidebar_mode === opt.value ? 'bg-sky-500/40' : 'bg-slate-300 dark:bg-slate-700'"
                  />
                  <div class="flex-1 h-full rounded-sm bg-slate-100 dark:bg-slate-800/80 p-1 flex flex-col gap-1">
                    <div class="w-1/2 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
                    <div class="grid grid-cols-2 gap-1 flex-1">
                      <div class="rounded-sm bg-slate-200/80 dark:bg-slate-700/50" />
                      <div class="rounded-sm bg-slate-200/80 dark:bg-slate-700/50" />
                    </div>
                  </div>
                </div>
                <span class="text-xs font-medium">{{ opt.label }}</span>
              </button>
            </div>
          </div>

          <!-- Libellés de la barre du haut (Toggle switch) -->
          <div class="space-y-2.5">
            <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Barre supérieure
            </div>
            <button
              type="button"
              role="switch"
              :aria-checked="draft.show_topbar_labels"
              class="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition-colors text-left"
              @click="draft.show_topbar_labels = !draft.show_topbar_labels"
            >
              <div>
                <div class="text-xs font-medium text-slate-900 dark:text-white">
                  Afficher les libellés des boutons
                </div>
                <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
                  Désactivez pour un mode icônes uniquement
                </div>
              </div>
              <span
                class="relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200"
                :class="draft.show_topbar_labels ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'"
              >
                <span
                  class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200"
                  :class="draft.show_topbar_labels ? 'translate-x-5' : 'translate-x-0'"
                />
              </span>
            </button>
          </div>
        </template>

        <p
          v-if="error"
          class="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2.5"
        >
          {{ error }}
        </p>
      </div>

      <!-- Pied de page -->
      <div class="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-slate-50/70 dark:bg-slate-950/50">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors"
          :class="
            confirmReset
              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          "
          @click="handleResetClick"
        >
          <RotateCcw class="w-3.5 h-3.5" />
          <span>{{ confirmReset ? 'Confirmer ?' : 'Réinitialiser' }}</span>
        </button>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="cancel"
          >
            Annuler
          </button>
          <button
            type="button"
            :disabled="saving"
            class="px-4 py-2 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-50 transition-colors"
            @click="save"
          >
            {{ saving ? 'Enregistrement...' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import {
  Check,
  ChevronDown,
  ImagePlus,
  Minus,
  Moon,
  Palette,
  PanelLeft,
  Plus,
  RotateCcw,
  Shapes,
  SlidersHorizontal,
  Sun,
  Trash2,
  X
} from 'lucide-vue-next';
import { api } from '../api/client';
import {
  store,
  DEFAULT_UI_PREFERENCES,
  LIGHT_THEME_COLORS,
  DARK_THEME_COLORS,
  applyTheme,
  applyUiPreferences,
  saveUiPreferences,
  showToast
} from '../stores/app';

const emit = defineEmits(['close']);

const TABS = [
  { id: 'appearance', label: 'Couleurs', icon: Palette },
  { id: 'shapes', label: 'Formes', icon: Shapes },
  { id: 'layout', label: 'Disposition', icon: PanelLeft }
];

const SIDEBAR_MODES = [
  { value: 'always', label: 'Affiché', title: 'Toujours affiché' },
  { value: 'auto', label: 'Auto', title: 'Automatique (au survol du bord gauche)' },
  { value: 'hidden', label: 'Masqué', title: 'Masqué (bouton chevron)' }
];

const FIELDS = [
  {
    key: 'card_radius',
    label: 'Cartes et boîtes principales',
    description: 'Catégories, recherche, météo, horloge, RSS et bandeaux'
  },
  {
    key: 'tile_radius',
    label: 'Tuiles et cadres internes',
    description: 'Tuiles de liens/sites, vignettes météo et cadres vides'
  },
  {
    key: 'control_radius',
    label: 'Champs et boutons',
    description: 'Zone de recherche, boutons d’action et sélecteurs'
  }
];

const PRESETS = [
  { label: 'Carré', card_radius: 0, tile_radius: 0, control_radius: 0 },
  { label: 'Léger', card_radius: 6, tile_radius: 4, control_radius: 4 },
  { label: 'Moyen', card_radius: 12, tile_radius: 8, control_radius: 8 },
  { label: 'Défaut', ...DEFAULT_UI_PREFERENCES },
  { label: 'Doux', card_radius: 24, tile_radius: 18, control_radius: 18 }
];

const TEXT_SCALE_PRESETS = [
  { value: 85, label: 'Compact', previewSize: '0.75rem' },
  { value: 100, label: 'Normal', previewSize: '0.9rem' },
  { value: 115, label: 'Grand', previewSize: '1.05rem' },
  { value: 130, label: 'Très grand', previewSize: '1.2rem' }
];

const initialTheme = store.theme;
const initialPrefs = { ...store.uiPreferences };
const draft = reactive({ ...store.uiPreferences });

const activeTab = ref('appearance');
const showAdvancedRadius = ref(false);
const confirmReset = ref(false);
let resetTimer = null;

const saving = ref(false);
const error = ref('');
const fileInputRef = ref(null);
const bgImages = ref([]);
const loadingBgImages = ref(false);
const uploadingBg = ref(false);

const targetUserId = computed(() =>
  store.user?.role === 'admin' && store.activeProfileId ? store.activeProfileId : store.user?.id
);

const activeThemeColors = computed(() =>
  store.theme === 'light' ? LIGHT_THEME_COLORS : DARK_THEME_COLORS
);
const bgColorKey = computed(() =>
  store.theme === 'light' ? 'light_bg_color' : 'dark_bg_color'
);
const cardColorKey = computed(() =>
  store.theme === 'light' ? 'light_card_color' : 'dark_card_color'
);
const bgImageKey = computed(() =>
  store.theme === 'light' ? 'light_bg_image' : 'dark_bg_image'
);
const activeBgColor = computed(
  () => activeThemeColors.value.find((c) => c.value === draft[bgColorKey.value]) || activeThemeColors.value[0]
);
const activeCardColor = computed(
  () => activeThemeColors.value.find((c) => c.value === draft[cardColorKey.value]) || activeThemeColors.value[0]
);

function switchPreviewTheme(nextTheme) {
  applyTheme(nextTheme);
}

function syncUserInStore(updatedUser) {
  if (!updatedUser) return;
  if (updatedUser.id === store.user?.id) {
    store.user = updatedUser;
  }
  const idx = store.users.findIndex((u) => u.id === updatedUser.id);
  if (idx !== -1) {
    store.users[idx] = updatedUser;
  }
}

async function loadBgImages() {
  loadingBgImages.value = true;
  try {
    const res = await api.getBgImages(targetUserId.value);
    bgImages.value = res.images || [];
  } catch {
    bgImages.value = [];
  } finally {
    loadingBgImages.value = false;
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error("Impossible de lire le fichier sélectionné."));
    reader.readAsDataURL(file);
  });
}

async function onBgFileSelected(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  if (file.size > 4 * 1024 * 1024) {
    error.value = "L'image ne doit pas dépasser 4 Mo.";
    return;
  }

  uploadingBg.value = true;
  error.value = '';
  try {
    const dataUrl = await readFileAsDataUrl(file);
    const res = await api.uploadBgImage({
      data_url: dataUrl,
      original_name: file.name,
      user_id: targetUserId.value
    });
    bgImages.value = res.images || [];
    if (res.image?.filename) {
      draft[bgImageKey.value] = res.image.filename;
    }
    if (res.user) {
      syncUserInStore(res.user);
      if (initialPrefs.light_bg_image && initialPrefs.light_bg_image !== res.user.ui_preferences?.light_bg_image) {
        initialPrefs.light_bg_image = res.user.ui_preferences?.light_bg_image || null;
      }
      if (initialPrefs.dark_bg_image && initialPrefs.dark_bg_image !== res.user.ui_preferences?.dark_bg_image) {
        initialPrefs.dark_bg_image = res.user.ui_preferences?.dark_bg_image || null;
      }
    }
  } catch (err) {
    error.value = err.message || "Impossible de charger l'image.";
  } finally {
    uploadingBg.value = false;
  }
}

async function removeBgImage(img) {
  error.value = '';
  try {
    const res = await api.deleteBgImage(img.id, targetUserId.value);
    bgImages.value = res.images || [];
    if (draft.light_bg_image === img.filename) draft.light_bg_image = null;
    if (draft.dark_bg_image === img.filename) draft.dark_bg_image = null;
    if (initialPrefs.light_bg_image === img.filename) initialPrefs.light_bg_image = null;
    if (initialPrefs.dark_bg_image === img.filename) initialPrefs.dark_bg_image = null;
    if (res.user) {
      syncUserInStore(res.user);
    }
  } catch (err) {
    error.value = err.message || "Impossible de supprimer l'image.";
  }
}

function onKeyDown(e) {
  if (e.key === 'Escape') {
    cancel();
  }
}

onMounted(() => {
  loadBgImages();
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
  if (resetTimer) clearTimeout(resetTimer);
});

watch(
  draft,
  (val) => {
    applyUiPreferences(val);
  },
  { deep: true }
);

function isPresetActive(preset) {
  return (
    draft.card_radius === preset.card_radius &&
    draft.tile_radius === preset.tile_radius &&
    draft.control_radius === preset.control_radius
  );
}

function applyPreset(preset) {
  draft.card_radius = preset.card_radius;
  draft.tile_radius = preset.tile_radius;
  draft.control_radius = preset.control_radius;
}

function handleResetClick() {
  if (!confirmReset.value) {
    confirmReset.value = true;
    if (resetTimer) clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      confirmReset.value = false;
    }, 3000);
    return;
  }
  confirmReset.value = false;
  if (resetTimer) clearTimeout(resetTimer);
  resetToDefaults();
}

function resetToDefaults() {
  applyPreset(DEFAULT_UI_PREFERENCES);
  draft.text_scale = DEFAULT_UI_PREFERENCES.text_scale;
  draft.show_topbar_labels = DEFAULT_UI_PREFERENCES.show_topbar_labels;
  draft.sidebar_mode = DEFAULT_UI_PREFERENCES.sidebar_mode;
  draft.light_bg_color = DEFAULT_UI_PREFERENCES.light_bg_color;
  draft.light_card_color = DEFAULT_UI_PREFERENCES.light_card_color;
  draft.dark_bg_color = DEFAULT_UI_PREFERENCES.dark_bg_color;
  draft.dark_card_color = DEFAULT_UI_PREFERENCES.dark_card_color;
  draft.card_opacity = DEFAULT_UI_PREFERENCES.card_opacity;
  draft.light_bg_image = DEFAULT_UI_PREFERENCES.light_bg_image;
  draft.dark_bg_image = DEFAULT_UI_PREFERENCES.dark_bg_image;
  draft.bg_image_opacity = DEFAULT_UI_PREFERENCES.bg_image_opacity;
  draft.bg_image_scale = DEFAULT_UI_PREFERENCES.bg_image_scale;
}

function cancel() {
  applyTheme(initialTheme);
  applyUiPreferences(initialPrefs);
  emit('close');
}

async function save() {
  saving.value = true;
  error.value = '';
  try {
    await saveUiPreferences({ ...draft });
    if (store.theme !== initialTheme && targetUserId.value === store.user?.id) {
      try {
        const res = await api.updateMyPreferences({ theme: store.theme });
        if (res?.user) {
          syncUserInStore(res.user);
        }
      } catch {
        // Ne pas bloquer la fermeture si seule la sauvegarde du thème échoue
      }
    }
    showToast("Options d'affichage enregistrées.", 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || "Impossible d'enregistrer les options d'affichage.";
  } finally {
    saving.value = false;
  }
}
</script>
