<template>
  <div class="space-y-4">
    <!-- Titre personnalisé -->
    <div>
      <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
        Titre de la carte (optionnel)
      </label>
      <input
        :value="modelValue.title"
        type="text"
        maxlength="60"
        :placeholder="widgetType === 'clock' ? 'Horloge' : (modelValue.config?.city || 'Météo')"
        class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        @input="updateTitle($event.target.value)"
      />
    </div>

    <!-- Configuration Horloge -->
    <template v-if="widgetType === 'clock'">
      <div>
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          Format d'affichage
        </label>
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            class="px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors"
            :class="
              config.format === 'digital'
                ? 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300'
                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
            "
            @click="updateConfig({ format: 'digital' })"
          >
            Digital
          </button>
          <button
            type="button"
            class="px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors"
            :class="
              config.format === 'analog'
                ? 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300'
                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
            "
            @click="updateConfig({ format: 'analog' })"
          >
            Analogique
          </button>
        </div>
      </div>

      <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
        <label class="flex items-center justify-between gap-3 cursor-pointer">
          <span class="text-sm text-slate-800 dark:text-slate-200">Afficher les secondes</span>
          <input
            type="checkbox"
            :checked="config.show_seconds"
            class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
            @change="updateConfig({ show_seconds: $event.target.checked })"
          />
        </label>

        <label class="flex items-center justify-between gap-3 cursor-pointer">
          <span class="text-sm text-slate-800 dark:text-slate-200">Afficher la date</span>
          <input
            type="checkbox"
            :checked="config.show_date"
            class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
            @change="updateConfig({ show_date: $event.target.checked })"
          />
        </label>

        <div v-if="config.show_date" class="pt-1">
          <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Format de la date
          </label>
          <select
            :value="config.date_format"
            class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            @change="updateConfig({ date_format: $event.target.value })"
          >
            <option value="short">Court (ex : 04/12/2026)</option>
            <option value="medium">Moyen (ex : ven. 4 déc. 2026)</option>
            <option value="long">Long (ex : vendredi 4 décembre 2026)</option>
          </select>
        </div>
      </div>

      <div>
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Fuseau horaire
        </label>
        <select
          :value="config.timezone || ''"
          class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          @change="updateConfig({ timezone: $event.target.value })"
        >
          <option value="">Automatique (heure locale du navigateur)</option>
          <option value="Europe/Paris">Europe / Paris</option>
          <option value="Europe/London">Europe / Londres</option>
          <option value="America/New_York">Amérique / New York</option>
          <option value="America/Montreal">Amérique / Montréal</option>
          <option value="America/Los_Angeles">Amérique / Los Angeles</option>
          <option value="Asia/Tokyo">Asie / Tokyo</option>
          <option value="UTC">UTC</option>
        </select>
      </div>
    </template>

    <!-- Configuration Météo -->
    <template v-else-if="widgetType === 'weather'">
      <div>
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Ville
        </label>
        <div class="relative">
          <input
            v-model="cityQuery"
            type="search"
            placeholder="Rechercher une ville (ex : Paris, Lyon, Montréal...)"
            class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
            @input="onCityInput"
          />
          <span
            v-if="searchingCity"
            class="absolute right-3 top-2.5 text-xs text-slate-400"
          >
            Recherche...
          </span>
        </div>

        <!-- Résultats d'autocomplétion -->
        <div
          v-if="cityResults.length > 0"
          class="mt-1.5 max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 divide-y divide-slate-100 dark:divide-slate-800 shadow-lg"
        >
          <button
            v-for="(city, idx) in cityResults"
            :key="`${city.latitude}-${city.longitude}-${idx}`"
            type="button"
            class="w-full px-3.5 py-2 text-left hover:bg-sky-500/10 flex items-center justify-between gap-2 text-sm transition-colors"
            @click="selectCity(city)"
          >
            <span class="text-slate-900 dark:text-slate-100 font-medium truncate">
              {{ city.name }}
              <span v-if="city.admin1 || city.country" class="text-xs font-normal text-slate-500 dark:text-slate-400">
                — {{ [city.admin1, city.country].filter(Boolean).join(', ') }}
              </span>
            </span>
            <span class="text-[0.6875rem] text-slate-400 shrink-0 tabular-nums">
              {{ city.latitude.toFixed(2) }}, {{ city.longitude.toFixed(2) }}
            </span>
          </button>
        </div>

        <p v-if="cityError" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
          {{ cityError }}
        </p>

        <div
          v-if="config.city"
          class="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-xs text-sky-700 dark:text-sky-300"
        >
          <MapPin class="w-3.5 h-3.5" />
          <span>{{ config.city }}</span>
          <span class="text-sky-600/70 dark:text-sky-400/70 tabular-nums">
            ({{ Number(config.latitude).toFixed(2) }}, {{ Number(config.longitude).toFixed(2) }})
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Affichage
          </label>
          <select
            :value="config.display_mode"
            class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            @change="updateConfig({ display_mode: $event.target.value })"
          >
            <option value="current">Météo actuelle uniquement</option>
            <option value="forecast">Actuelle + Prévisions</option>
          </select>
        </div>

        <div>
          <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Unité
          </label>
          <select
            :value="config.unit"
            class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            @change="updateConfig({ unit: $event.target.value })"
          >
            <option value="celsius">Celsius (°C, km/h)</option>
            <option value="fahrenheit">Fahrenheit (°F, mph)</option>
          </select>
        </div>
      </div>

      <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
        <div v-if="config.display_mode === 'forecast'">
          <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Nombre de jours de prévisions
          </label>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="days in [3, 5]"
              :key="days"
              type="button"
              class="px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors"
              :class="
                Number(config.forecast_days) === days
                  ? 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              "
              @click="updateConfig({ forecast_days: days })"
            >
              {{ days }} jours
            </button>
          </div>
        </div>

        <label class="flex items-center justify-between gap-3 cursor-pointer">
          <span class="text-sm text-slate-800 dark:text-slate-200">Afficher ressenti, humidité et vent</span>
          <input
            type="checkbox"
            :checked="config.show_details"
            class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500"
            @change="updateConfig({ show_details: $event.target.checked })"
          />
        </label>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { MapPin } from 'lucide-vue-next';
