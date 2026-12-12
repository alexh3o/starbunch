<template>
  <!-- Écran de chargement initial -->
  <div v-if="store.loading" class="min-h-screen flex items-center justify-center">
    <div class="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
      <div class="w-10 h-10 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-sky-500 dark:border-t-sky-400 animate-spin" />
      <span class="text-sm">{{ $t('app.loading') }}</span>
    </div>
  </div>

  <!-- Setup initial (0 utilisateur) -->
  <SetupView v-else-if="store.needsSetup" />

  <!-- Écran de connexion -->
  <LoginView v-else-if="!store.user" />

  <!-- Startpage principale -->
  <div v-else class="min-h-screen flex flex-col">
    <TopBar
      @add-card="showAddCardModal = true"
      @open-display-options="showDisplayOptionsModal = true"
    />

    <div class="flex-1 flex min-w-0">
      <TabSidebar
        @create-tab="openCreateTab"
        @edit-tab="openEditTab"
        @open-admin="showAdminModal = true"
      />

      <SitesAdminView v-if="store.view === 'sites'" />

      <main v-else class="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <!-- Bannière d'aperçu / édition d'un autre profil par l'admin -->
      <div
        v-if="isAdmin && activeProfile && activeProfile.id !== store.user.id"
        class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sb-card bg-indigo-500/10 border border-indigo-500/30 text-sm"
      >
        <div class="flex items-center gap-2 text-indigo-800 dark:text-indigo-200">
          <Eye class="w-4 h-4 shrink-0" />
          <span>
            {{ $t('app.viewingProfilePrefix') }} <strong class="text-indigo-950 dark:text-white">{{ activeProfile.display_name }}</strong>
            <span v-if="activeProfile.is_locked" class="text-amber-600 dark:text-amber-300 ml-1">{{ $t('app.lockedProfileAdminNote') }}</span>
          </span>
        </div>
        <button
          type="button"
          class="px-3 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-900 dark:text-indigo-100 text-xs font-medium transition-colors"
          @click="selectProfile(store.user.id)"
        >
          {{ $t('app.backToMyPage') }}
        </button>
      </div>

      <!-- Bandeau indicatif du mode édition -->
      <div
        v-if="store.editMode"
        class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sb-card bg-sky-500/10 border border-sky-500/30 text-xs sm:text-sm text-sky-800 dark:text-sky-200"
      >
        <span class="inline-flex items-center gap-2">
          <Pencil class="w-4 h-4 shrink-0" />
          <span><strong>{{ $t('app.editModeActive') }}</strong> — {{ $t('app.editModeHint') }}</span>
        </span>
        <button
          type="button"
          class="text-sky-700 dark:text-sky-300 hover:text-sky-950 dark:hover:text-white font-medium underline underline-offset-2"
          @click="store.editMode = false"
        >
          {{ $t('app.exitEditMode') }}
        </button>
      </div>

      <!-- Grille des catégories et liens -->
      <CategoryGrid
        @add-card="showAddCardModal = true"
        @add-category="openAddCategory"
        @add-search-box="showSearchBoxModal = true"
        @edit-category="openEditCategory"
        @add-link="openAddLink"
        @edit-site="openEditSite"
        @select-sites="openSiteSelection"
        @edit-widget="openEditWidget"
      />
    </main>
    </div>

    <!-- Modales -->
    <AddCardModal
      v-if="showAddCardModal"
      :editing-card="editingFlexibleCard"
      @close="closeAddCardModal"
    />

    <CategoryModal
      v-if="categoryModal.open"
      :category="categoryModal.category"
      @close="categoryModal.open = false"
    />

    <SiteFormModal
      v-if="siteCreateModal.open"
      :editing-site="siteCreateModal.editingSite"
      :categories="store.categories"
      :default-shared="isAdmin && Boolean(siteCreateModal.category?.is_shared)"
      :default-category="siteCreateModal.category"
      :attach-to-category-id="siteCreateModal.editingSite ? null : (siteCreateModal.category?.id || null)"
      :target-user-id="store.activeProfileId"
      :forced-type="siteCreateModal.editingSite ? null : 'link'"
      @close="siteCreateModal.open = false"
      @created="onSiteCreatedFromCard"
      @deleted="onSiteCreatedFromCard"
    />

    <SiteSelectionModal
      v-if="siteSelection.open"
      :category="siteSelection.category"
      @close="siteSelection.open = false"
    />

    <AdminModal
      v-if="showAdminModal"
      @close="showAdminModal = false"
    />

    <SearchBoxModal
      v-if="showSearchBoxModal"
      @close="showSearchBoxModal = false"
    />

    <RssCardModal
      v-if="showRssCardModal"
      @close="showRssCardModal = false"
    />

    <WidgetModal
      v-if="widgetModal.open"
      :widget="widgetModal.widget"
      @close="widgetModal.open = false"
    />

    <DisplayOptionsModal
      v-if="showDisplayOptionsModal"
      @close="showDisplayOptionsModal = false"
    />

    <TabModal
      v-if="tabModal.open"
      :tab="tabModal.tab"
      @close="tabModal.open = false"
    />
  </div>

  <!-- Notification Toast -->
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0 translate-y-2"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-2"
  >
    <div
      v-if="store.toast"
      class="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium max-w-sm"
      :class="
        store.toast.type === 'error'
          ? 'bg-rose-50 dark:bg-rose-950/95 border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-200'
          : store.toast.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/95 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
            : 'bg-white dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
      "
    >
      {{ store.toast.message }}
    </div>
  </Transition>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { Eye, Pencil } from 'lucide-vue-next';
