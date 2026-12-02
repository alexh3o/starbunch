<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
        <h3 class="text-lg font-semibold text-white">
          {{ link ? 'Modifier le lien' : 'Ajouter un lien' }}
        </h3>
        <button
          type="button"
          class="text-slate-400 hover:text-white text-xl leading-none"
          @click="$emit('close')"
        >
          ×
        </button>
      </div>

      <form class="p-6 space-y-4" @submit.prevent="submit">
        <div>
          <label class="block text-sm font-medium text-slate-300 mb-1.5">Titre</label>
          <input
            v-model="form.title"
            type="text"
            required
            maxlength="100"
            placeholder="ex: Dockge, Wikipédia, YouTube..."
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-300 mb-1.5">URL</label>
          <input
            v-model="form.url"
            type="text"
            required
            placeholder="https://exemple.com ou http://192.168.1.105:5001"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-300 mb-1.5">Catégorie</label>
          <select
            v-model="form.category_id"
            required
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-sky-500"
          >
            <option
              v-for="cat in editableCategories"
              :key="cat.id"
              :value="cat.id"
              class="bg-slate-950"
            >
              {{ cat.icon ? `${cat.icon} ` : '' }}{{ cat.name }}{{ cat.is_shared ? ' (Partagée)' : '' }}
            </option>
          </select>
        </div>

        <div v-if="link" class="flex items-center gap-2.5">
          <input
            id="refresh-favicon"
            v-model="form.refresh_favicon"
            type="checkbox"
            class="rounded border-slate-600 bg-slate-900 text-sky-500 focus:ring-sky-500"
          />
          <label for="refresh-favicon" class="text-sm text-slate-300 cursor-pointer">
            Retélécharger le favicon dans le cache local
          </label>
        </div>

        <p v-if="error" class="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
          {{ error }}
        </p>

        <div class="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors"
            @click="$emit('close')"
          >
            Annuler
          </button>
          <button
            type="submit"
            :disabled="submitting"
            class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold transition-colors"
          >
            {{ submitting ? 'Chargement du favicon...' : 'Enregistrer' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { api } from '../api/client';
import { store, canEditCategory, loadCategories, showToast } from '../stores/app';

const props = defineProps({
  link: {
    type: Object,
    default: null
  },
  defaultCategoryId: {
    type: Number,
    default: null
  }
});

const emit = defineEmits(['close']);

const editableCategories = computed(() =>
  store.categories.filter((cat) => canEditCategory(cat))
);

const form = reactive({
  title: props.link?.title || '',
  url: props.link?.url || '',
  category_id:
    props.link?.category_id ||
    props.defaultCategoryId ||
    editableCategories.value[0]?.id ||
    '',
  refresh_favicon: false
});

const error = ref('');
const submitting = ref(false);

async function submit() {
  error.value = '';
  submitting.value = true;
  try {
    if (props.link) {
      await api.updateLink(props.link.id, {
        title: form.title.trim(),
        url: form.url.trim(),
        category_id: Number(form.category_id),
        refresh_favicon: form.refresh_favicon
      });
      showToast('Lien mis à jour.', 'success');
    } else {
      await api.createLink({
        title: form.title.trim(),
        url: form.url.trim(),
        category_id: Number(form.category_id)
      });
      showToast('Lien ajouté.', 'success');
    }
    await loadCategories();
    emit('close');
  } catch (err) {
    error.value = err.message || 'Erreur lors de l’enregistrement du lien.';
  } finally {
    submitting.value = false;
  }
}
</script>