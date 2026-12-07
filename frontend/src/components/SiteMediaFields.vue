<template>
  <div class="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
    <!-- Description Markdown -->
    <div>
      <div class="flex items-center justify-between mb-1">
        <label class="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {{ $t('sites.media.descriptionLabel') }}
        </label>
        <div class="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-[0.6875rem]">
          <button
            type="button"
            class="px-2.5 py-0.5 transition-colors"
            :class="
              mdTab === 'write'
                ? 'bg-sky-500 text-white dark:text-slate-950 font-semibold'
                : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
            "
            @click="mdTab = 'write'"
          >
            {{ $t('sites.media.writeTab') }}
          </button>
          <button
            type="button"
            class="px-2.5 py-0.5 transition-colors"
            :class="
              mdTab === 'preview'
                ? 'bg-sky-500 text-white dark:text-slate-950 font-semibold'
                : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
            "
            @click="mdTab = 'preview'"
          >
            {{ $t('common.preview') }}
          </button>
        </div>
      </div>

      <textarea
        v-if="mdTab === 'write'"
        :value="description"
        rows="3"
        maxlength="4000"
        :placeholder="$t('sites.media.descriptionPlaceholder')"
        class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
        @input="$emit('update:description', $event.target.value)"
      />
      <div
        v-else-if="descriptionHtml"
        class="min-h-[84px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 markdown-body"
        v-html="descriptionHtml"
      />
      <div
        v-else
        class="min-h-[84px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 markdown-body"
      >
        <span class="opacity-50">{{ $t('sites.media.noDescription') }}</span>
      </div>
      <p class="text-[0.6875rem] text-slate-400 dark:text-slate-500 mt-1 text-right">
        {{ (description || '').length }} / 4000
      </p>
    </div>

    <!-- Icône grande taille + Petite icône -->
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <!-- Grande icône -->
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-medium text-slate-700 dark:text-slate-300">
            {{ $t('sites.media.largeIconLabel') }}
          </span>
          <div class="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-[0.6875rem]">
            <button
              type="button"
              class="px-2 py-0.5 transition-colors"
              :class="
                iconMode === 'file'
                  ? 'bg-sky-500 text-white dark:text-slate-950 font-semibold'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              "
              @click="switchIconMode('large', 'file')"
            >
              {{ $t('sites.media.modeFile') }}
            </button>
            <button
              type="button"
              class="px-2 py-0.5 transition-colors"
              :class="
                iconMode === 'url'
                  ? 'bg-sky-500 text-white dark:text-slate-950 font-semibold'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              "
              @click="switchIconMode('large', 'url')"
            >
              {{ $t('sites.media.modeUrl') }}
            </button>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div class="w-16 h-16 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
            <img
              v-if="iconPreviewSrc"
              :src="iconPreviewSrc"
              :alt="$t('sites.media.largeIconAlt')"
              class="w-full h-full object-contain"
            />
            <span v-else class="text-[0.6875rem] text-slate-400 text-center px-1">{{ $t('sites.media.noneIcon') }}</span>
          </div>

          <div class="flex-1 min-w-0 space-y-1.5">
            <template v-if="iconMode === 'file'">
              <input
                ref="iconFileInput"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                class="hidden"
                @change="onIconFileSelected('large', $event)"
              />
              <button
                type="button"
                class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                @click="iconFileInput?.click()"
              >
                {{ $t('sites.media.chooseFile') }}
              </button>
            </template>
            <template v-else>
              <input
                :value="largeIconUrl"
                type="url"
                :placeholder="$t('sites.media.iconUrlPlaceholder')"
                class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500"
                @input="onIconUrlInput('large', $event.target.value)"
              />
            </template>

            <div class="flex items-center gap-2 text-[0.6875rem]">
              <span v-if="iconDimsLabel" class="text-emerald-600 dark:text-emerald-400">{{ iconDimsLabel }}</span>
              <button
                v-if="iconPreviewSrc"
                type="button"
                class="text-rose-600 dark:text-rose-400 hover:underline"
                @click="clearIcon('large')"
              >
                {{ $t('common.remove') }}
              </button>
            </div>
          </div>
        </div>

        <p v-if="iconError" class="text-[0.6875rem] text-rose-600 dark:text-rose-400">
          {{ iconError }}
        </p>
      </div>

      <!-- Petite icône -->
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-medium text-slate-700 dark:text-slate-300">
            {{ $t('sites.media.smallIconLabel') }}
          </span>
          <div class="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-[0.6875rem]">
            <button
              type="button"
              class="px-2 py-0.5 transition-colors"
              :class="
                smallIconMode === 'file'
                  ? 'bg-sky-500 text-white dark:text-slate-950 font-semibold'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              "
              @click="switchIconMode('small', 'file')"
            >
              {{ $t('sites.media.modeFile') }}
            </button>
            <button
              type="button"
              class="px-2 py-0.5 transition-colors"
              :class="
                smallIconMode === 'url'
                  ? 'bg-sky-500 text-white dark:text-slate-950 font-semibold'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              "
              @click="switchIconMode('small', 'url')"
            >
              {{ $t('sites.media.modeUrl') }}
            </button>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div class="w-16 h-16 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
            <img
              v-if="smallIconPreviewSrc"
              :src="smallIconPreviewSrc"
              :alt="$t('sites.media.smallIconAlt')"
              class="w-10 h-10 object-contain rounded-lg"
            />
            <span v-else class="text-[0.6875rem] text-slate-400 text-center px-1">{{ $t('sites.media.noneIcon') }}</span>
          </div>

          <div class="flex-1 min-w-0 space-y-1.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <template v-if="smallIconMode === 'file'">
                <input
                  ref="smallIconFileInput"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  class="hidden"
                  @change="onIconFileSelected('small', $event)"
                />
                <button
                  type="button"
                  class="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  @click="smallIconFileInput?.click()"
                >
                  {{ $t('sites.media.chooseFile') }}
                </button>
              </template>
              <template v-else>
                <input
                  :value="smallIconUrl"
                  type="url"
                  :placeholder="$t('sites.media.iconUrlPlaceholder')"
                  class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500"
                  @input="onIconUrlInput('small', $event.target.value)"
                />
              </template>

              <button
                type="button"
                :disabled="!iconPreviewSrc || copyingFromLarge"
                class="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-sky-700 dark:text-sky-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                @click="copyFromLargeIcon"
              >
                {{ $t('sites.media.copyFromLarge') }}
              </button>
            </div>

            <div class="flex items-center gap-2 text-[0.6875rem]">
              <span v-if="smallIconDimsLabel" class="text-emerald-600 dark:text-emerald-400">{{ smallIconDimsLabel }}</span>
              <button
                v-if="smallIconPreviewSrc"
                type="button"
                class="text-rose-600 dark:text-rose-400 hover:underline"
                @click="clearIcon('small')"
              >
                {{ $t('common.remove') }}
              </button>
            </div>
          </div>
        </div>

        <p v-if="smallIconError" class="text-[0.6875rem] text-rose-600 dark:text-rose-400">
          {{ smallIconError }}
        </p>
      </div>
    </div>

    <!-- Screenshot -->
    <div>
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <span class="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {{ $t('sites.media.screenshotLabel') }}
        </span>

        <div class="flex items-center gap-3">
          <div class="w-24 h-16 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
            <img
              v-if="screenshotPreviewSrc"
              :src="screenshotPreviewSrc"
              :alt="$t('sites.media.screenshotAlt')"
              class="w-full h-full object-cover"
            />
            <span v-else class="text-[0.6875rem] text-slate-400 text-center px-1">{{ $t('common.none') }}</span>
          </div>

          <div class="flex-1 min-w-0 space-y-1.5">
            <input
              ref="screenshotFileInput"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              class="hidden"
              @change="onScreenshotFileSelected"
            />
            <button
              type="button"
              class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
              @click="screenshotFileInput?.click()"
            >
              {{ $t('sites.media.importImage') }}
            </button>

            <div class="flex items-center gap-2 text-[0.6875rem]">
              <span v-if="screenshotDimsLabel" class="text-slate-500 dark:text-slate-400">{{ screenshotDimsLabel }}</span>
              <button
                v-if="screenshotPreviewSrc"
                type="button"
                class="text-rose-600 dark:text-rose-400 hover:underline"
                @click="clearScreenshot"
              >
                {{ $t('common.remove') }}
              </button>
            </div>
          </div>
        </div>

        <p v-if="screenshotError" class="text-[0.6875rem] text-rose-600 dark:text-rose-400">
          {{ screenshotError }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { renderMarkdown } from '../utils/markdown';

const { t } = useI18n();

const props = defineProps({
  description: { type: String, default: '' },
  existingLargeIconUrl: { type: String, default: null },
  existingSmallIconUrl: { type: String, default: null },
  existingScreenshotUrl: { type: String, default: null },
  largeIconData: { type: String, default: '' },
  largeIconUrl: { type: String, default: '' },
  removeLargeIcon: { type: Boolean, default: false },
  smallIconData: { type: String, default: '' },
  smallIconUrl: { type: String, default: '' },
  removeSmallIcon: { type: Boolean, default: false },
  screenshotData: { type: String, default: '' },
  removeScreenshot: { type: Boolean, default: false }
});

const emit = defineEmits([
  'update:description',
  'update:largeIconData',
  'update:largeIconUrl',
  'update:removeLargeIcon',
  'update:smallIconData',
  'update:smallIconUrl',
  'update:removeSmallIcon',
  'update:screenshotData',
  'update:removeScreenshot',
  'validation-change'
]);

const mdTab = ref('write');
const iconMode = ref('file');
const smallIconMode = ref('file');
const iconFileInput = ref(null);
const smallIconFileInput = ref(null);
const screenshotFileInput = ref(null);
const copyingFromLarge = ref(false);

const iconError = ref('');
const iconDimsLabel = ref('');
const smallIconError = ref('');
const smallIconDimsLabel = ref('');
const screenshotError = ref('');
const screenshotDimsLabel = ref('');

const descriptionHtml = computed(() => renderMarkdown(props.description));

const iconPreviewSrc = computed(() => {
  if (props.largeIconData) return props.largeIconData;
  if (props.largeIconUrl) return props.largeIconUrl;
  if (!props.removeLargeIcon && props.existingLargeIconUrl) return props.existingLargeIconUrl;
  return '';
});

const smallIconPreviewSrc = computed(() => {
  if (props.smallIconData) return props.smallIconData;
  if (props.smallIconUrl) return props.smallIconUrl;
  if (!props.removeSmallIcon && props.existingSmallIconUrl) return props.existingSmallIconUrl;
  return '';
});

const screenshotPreviewSrc = computed(() => {
  if (props.screenshotData) return props.screenshotData;
  if (!props.removeScreenshot && props.existingScreenshotUrl) return props.existingScreenshotUrl;
  return '';
});

watch([iconError, smallIconError, screenshotError], () => {
  emit('validation-change', Boolean(iconError.value || smallIconError.value || screenshotError.value));
});

watch(
  () => [props.largeIconData, props.largeIconUrl, props.existingLargeIconUrl],
  ([data, url]) => {
    if (!data && !url) {
      iconError.value = '';
      iconDimsLabel.value = '';
    }
  }
);

watch(
  () => [props.smallIconData, props.smallIconUrl, props.existingSmallIconUrl],
  ([data, url]) => {
    if (!data && !url) {
      smallIconError.value = '';
      smallIconDimsLabel.value = '';
    }
  }
);

watch(
  () => [props.screenshotData, props.existingScreenshotUrl],
  ([data]) => {
    if (!data) {
      screenshotError.value = '';
      screenshotDimsLabel.value = '';
    }
  }
);

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(t('sites.media.fileReadError')));
    reader.readAsDataURL(file);
  });
}

