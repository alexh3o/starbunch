<template>
  <div
    class="fixed inset-0 z-50 flex justify-end bg-black/20 dark:bg-black/40 transition-opacity"
    @click.self="cancel"
  >
    <aside
      class="w-full max-w-[440px] h-full flex flex-col bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-l border-slate-200 dark:border-slate-800 shadow-2xl"
      role="dialog"
      aria-modal="true"
      :aria-label="$t('display.title')"
    >
      <!-- En-tête -->
      <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
            <SlidersHorizontal class="w-4 h-4" />
          </div>
          <div class="min-w-0">
            <h3 class="text-base font-semibold text-slate-900 dark:text-white truncate">
              {{ $t('display.title') }}
            </h3>
            <p class="text-[0.7rem] text-slate-500 dark:text-slate-400 truncate">
              {{ $t('display.subtitle') }}
            </p>
          </div>
        </div>
        <button
          type="button"
          :title="$t('common.close')"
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
            <span class="truncate">{{ $t(tab.labelKey) }}</span>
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
                {{ $t('display.editingTheme') }}
              </span>
              <span class="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                {{ $t('display.themeSpecificHint') }}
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
                <span>{{ $t('display.lightTheme') }}</span>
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
                <span>{{ $t('display.darkTheme') }}</span>
              </button>
            </div>
          </div>

          <!-- Couleur de fond (pastilles graphiques) -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {{ $t('display.backgroundLabel') }}
              </span>
              <span class="text-xs font-medium text-slate-700 dark:text-slate-200">
                {{ activeBgColor.isCustom ? activeBgColor.label : $t('display.colors.' + activeBgColor.value) }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                v-for="color in activeThemeColors"
                :key="`bg-${color.value}`"
                type="button"
                :title="$t('display.colors.' + color.value)"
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
              <label
                :title="$t('display.customColorTitle')"
                class="relative w-9 h-9 rounded-lg border transition-transform hover:scale-105 flex items-center justify-center cursor-pointer overflow-hidden"
                :class="
                  activeBgColor.isCustom
                    ? 'border-sky-500 ring-2 ring-sky-500/40 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105'
                    : 'border-dashed border-slate-400 dark:border-slate-600 bg-gradient-to-br from-rose-400/20 via-sky-400/20 to-emerald-400/20'
                "
                :style="activeBgColor.isCustom ? { backgroundColor: activeBgColor.hex } : undefined"
              >
                <Check
                  v-if="activeBgColor.isCustom"
                  class="w-4 h-4 text-sky-500 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] pointer-events-none"
                />
                <Plus
                  v-else
                  class="w-4 h-4 text-slate-600 dark:text-slate-300 pointer-events-none"
                />
                <input
                  type="color"
                  :value="activeBgColor.hex"
                  class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  @input="draft[bgColorKey] = $event.target.value"
                />
              </label>
            </div>
          </div>

          <!-- Couleur des cartes (pastilles graphiques) -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {{ $t('display.cardBackgroundLabel') }}
              </span>
              <span class="text-xs font-medium text-slate-700 dark:text-slate-200">
                {{ activeCardColor.isCustom ? activeCardColor.label : $t('display.colors.' + activeCardColor.value) }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                v-for="color in activeThemeColors"
                :key="`card-${color.value}`"
                type="button"
                :title="$t('display.colors.' + color.value)"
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
              <label
                :title="$t('display.customColorTitle')"
                class="relative w-9 h-9 rounded-lg border transition-transform hover:scale-105 flex items-center justify-center cursor-pointer overflow-hidden"
                :class="
                  activeCardColor.isCustom
                    ? 'border-sky-500 ring-2 ring-sky-500/40 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105'
                    : 'border-dashed border-slate-400 dark:border-slate-600 bg-gradient-to-br from-rose-400/20 via-sky-400/20 to-emerald-400/20'
                "
                :style="activeCardColor.isCustom ? { backgroundColor: activeCardColor.hex } : undefined"
              >
                <Check
                  v-if="activeCardColor.isCustom"
                  class="w-4 h-4 text-sky-500 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] pointer-events-none"
                />
                <Plus
                  v-else
                  class="w-4 h-4 text-slate-600 dark:text-slate-300 pointer-events-none"
                />
                <input
                  type="color"
                  :value="activeCardColor.hex"
                  class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  @input="draft[cardColorKey] = $event.target.value"
                />
              </label>
            </div>
          </div>

          <!-- Opacité (Cartes, Tuiles, Barres) -->
          <div class="space-y-2.5">
            <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {{ $t('display.opacity') }}
            </div>
            <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 space-y-3">
              <!-- Ligne 1 : Cartes (fond + bordures) -->
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="inline-flex items-center gap-1 min-w-0" :title="$t('display.cardOpacityHint')">
                      <span class="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{{ $t('display.opacityCardsBg') }}</span>
                      <Info class="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-help shrink-0" />
                    </div>
                    <span class="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[0.6875rem] font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                      {{ draft[cardOpacityKey] }} %
                    </span>
                  </div>
                  <input
                    v-model.number="draft[cardOpacityKey]"
                    type="range"
                    min="20"
                    max="100"
                    step="5"
                    class="w-full accent-sky-500 cursor-pointer"
                  />
                </div>

                <div class="space-y-1 min-w-0">
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="inline-flex items-center gap-1 min-w-0" :title="$t('display.cardBorderOpacityHint')">
                      <span class="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{{ $t('display.opacityCardsBorders') }}</span>
                      <Info class="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-help shrink-0" />
                    </div>
                    <span class="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[0.6875rem] font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                      {{ draft[cardBorderOpacityKey] }} %
                    </span>
                  </div>
                  <input
                    v-model.number="draft[cardBorderOpacityKey]"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    class="w-full accent-sky-500 cursor-pointer"
                  />
                </div>
              </div>

              <!-- Ligne 2 : Tuiles (fond + bordures) -->
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="inline-flex items-center gap-1 min-w-0" :title="$t('display.tileOpacityHint')">
                      <span class="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{{ $t('display.opacityTilesBg') }}</span>
                      <Info class="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-help shrink-0" />
                    </div>
                    <span class="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[0.6875rem] font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                      {{ draft[tileOpacityKey] }} %
                    </span>
                  </div>
                  <input
                    v-model.number="draft[tileOpacityKey]"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    class="w-full accent-sky-500 cursor-pointer"
                  />
                </div>

                <div class="space-y-1 min-w-0">
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="inline-flex items-center gap-1 min-w-0" :title="$t('display.tileBorderOpacityHint')">
                      <span class="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{{ $t('display.opacityTilesBorders') }}</span>
                      <Info class="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-help shrink-0" />
                    </div>
                    <span class="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[0.6875rem] font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                      {{ draft[tileBorderOpacityKey] }} %
                    </span>
                  </div>
                  <input
                    v-model.number="draft[tileBorderOpacityKey]"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    class="w-full accent-sky-500 cursor-pointer"
                  />
                </div>
              </div>

              <!-- Ligne 3 : Barres + Bordures icônes barres -->
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="inline-flex items-center gap-1 min-w-0" :title="$t('display.barsOpacityHint')">
                      <span class="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{{ $t('display.opacityBars') }}</span>
                      <Info class="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-help shrink-0" />
                    </div>
                    <span class="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[0.6875rem] font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                      {{ draft[barsOpacityKey] }} %
                    </span>
                  </div>
                  <input
                    v-model.number="draft[barsOpacityKey]"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    class="w-full accent-sky-500 cursor-pointer"
                  />
                </div>

                <div class="space-y-1 min-w-0">
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="inline-flex items-center gap-1 min-w-0" :title="$t('display.barsBorderOpacityHint')">
                      <span class="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{{ $t('display.opacityBarsIconsBorders') }}</span>
                      <Info class="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-help shrink-0" />
                    </div>
                    <span class="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[0.6875rem] font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                      {{ draft[barsBorderOpacityKey] }} %
                    </span>
                  </div>
                  <input
                    v-model.number="draft[barsBorderOpacityKey]"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    class="w-full accent-sky-500 cursor-pointer"
                  />
                </div>
              </div>

              <!-- Flou d'arrière-plan (cartes et barres) -->
              <div class="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div class="flex items-center justify-between gap-2">
                  <div class="inline-flex items-center gap-1.5" :title="$t('display.blurHint')">
                    <span class="text-xs font-medium text-slate-800 dark:text-slate-200">{{ $t('display.blurLabel') }}</span>
                    <Info class="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-help shrink-0" />
                  </div>
                  <span class="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                    {{ draft[cardBlurKey] }} px
                  </span>
                </div>
                <input
                  v-model.number="draft[cardBlurKey]"
                  type="range"
                  min="0"
                  max="24"
                  step="1"
                  class="w-full accent-sky-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <!-- Image de fond (motif ou fond d'écran) -->
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 space-y-3">
            <!-- Sélecteur de mode en haut du cadre -->
            <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {{ $t('display.bgModeLabel') }}
              </span>
              <div class="inline-flex p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/70 dark:border-slate-700/70">
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-md text-[0.7rem] font-medium transition-colors"
                  :class="
                    draft[bgModeKey] === 'pattern'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  "
                  @click="draft[bgModeKey] = 'pattern'"
                >
                  {{ $t('display.bgModePattern') }}
                </button>
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-md text-[0.7rem] font-medium transition-colors"
                  :class="
                    draft[bgModeKey] === 'wallpaper'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  "
                  @click="draft[bgModeKey] = 'wallpaper'"
                >
                  {{ $t('display.bgModeWallpaper') }}
                </button>
              </div>
            </div>

            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {{
                    $t(
                      draft[bgModeKey] === 'wallpaper'
                        ? store.theme === 'light'
                          ? 'display.bgWallpaperLight'
                          : 'display.bgWallpaperDark'
                        : store.theme === 'light'
                          ? 'display.bgPatternLight'
                          : 'display.bgPatternDark'
                    )
                  }}
                </div>
                <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                  {{ $t('display.bgImageFormats') }}
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  v-if="draft[activeBgImageKey]"
                  type="button"
                  class="px-2 py-1 rounded-lg text-[0.7rem] font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  @click="draft[activeBgImageKey] = null"
                >
                  {{ $t('common.remove') }}
                </button>
                <button
                  type="button"
                  :disabled="uploadingBg"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[0.7rem] font-medium bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-700 dark:text-sky-300 disabled:opacity-50 transition-colors"
                  @click="fileInputRef?.click()"
                >
                  <ImagePlus class="w-3.5 h-3.5" />
                  <span>{{ uploadingBg ? $t('display.uploading') : $t('common.import') }}</span>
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
              {{ $t('display.loadingImages') }}
            </div>
            <div v-else-if="bgImages.length > 0" class="grid grid-cols-5 gap-2">
              <div
                v-for="img in bgImages"
                :key="img.id"
                class="group relative aspect-square rounded-lg border overflow-hidden cursor-pointer transition-all"
                :class="
                  draft[activeBgImageKey] === img.filename
                    ? 'border-sky-500 ring-2 ring-sky-500/40'
                    : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                "
                :title="img.original_name || $t('display.selectBgTitle')"
                :style="{
                  backgroundColor: activeBgColor.hex,
                  backgroundImage: `url('${img.url}')`,
                  backgroundRepeat: draft[bgModeKey] === 'wallpaper' ? 'no-repeat' : 'repeat',
                  backgroundPosition: draft[bgModeKey] === 'wallpaper' ? 'center' : '0 0',
                  backgroundSize: draft[bgModeKey] === 'wallpaper' ? 'cover' : '28px auto'
                }"
                @click="draft[activeBgImageKey] = img.filename"
              >
                <button
                  type="button"
                  :title="$t('display.deleteBgTitle')"
                  class="absolute top-1 right-1 p-0.5 rounded bg-slate-950/75 text-white opacity-0 group-hover:opacity-100 hover:bg-rose-600 transition-opacity"
                  @click.stop="removeBgImage(img)"
                >
                  <Trash2 class="w-3 h-3" />
                </button>
              </div>
            </div>
            <p v-else class="text-[0.6875rem] text-slate-400 dark:text-slate-500 italic">
              {{ $t(draft[bgModeKey] === 'wallpaper' ? 'display.noWallpapers' : 'display.noImages') }}
            </p>

            <!-- Réglages de l'image de fond active -->
            <div v-if="draft[activeBgImageKey]" class="grid gap-3 pt-2 border-t border-slate-200 dark:border-slate-800" :class="draft[bgModeKey] === 'pattern' ? 'grid-cols-2' : 'grid-cols-1'">
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[0.7rem]">
                  <span class="font-medium text-slate-700 dark:text-slate-300">{{ $t('display.opacity') }}</span>
                  <span class="font-semibold tabular-nums text-sky-600 dark:text-sky-400">{{ draft[bgImageOpacityKey] }} %</span>
                </div>
                <input
                  v-model.number="draft[bgImageOpacityKey]"
                  type="range"
                  min="5"
                  max="100"
                  step="1"
                  class="w-full accent-sky-500 cursor-pointer"
                />
              </div>
              <div v-if="draft[bgModeKey] === 'pattern'" class="space-y-1">
                <div class="flex items-center justify-between text-[0.7rem]">
                  <span class="font-medium text-slate-700 dark:text-slate-300">{{ $t('display.scale') }}</span>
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
                {{ $t('display.radiusStyle') }}
              </span>
              <span class="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                {{ $t('display.radiusStyleHint') }}
              </span>
            </div>
            <div class="grid grid-cols-5 gap-2">
              <button
                v-for="preset in PRESETS"
                :key="preset.labelKey"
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
                  {{ $t(preset.labelKey) }}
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
              <span>{{ $t('display.customizeEachElement') }}</span>
              <ChevronDown
                class="w-4 h-4 text-slate-400 transition-transform duration-200"
                :class="{ 'rotate-180': showAdvancedRadius }"
              />
            </button>

            <div v-if="showAdvancedRadius" class="p-3.5 space-y-3.5 bg-white dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800">
              <div v-for="field in FIELDS" :key="field.key" class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <div class="text-xs font-medium text-slate-800 dark:text-slate-200">{{ $t(field.labelKey) }}</div>
                    <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400">{{ $t(field.descriptionKey) }}</div>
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
                  {{ $t('display.textSize') }}
                </div>
                <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
                  {{ $t('display.textSizeHint') }}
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
                <span class="text-[0.65rem] font-medium">{{ $t(scaleOpt.labelKey) }}</span>
              </button>
            </div>

            <!-- Ajustement fin -->
            <div class="flex items-center gap-2 pt-1">
              <button
                type="button"
                :title="$t('display.decreaseTextSize')"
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
                :title="$t('display.increaseTextSize')"
                :disabled="draft.text_scale >= 135"
                class="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                @click="draft.text_scale = Math.min(135, draft.text_scale + 5)"
              >
                <Plus class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <!-- Icônes plus grandes -->
          <button
            type="button"
            role="switch"
            :aria-checked="draft.large_tile_icons"
            class="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition-colors text-left"
            @click="draft.large_tile_icons = !draft.large_tile_icons"
          >
            <div>
              <div class="text-xs font-medium text-slate-900 dark:text-white">
                {{ $t('display.largeTileIcons') }}
              </div>
              <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
                {{ $t('display.largeTileIconsHint') }}
              </div>
            </div>
            <span
              class="relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200"
              :class="draft.large_tile_icons ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'"
            >
              <span
                class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200"
                :class="draft.large_tile_icons ? 'translate-x-5' : 'translate-x-0'"
              />
            </span>
          </button>
        </template>

        <!-- ONGLET 3 : DISPOSITION -->
        <template v-else-if="activeTab === 'layout'">
          <!-- Barre latérale gauche avec mini-wireframes -->
          <div class="space-y-2.5">
            <div>
              <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {{ $t('display.leftSidebar') }}
              </div>
              <div class="text-[0.7rem] text-slate-500 dark:text-slate-400 mt-0.5">
                {{ $t('display.leftSidebarHint') }}
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2.5">
              <button
                v-for="opt in SIDEBAR_MODES"
                :key="opt.value"
                type="button"
                :title="$t(opt.titleKey)"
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
                    v-if="opt.value === 'manual'"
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
                <span class="text-xs font-medium">{{ $t(opt.labelKey) }}</span>
              </button>
            </div>
          </div>

          <!-- Barre du haut (Toggle switches) -->
          <div class="space-y-2.5">
            <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {{ $t('display.topBar') }}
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
                  {{ $t('display.showTopbarLabels') }}
                </div>
                <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
                  {{ $t('display.showTopbarLabelsHint') }}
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

            <div class="rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 transition-colors">
              <button
                type="button"
                role="switch"
                :aria-checked="draft.show_topbar_clock"
                class="w-full flex items-center justify-between gap-3 p-3.5 text-left"
                @click="draft.show_topbar_clock = !draft.show_topbar_clock"
              >
                <div>
                  <div class="text-xs font-medium text-slate-900 dark:text-white">
                    {{ $t('display.showTopbarClock') }}
                  </div>
                  <div class="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
                    {{ $t('display.showTopbarClockHint') }}
                  </div>
                </div>
                <span
                  class="relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200"
                  :class="draft.show_topbar_clock ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'"
                >
                  <span
                    class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200"
                    :class="draft.show_topbar_clock ? 'translate-x-5' : 'translate-x-0'"
                  />
                </span>
              </button>

              <div
                class="px-3.5 pb-3.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-3"
                :class="{ 'opacity-50 pointer-events-none': !draft.show_topbar_clock }"
              >
                <span class="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {{ $t('display.topbarClockFormat') }}
                </span>
                <div class="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <button
                    v-for="fmt in ['24h', '12h']"
                    :key="fmt"
                    type="button"
                    :disabled="!draft.show_topbar_clock"
                    class="px-3 py-1 rounded-md text-xs font-medium transition-colors"
                    :class="
                      draft.topbar_clock_format === fmt
                        ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border border-transparent'
                    "
                    @click="draft.topbar_clock_format = fmt"
                  >
                    {{ fmt }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Zoom des tuiles au survol -->
          <div class="space-y-2.5">
            <div>
              <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {{ $t('display.tileHoverScaleLabel') }}
              </div>
              <div class="text-[0.7rem] text-slate-500 dark:text-slate-400 mt-0.5">
                {{ $t('display.tileHoverScaleHint') }}
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="opt in TILE_HOVER_SCALES"
                :key="opt.value"
                type="button"
                class="py-2 px-2.5 rounded-xl border text-xs font-medium transition-colors"
                :class="
                  draft.tile_hover_scale === opt.value
                    ? 'bg-sky-500/15 border-sky-500/60 text-sky-700 dark:text-sky-300 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-600'
                "
                @click="draft.tile_hover_scale = opt.value"
              >
                {{ $t(opt.labelKey) }}
              </button>
            </div>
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
          <span>{{ confirmReset ? $t('display.confirmReset') : $t('display.reset') }}</span>
        </button>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="cancel"
          >
            {{ $t('common.cancel') }}
          </button>
          <button
            type="button"
            :disabled="saving"
            class="px-4 py-2 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-50 transition-colors"
            @click="save"
          >
            {{ saving ? $t('common.saving') : $t('common.save') }}
          </button>
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  Check,
  ChevronDown,
  ImagePlus,
  Info,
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
  resolveThemeColor,
  saveUiPreferences,
  showToast
} from '../stores/app';

const { t } = useI18n();

const emit = defineEmits(['close']);

const TABS = [
  { id: 'appearance', labelKey: 'display.tabs.colors', icon: Palette },
  { id: 'shapes', labelKey: 'display.tabs.shapes', icon: Shapes },
  { id: 'layout', labelKey: 'display.tabs.layout', icon: PanelLeft }
];

const SIDEBAR_MODES = [
  { value: 'manual', labelKey: 'display.sidebarModes.manualLabel', titleKey: 'display.sidebarModes.manualTitle' },
  { value: 'auto', labelKey: 'display.sidebarModes.autoLabel', titleKey: 'display.sidebarModes.autoTitle' },
  { value: 'hidden', labelKey: 'display.sidebarModes.hiddenLabel', titleKey: 'display.sidebarModes.hiddenTitle' }
];

const TILE_HOVER_SCALES = [
  { value: 'none', labelKey: 'display.tileHoverScales.none' },
  { value: 'light', labelKey: 'display.tileHoverScales.light' },
  { value: 'normal', labelKey: 'display.tileHoverScales.normal' }
];

const FIELDS = [
  {
    key: 'card_radius',
    labelKey: 'display.fields.cardRadiusLabel',
    descriptionKey: 'display.fields.cardRadiusDesc'
  },
  {
    key: 'tile_radius',
    labelKey: 'display.fields.tileRadiusLabel',
    descriptionKey: 'display.fields.tileRadiusDesc'
  },
  {
    key: 'control_radius',
    labelKey: 'display.fields.controlRadiusLabel',
    descriptionKey: 'display.fields.controlRadiusDesc'
  }
];

const PRESETS = [
  { labelKey: 'display.radiusPresets.square', card_radius: 0, tile_radius: 0, control_radius: 0 },
  { labelKey: 'display.radiusPresets.slight', card_radius: 6, tile_radius: 4, control_radius: 4 },
  { labelKey: 'display.radiusPresets.medium', card_radius: 12, tile_radius: 8, control_radius: 8 },
  { labelKey: 'display.radiusPresets.default', ...DEFAULT_UI_PREFERENCES },
  { labelKey: 'display.radiusPresets.soft', card_radius: 24, tile_radius: 18, control_radius: 18 }
];

const TEXT_SCALE_PRESETS = [
  { value: 85, labelKey: 'display.textScale.compact', previewSize: '0.75rem' },
  { value: 100, labelKey: 'display.textScale.normal', previewSize: '0.9rem' },
  { value: 115, labelKey: 'display.textScale.large', previewSize: '1.05rem' },
  { value: 130, labelKey: 'display.textScale.xlarge', previewSize: '1.2rem' }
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
const bgModeKey = computed(() =>
  store.theme === 'light' ? 'light_bg_mode' : 'dark_bg_mode'
);
const cardOpacityKey = computed(() =>
  store.theme === 'light' ? 'light_card_opacity' : 'dark_card_opacity'
);
const cardBorderOpacityKey = computed(() =>
  store.theme === 'light' ? 'light_card_border_opacity' : 'dark_card_border_opacity'
);
const cardBlurKey = computed(() =>
  store.theme === 'light' ? 'light_card_blur' : 'dark_card_blur'
);
const tileOpacityKey = computed(() =>
  store.theme === 'light' ? 'light_tile_opacity' : 'dark_tile_opacity'
);
const tileBorderOpacityKey = computed(() =>
  store.theme === 'light' ? 'light_tile_border_opacity' : 'dark_tile_border_opacity'
);
const barsOpacityKey = computed(() =>
  store.theme === 'light' ? 'light_bars_opacity' : 'dark_bars_opacity'
);
const barsBorderOpacityKey = computed(() =>
  store.theme === 'light' ? 'light_bars_border_opacity' : 'dark_bars_border_opacity'
);
const bgImageOpacityKey = computed(() =>
  store.theme === 'light' ? 'light_bg_image_opacity' : 'dark_bg_image_opacity'
);
const activeBgImageKey = computed(() => {
  const isLight = store.theme === 'light';
  if (draft[bgModeKey.value] === 'wallpaper') {
    return isLight ? 'light_wallpaper_image' : 'dark_wallpaper_image';
  }
  return isLight ? 'light_bg_image' : 'dark_bg_image';
});
const activeBgColor = computed(() => resolveThemeColor(draft[bgColorKey.value], store.theme));
const activeCardColor = computed(() => resolveThemeColor(draft[cardColorKey.value], store.theme));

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
    const res = await api.getBgImages(targetUserId.value, draft[bgModeKey.value]);
    bgImages.value = res.images || [];
  } catch {
    bgImages.value = [];
  } finally {
    loadingBgImages.value = false;
  }
}

