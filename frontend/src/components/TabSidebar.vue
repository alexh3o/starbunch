<template>
  <!-- Zone de détection souris sur le bord gauche en mode Automatique (écran étroit uniquement) -->
  <div
    v-if="!isWideScreen && sidebarMode === 'auto' && !autoHovered"
    class="fixed left-0 top-16 bottom-0 w-4 z-30"
    @mouseenter="autoHovered = true"
  />

  <!-- Bouton chevron visible quand la barre est complètement repliée (écran étroit en mode Masqué) -->
  <button
    v-if="!isWideScreen && sidebarMode === 'hidden' && !hiddenOpen"
    type="button"
    class="fixed left-0 top-24 z-30 w-8 h-24 flex items-center justify-center rounded-r-xl sb-sidebar-surface border border-l-0 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 shadow-lg transition-colors"
    :title="$t('tabs.sidebar.showBar')"
    @click="hiddenOpen = true"
  >
    <ChevronRight class="w-4 h-4" />
  </button>

  <!-- Fond cliquable en mode Masqué déplié sur écran étroit -->
  <div
    v-if="!isWideScreen && sidebarMode === 'hidden' && hiddenOpen"
    class="fixed inset-0 z-20 bg-black/20 dark:bg-black/30"
    @click="hiddenOpen = false"
  />

  <!-- Espace réservé en mode Auto déplié sur grand écran pour éviter le décalage du contenu -->
  <div
    v-if="isWideScreen && sidebarMode === 'auto' && autoHovered"
    class="w-14 shrink-0"
  />

  <!-- Barre latérale des onglets -->
  <aside
    :class="asideClasses"
    @mouseenter="onSidebarMouseEnter"
    @mouseleave="onSidebarMouseLeave"
  >
    <!-- Actions d'en-tête de la barre -->
    <div
      v-if="(store.editMode && canEditCurrentProfile) || sidebarMode === 'hidden'"
      class="py-2 border-b border-slate-200 dark:border-slate-800/80 flex items-center gap-1 shrink-0"
      :class="isRail ? 'px-2 justify-center' : 'px-3 justify-end'"
    >
      <template v-if="isRail">
        <button
          v-if="sidebarMode === 'hidden'"
          type="button"
          class="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
          :title="$t('tabs.sidebar.expandBar')"
          @click="hiddenOpen = true"
        >
          <ChevronRight class="w-4 h-4" />
        </button>
        <button
          v-else-if="store.editMode && canEditCurrentProfile"
          type="button"
          class="p-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-300 transition-colors"
          :title="$t('tabs.newTab')"
          @click="$emit('create-tab')"
        >
          <Plus class="w-4 h-4" />
        </button>
      </template>
      <template v-else>
        <button
          v-if="store.editMode && canEditCurrentProfile"
          type="button"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-300 text-xs font-medium transition-colors"
          :title="$t('tabs.newTab')"
          @click="$emit('create-tab')"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>{{ $t('tabs.newTab') }}</span>
        </button>
        <button
          v-if="sidebarMode === 'hidden' && hiddenOpen"
          type="button"
          class="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
          :title="$t('tabs.sidebar.collapseBar')"
          @click="hiddenOpen = false"
        >
          <ChevronLeft class="w-4 h-4" />
        </button>
      </template>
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
          class="flex-1 min-w-0 flex items-center text-left text-sm font-medium"
          :class="isRail ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-2.5 py-2'"
          :title="isRail ? tab.name : undefined"
          @click="onSelectTab(tab.id)"
        >
          <component :is="resolveLucideIcon(tab.icon)" class="w-4 h-4 shrink-0" />
          <span v-if="!isRail" class="truncate">{{ tab.name }}</span>
        </button>

        <!-- Actions d'édition d'onglet -->
        <div
          v-if="!isRail && store.editMode && canEditCurrentProfile"
          class="flex items-center gap-0.5 pr-1 shrink-0"
        >
          <button
            type="button"
            :disabled="idx === 0"
            class="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25 disabled:pointer-events-none"
            :title="$t('tabs.sidebar.moveUp')"
            @click.stop="moveTab(idx, -1)"
          >
            <ChevronUp class="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            :disabled="idx === store.tabs.length - 1"
            class="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25 disabled:pointer-events-none"
            :title="$t('tabs.sidebar.moveDown')"
            @click.stop="moveTab(idx, 1)"
          >
            <ChevronDown class="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            class="p-1 rounded text-slate-400 hover:text-sky-600 dark:hover:text-sky-300"
            :title="$t('tabs.sidebar.editTab')"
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
          class="w-full flex items-center text-left text-sm font-medium sb-control border transition-colors"
          :class="[
            isRail ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-2.5 py-2',
            store.view === 'sites'
              ? 'bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-200'
              : 'border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
          ]"
          :title="isRail ? $t('tabs.sidebar.contents') : undefined"
          @click="goTo('sites')"
        >
          <Layers class="w-4 h-4 shrink-0" />
          <span v-if="!isRail" class="truncate">{{ $t('tabs.sidebar.contents') }}</span>
        </button>
      </template>

      <button
        v-if="isAdmin"
        type="button"
        class="w-full flex items-center text-left text-sm font-medium sb-control border border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
        :class="isRail ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-2.5 py-2'"
        :title="isRail ? $t('tabs.sidebar.admin') : undefined"
        @click="openAdmin"
      >
        <Settings class="w-4 h-4 shrink-0" />
        <span v-if="!isRail" class="truncate">{{ $t('tabs.sidebar.admin') }}</span>
      </button>
    </div>

    <!-- Sélecteur de profil (admin) + Utilisateur connecté + Déconnexion tout en bas -->
    <div class="p-2 border-t border-slate-200 dark:border-slate-800/80 shrink-0 space-y-2">
      <!-- Mode rail (barre repliée sur grand écran) -->
      <template v-if="isRail">
        <!-- Icône cliquable du sélecteur de profil (admin uniquement) -->
        <div v-if="isAdmin && store.users.length > 0" class="relative flex justify-center">
          <button
            type="button"
            class="w-full flex items-center justify-center py-2 sb-control border transition-colors"
            :class="
              isImpersonating
                ? 'bg-indigo-500/15 border-indigo-500/35 text-indigo-700 dark:text-indigo-300'
                : 'border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            "
            :title="$t('topbar.profile')"
            @click.stop="railProfileMenuOpen = !railProfileMenuOpen"
          >
            <span class="relative inline-flex items-center justify-center">
              <User class="w-4 h-4" />
              <span
                v-if="isImpersonating"
                class="absolute -top-1 -right-1.5 w-3 h-3 rounded-full bg-amber-500 text-white text-[0.5625rem] font-bold leading-none flex items-center justify-center"
              >
                !
              </span>
            </span>
          </button>

          <!-- Menu flottant des profils en mode rail -->
          <div
            v-if="railProfileMenuOpen"
            class="absolute left-full bottom-0 ml-2 w-52 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 space-y-0.5"
            @click.stop
          >
            <div class="px-2 py-1 text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {{ $t('topbar.profile') }}
            </div>
            <button
              v-for="member in store.users"
              :key="member.id"
              type="button"
              class="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors"
              :class="
                Number(member.id) === Number(store.activeProfileId)
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              "
              @click="selectRailProfile(member.id)"
            >
              <span class="truncate">{{ member.display_name }}</span>
              <span v-if="member.id === store.user?.id" class="text-[0.625rem] opacity-70 shrink-0">{{ $t('topbar.meTag') }}</span>
            </button>
          </div>
        </div>

        <!-- Initiale du login dans un rond -->
        <div class="flex justify-center">
          <div
            class="w-8 h-8 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center select-none"
            :title="store.user?.display_name || store.user?.username"
          >
            {{ userLoginInitial }}
          </div>
        </div>

        <!-- Bouton Déconnexion -->
        <button
          type="button"
          class="w-full flex items-center justify-center py-2 sb-control border border-transparent text-slate-600 dark:text-slate-300 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-300 transition-colors"
          :title="$t('topbar.logout')"
          @click="logout"
        >
          <LogOut class="w-4 h-4 shrink-0" />
        </button>
      </template>

      <!-- Mode étendu -->
      <template v-else>
        <!-- Sélecteur de profil (admin uniquement) -->
        <div
          v-if="isAdmin && store.users.length > 0"
          class="flex items-center gap-2 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-xl px-2.5 py-1.5"
        >
          <User class="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
          <select
            :value="store.activeProfileId"
            class="w-full min-w-0 bg-transparent text-xs text-slate-800 dark:text-slate-100 font-medium focus:outline-none cursor-pointer"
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

        <!-- Nom de l'utilisateur connecté + bouton Déconnexion à droite -->
        <div class="flex items-center justify-between gap-2 px-1">
          <div class="min-w-0 flex items-center gap-2">
            <span class="w-7 h-7 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center shrink-0 select-none">
              {{ userLoginInitial }}
            </span>
            <span
              class="text-xs font-medium text-slate-800 dark:text-slate-200 truncate"
              :title="store.user?.display_name"
            >
              {{ store.user?.display_name }}
            </span>
          </div>

          <button
            type="button"
            class="shrink-0 p-1.5 sb-control bg-white dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 transition-colors"
            :title="$t('topbar.logout')"
            @click="logout"
          >
            <LogOut class="w-4 h-4 shrink-0" />
          </button>
        </div>
      </template>
    </div>
  </aside>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import * as LucideIcons from 'lucide-vue-next';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  LogOut,
  Pencil,
  Plus,
  Settings,
  User
} from 'lucide-vue-next';
import { api } from '../api/client';
import {
  store,
  isAdmin,
  canCreateSites,
  canEditCurrentProfile,
  loadTabs,
  selectProfile,
  selectTab,
  logout,
  showToast
} from '../stores/app';

