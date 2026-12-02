import { reactive, computed } from 'vue';
import { api } from '../api/client';

let toastTimer = null;

export const store = reactive({
  loading: true,
  needsSetup: false,
  user: null,
  users: [],
  activeProfileId: null,
  categories: [],
  loadingCategories: false,
  editMode: false,
  view: 'home',
  toast: null
});

export const isAdmin = computed(() => store.user?.role === 'admin');

export const activeProfile = computed(() => {
  if (!store.user) return null;
  if (store.user.role === 'admin' && store.users.length > 0) {
    return store.users.find((u) => u.id === store.activeProfileId) || store.user;
  }
  return store.user;
});

export const canEditCurrentProfile = computed(() => {
  if (!store.user) return false;
  if (store.user.role === 'admin') return true;
  return !store.user.is_locked;
});

export function canEditCategory(category) {
  if (!store.user || !category) return false;
  if (store.user.role === 'admin') return true;
  if (store.user.is_locked) return false;
  if (category.is_shared) return false;
  return Number(category.user_id) === Number(store.user.id);
}

export function showToast(message, type = 'info') {
  if (toastTimer) clearTimeout(toastTimer);
  store.toast = { message, type };
  toastTimer = setTimeout(() => {
    store.toast = null;
  }, 3200);
}

export async function initApp() {
  store.loading = true;
  try {
    const status = await api.getAuthStatus();
    store.needsSetup = status.needsSetup;
    store.user = status.user;
    store.editMode = false;
    store.view = 'home';

    if (store.user) {
      store.activeProfileId = store.user.id;
      if (store.user.role === 'admin') {
        await loadUsers();
      }
      await loadCategories();
    }
  } catch (err) {
    showToast(err.message || 'Impossible de contacter le serveur.', 'error');
  } finally {
    store.loading = false;
  }
}

export async function loadUsers() {
  if (store.user?.role !== 'admin') return;
  const data = await api.getUsers();
  store.users = data.users;
  if (!store.users.some((u) => u.id === store.activeProfileId)) {
    store.activeProfileId = store.user.id;
  }
}

export async function loadCategories() {
  if (!store.user) return;
  store.loadingCategories = true;
  try {
    const targetId = store.user.role === 'admin' ? store.activeProfileId : undefined;
    const data = await api.getCategories(targetId);
    store.categories = data.categories;
  } catch (err) {
    showToast(err.message || 'Erreur lors du chargement des liens.', 'error');
  } finally {
    store.loadingCategories = false;
  }
}

export async function selectProfile(userId) {
  if (store.user?.role !== 'admin') return;
  store.activeProfileId = Number(userId);
  await loadCategories();
}

export async function handleAuthSuccess(user) {
  store.needsSetup = false;
  store.user = user;
  store.activeProfileId = user.id;
  store.editMode = false;
  store.view = 'home';
  if (user.role === 'admin') {
    await loadUsers();
  } else {
    store.users = [];
  }
  await loadCategories();
}

export async function logout() {
  try {
    await api.logout();
  } finally {
    store.user = null;
    store.users = [];
    store.categories = [];
    store.activeProfileId = null;
    store.editMode = false;
    store.view = 'home';
  }
}