import { api } from '../api/client';

const props = defineProps({
  widgetType: { type: String, required: true },
  modelValue: { type: Object, required: true }
});

const emit = defineEmits(['update:modelValue']);

const config = computed(() => props.modelValue?.config || {});

const cityQuery = ref(props.modelValue?.config?.city || '');
const cityResults = ref([]);
const searchingCity = ref(false);
const cityError = ref('');
let citySearchTimer = null;

watch(
  () => props.modelValue?.config?.city,
  (nextCity) => {
    if (nextCity && !cityQuery.value) {
      cityQuery.value = nextCity;
    }
  }
);

function updateTitle(title) {
  emit('update:modelValue', {
    ...props.modelValue,
    title
  });
}

function updateConfig(patch) {
  emit('update:modelValue', {
    ...props.modelValue,
    config: {
      ...(props.modelValue?.config || {}),
      ...patch
    }
  });
}

function onCityInput() {
  cityError.value = '';
  if (citySearchTimer) clearTimeout(citySearchTimer);
  const q = cityQuery.value.trim();
  if (q.length < 2) {
    cityResults.value = [];
    return;
  }
  citySearchTimer = setTimeout(async () => {
    searchingCity.value = true;
    try {
      const data = await api.searchWeatherCities(q);
      cityResults.value = data.cities || [];
    } catch (err) {
      cityError.value = err.message || 'Impossible de rechercher la ville.';
      cityResults.value = [];
    } finally {
      searchingCity.value = false;
    }
  }, 300);
}

function selectCity(city) {
  const prevCity = config.value.city || '';
  const nextCity = city.name;
  cityQuery.value = nextCity;
  cityResults.value = [];
  cityError.value = '';

  const shouldSyncTitle = !props.modelValue.title || props.modelValue.title === prevCity;
  emit('update:modelValue', {
    ...props.modelValue,
    title: shouldSyncTitle ? nextCity : props.modelValue.title,
    config: {
      ...config.value,
      city: nextCity,
      latitude: city.latitude,
      longitude: city.longitude
    }
  });
}
</script>