watch(
  () => draft[bgModeKey.value],
  () => {
    loadBgImages();
  }
);

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(t('display.readFileError')));
    reader.readAsDataURL(file);
  });
}

async function onBgFileSelected(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  if (file.size > 8 * 1024 * 1024) {
    error.value = t('display.imageTooLarge');
    return;
  }

  uploadingBg.value = true;
  error.value = '';
  try {
    const mode = draft[bgModeKey.value];
    const dataUrl = await readFileAsDataUrl(file);
    const res = await api.uploadBgImage({
      data_url: dataUrl,
      original_name: file.name,
      mode,
      user_id: targetUserId.value
    });
    bgImages.value = res.images || [];
    if (res.image?.filename) {
      draft[activeBgImageKey.value] = res.image.filename;
    }
    if (res.user) {
      syncUserInStore(res.user);
      for (const key of ['light_bg_image', 'dark_bg_image', 'light_wallpaper_image', 'dark_wallpaper_image']) {
        if (initialPrefs[key] && initialPrefs[key] !== res.user.ui_preferences?.[key]) {
          initialPrefs[key] = res.user.ui_preferences?.[key] || null;
        }
      }
    }
  } catch (err) {
    error.value = err.message || t('display.uploadError');
  } finally {
    uploadingBg.value = false;
  }
}

