<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">
            {{ widget.widget_type === 'clock' ? 'Configurer l’horloge' : 'Configurer la météo' }}
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Modifiez les options d'affichage du widget.
          </p>
        </div>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          @click="$emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <div class="p-6 overflow-y-auto space-y-4">
        <WidgetFormFields
          v-model="form"
          :widget-type="widget.widget_type"
        />

        <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
          {{ error }}
        </p>
      </div>

      <div class="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
        <button
          type="button"
          class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          @click="$emit('close')"
        >
          Annuler
        </button>
        <button
          type="button"
          :disabled="saving"
          class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
          @click="save"
        >
          {{ saving ? 'Enregistrement...' : 'Enregistrer' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { X } from 'lucide-vue-next';
import { api } from '../api/client';
import { loadWidgets, showToast } from '../stores/app';
import WidgetFormFields from './WidgetFormFields.vue';

const props = defineProps({
  widget: { type: Object, required: true }
});

const emit = defineEmits(['close', 'updated']);

const saving = ref(false);
const error = ref('');

const form = ref({
  title: props.widget.title || '',
  config: { ...(props.widget.config || {}) }
});

async function save() {
  error.value = '';
  if (props.widget.widget_type === 'weather' && !form.value.config?.city) {
    error.value = 'Veuillez sélectionner une ville.';
    return;
  }

  saving.value = true;
  try {
    const res = await api.updateWidget(props.widget.id, {
      title: form.value.title,
      config: form.value.config
    });
    await loadWidgets();
    showToast('Widget mis à jour.', 'success');
    emit('updated', res.widget);
    emit('close');
  } catch (err) {
    error.value = err.message || 'Impossible de mettre à jour le widget.';
  } finally {
    saving.value = false;
  }
}
</script>