import { store, isAdmin, canCreateSites, activeProfile, initApp, selectProfile, loadCategories } from './stores/app';
import SetupView from './components/SetupView.vue';
import LoginView from './components/LoginView.vue';
import TopBar from './components/TopBar.vue';
import CategoryGrid from './components/CategoryGrid.vue';
import CategoryModal from './components/CategoryModal.vue';
import SiteFormModal from './components/SiteFormModal.vue';
import AdminModal from './components/AdminModal.vue';
import SitesAdminView from './components/SitesAdminView.vue';
import SiteSelectionModal from './components/SiteSelectionModal.vue';
import SearchBoxModal from './components/SearchBoxModal.vue';
import RssCardModal from './components/RssCardModal.vue';
import AddCardModal from './components/AddCardModal.vue';
import WidgetModal from './components/WidgetModal.vue';
import DisplayOptionsModal from './components/DisplayOptionsModal.vue';
import TabSidebar from './components/TabSidebar.vue';
import TabModal from './components/TabModal.vue';

const siteSelection = reactive({
  open: false,
  category: null
});

function openSiteSelection(category) {
  siteSelection.category = category;
  siteSelection.open = true;
}

// Au retour sur l'accueil, on recharge les catégories (le catalogue a pu changer)
watch(
  () => store.view,
  (view) => {
    if (view === 'home' && store.user) loadCategories();
  }
);

const showAdminModal = ref(false);
const showSearchBoxModal = ref(false);
const showRssCardModal = ref(false);
const showAddCardModal = ref(false);
const editingFlexibleCard = ref(null);

function closeAddCardModal() {
  showAddCardModal.value = false;
  editingFlexibleCard.value = null;
}
const showDisplayOptionsModal = ref(false);

const tabModal = reactive({
  open: false,
  tab: null
});

function openCreateTab() {
  tabModal.tab = null;
  tabModal.open = true;
}

function openEditTab(tab) {
  tabModal.tab = tab;
  tabModal.open = true;
}

const categoryModal = reactive({
  open: false,
  category: null
});

const siteCreateModal = reactive({
  open: false,
  category: null,
  editingSite: null
});

const widgetModal = reactive({
  open: false,
  widget: null
});

function openEditWidget(widget) {
  widgetModal.widget = widget;
  widgetModal.open = true;
}

function openAddCategory() {
  categoryModal.category = null;
  categoryModal.open = true;
}

function openEditCategory(category) {
  if (category && !category.is_shared) {
    editingFlexibleCard.value = category;
    showAddCardModal.value = true;
    return;
  }
  categoryModal.category = category;
  categoryModal.open = true;
}

function openAddLink(category) {
  siteCreateModal.editingSite = null;
  siteCreateModal.category = category;
  siteCreateModal.open = true;
}

function openEditSite(site) {
  siteCreateModal.editingSite = site;
  siteCreateModal.category = null;
  siteCreateModal.open = true;
}

async function onSiteCreatedFromCard() {
  await loadCategories();
}

onMounted(() => {
  initApp();
});
</script>