function loadImageFromSrc(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(t('sites.media.invalidOrUnreadableImage')));
    img.src = src;
  });
}

async function getImageDimsFromSrc(src) {
  const img = await loadImageFromSrc(src);
  return { width: img.naturalWidth, height: img.naturalHeight };
}

async function cropAndResizeSquareIcon(dataUrl, minSide = 128, maxSide = 512) {
  const img = await loadImageFromSrc(dataUrl);
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  if (!srcW || !srcH) {
    throw new Error(t('sites.media.invalidImageDimensions'));
  }

  const side = Math.min(srcW, srcH);
  const sx = Math.floor((srcW - side) / 2);
  const sy = Math.floor((srcH - side) / 2);
  const targetSide = Math.min(maxSide, Math.max(minSide, side));
  const wasAdjusted = srcW !== srcH || side !== targetSide;

  if (!wasAdjusted) {
    return { dataUrl, width: targetSide, height: targetSide, adjusted: false };
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetSide;
  canvas.height = targetSide;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(t('sites.media.canvasError'));
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSide, targetSide);

  let outUrl = canvas.toDataURL('image/png');
  if (outUrl.length > 5.2 * 1024 * 1024) {
    outUrl = canvas.toDataURL('image/webp', 0.92);
  }
  return { dataUrl: outUrl, width: targetSide, height: targetSide, adjusted: true };
}

