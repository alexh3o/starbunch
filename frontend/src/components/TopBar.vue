<template>
  <header class="sticky top-0 z-30 sb-topbar-surface border-b border-slate-200 dark:border-slate-800/80 transition-colors">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
      <!-- Marque -->
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400">
          <Compass class="w-5 h-5" />
        </div>
        <div>
          <h1 class="text-lg font-bold text-slate-900 dark:text-white leading-tight tracking-tight">Starbunch</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400 leading-tight">
            {{ $t('topbar.connectedAs') }} <span class="text-slate-700 dark:text-slate-200 font-medium">{{ store.user?.display_name }}</span>
          </p>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex flex-wrap items-center gap-2">
        <!-- Sélecteur de profil réservé à l'admin -->
        <div
          v-if="isAdmin && store.users.length > 0"
          class="flex items-center gap-2 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-xl px-2.5 py-1.5"
        >
          <span class="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">{{ $t('topbar.profile') }}</span>
          <select
            :value="store.activeProfileId"
            class="bg-transparent text-sm text-slate-800 dark:text-slate-100 font-medium focus:outline-none cursor-pointer pr-1"
            @change="onProfileChange"
          >
            <option
              v-for="member in store.users"
              :key="member.id"
              :value="member.id"
              class="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {{ member.display_name }}{{ member.is_locked ? ` (${$t('topbar.lockedTag')})` : '' }}{{ member.id === store.user?.id ? ` (${$t('topbar.meTag')})` : '' }}
            </option>
          </select>
        </div>

        <!-- Bouton + Carte (en mode édition) -->
        <button
          v-if="canEditCurrentProfile && store.editMode && store.view === 'home'"
          type="button"
          :title="$t('topbar.addCard')"
          class="inline-flex items-center justify-center gap-2 sb-control bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm font-medium transition-colors"
          :class="showLabels ? 'h-10 px-3.5' : 'w-10 h-10'"
          @click="$emit('add-card')"
        >
          <Plus class="w-[18px] h-[18px] shrink-0" />
          <span v-if="showLabels">{{ $t('topbar.addCard') }}</span>
        </button>

        <!-- Bouton Options d'affichage (en mode édition) -->
        <button
          v-if="canEditCurrentProfile && store.editMode && store.view === 'home'"
          type="button"
          :title="$t('topbar.displayOptions')"
          class="inline-flex items-center justify-center gap-2 sb-control bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          :class="showLabels ? 'h-10 px-3.5' : 'w-10 h-10'"
          @click="$emit('open-display-options')"
        >
          <SlidersHorizontal class="w-[18px] h-[18px] shrink-0" />
          <span v-if="showLabels">{{ $t('topbar.displayOptions') }}</span>
        </button>

        <!-- Sélecteur de langue (en mode édition) -->
        <LanguageSelector
          v-if="canEditCurrentProfile && store.editMode && store.view === 'home'"
          :compact="!showLabels"
        />

        <!-- Bascule Mode Édition (tous les utilisateurs éditables, dont admin) -->
        <button
          v-if="canEditCurrentProfile && store.view === 'home'"
          type="button"
          :title="store.editMode ? $t('topbar.finishEdit') : $t('topbar.edit')"
          class="inline-flex items-center justify-center gap-2 sb-control text-sm font-medium border transition-colors"
          :class="[
            showLabels ? 'h-10 px-3.5' : 'w-10 h-10',
            store.editMode
              ? 'bg-sky-500 text-white dark:text-slate-950 border-sky-400 hover:bg-sky-400'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-950 dark:hover:text-white'
          ]"
          @click="store.editMode = !store.editMode"
        >
          <Check v-if="store.editMode" class="w-[18px] h-[18px] shrink-0" />
          <Pencil v-else class="w-[18px] h-[18px] shrink-0" />
          <span v-if="showLabels">{{ store.editMode ? $t('topbar.done') : $t('topbar.edit') }}</span>
        </button>

        <!-- Bouton retour Accueil (lorsqu'une vue Sites/Catégories est ouverte) -->
        <button
          v-if="canCreateSites && store.view !== 'home'"
          type="button"
          :title="$t('topbar.home')"
          class="inline-flex items-center justify-center gap-2 sb-control bg-sky-500 hover:bg-sky-400 border border-sky-400 text-white dark:text-slate-950 text-sm font-medium transition-colors"
          :class="showLabels ? 'h-10 w-10 sm:w-auto sm:px-3.5' : 'w-10 h-10'"
          @click="store.view = 'home'"
        >
          <Home class="w-[18px] h-[18px] shrink-0" />
          <span v-if="showLabels" class="hidden sm:inline">{{ $t('topbar.home') }}</span>
        </button>

        <!-- Bascule Thème Clair / Sombre -->
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 sb-control bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          :class="showLabels ? 'h-10 w-10 sm:w-auto sm:px-3.5' : 'w-10 h-10'"
          :title="store.theme === 'dark' ? $t('theme.switchToLight') : $t('theme.switchToDark')"
          @click="toggleTheme"
        >
          <Sun v-if="store.theme === 'dark'" class="w-[18px] h-[18px] shrink-0" />
          <Moon v-else class="w-[18px] h-[18px] shrink-0" />
          <span v-if="showLabels" class="hidden sm:inline">{{ store.theme === 'dark' ? $t('theme.light') : $t('theme.dark') }}</span>
        </button>

        <!-- Déconnexion -->
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 sb-control bg-white dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 text-sm font-medium transition-colors"
          :class="showLabels ? 'h-10 px-3.5' : 'w-10 h-10'"
          :title="$t('topbar.logout')"
          @click="logout"
        >
          <LogOut class="w-[18px] h-[18px] shrink-0" />
          <span v-if="showLabels">{{ $t('topbar.logoutShort') }}</span>
        </button>
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue';
import {
  Check,
  Compass,
  Home,
  LogOut,
  Moon,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sun
} from 'lucide-vue-next';
import { store, isAdmin, canEditCurrentProfile, canCreateSites, selectProfile, logout, toggleTheme } from '../stores/app';
import LanguageSelector from './LanguageSelector.vue';

const showLabels = computed(() => store.uiPreferences?.show_topbar_labels !== false);

defineEmits(['add-card', 'open-display-options']);

function onProfileChange(event) {
  selectProfile(event.target.value);
}
</script>
