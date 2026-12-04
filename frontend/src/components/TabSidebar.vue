<template>
  <!-- Zone de détection souris sur le bord gauche en mode Automatique -->
  <div
    v-if="sidebarMode === 'auto' && !autoHovered"
    class="fixed left-0 top-16 bottom-0 w-4 z-30"
    @mouseenter="autoHovered = true"
  />

  <!-- Bouton chevron visible quand la barre est en mode Masqué et repliée -->
  <button
    v-if="sidebarMode === 'hidden' && !hiddenOpen"
    type="button"
    class="fixed left-0 top-24 z-30 p-2 rounded-r-xl bg-white/95 dark:bg-slate-900/95 border border-l-0 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 shadow-lg transition-colors"
    title="Afficher la barre des onglets"
    @click="hiddenOpen = true"
  >
    <ChevronRight class="w-4 h-4" />
  </button>

  <!-- Fond cliquable en mode Masqué déplié -->
  <div
    v-if="sidebarMode === 'hidden' && hiddenOpen"
    class="fixed inset-0 z-20 bg-black/20 dark:bg-black/30 lg:bg-transparent"
    @click="hiddenOpen = false"
  />

  <!-- Barre latérale des onglets -->
  <aside
    :class="asideClasses"
    @mouseleave="onSidebarMouseLeave"
  >
    <!-- Actions d'en-tête de la barre (en mode édition ou mode masqué) -->
    <div
      v-if="(store.editMode && canEditCurrentProfile) || (sidebarMode === 'hidden' && hiddenOpen)"
      class="px-3 py-2 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-end gap-1 shrink-0"
    >
      <button
        v-if="store.editMode && canEditCurrentProfile"
        type="button"
        class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-300 text-xs font-medium transition-colors"
        title="Nouvel onglet"
        @click="$emit('create-tab')"
      >
        <Plus class="w-3.5 h-3.5" />
        <span>Nouvel onglet</span>
      </button>
      <button
        v-if="sidebarMode === 'hidden' && hiddenOpen"
        type="button"
        class="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
        title="Replier la barre"
        @click="hiddenOpen = false"
      >
        <ChevronLeft class="w-4 h-4" />
      </button>
    </div>

    <!-- Liste des onglets -->
    <nav class="flex-1 overflow-y-auto p-2 space-y-1">
      <div
        v-for="(tab, idx) in store.tabs"
        :key="tab.id"
        class="group flex items-center gap-1 sb-control border transition-colors"
        :class="
          store.activeTabId === tab.id && store.view === 'home'
            ? 'bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-200'
            : 'border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
        "
      >
        <button
          type="button"
          class="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left text-sm font-medium"
          @click="onSelectTab(tab.id)"
        >
          <component :is="resolveLucideIcon(tab.icon)" class="w-4 h-4 shrink-0" />
          <span class="truncate">{{ tab.name }}</span>
        </button>

        <!-- Actions d'édition d'onglet -->
        <div
          v-if="store.editMode && canEditCurrentProfile"
          class="flex items-center gap-0.5 pr-1 shrink-0"
        >
          <button
            type="button"
            :disabled="idx === 0"
            class="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25 disabled:pointer-events-none"
            title="Monter l'onglet"
            @click.stop="moveTab(idx, -1)"
          >
            <ChevronUp class="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            :disabled="idx === store.tabs.length - 1"
            class="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25 disabled:pointer-events-none"
            title="Descendre l'onglet"
            @click.stop="moveTab(idx, 1)"
          >
            <ChevronDown class="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            class="p-1 rounded text-slate-400 hover:text-sky-600 dark:hover:text-sky-300"
            title="Modifier l'onglet"
            @click.stop="$emit('edit-tab', tab)"
          >
            <Pencil class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </nav>

    <!-- Navigation Sites, Catégories et Administration en bas de la barre latérale -->
    <div
      v-if="canCreateSites || isAdmin"
      class="p-2 border-t border-slate-200 dark:border-slate-800/80 shrink-0 space-y-1"
    >
      <template v-if="canCreateSites">
        <button
          type="button"
          class="w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-sm font-medium sb-control border transition-colors"
          :class="
            store.view === 'sites'
              ? 'bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-200'
              : 'border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
          "
          @click="goTo('sites')"
        >
          <Layers class="w-4 h-4 shrink-0" />
          <span class="truncate">Contenus</span>
        </button>
      </template>

      <button
        v-if="isAdmin"
        type="button"
        class="w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-sm font-medium sb-control border border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
        @click="openAdmin"
      >
        <Settings class="w-4 h-4 shrink-0" />
        <span class="truncate">Administration</span>
      </button>
    </div>
  </aside>
</template>

<script setup>
import { computed, ref } from 'vue';
import * as LucideIcons from 'lucide-vue-next';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  Pencil,
  Plus,
  Settings
} from 'lucide-vue-next';
import { api } from '../api/client';
import {
  store,
  isAdmin,
  canCreateSites,
  canEditCurrentProfile,
  loadTabs,
  selectTab,
  showToast
} from '../stores/app';

const emit = defineEmits(['create-tab', 'edit-tab', 'open-admin']);

const autoHovered = ref(false);
const hiddenOpen = ref(false);

const sidebarMode = computed(() => store.uiPreferences?.sidebar_mode || 'always');

const asideClasses = computed(() => {
  const base =
    'w-56 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-r border-slate-200 dark:border-slate-800/80 flex flex-col transition-transform duration-200';
  if (sidebarMode.value === 'always') {
    return `${base} shrink-0 sticky top-[61px] h-[calc(100vh-61px)] z-20`;
  }
  const isVisible =
    (sidebarMode.value === 'auto' && autoHovered.value) ||
    (sidebarMode.value === 'hidden' && hiddenOpen.value);
  return `${base} fixed left-0 top-[61px] bottom-0 z-30 shadow-2xl ${
    isVisible ? 'translate-x-0' : '-translate-x-full'
  }`;
});

function resolveLucideIcon(name) {
  const raw = String(name || '').trim();
  if (!raw) return LucideIcons.Folder;
  if (LucideIcons[raw]) return LucideIcons[raw];
  const pascal = raw
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  if (LucideIcons[pascal]) return LucideIcons[pascal];
  const lower = raw.toLowerCase();
  const match = Object.keys(LucideIcons).find((k) => k.toLowerCase() === lower);
  return match ? LucideIcons[match] : LucideIcons.Folder;
}

function onSidebarMouseLeave() {
  if (sidebarMode.value === 'auto') {
    autoHovered.value = false;
  }
}

function closeTemporarySidebar() {
  if (sidebarMode.value === 'hidden') {
    hiddenOpen.value = false;
  } else if (sidebarMode.value === 'auto') {
    autoHovered.value = false;
  }
}

async function onSelectTab(tabId) {
  await selectTab(tabId);
  closeTemporarySidebar();
}

function goTo(view) {
  store.editMode = false;
  store.view = store.view === view ? 'home' : view;
  closeTemporarySidebar();
}

function openAdmin() {
  closeTemporarySidebar();
  emit('open-admin');
}

async function moveTab(index, delta) {
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= store.tabs.length) return;
  const list = [...store.tabs];
  const [moved] = list.splice(index, 1);
  list.splice(targetIndex, 0, moved);
  store.tabs = list;
  try {
    const targetUserId = isAdmin.value ? store.activeProfileId : undefined;
    await api.reorderTabs({
      orderedIds: list.map((t) => t.id),
      user_id: targetUserId
    });
  } catch (err) {
    await loadTabs();
    showToast(err.message || 'Impossible de réordonner les onglets.', 'error');
  }
}
</script>
