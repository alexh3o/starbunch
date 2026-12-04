<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="cancel"
  >
    <div class="w-full max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">Options d'affichage</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Personnalisez l'apparence et l'affichage de l'interface.
          </p>
        </div>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          @click="cancel"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Contenu -->
      <div class="p-6 overflow-y-auto space-y-5">
        <!-- Préréglages rapides -->
        <div>
          <span class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
            Préréglages rapides
          </span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="preset in PRESETS"
              :key="preset.label"
              type="button"
              class="px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors"
              :class="
                isPresetActive(preset)
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-700 dark:text-sky-300'
                  : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
              "
              @click="applyPreset(preset)"
            >
              {{ preset.label }}
            </button>
          </div>
        </div>

        <!-- Réglages détaillés -->
        <div class="space-y-4">
          <div
            v-for="field in FIELDS"
            :key="field.key"
            class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 space-y-2"
          >
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-sm font-medium text-slate-900 dark:text-white">{{ field.label }}</div>
                <div class="text-xs text-slate-500 dark:text-slate-400">{{ field.description }}</div>
              </div>
              <span class="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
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

        <!-- Taille du texte -->
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-sm font-medium text-slate-900 dark:text-white">Taille du texte</div>
              <div class="text-xs text-slate-500 dark:text-slate-400">
                Ajuste la taille globale des textes de l'interface
              </div>
            </div>
            <span class="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
              {{ draft.text_scale }} %
            </span>
          </div>
          <input
            v-model.number="draft.text_scale"
            type="range"
            min="75"
            max="135"
            step="5"
            class="w-full accent-sky-500 cursor-pointer"
          />
        </div>

        <!-- Règle d'affichage de la barre latérale gauche -->
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 space-y-2.5">
          <div>
            <div class="text-sm font-medium text-slate-900 dark:text-white">Barre latérale gauche</div>
            <div class="text-xs text-slate-500 dark:text-slate-400">
              Choisissez comment afficher la barre des onglets et de navigation
            </div>
          </div>
          <div class="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <button
              v-for="opt in SIDEBAR_MODES"
              :key="opt.value"
              type="button"
              :title="opt.title"
              class="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors"
              :class="
                draft.sidebar_mode === opt.value
                  ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              "
              @click="draft.sidebar_mode = opt.value"
            >
              <component :is="opt.icon" class="w-3.5 h-3.5 shrink-0" />
              <span>{{ opt.label }}</span>
            </button>
          </div>
        </div>

        <!-- Libellés de la barre du haut -->
        <label class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 cursor-pointer">
          <div>
            <div class="text-sm font-medium text-slate-900 dark:text-white">Afficher les libellés des boutons du haut</div>
            <div class="text-xs text-slate-500 dark:text-slate-400">
              Désactivez pour n'afficher que les icônes dans la barre supérieure
            </div>
          </div>
          <input
            v-model="draft.show_topbar_labels"
            type="checkbox"
            class="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-sky-500 focus:ring-sky-500 cursor-pointer"
          />
        </label>

        <!-- Aperçu miniature -->
        <div class="space-y-1.5">
          <span class="block text-xs font-medium text-slate-600 dark:text-slate-400">Aperçu</span>
          <div
            class="p-3 bg-slate-100/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2.5 transition-all"
            :style="{ borderRadius: `${draft.card_radius}px` }"
          >
            <div class="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 px-1">
              <span>Exemple de carte</span>
              <span class="text-[0.6875rem] text-slate-400">{{ draft.card_radius }}px</span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div
                class="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 transition-all"
                :style="{ borderRadius: `${draft.tile_radius}px` }"
              >
                Tuile ({{ draft.tile_radius }}px)
              </div>
              <button
                type="button"
                class="px-3 py-2 bg-sky-500 text-white dark:text-slate-950 text-xs font-semibold transition-all"
                :style="{ borderRadius: `${draft.control_radius}px` }"
              >
                Bouton ({{ draft.control_radius }}px)
              </button>
            </div>
          </div>
        </div>

        <p
          v-if="error"
          class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2"
        >
          {{ error }}
        </p>
      </div>

      <!-- Footer -->
      <div class="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-slate-50/60 dark:bg-slate-950/40">
        <button
          type="button"
          class="px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          @click="resetToDefaults"
        >
          Réinitialiser
        </button>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-4 py-2 rounded-xl text-sm font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="cancel"
          >
            Annuler
          </button>
          <button
            type="button"
            :disabled="saving"
            class="px-4 py-2 rounded-xl text-sm font-semibold bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-50 transition-colors"
            @click="save"
          >
            {{ saving ? 'Enregistrement...' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, watch } from 'vue';
import { EyeOff, MousePointerClick, PanelLeft, X } from 'lucide-vue-next';
import {
  store,
  DEFAULT_UI_PREFERENCES,
  applyUiPreferences,
  saveUiPreferences,
  showToast
} from '../stores/app';

const emit = defineEmits(['close']);

const SIDEBAR_MODES = [
  { value: 'always', label: 'Affiché', title: 'Toujours affiché', icon: PanelLeft },
  { value: 'auto', label: 'Auto', title: 'Automatique (au survol du bord gauche)', icon: MousePointerClick },
  { value: 'hidden', label: 'Masqué', title: 'Masqué (bouton chevron)', icon: EyeOff }
];

const FIELDS = [
  {
    key: 'card_radius',
    label: 'Cartes et boîtes principales',
    description: 'Catégories, recherche, météo, horloge, RSS et bandeaux'
  },
  {
    key: 'tile_radius',
    label: 'Tuiles et cadres internes',
    description: 'Tuiles de liens/sites, vignettes météo et cadres vides'
  },
  {
    key: 'control_radius',
    label: 'Champs et boutons',
    description: 'Zone de recherche, boutons d’action et sélecteurs'
  }
];

const PRESETS = [
  { label: 'Carré', card_radius: 0, tile_radius: 0, control_radius: 0 },
  { label: 'Léger', card_radius: 6, tile_radius: 4, control_radius: 4 },
  { label: 'Moyen', card_radius: 12, tile_radius: 8, control_radius: 8 },
  { label: 'Par défaut', ...DEFAULT_UI_PREFERENCES },
  { label: 'Très arrondi', card_radius: 24, tile_radius: 18, control_radius: 18 }
];

const initialPrefs = { ...store.uiPreferences };
const draft = reactive({ ...store.uiPreferences });
const saving = ref(false);
const error = ref('');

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

function resetToDefaults() {
  applyPreset(DEFAULT_UI_PREFERENCES);
  draft.text_scale = DEFAULT_UI_PREFERENCES.text_scale;
  draft.show_topbar_labels = DEFAULT_UI_PREFERENCES.show_topbar_labels;
  draft.sidebar_mode = DEFAULT_UI_PREFERENCES.sidebar_mode;
}

function cancel() {
  applyUiPreferences(initialPrefs);
  emit('close');
}

async function save() {
  saving.value = true;
  error.value = '';
  try {
    await saveUiPreferences({ ...draft });
    showToast("Options d'affichage enregistrées.", 'success');
    emit('close');
  } catch (err) {
    error.value = err.message || "Impossible d'enregistrer les options d'affichage.";
  } finally {
    saving.value = false;
  }
}
</script>