const emit = defineEmits(['create-tab', 'edit-tab', 'open-admin']);
const { t } = useI18n();

const autoHovered = ref(false);
const hiddenOpen = ref(false);
const railProfileMenuOpen = ref(false);
const isWideScreen = ref(typeof window !== 'undefined' ? window.innerWidth >= 768 : true);

const isImpersonating = computed(
  () => Boolean(store.user && store.activeProfileId && Number(store.activeProfileId) !== Number(store.user.id))
);

const userLoginInitial = computed(() => {
  const raw = store.user?.username || store.user?.display_name || '?';
  return String(raw).trim().slice(0, 1).toUpperCase() || '?';
});

function onProfileChange(event) {
  selectProfile(event.target.value);
}

function selectRailProfile(userId) {
  railProfileMenuOpen.value = false;
  selectProfile(userId);
}

function closeRailProfileMenu() {
  railProfileMenuOpen.value = false;
}

function handleResize() {
  isWideScreen.value = window.innerWidth >= 768;
}

onMounted(() => {
  window.addEventListener('resize', handleResize);
  window.addEventListener('click', closeRailProfileMenu);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  window.removeEventListener('click', closeRailProfileMenu);
});

const sidebarMode = computed(() => store.uiPreferences?.sidebar_mode || 'always');

