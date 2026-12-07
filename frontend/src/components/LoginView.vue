<template>
  <div class="min-h-screen flex items-center justify-center px-4 py-12 relative">
    <div class="fixed top-4 right-4 flex items-center gap-2">
      <LanguageSelector compact :persist="false" />
      <button
        type="button"
        class="p-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-sm transition-colors"
        :title="store.theme === 'dark' ? $t('theme.switchToLight') : $t('theme.switchToDark')"
        @click="toggleTheme"
      >
        <Sun v-if="store.theme === 'dark'" class="w-4 h-4" />
        <Moon v-else class="w-4 h-4" />
      </button>
    </div>

    <div class="w-full max-w-sm bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-2xl shadow-slate-900/10 dark:shadow-black/50">
      <div class="text-center mb-8">
        <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl overflow-hidden mb-4">
          <img :src="starbunchLogo" alt="Starbunch" class="w-full h-full object-cover" />
        </div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Starbunch</h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">{{ $t('auth.login.subtitle') }}</p>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('auth.login.username') }}</label>
          <input
            v-model="form.username"
            type="text"
            required
            autocomplete="username"
            :placeholder="$t('auth.login.usernamePlaceholder')"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{{ $t('auth.login.password') }}</label>
          <input
            v-model="form.password"
            type="password"
            required
            autocomplete="current-password"
            placeholder="••••••••"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          />
        </div>

        <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2.5">
          {{ error }}
        </p>

        <button
          type="submit"
          :disabled="submitting"
          class="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 font-semibold transition-colors"
        >
          {{ submitting ? $t('auth.login.submitting') : $t('auth.login.submit') }}
        </button>
      </form>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Moon, Sun } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, handleAuthSuccess, toggleTheme } from '../stores/app';
import LanguageSelector from './LanguageSelector.vue';
import starbunchLogo from '../../assets/starbunch_logo_128.png';

const { t } = useI18n();

const form = reactive({
  username: '',
  password: ''
});

const error = ref('');
const submitting = ref(false);

async function submit() {
  error.value = '';
  submitting.value = true;
  try {
    const res = await api.login({
      username: form.username.trim(),
      password: form.password
    });
    await handleAuthSuccess(res.user);
  } catch (err) {
    error.value = err.message || t('auth.login.invalidCredentials');
  } finally {
    submitting.value = false;
  }
}
</script>
