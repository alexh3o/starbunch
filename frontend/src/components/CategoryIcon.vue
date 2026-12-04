<template>
  <component
    :is="lucideComponent"
    v-if="lucideComponent"
    :class="iconClass"
  />
  <span
    v-else-if="icon"
    :class="emojiClass"
  >{{ icon }}</span>
</template>

<script setup>
import { computed } from 'vue';
import { resolveLucideIcon } from '../utils/icons';

const props = defineProps({
  icon: { type: String, default: '' },
  iconClass: { type: String, default: 'w-4 h-4 shrink-0' },
  emojiClass: { type: String, default: 'text-lg leading-none shrink-0' }
});

const lucideComponent = computed(() => resolveLucideIcon(props.icon));
</script>