async function removeBgImage(img) {
  error.value = '';
  try {
    const res = await api.deleteBgImage(img.id, targetUserId.value);
    bgImages.value = res.images || [];
    for (const key of ['light_bg_image', 'dark_bg_image', 'light_wallpaper_image', 'dark_wallpaper_image']) {
      if (draft[key] === img.filename) draft[key] = null;
      if (initialPrefs[key] === img.filename) initialPrefs[key] = null;
    }
    if (res.user) {
      syncUserInStore(res.user);
    }
  } catch (err) {
    error.value = err.message || t('display.deleteError');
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
  draft.show_topbar_clock = DEFAULT_UI_PREFERENCES.show_topbar_clock;
  draft.topbar_clock_format = DEFAULT_UI_PREFERENCES.topbar_clock_format;
  draft.sidebar_mode = DEFAULT_UI_PREFERENCES.sidebar_mode;
  draft.light_bg_color = DEFAULT_UI_PREFERENCES.light_bg_color;
  draft.light_card_color = DEFAULT_UI_PREFERENCES.light_card_color;
  draft.dark_bg_color = DEFAULT_UI_PREFERENCES.dark_bg_color;
  draft.dark_card_color = DEFAULT_UI_PREFERENCES.dark_card_color;
  draft.light_card_opacity = DEFAULT_UI_PREFERENCES.light_card_opacity;
  draft.dark_card_opacity = DEFAULT_UI_PREFERENCES.dark_card_opacity;
  draft.light_card_border_opacity = DEFAULT_UI_PREFERENCES.light_card_border_opacity;
  draft.dark_card_border_opacity = DEFAULT_UI_PREFERENCES.dark_card_border_opacity;
  draft.light_card_blur = DEFAULT_UI_PREFERENCES.light_card_blur;
  draft.dark_card_blur = DEFAULT_UI_PREFERENCES.dark_card_blur;
  draft.light_tile_opacity = DEFAULT_UI_PREFERENCES.light_tile_opacity;
  draft.dark_tile_opacity = DEFAULT_UI_PREFERENCES.dark_tile_opacity;
  draft.light_tile_border_opacity = DEFAULT_UI_PREFERENCES.light_tile_border_opacity;
  draft.dark_tile_border_opacity = DEFAULT_UI_PREFERENCES.dark_tile_border_opacity;
  draft.light_bars_opacity = DEFAULT_UI_PREFERENCES.light_bars_opacity;
  draft.dark_bars_opacity = DEFAULT_UI_PREFERENCES.dark_bars_opacity;
  draft.light_bars_border_opacity = DEFAULT_UI_PREFERENCES.light_bars_border_opacity;
  draft.dark_bars_border_opacity = DEFAULT_UI_PREFERENCES.dark_bars_border_opacity;
  draft.tile_hover_scale = DEFAULT_UI_PREFERENCES.tile_hover_scale;
  draft.large_tile_icons = DEFAULT_UI_PREFERENCES.large_tile_icons;
  draft.light_bg_image = DEFAULT_UI_PREFERENCES.light_bg_image;
  draft.dark_bg_image = DEFAULT_UI_PREFERENCES.dark_bg_image;
  draft.light_wallpaper_image = DEFAULT_UI_PREFERENCES.light_wallpaper_image;
  draft.dark_wallpaper_image = DEFAULT_UI_PREFERENCES.dark_wallpaper_image;
  draft.light_bg_mode = DEFAULT_UI_PREFERENCES.light_bg_mode;
  draft.dark_bg_mode = DEFAULT_UI_PREFERENCES.dark_bg_mode;
  draft.light_bg_image_opacity = DEFAULT_UI_PREFERENCES.light_bg_image_opacity;
  draft.dark_bg_image_opacity = DEFAULT_UI_PREFERENCES.dark_bg_image_opacity;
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
    showToast(t('display.savedToast'), 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || t('display.saveError');
  } finally {
    saving.value = false;
  }
}
</script>