const isExpanded = computed(
  () =>
    sidebarMode.value === 'always' ||
    (sidebarMode.value === 'auto' && autoHovered.value) ||
    (sidebarMode.value === 'hidden' && hiddenOpen.value)
);

const isRail = computed(() => isWideScreen.value && !isExpanded.value);

const asideClasses = computed(() => {
  const base =
    'sb-sidebar-surface border-r border-slate-200 dark:border-slate-800/80 flex flex-col transition-all duration-200';
  if (sidebarMode.value === 'always') {
    return `${base} w-56 shrink-0 sticky top-[61px] h-[calc(100vh-61px)] z-20`;
  }
  if (isWideScreen.value) {
    if (sidebarMode.value === 'auto' && autoHovered.value) {
      return `${base} w-56 fixed left-0 top-[61px] bottom-0 z-30 shadow-2xl`;
    }
    return `${base} ${isRail.value ? 'w-14' : 'w-56'} shrink-0 sticky top-[61px] h-[calc(100vh-61px)] z-20`;
  }
  const isVisible =
    (sidebarMode.value === 'auto' && autoHovered.value) ||
    (sidebarMode.value === 'hidden' && hiddenOpen.value);
  return `${base} w-56 fixed left-0 top-[61px] bottom-0 z-30 shadow-2xl ${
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

function onSidebarMouseEnter() {
  if (sidebarMode.value === 'auto' && isWideScreen.value) {
    autoHovered.value = true;
  }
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
    showToast(err.message || t('tabs.errors.reorderFailed'), 'error');
  }
}
</script>
