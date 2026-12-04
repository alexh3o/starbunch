<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">Administration</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Gérez les membres et les paramètres de la plateforme.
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

      <!-- Onglets -->
      <div class="px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 shrink-0 bg-slate-50/60 dark:bg-slate-950/40">
        <button
          v-for="tab in TABS"
          :key="tab.id"
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-t-xl border-b-2 transition-colors -mb-px"
          :class="
            activeTab === tab.id
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 bg-white dark:bg-slate-900'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          "
          @click="activeTab = tab.id"
        >
          <component :is="tab.icon" class="w-4 h-4" />
          <span>{{ tab.label }}</span>
        </button>
      </div>

      <!-- Contenu scrollable -->
      <div class="p-6 overflow-y-auto space-y-6">
        <!-- Onglet Membres -->
        <template v-if="activeTab === 'membres'">
        <!-- Liste des utilisateurs -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <h4 class="text-sm font-semibold text-slate-800 dark:text-slate-200">Membres ({{ store.users.length }})</h4>
            <button
              v-if="editingUser"
              type="button"
              class="text-xs text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300"
              @click="resetForm"
            >
              + Nouveau membre
            </button>
          </div>

          <div class="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 overflow-hidden">
            <div
              v-for="member in store.users"
              :key="member.id"
              class="p-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-medium text-slate-900 dark:text-white">{{ member.display_name }}</span>
                  <span class="text-xs text-slate-500 dark:text-slate-400">@{{ member.username }}</span>
                  <span
                    class="text-[0.6875rem] font-medium px-2 py-0.5 rounded-full border"
                    :class="
                      member.role === 'admin'
                        ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    "
                  >
                    {{ member.role === 'admin' ? 'Admin' : 'Utilisateur' }}
                  </span>
                  <span
                    v-if="member.is_locked"
                    class="inline-flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                  >
                    <Lock class="w-3 h-3" />
                    <span>Verrouillé</span>
                  </span>
                  <span
                    v-if="member.parental_control"
                    class="inline-flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                  >
                    <span>Contrôle parental</span>
                  </span>
                </div>
              </div>

              <div class="flex items-center gap-2 flex-wrap">
                <button
                  v-if="member.role !== 'admin'"
                  type="button"
                  class="px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors"
                  :class="
                    member.is_locked
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  "
                  @click="toggleLock(member)"
                >
                  {{ member.is_locked ? 'Déverrouiller' : 'Verrouiller' }}
                </button>

                <button
                  type="button"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 transition-colors"
                  @click="openMemberTransfer(member)"
                >
                  <ArrowUpDown class="w-3.5 h-3.5" />
                  <span>Import / Export</span>
                </button>

                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-sky-600 dark:text-sky-300 transition-colors"
                  @click="previewProfile(member)"
                >
                  Voir la page
                </button>

                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 transition-colors"
                  @click="startEdit(member)"
                >
                  Modifier
                </button>

                <button
                  v-if="member.id !== store.user?.id"
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-xs text-rose-600 dark:text-rose-300 transition-colors"
                  @click="removeUser(member)"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Formulaire Création / Modification -->
        <form
          class="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-4"
          @submit.prevent="submitForm"
        >
          <h4 class="text-sm font-semibold text-slate-900 dark:text-white">
            {{ editingUser ? `Modifier "${editingUser.display_name}"` : 'Ajouter un membre de la famille' }}
          </h4>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Identifiant</label>
              <input
                v-model="form.username"
                type="text"
                required
                placeholder="ex: lucas"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nom affiché</label>
              <input
                v-model="form.display_name"
                type="text"
                required
                placeholder="ex: Lucas"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {{ editingUser ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe' }}
              </label>
              <input
                v-model="form.password"
                type="password"
                :required="!editingUser"
                minlength="4"
                :placeholder="editingUser ? 'Laisser vide pour ne pas changer' : 'Minimum 4 caractères'"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Rôle</label>
              <select
                v-model="form.role"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              >
                <option value="user">Utilisateur standard</option>
                <option value="admin">Administrateur</option>
              </select>
            </div>
          </div>

          <div class="max-w-xs">
            <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Date de naissance (optionnel)</label>
            <input
              v-model="form.birth_date"
              type="date"
              :max="today"
              class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
            <p class="text-[0.6875rem] text-slate-500 mt-1">
              Sert à appliquer l’âge minimum des sites et catégories. Sans date, aucune restriction n’est appliquée.
            </p>
          </div>

          <div class="flex items-center gap-2.5">
            <input
              id="user-locked"
              v-model="form.is_locked"
              type="checkbox"
              :disabled="form.role === 'admin'"
              class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500 disabled:opacity-40"
            />
            <label for="user-locked" class="text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              Verrouiller ce profil (<code class="text-xs text-amber-600 dark:text-amber-300">is_locked</code>) : empêche l’utilisateur de modifier sa page
            </label>
          </div>

          <div class="flex items-center gap-2.5">
            <input
              id="user-parental-control"
              v-model="form.parental_control"
              type="checkbox"
              :disabled="form.role === 'admin'"
              class="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sky-500 focus:ring-sky-500 disabled:opacity-40"
            />
            <label for="user-parental-control" class="text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              Contrôle parental : empêche ce membre de créer de nouveaux sites
            </label>
          </div>

          <p v-if="error" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
            {{ error }}
          </p>

          <div class="flex items-center justify-end gap-2">
            <button
              v-if="editingUser"
              type="button"
              class="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
              @click="resetForm"
            >
              Annuler l’édition
            </button>
            <button
              type="submit"
              :disabled="submitting"
              class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            >
              {{ submitting ? 'Enregistrement...' : editingUser ? 'Mettre à jour' : 'Créer le profil' }}
            </button>
          </div>
        </form>
        </template>

        <!-- Onglet Paramètres -->
        <template v-else-if="activeTab === 'parametres'">
          <div class="space-y-2.5">
            <h4 class="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Étiquettes de langues ({{ store.languageTags.length }})
            </h4>

            <div
              v-if="store.languageTags.length === 0"
              class="p-5 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-slate-800"
            >
              Aucune étiquette de langue configurée.
            </div>

            <div
              v-else
              class="flex flex-wrap gap-2 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60"
            >
              <div
                v-for="lang in store.languageTags"
                :key="lang.code"
                class="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
              >
                <span class="font-bold uppercase text-sky-600 dark:text-sky-400">{{ lang.code }}</span>
                <span class="text-slate-700 dark:text-slate-200">{{ lang.name }}</span>
                <button
                  type="button"
                  class="p-0.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                  :title="`Supprimer ${lang.name}`"
                  @click="removeLanguage(lang)"
                >
                  <X class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <form
            class="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-4"
            @submit.prevent="submitLanguageForm"
          >
            <h4 class="text-sm font-semibold text-slate-900 dark:text-white">
              Créer une étiquette de langue
            </h4>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Code (2 caractères)
                </label>
                <input
                  v-model="langForm.code"
                  type="text"
                  required
                  minlength="2"
                  maxlength="2"
                  pattern="[A-Za-z]{2}"
                  placeholder="ex: fr"
                  class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white uppercase focus:outline-none focus:border-sky-500"
                />
              </div>

              <div class="sm:col-span-2">
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nom de la langue dans sa langue
                </label>
                <input
                  v-model="langForm.name"
                  type="text"
                  required
                  maxlength="50"
                  placeholder="ex: Français, Deutsch, 日本語..."
                  class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <p v-if="langError" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
              {{ langError }}
            </p>

            <div class="flex justify-end">
              <button
                type="submit"
                :disabled="submittingLang"
                class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
              >
                {{ submittingLang ? 'Création...' : 'Créer l’étiquette' }}
              </button>
            </div>
          </form>
        </template>
      </div>
    </div>

    <SitesImportModal
      v-if="importTargetUser"
      :target-user="importTargetUser"
      :categories="managedCategories"
      :existing-urls="existingCatalogUrls"
      @close="importTargetUser = null"
      @imported="onMemberImported"
    />
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { ArrowUpDown, Lock, Settings, Users, X } from 'lucide-vue-next';
import { api } from '../api/client';
import {
  store,
  loadUsers,
  loadTabs,
  loadCategories,
  loadRssCards,
  loadWidgets,
  loadLanguageTags,
  loadSearchBoxes,
  selectProfile,
  showToast
} from '../stores/app';
import SitesImportModal from './SitesImportModal.vue';

const emit = defineEmits(['close']);

const TABS = [
  { id: 'membres', label: 'Membres', icon: Users },
  { id: 'parametres', label: 'Paramètres', icon: Settings }
];
const activeTab = ref('membres');

const editingUser = ref(null);
const error = ref('');
const submitting = ref(false);

const form = reactive({
  username: '',
  display_name: '',
  password: '',
  role: 'user',
  is_locked: false,
  parental_control: false,
  birth_date: ''
});

const today = new Date().toISOString().slice(0, 10);

function resetForm() {
  editingUser.value = null;
  form.username = '';
  form.display_name = '';
  form.password = '';
  form.role = 'user';
  form.is_locked = false;
  form.parental_control = false;
  form.birth_date = '';
  error.value = '';
}

function startEdit(member) {
  editingUser.value = member;
  form.username = member.username;
  form.display_name = member.display_name;
  form.password = '';
  form.role = member.role;
  form.is_locked = Boolean(member.is_locked);
  form.parental_control = Boolean(member.parental_control);
  form.birth_date = member.birth_date || '';
  error.value = '';
}

async function toggleLock(member) {
  try {
    await api.updateUser(member.id, { is_locked: !member.is_locked });
    await loadUsers();
    showToast(
      !member.is_locked ? `Profil de ${member.display_name} verrouillé.` : `Profil de ${member.display_name} déverrouillé.`,
      'success'
    );
  } catch (err) {
    showToast(err.message || 'Erreur lors de la mise à jour.', 'error');
  }
}

async function previewProfile(member) {
  await selectProfile(member.id);
  emit('close');
}

const importTargetUser = ref(null);
const managedCategories = ref([]);
const existingCatalogUrls = ref([]);

async function openMemberTransfer(member) {
  try {
    const [catsData, sitesData, enginesData] = await Promise.all([
      api.getManagedCategories(),
      api.getSites(),
      api.getSearchEngines({ all: true }).catch(() => ({ searchEngines: [] }))
    ]);
    managedCategories.value = catsData.categories || [];
    existingCatalogUrls.value = [
      ...(sitesData.sites || []).map((s) => s.url),
      ...(enginesData.searchEngines || []).map((e) => e.url_template)
    ];
  } catch {
    managedCategories.value = [];
    existingCatalogUrls.value = [];
  }
  importTargetUser.value = member;
}

async function onMemberImported({ createdCount, updatedCount = 0, skippedCount, layoutImported }) {
  const parts = [];
  if (createdCount > 0) {
    parts.push(`${createdCount} créé${createdCount > 1 ? 's' : ''}`);
  }
  if (updatedCount > 0) {
    parts.push(`${updatedCount} fusionné${updatedCount > 1 ? 's' : ''}`);
  }
  if (skippedCount > 0) {
    parts.push(`${skippedCount} ignoré${skippedCount > 1 ? 's' : ''}`);
  }
  if (layoutImported) {
    parts.push('mise en page appliquée');
  }
  if (parts.length === 0) {
    parts.push('Aucun changement');
  }
  showToast(`Import terminé : ${parts.join(' · ')}.`, 'success');

  const targetId = importTargetUser.value?.id;
  if (targetId && (store.activeProfileId === targetId || store.user?.id === targetId)) {
    await loadUsers();
    await loadTabs();
    await Promise.all([loadCategories(), loadRssCards(), loadSearchBoxes(), loadWidgets()]);
  }
}

async function removeUser(member) {
  const ok = window.confirm(
    `Supprimer définitivement le profil "${member.display_name}" et toutes ses catégories personnelles ?`
  );
  if (!ok) return;

  try {
    await api.deleteUser(member.id);
    await loadUsers();
    if (editingUser.value?.id === member.id) resetForm();
    showToast('Profil supprimé.', 'success');
  } catch (err) {
    showToast(err.message || 'Erreur lors de la suppression.', 'error');
  }
}

async function submitForm() {
  error.value = '';
  submitting.value = true;

  try {
    if (editingUser.value) {
      const payload = {
        username: form.username.trim(),
        display_name: form.display_name.trim(),
        role: form.role,
        is_locked: form.role === 'admin' ? false : form.is_locked,
        parental_control: form.role === 'admin' ? false : form.parental_control,
        birth_date: form.birth_date || null
      };
      if (form.password) {
        payload.password = form.password;
      }
      const res = await api.updateUser(editingUser.value.id, payload);
      if (res.user.id === store.user?.id) {
        store.user = res.user;
      }
      showToast('Profil mis à jour.', 'success');
    } else {
      await api.createUser({
        username: form.username.trim(),
        display_name: form.display_name.trim(),
        password: form.password,
        role: form.role,
        is_locked: form.role === 'admin' ? false : form.is_locked,
        parental_control: form.role === 'admin' ? false : form.parental_control,
        birth_date: form.birth_date || null
      });
      showToast('Nouveau profil créé.', 'success');
    }

    await loadUsers();
    resetForm();
  } catch (err) {
    error.value = err.message || 'Erreur lors de l’enregistrement.';
  } finally {
    submitting.value = false;
  }
}

// ---------------------------------------------------------------------------
// Onglet Paramètres : Étiquettes de langues
// ---------------------------------------------------------------------------
const langError = ref('');
const submittingLang = ref(false);
const langForm = reactive({
  code: '',
  name: ''
});

async function submitLanguageForm() {
  langError.value = '';
  const code = langForm.code.trim().toLowerCase();
  const name = langForm.name.trim();

  if (!/^[a-z]{2}$/.test(code)) {
    langError.value = 'Le code doit contenir exactement 2 lettres (ex: fr, en, de).';
    return;
  }
  if (!name) {
    langError.value = 'Le nom de la langue est requis.';
    return;
  }

  submittingLang.value = true;
  try {
    await api.createLanguage({ code, name });
    await loadLanguageTags();
    langForm.code = '';
    langForm.name = '';
    showToast('Étiquette de langue ajoutée.', 'success');
  } catch (err) {
    langError.value = err.message || 'Erreur lors de la création.';
  } finally {
    submittingLang.value = false;
  }
}

async function removeLanguage(lang) {
  const ok = window.confirm(`Supprimer l’étiquette de langue "${lang.code.toUpperCase()} · ${lang.name}" ?`);
  if (!ok) return;

  try {
    await api.deleteLanguage(lang.code);
    await loadLanguageTags();
    showToast('Étiquette de langue supprimée.', 'success');
  } catch (err) {
    showToast(err.message || 'Erreur lors de la suppression.', 'error');
  }
}

onMounted(() => {
  loadLanguageTags();
});
</script>