function getIconFieldState(kind) {
  if (kind === 'small') {
    return {
      mode: smallIconMode,
      error: smallIconError,
      dimsLabel: smallIconDimsLabel,
      minSide: 16,
      existingUrl: () => props.existingSmallIconUrl,
      dataEvent: 'update:smallIconData',
      urlEvent: 'update:smallIconUrl',
      removeEvent: 'update:removeSmallIcon'
    };
  }
  return {
    mode: iconMode,
    error: iconError,
    dimsLabel: iconDimsLabel,
    minSide: 128,
    existingUrl: () => props.existingLargeIconUrl,
    dataEvent: 'update:largeIconData',
    urlEvent: 'update:largeIconUrl',
    removeEvent: 'update:removeLargeIcon'
  };
}

function switchIconMode(kind, mode) {
  const st = getIconFieldState(kind);
  st.mode.value = mode;
  st.error.value = '';
  st.dimsLabel.value = '';
  if (mode === 'file') {
    emit(st.urlEvent, '');
  } else {
    emit(st.dataEvent, '');
  }
}

async function onIconFileSelected(kind, event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  const st = getIconFieldState(kind);
  st.error.value = '';
  st.dimsLabel.value = '';

  if (file.size > 4 * 1024 * 1024) {
    st.error.value = t('sites.media.iconTooLarge');
    return;
  }

  try {
    const rawDataUrl = await readFileAsDataUrl(file);
    const processed = await cropAndResizeSquareIcon(rawDataUrl, st.minSide, 512);
    st.dimsLabel.value = processed.adjusted
      ? t('sites.media.croppedDims', { width: processed.width, height: processed.height })
      : `${processed.width}×${processed.height} px`;
    emit(st.urlEvent, '');
    emit(st.removeEvent, false);
    emit(st.dataEvent, processed.dataUrl);
  } catch (err) {
    st.error.value = err.message || t('sites.media.invalidImage');
  }
}

