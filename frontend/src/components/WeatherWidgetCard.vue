<template>
  <div class="p-4 space-y-3">
    <div v-if="loading && !weather" class="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
      {{ $t('widgets.weather.loading') }}
    </div>

    <div v-else-if="error && !weather" class="py-4 text-center space-y-2">
      <p class="text-xs text-rose-600 dark:text-rose-400">{{ error }}</p>
      <button
        type="button"
        class="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
        @click="fetchWeather(true)"
      >
        {{ $t('common.retry') }}
      </button>
    </div>

    <template v-else-if="weather">
      <!-- Météo actuelle -->
      <div class="flex items-center justify-between gap-3" :class="widget.minimal_mode ? 'pr-7' : ''">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-12 h-12 sb-tile bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0">
            <component
              :is="weatherMeta(weather.current.weather_code, weather.current.is_day).icon"
              class="w-7 h-7"
              :class="weatherMeta(weather.current.weather_code, weather.current.is_day).color"
            />
          </div>
          <div class="min-w-0">
            <div class="flex items-baseline gap-2 flex-wrap">
              <div class="text-3xl font-bold tabular-nums text-slate-900 dark:text-white leading-none">
                {{ Math.round(weather.current.temperature) }}{{ weather.temp_unit }}
              </div>
              <span
                v-if="widget.minimal_mode && (widget.config?.city || widget.title)"
                class="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate"
              >
                {{ widget.config?.city || widget.title }}
              </span>
            </div>
            <div class="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1 truncate">
              {{ weatherMeta(weather.current.weather_code, weather.current.is_day).label }}
            </div>
          </div>
        </div>

        <button
          type="button"
          class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
          :title="$t('widgets.weather.refresh')"
          :disabled="loading"
          @click="fetchWeather(true)"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="loading ? 'animate-spin' : ''" />
        </button>
      </div>

      <!-- Détails secondaires -->
      <div
        v-if="config.show_details"
        class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 text-xs"
      >
        <div class="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <Thermometer class="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span class="truncate tabular-nums">{{ $t('widgets.weather.feelsLike', { temp: Math.round(weather.current.apparent_temperature) }) }}</span>
        </div>
        <div class="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 justify-center">
          <Droplets class="w-3.5 h-3.5 text-sky-500 shrink-0" />
          <span class="tabular-nums">{{ Math.round(weather.current.humidity) }}%</span>
        </div>
        <div class="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 justify-end">
          <Wind class="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span class="truncate tabular-nums">{{ Math.round(weather.current.wind_speed) }} {{ weather.wind_unit }}</span>
        </div>
      </div>

      <!-- Prévisions -->
      <div
        v-if="config.display_mode === 'forecast' && visibleDays.length > 0"
        class="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 grid gap-1.5"
        :style="{ gridTemplateColumns: `repeat(${visibleDays.length}, minmax(0, 1fr))` }"
      >
        <div
          v-for="(day, idx) in visibleDays"
          :key="day.date"
          class="flex flex-col items-center gap-1 py-2 px-1 sb-tile sb-tile-surface sb-tile-border border hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <span class="text-[0.6875rem] font-medium text-slate-500 dark:text-slate-400 capitalize">
            {{ formatDay(day.date, idx) }}
          </span>
          <component
            :is="weatherMeta(day.weather_code, true).icon"
            class="w-4 h-4"
            :class="weatherMeta(day.weather_code, true).color"
          />
          <div class="text-[0.6875rem] tabular-nums">
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ Math.round(day.temp_max) }}°</span>
            <span class="text-slate-400 dark:text-slate-500 ml-1">{{ Math.round(day.temp_min) }}°</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Moon,
  RefreshCw,
  Sun,
  Thermometer,
  Wind
} from 'lucide-vue-next';
import { api } from '../api/client';
import { getAppBcp47 } from '../i18n';

const props = defineProps({
  widget: { type: Object, required: true }
});

const emit = defineEmits(['loaded']);
const { t } = useI18n();

const weather = ref(null);
const loading = ref(true);
const error = ref('');

const config = computed(() => ({
  display_mode: props.widget?.config?.display_mode || 'forecast',
  forecast_days: Number(props.widget?.config?.forecast_days) === 5 ? 5 : 3,
  show_details: props.widget?.config?.show_details !== false,
  unit: props.widget?.config?.unit || 'celsius'
}));

const visibleDays = computed(() => {
  const days = weather.value?.daily || [];
  return days.slice(0, config.value.forecast_days);
});

function weatherMeta(code, isDay = true) {
  if (code === 0) {
    return isDay
      ? { label: t('widgets.weather.conditions.clearDay'), icon: Sun, color: 'text-amber-500' }
      : { label: t('widgets.weather.conditions.clearNight'), icon: Moon, color: 'text-indigo-400' };
  }
  if (code === 1 || code === 2) {
    return { label: t('widgets.weather.conditions.partlyCloudy'), icon: CloudSun, color: 'text-amber-400' };
  }
  if (code === 3) {
    return { label: t('widgets.weather.conditions.overcast'), icon: Cloud, color: 'text-slate-400' };
  }
  if (code === 45 || code === 48) {
    return { label: t('widgets.weather.conditions.fog'), icon: CloudFog, color: 'text-slate-400' };
  }
  if (code >= 51 && code <= 57) {
    return { label: t('widgets.weather.conditions.drizzle'), icon: CloudDrizzle, color: 'text-sky-400' };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: t('widgets.weather.conditions.rain'), icon: CloudRain, color: 'text-sky-500' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: t('widgets.weather.conditions.snow'), icon: CloudSnow, color: 'text-cyan-300' };
  }
  if (code >= 95) {
    return { label: t('widgets.weather.conditions.thunderstorm'), icon: CloudLightning, color: 'text-violet-500' };
  }
  return { label: t('widgets.weather.conditions.variable'), icon: CloudSun, color: 'text-slate-400' };
}

function formatDay(isoDate, idx) {
  if (idx === 0) return t('widgets.weather.todayShort');
  try {
    const d = new Date(`${isoDate}T12:00:00`);
    return new Intl.DateTimeFormat(getAppBcp47(), { weekday: 'short' }).format(d);
  } catch {
    return isoDate;
  }
}

async function fetchWeather(refresh = false) {
  loading.value = true;
  error.value = '';
  try {
    const data = await api.getWidgetWeather(props.widget.id, { refresh });
    weather.value = data.weather;
    emit('loaded');
  } catch (err) {
    error.value = err.message || t('widgets.weather.errors.loadFailed');
  } finally {
    loading.value = false;
  }
}

watch(
  () => [
    props.widget?.config?.latitude,
    props.widget?.config?.longitude,
    props.widget?.config?.unit
  ],
  () => {
    fetchWeather(false);
  }
);

onMounted(() => fetchWeather(false));
</script>
