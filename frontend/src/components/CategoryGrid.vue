<template>
  <div>
    <!-- Chargement -->
    <div v-if="store.loadingCategories" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      <div
        v-for="n in 3"
        :key="n"
        class="h-48 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse"
      />
    </div>

    <!-- Aucune catégorie -->
    <div
      v-else-if="store.categories.length === 0"
      class="text-center py-20 px-6 rounded-2xl bg-slate-900/50 border border-dashed border-slate-800"
    >
      <div class="text-4xl mb-3">📂</div>
      <h2 class="text-lg font-semibold text-white">Aucune catégorie pour le moment</h2>
      <p class="text-sm text-slate-400 mt-1 max-w-md mx-auto">
        {{
          canEditCurrentProfile
            ? 'Activez le mode édition pour créer votre première catégorie et ajouter vos sites favoris.'
            : 'Votre administrateur n’a pas encore ajouté de liens à ce profil.'
        }}
      </p>
      <button
        v-if="canEditCurrentProfile"
        type="button"
        class="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors"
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
        class="rounded-2xl bg-slate-900/75 border transition-all duration-150 overflow-hidden shadow-lg shadow-black/20"
        :style="categoryStyle(category)"
        :class="[
          dragOverCategoryId === category.id && dragState.type === 'category'
            ? 'border-sky-400 ring-2 ring-sky-500/40 scale-[1.01]'
            : dragOverCategoryId === category.id && dragState.type === 'link'
              ? 'border-emerald-400 ring-2 ring-emerald-500/30'
              : 'border-slate-800/90',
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
          class="px-4 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-slate-900/90"
          :class="store.editMode && canEditCategory(category) ? 'cursor-grab active:cursor-grabbing' : ''"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span
              v-if="store.editMode && canEditCategory(category)"
              class="text-slate-500 select-none text-sm"
              title="Glisser pour réordonner la catégorie"
            >
              ⋮⋮
            </span>
            <span v-if="category.icon" class="text-lg leading-none shrink-0">{{ category.icon }}</span>
            <h2 class="text-base font-semibold text-white truncate">{{ category.name }}</h2>
            <span
              v-if="category.is_shared"
              class="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
            >
              Partagée
            </span>
          </div>

          <!-- Choix des sites du catalogue visibles -->
          <button
            v-if="canEditCurrentProfile && category.is_shared"
            type="button"
            class="shrink-0 px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium transition-colors"
            title="Choisir les sites visibles dans cette catégorie"
            @click.stop="$emit('select-sites', category)"
          >
            ☑️ Sites
          </button>

          <!-- Boutons d'édition catégorie -->
          <div v-if="store.editMode && canEditCategory(category)" class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              class="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-medium transition-colors"
              title="Ajouter un lien"
              @click.stop="$emit('add-link', category)"
            >
              + Lien
            </button>
            <button
              type="button"
              class="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white text-xs transition-colors"
              title="Modifier la catégorie"
              @click.stop="$emit('edit-category', category)"
            >
              ✏️
            </button>
            <button
              type="button"
              class="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 text-xs transition-colors"
              title="Supprimer la catégorie"
              @click.stop="confirmDeleteCategory(category)"
            >
              🗑️
            </button>
          </div>
        </div>

        <!-- Liste des liens -->
        <div class="p-3 space-y-2 min-h-[76px]">
          <div
            v-if="category.links.length === 0 && (category.sites || []).length === 0"
            class="py-5 px-3 text-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500"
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
            v-for="link in category.links"
            :key="link.id"
            :draggable="store.editMode && canEditCategory(category)"
            class="group relative flex items-center gap-3 p-2.5 rounded-xl border transition-all duration-150"
            :class="[
              store.editMode && canEditCategory(category)
                ? 'bg-slate-950/60 border-slate-800 cursor-grab active:cursor-grabbing hover:border-slate-600'
                : 'bg-slate-950/40 border-slate-800/60 hover:bg-slate-800/70 hover:border-sky-500/40',
              dragOverLinkId === link.id && dragState.type === 'link'
                ? 'border-sky-400 ring-2 ring-sky-500/40'
                : '',
              dragState.type === 'link' && dragState.id === link.id ? 'opacity-40' : ''
            ]"
            @dragstart.stop="onLinkDragStart($event, link, category)"
            @dragover.prevent.stop="onLinkDragOver($event, link, category)"
            @dragleave.stop="onLinkDragLeave(link)"
            @drop.prevent.stop="onLinkDrop($event, link, category)"
            @dragend.stop="resetDragState"
          >
            <!-- Poignée drag lien -->
            <span
              v-if="store.editMode && canEditCategory(category)"
              class="text-slate-500 select-none text-xs shrink-0"
              title="Glisser pour déplacer le lien"
            >
              ⋮⋮
            </span>

            <!-- Lien cliquable -->
            <a
              :href="link.url"
              target="_blank"
              rel="noopener noreferrer"
              class="flex items-center gap-3 min-w-0 flex-1"
              @click="onLinkClick($event)"
            >
              <!-- Favicon local ou initiale fallback -->
              <div
                class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 overflow-hidden border border-slate-700/70"
                :class="shouldShowFavicon(link) ? 'bg-slate-900 p-1.5' : getInitialColor(link.title)"
              >
                <img
                  v-if="shouldShowFavicon(link)"
                  :key="link.favicon_url"
                  :src="link.favicon_url"
                  :alt="link.title"
                  class="w-full h-full object-contain"
                  loading="lazy"
                  @error="markFaviconFailed(link.id)"
                />
                <span v-else class="text-sm font-bold uppercase text-white select-none">
                  {{ getInitial(link.title, link.url) }}
                </span>
              </div>

              <!-- Titre + Domaine -->
              <div class="min-w-0 flex-1">
                <div class="text-sm font-medium text-slate-100 group-hover:text-sky-300 truncate transition-colors">
                  {{ link.title }}
                </div>
                <div class="text-xs text-slate-500 truncate">
                  {{ extractHost(link.url) }}
                </div>
              </div>
            </a>

            <!-- Actions édition lien -->
            <div
              v-if="store.editMode && canEditCategory(category)"
              class="flex items-center gap-1 shrink-0"
            >
              <button
                type="button"
                class="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white text-xs transition-colors"
                title="Modifier le lien"
                @click.stop="$emit('edit-link', { link, category })"
              >
                ✏️
              </button>
              <button
                type="button"
                class="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 text-xs transition-colors"
                title="Supprimer le lien"
                @click.stop="confirmDeleteLink(link)"
              >
                🗑️
              </button>
            </div>
          </div>

          <!-- Sites du catalogue sélectionnés pour ce profil -->
          <a
            v-for="site in category.sites || []"
            :key="`site-${site.id}`"
            :href="site.url"
            target="_blank"
            rel="noopener noreferrer"
            class="group flex items-center gap-3 p-2.5 rounded-xl border bg-slate-950/40 border-slate-800/60 hover:bg-slate-800/70 hover:border-sky-500/40 transition-all duration-150"
            @click="onLinkClick($event)"
          >
            <div
              class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 overflow-hidden border border-slate-700/70"
              :class="shouldShowSiteFavicon(site) ? 'bg-slate-900 p-1.5' : getInitialColor(site.name)"
            >
              <img
                v-if="shouldShowSiteFavicon(site)"
                :key="site.favicon_url"
                :src="site.favicon_url"
                :alt="site.name"
                class="w-full h-full object-contain"
                loading="lazy"
                @error="markFaviconFailed(`site-${site.id}`)"
              />
              <span v-else class="text-sm font-bold uppercase text-white select-none">
                {{ getInitial(site.name, site.url) }}
              </span>
            </div>

            <div class="min-w-0 flex-1">
              <div class="text-sm font-medium text-slate-100 group-hover:text-sky-300 truncate transition-colors">
                {{ site.name }}
              </div>
              <div class="text-xs text-slate-500 truncate">
                {{ extractHost(site.url) }}
              </div>
            </div>

            <span
              v-if="site.effective_min_age"
              class="shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700"
              :title="`Âge minimum : ${site.effective_min_age} ans`"
            >
              {{ site.effective_min_age }}+
            </span>
          </a>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, watch } from 'vue';
