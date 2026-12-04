<template>
  <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div>
      <h2 class="text-xl font-bold text-slate-900 dark:text-white">Catégories</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
        Réglez le nom, l’icône, la couleur du cadre et l’âge minimum par défaut des catégories partagées.
      </p>
    </div>

    <!-- Formulaire création / édition -->
    <form
      class="p-5 rounded-2xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
      @submit.prevent="submit"
    >
      <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
        {{ editing ? `Modifier « ${editing.name} »` : 'Nouvelle catégorie' }}
      </h3>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nom</label>
          <input
            v-model="form.name"
            type="text"
            required
            maxlength="60"
            placeholder="ex: Vidéos, Jeux, École..."
            class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Icône (emoji)</label>
          <input
            v-model="form.icon"
            type="text"
            maxlength="16"
            placeholder="ex: 🎬"
            class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
          <div class="flex flex-wrap gap-1.5 mt-2">
            <button
              v-for="emoji in quickEmojis"
              :key="emoji"
              type="button"
              class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-base transition-colors"
              @click="form.icon = emoji"
            >
              {{ emoji }}
            </button>
          </div>
        </div>

        <div v-if="isAdmin">
          <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Âge minimum par défaut</label>
          <input
            v-model="form.min_age"
            type="number"
            min="0"
            max="99"
            placeholder="Aucune restriction"
            class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
          <p class="text-[0.6875rem] text-slate-500 mt-1">
            S’applique aux sites de la catégorie dont l’âge minimum n’est pas renseigné.
          </p>
        </div>

        <div>
          <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Couleur du cadre</label>
          <div class="flex items-center gap-2">
            <input
              type="color"
              :value="form.color || '#38bdf8'"
              class="h-10 w-14 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 cursor-pointer"
              @input="form.color = $event.target.value"
            />
            <span class="text-xs text-slate-500 dark:text-slate-400 font-mono">{{ form.color || 'aucune' }}</span>
            <button
              v-if="form.color"
              type="button"
              class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
              @click="form.color = ''"
            >
              Retirer
            </button>
          </div>
        </div>
      </div>

      <!-- Aperçu -->
      <div>
        <div class="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Aperçu</div>
        <div
          class="max-w-xs rounded-2xl bg-white dark:bg-slate-900/75 border overflow-hidden"
          :class="form.color ? '' : 'border-slate-200 dark:border-slate-800'"
          :style="previewStyle"
        >
          <div class="px-4 py-3 flex items-center gap-2 bg-slate-50 dark:bg-slate-900/90">
            <span v-if="form.icon" class="text-lg leading-none">{{ form.icon }}</span>
            <span class="text-base font-semibold text-slate-900 dark:text-white truncate">{{ form.name || 'Nom de la catégorie' }}</span>
            <span
              v-if="form.min_age !== '' && form.min_age !== null"
              class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
            >
              {{ form.min_age }}+
            </span>
          </div>
        </div>
      </div>

      <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
        {{ error }}
      </p>

      <div class="flex items-center justify-end gap-2">
        <button
          v-if="editing"
          type="button"
          class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          @click="resetForm"
        >
          Annuler
        </button>
        <button
          type="submit"
          :disabled="submitting"
          class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
        >
          {{ submitting ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Créer la catégorie' }}
        </button>
      </div>
    </form>

    <!-- Liste -->
    <div v-if="loading" class="text-sm text-slate-500 dark:text-slate-400">Chargement…</div>

    <div
      v-else-if="categories.length === 0"
      class="text-center py-12 px-6 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400"
    >
      Aucune catégorie partagée pour le moment.
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div
        v-for="cat in categories"
        :key="cat.id"
        class="rounded-2xl bg-white dark:bg-slate-900/75 border p-4 flex items-center justify-between gap-3 shadow-sm"
        :class="cat.color ? '' : 'border-slate-200 dark:border-slate-800'"
        :style="cat.color ? { borderColor: cat.color, boxShadow: `0 0 0 1px ${cat.color}55` } : {}"
      >
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span v-if="cat.icon" class="text-lg leading-none">{{ cat.icon }}</span>
            <span class="text-sm font-semibold text-slate-900 dark:text-white truncate">{{ cat.name }}</span>
            <span
              v-if="cat.min_age !== null"
              class="shrink-0 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
            >
              {{ cat.min_age }}+
            </span>
          </div>
          <p class="text-xs text-slate-500 mt-0.5">
            {{ cat.site_count }} site{{ cat.site_count > 1 ? 's' : '' }} ·
            {{ cat.link_count }} lien{{ cat.link_count > 1 ? 's' : '' }}
          </p>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <template v-if="canEditCat(cat)">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 transition-colors"
              @click="startEdit(cat)"
            >
              Modifier
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-xs text-rose-600 dark:text-rose-300 transition-colors"
              @click="removeCategory(cat)"
            >
              Supprimer
            </button>
          </template>
          <span
            v-else
            class="text-[0.6875rem] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
          >
            Partagée
          </span>
        </div>
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { api } from '../api/client';
import { store, isAdmin, showToast } from '../stores/app';

function canEditCat(cat) {
  if (isAdmin.value) return true;
  if (cat.can_edit !== undefined) return Boolean(cat.can_edit);
  return !cat.is_shared && Number(cat.user_id) === Number(store.user?.id);
}

const quickEmojis = ['🏠', '🖥️', '🎬', '🎮', '📚', '🛠️', '🎵', '🛒', '⚡', '⭐'];

const loading = ref(true);
const submitting = ref(false);
const error = ref('');
const categories = ref([]);
const editing = ref(null);

const form = reactive({
  name: '',
  icon: '',
  min_age: '',
  color: ''
});

const previewStyle = computed(() =>
  form.color ? { borderColor: form.color, boxShadow: `0 0 0 1px ${form.color}55` } : {}
);

async function load() {
  try {
    const data = await api.getManagedCategories();
    categories.value = data.categories;
  } catch (err) {
    showToast(err.message || 'Impossible de charger les catégories.', 'error');
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function resetForm() {
  editing.value = null;
  form.name = '';
  form.icon = '';
  form.min_age = '';
  form.color = '';
  error.value = '';
}

function startEdit(cat) {
  editing.value = cat;
  form.name = cat.name;
  form.icon = cat.icon || '';
  form.min_age = cat.min_age === null ? '' : String(cat.min_age);
  form.color = cat.color || '';
  error.value = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function submit() {
  error.value = '';
  submitting.value = true;

  const payload = {
    name: form.name.trim(),
    icon: form.icon.trim(),
    color: form.color
  };
  if (isAdmin.value) {
    payload.min_age = form.min_age === '' || form.min_age === null ? null : Number(form.min_age);
  }

  try {
    if (editing.value) {
      await api.updateCategory(editing.value.id, payload);
      showToast('Catégorie mise à jour.', 'success');
    } else {
      await api.createCategory({
        ...payload,
        is_shared: isAdmin.value,
        tab_id: isAdmin.value ? undefined : store.activeTabId
      });
      showToast('Catégorie créée.', 'success');
    }
    resetForm();
    await load();
  } catch (err) {
    error.value = err.message || 'Erreur lors de l’enregistrement.';
  } finally {
    submitting.value = false;
  }
}

async function removeCategory(cat) {
  const ok = window.confirm(
    `Supprimer la catégorie « ${cat.name} » avec ses ${cat.site_count} site(s) et ${cat.link_count} lien(s) ?`
  );
  if (!ok) return;

  try {
    await api.deleteCategory(cat.id);
    if (editing.value?.id === cat.id) resetForm();
    showToast('Catégorie supprimée.', 'success');
    await load();
  } catch (err) {
    showToast(err.message || 'Erreur lors de la suppression.', 'error');
  }
}
</script>
