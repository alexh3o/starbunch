<template>
  <header class="sticky top-0 z-30 backdrop-blur-md bg-white/85 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800/80 transition-colors">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
      <!-- Marque -->
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400">
          <Compass class="w-5 h-5" />
        </div>
        <div>
          <h1 class="text-lg font-bold text-slate-900 dark:text-white leading-tight tracking-tight">StartBunch</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400 leading-tight">
            Connecté : <span class="text-slate-700 dark:text-slate-200 font-medium">{{ store.user?.display_name }}</span>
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
          <span class="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">Profil :</span>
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
              {{ member.display_name }} {{ member.is_locked ? '(verrouillé)' : '' }}{{ member.id === store.user?.id ? ' (moi)' : '' }}
            </option>
          </select>
        </div>

        <!-- Badge verrouillé pour un profil enfant non-admin -->
        <span
          v-if="!canEditCurrentProfile"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-medium"
          title="Ce profil est géré par un administrateur"
        >
          <Lock class="w-3.5 h-3.5" />
          <span>Profil verrouillé</span>
        </span>

        <!-- Bouton + Carte (en mode édition) -->
        <button
          v-if="canEditCurrentProfile && store.editMode && store.view === 'home'"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm font-medium transition-colors"
          @click="$emit('add-card')"
        >
          <Plus class="w-4 h-4" />
          <span>Ajouter une carte</span>
        </button>

        <!-- Bouton + Boîte de recherche (en mode édition) -->
        <button
          v-if="canEditCurrentProfile && store.editMode && store.view === 'home'"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-sm font-medium transition-colors"
          @click="$emit('add-search-box')"
        >
          <Search class="w-4 h-4" />
          <span>Recherche</span>
        </button>

        <!-- Bouton + Flux RSS (en mode édition) -->
        <button
          v-if="canEditCurrentProfile && store.editMode && store.view === 'home'"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-700 dark:text-orange-300 text-sm font-medium transition-colors"
          @click="$emit('add-rss-card')"
        >
          <Rss class="w-4 h-4" />
          <span>Flux RSS</span>
        </button>

        <!-- Bascule Mode Édition -->
        <button
          v-if="canEditCurrentProfile && store.view === 'home'"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors"
          :class="
            store.editMode
              ? 'bg-sky-500 text-white dark:text-slate-950 border-sky-400 hover:bg-sky-400'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-950 dark:hover:text-white'
          "
          @click="store.editMode = !store.editMode"
        >
          <Check v-if="store.editMode" class="w-4 h-4" />
          <Pencil v-else class="w-3.5 h-3.5" />
          <span>{{ store.editMode ? 'Terminer' : 'Éditer' }}</span>
        </button>

        <!-- Navigation admin : catalogue de sites et catégories -->
        <template v-if="isAdmin">
          <button
            v-if="store.view !== 'home'"
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 border border-sky-400 text-white dark:text-slate-950 text-sm font-medium transition-colors"
            @click="store.view = 'home'"
          >
            <Home class="w-4 h-4" />
            <span class="hidden sm:inline">Accueil</span>
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-medium transition-colors"
            :class="navClass('sites')"
            @click="goTo('sites')"
          >
            <Globe class="w-4 h-4" />
            <span class="hidden sm:inline">Sites</span>
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-medium transition-colors"
            :class="navClass('categories')"
            @click="goTo('categories')"
          >
            <FolderKanban class="w-4 h-4" />
            <span class="hidden sm:inline">Catégories</span>
          </button>
        </template>

        <!-- Bouton Administration (Admin uniquement) -->
        <button
          v-if="isAdmin"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          @click="$emit('open-admin')"
        >
          <Settings class="w-4 h-4" />
          <span class="hidden sm:inline">Admin</span>
        </button>

        <!-- Bascule Thème Clair / Sombre -->
        <button
          type="button"
          class="inline-flex items-center justify-center p-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          :title="store.theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'"
          @click="toggleTheme"
        >
          <Sun v-if="store.theme === 'dark'" class="w-4 h-4" />
          <Moon v-else class="w-4 h-4" />
        </button>

        <!-- Déconnexion -->
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 text-sm font-medium transition-colors"
          title="Se déconnecter"
          @click="logout"
        >
          <span>Quitter</span>
        </button>
      </div>
    </div>
  </header>
</template>

<script setup>
import {
  Check,
  Compass,
  FolderKanban,
  Globe,
  Home,
  Lock,
  Moon,
  Pencil,
  Plus,
  Rss,
  Search,
  Settings,
  Sun
} from 'lucide-vue-next';
import { store, isAdmin, canEditCurrentProfile, selectProfile, logout, toggleTheme } from '../stores/app';

defineEmits(['add-card', 'add-category', 'add-search-box', 'add-rss-card', 'open-admin']);

function goTo(view) {
  store.editMode = false;
  store.view = store.view === view ? 'home' : view;
}

function navClass(view) {
  return store.view === view
    ? 'bg-sky-500/20 border-sky-400 text-sky-700 dark:text-sky-200'
    : 'bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200';
}

function onProfileChange(event) {
  selectProfile(event.target.value);
}
</script>
