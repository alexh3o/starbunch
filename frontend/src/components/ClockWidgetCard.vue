<template>
  <div class="p-4 flex flex-col items-center justify-center gap-2.5 text-center">
    <!-- Horloge Analogique -->
    <div v-if="config.format === 'analog'" class="relative flex items-center justify-center">
      <svg viewBox="0 0 120 120" class="w-36 h-36">
        <!-- Cadran -->
        <circle
          cx="60"
          cy="60"
          r="54"
          class="fill-slate-50 dark:fill-slate-950/90 stroke-slate-300 dark:stroke-slate-700"
          stroke-width="2.5"
        />
        <!-- Graduations heures -->
        <line
          v-for="tick in 12"
          :key="tick"
          x1="60"
          y1="10"
          x2="60"
          :y2="tick % 3 === 0 ? 17 : 14"
          class="stroke-slate-400 dark:stroke-slate-500"
          :stroke-width="tick % 3 === 0 ? 2 : 1.2"
          stroke-linecap="round"
          :transform="`rotate(${tick * 30} 60 60)`"
        />
        <!-- Aiguille des heures -->
        <line
          x1="60"
          y1="60"
          x2="60"
          y2="32"
          class="stroke-slate-800 dark:stroke-slate-100"
          stroke-width="3.5"
          stroke-linecap="round"
          :transform="`rotate(${angles.hour} 60 60)`"
        />
        <!-- Aiguille des minutes -->
        <line
          x1="60"
          y1="60"
          x2="60"
          y2="20"
          class="stroke-sky-600 dark:stroke-sky-400"
          stroke-width="2.5"
          stroke-linecap="round"
          :transform="`rotate(${angles.minute} 60 60)`"
        />
        <!-- Aiguille des secondes -->
        <line
          v-if="config.show_seconds"
          x1="60"
          y1="68"
          x2="60"
          y2="16"
          class="stroke-rose-500"
          stroke-width="1.3"
          stroke-linecap="round"
          :transform="`rotate(${angles.second} 60 60)`"
        />
        <!-- Centre -->
        <circle cx="60" cy="60" r="3.2" class="fill-sky-500 dark:fill-sky-400" />
      </svg>
    </div>

    <!-- Horloge Digitale -->
    <div v-else class="py-2">
      <div class="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
        {{ formattedTime }}
      </div>
    </div>

    <!-- Date -->
    <div
      v-if="config.show_date"
      class="text-sm font-medium text-slate-600 dark:text-slate-300 capitalize"
    >
      {{ formattedDate }}
    </div>

    <!-- Indication fuseau horaire si personnalisé -->
    <div
      v-if="config.timezone"
      class="text-[0.6875rem] text-slate-400 dark:text-slate-500"
    >
      {{ config.timezone }}
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { getAppBcp47 } from '../i18n';

const props = defineProps({
  widget: { type: Object, required: true }
});

const now = ref(new Date());
let timer = null;

onMounted(() => {
  timer = setInterval(() => {
    now.value = new Date();
  }, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});

const config = computed(() => ({
  format: props.widget?.config?.format === 'analog' ? 'analog' : 'digital',
  show_date: props.widget?.config?.show_date !== false,
  date_format: props.widget?.config?.date_format || 'long',
  show_seconds: props.widget?.config?.show_seconds !== false,
  timezone: props.widget?.config?.timezone || ''
}));

const timeParts = computed(() => {
  const options = {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  };
  if (config.value.timezone) {
    options.timeZone = config.value.timezone;
  }
  try {
    const parts = new Intl.DateTimeFormat(getAppBcp47(), options).formatToParts(now.value);
    const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
    return {
      hours: get('hour') % 24,
      minutes: get('minute'),
      seconds: get('second')
    };
  } catch {
    return {
      hours: now.value.getHours(),
      minutes: now.value.getMinutes(),
      seconds: now.value.getSeconds()
    };
  }
});

const formattedTime = computed(() => {
  const { hours, minutes, seconds } = timeParts.value;
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  if (!config.value.show_seconds) return `${hh}:${mm}`;
  const ss = String(seconds).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
});

const angles = computed(() => {
  const { hours, minutes, seconds } = timeParts.value;
  const secondAngle = seconds * 6;
  const minuteAngle = minutes * 6 + seconds * 0.1;
  const hourAngle = (hours % 12) * 30 + minutes * 0.5;
  return {
    hour: hourAngle,
    minute: minuteAngle,
    second: secondAngle
  };
});

const formattedDate = computed(() => {
  let options;
  switch (config.value.date_format) {
    case 'short':
      options = { day: '2-digit', month: '2-digit', year: 'numeric' };
      break;
    case 'medium':
      options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
      break;
    default:
      options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      break;
  }
  if (config.value.timezone) {
    options.timeZone = config.value.timezone;
  }
  try {
    return new Intl.DateTimeFormat(getAppBcp47(), options).format(now.value);
  } catch {
    return now.value.toLocaleDateString(getAppBcp47());
  }
});
</script>