import { api } from '../api/client';
import {
  store,
  canEditCurrentProfile,
  canEditCategory,
  loadCategories,
  showToast
} from '../stores/app';

defineEmits(['add-category', 'edit-category', 'add-link', 'edit-link', 'select-sites']);

const failedFavicons = reactive({});

// Réinitialiser les erreurs favicon si les catégories sont rechargées
watch(
  () => store.categories,
  () => {
    for (const key of Object.keys(failedFavicons)) {
      delete failedFavicons[key];
    }
  }
);

const dragState = reactive({
  type: null, // 'category' | 'link'
  id: null,
  sourceCategoryId: null
});

const dragOverCategoryId = ref(null);
const dragOverLinkId = ref(null);

function shouldShowFavicon(link) {
  return Boolean(link.favicon_url) && !failedFavicons[link.id];
}

function shouldShowSiteFavicon(site) {
  return Boolean(site.favicon_url) && !failedFavicons[`site-${site.id}`];
}

// Couleur de la catégorie appliquée au cadre (sauf pendant un glisser-déposer)
function categoryStyle(category) {
  if (!category.color) return {};
  if (dragOverCategoryId.value === category.id) return {};
  return {
    borderColor: category.color,
    boxShadow: `0 0 0 1px ${category.color}55, 0 10px 15px -3px rgba(0, 0, 0, 0.2)`
  };
}

function markFaviconFailed(linkId) {
  failedFavicons[linkId] = true;
}

function getInitial(title, url) {
  const cleanTitle = (title || '').trim();
  if (cleanTitle) return cleanTitle[0].toUpperCase();
  const host = extractHost(url);
  return host ? host[0].toUpperCase() : '?';
}

const INITIAL_PALETTE = [
  'bg-sky-600/80',
  'bg-indigo-600/80',
  'bg-violet-600/80',
  'bg-emerald-600/80',
  'bg-teal-600/80',
  'bg-amber-600/80',
  'bg-rose-600/80',
  'bg-cyan-600/80'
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
  // En mode édition, éviter d'ouvrir accidentellement le lien lors d'un clic sur la carte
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

  // Cas 1 : Réorganisation de catégories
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

  // Cas 2 : Un lien déposé directement sur une catégorie (en fin de liste / catégorie vide)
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