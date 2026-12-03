<template>
  <div class="min-h-screen flex items-center justify-center px-4 py-12 relative">
    <button
      type="button"
      class="fixed top-4 right-4 p-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-sm transition-colors"
      :title="store.theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'"
      @click="toggleTheme"
    >
      <Sun v-if="store.theme === 'dark'" class="w-4 h-4" />
      <Moon v-else class="w-4 h-4" />
    </button>

    <div class="w-full max-w-md bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-2xl shadow-slate-900/10 dark:shadow-black/50">
      <div class="text-center mb-8">
        <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-500/30 text-sky-600 dark:text-sky-400 mb-4">
          <Rocket class="w-7 h-7" />
        </div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Bienvenue sur StartBunch</h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-2">
          Créez le premier compte <span class="text-sky-600 dark:text-sky-400 font-medium">administrateur</span> pour initialiser votre startpage familiale.
        </p>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Identifiant de connexion</label>
          <input
            v-model="form.username"
            type="text"
            required
            autocomplete="username"
            placeholder="ex: alex"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Prénom / Nom affiché</label>
          <input
            v-model="form.display_name"
            type="text"
            placeholder="ex: Alex"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Mot de passe</label>
          <input
            v-model="form.password"
            type="password"
            required
            minlength="4"
            autocomplete="new-password"
            placeholder="Minimum 4 caractères"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Confirmer le mot de passe</label>
          <input
            v-model="form.confirmPassword"
            type="password"
            required
            minlength="4"
            autocomplete="new-password"
            placeholder="Répétez le mot de passe"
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
          {{ submitting ? 'Création en cours...' : 'Créer le compte administrateur' }}
        </button>
      </form>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { Moon, Rocket, Sun } from 'lucide-vue-next';
import { api } from '../api/client';
import { store, handleAuthSuccess, showToast, toggleTheme } from '../stores/app';

const form = reactive({
  username: '',
  display_name: '',
  password: '',
  confirmPassword: ''
});

const error = ref('');
const submitting = ref(false);

async function submit() {
  error.value = '';
  if (form.password !== form.confirmPassword) {
    error.value = 'Les mots de passe ne correspondent pas.';
    return;
  }

  submitting.value = true;
  try {
    const res = await api.setupAdmin({
      username: form.username.trim(),
      display_name: form.display_name.trim() || form.username.trim(),
      password: form.password
    });
    await handleAuthSuccess(res.user);
    showToast('Compte administrateur créé avec succès !', 'success');
  } catch (err) {
    error.value = err.message || 'Erreur lors de la création du compte.';
  } finally {
    submitting.value = false;
  }
}
</script>
