<template>
  <div
    class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <h3 class="text-lg font-semibold text-slate-900 dark:text-white truncate">
          {{ editingSite ? `${$t('common.edit')} — ${editingSite.name}` : $t('sites.formModal.title') }}
        </h3>
        <button
          type="button"
          class="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          @click="$emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <div class="p-6 overflow-y-auto">
        <SiteForm
          :editing-site="editingSite"
          :categories="categories"
          :default-shared="defaultShared"
          :default-rss="defaultRss"
          :forced-type="forcedType"
          :show-cancel="true"
          :target-user-id="targetUserId"
          :default-category="defaultCategory"
          :attach-to-category-id="attachToCategoryId"
          @saved="onSaved"
          @deleted="onDeleted"
          @cancel="$emit('close')"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { X } from 'lucide-vue-next';
import SiteForm from './SiteForm.vue';

defineProps({
  editingSite: {
    type: Object,
    default: null
  },
  categories: {
    type: Array,
    default: () => []
  },
  defaultShared: {
    type: Boolean,
    default: false
  },
  defaultRss: {
    type: Boolean,
    default: false
  },
  targetUserId: {
    type: Number,
    default: null
  },
  forcedType: {
    type: String,
    default: null
  },
  defaultCategory: {
    type: Object,
    default: null
  },
  attachToCategoryId: {
    type: Number,
    default: null
  }
});

const emit = defineEmits(['close', 'created', 'deleted']);

function onSaved(site) {
  emit('created', site);
  emit('close');
}

function onDeleted(site) {
  emit('deleted', site);
  emit('close');
}
</script>