function onIconUrlInput(kind, val) {
  const st = getIconFieldState(kind);
  st.error.value = '';
  st.dimsLabel.value = '';
  emit(st.dataEvent, '');
  emit(st.removeEvent, false);
  emit(st.urlEvent, val.trim());
}

function clearIcon(kind) {
  const st = getIconFieldState(kind);
  st.error.value = '';
  st.dimsLabel.value = '';
  emit(st.dataEvent, '');
  emit(st.urlEvent, '');
  if (st.existingUrl()) {
    emit(st.removeEvent, true);
  }
}

async function copyFromLargeIcon() {
  if (!iconPreviewSrc.value) return;
  smallIconError.value = '';
  smallIconDimsLabel.value = '';

  if (props.largeIconData) {
    smallIconMode.value = 'file';
    emit('update:smallIconUrl', '');
    emit('update:removeSmallIcon', false);
    emit('update:smallIconData', props.largeIconData);
    return;
  }

  if (props.largeIconUrl) {
    smallIconMode.value = 'url';
    emit('update:smallIconData', '');
    emit('update:removeSmallIcon', false);
    emit('update:smallIconUrl', props.largeIconUrl);
    return;
  }

  if (!props.removeLargeIcon && props.existingLargeIconUrl) {
    copyingFromLarge.value = true;
    try {
      const response = await fetch(props.existingLargeIconUrl);
      if (!response.ok) {
        throw new Error(t('sites.media.invalidOrUnreadableImage'));
      }
      const blob = await response.blob();
      const dataUrl = await readFileAsDataUrl(blob);
      smallIconMode.value = 'file';
      emit('update:smallIconUrl', '');
      emit('update:removeSmallIcon', false);
      emit('update:smallIconData', dataUrl);
    } catch (err) {
      smallIconError.value = err.message || t('sites.media.invalidOrUnreadableImage');
    } finally {
      copyingFromLarge.value = false;
    }
  }
}

async function onScreenshotFileSelected(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  screenshotError.value = '';
  screenshotDimsLabel.value = '';

  if (file.size > 8 * 1024 * 1024) {
    screenshotError.value = t('sites.media.screenshotTooLarge');
    return;
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    const dims = await getImageDimsFromSrc(dataUrl);
    screenshotDimsLabel.value = `${dims.width}×${dims.height} px`;
    emit('update:removeScreenshot', false);
    emit('update:screenshotData', dataUrl);
  } catch (err) {
    screenshotError.value = err.message || t('sites.media.invalidImage');
  }
}

function clearScreenshot() {
  screenshotError.value = '';
  screenshotDimsLabel.value = '';
  emit('update:screenshotData', '');
  if (props.existingScreenshotUrl) {
    emit('update:removeScreenshot', true);
  }
}
</script>
