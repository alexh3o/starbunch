<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">{{ $t('admin.title') }}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{ $t('admin.subtitle') }}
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
          <span>{{ $t(tab.labelKey) }}</span>
        </button>
      </div>

      <!-- Contenu scrollable -->
      <div class="p-6 overflow-y-auto space-y-6">
        <!-- Onglet Général -->
        <template v-if="activeTab === 'general'">
          <div class="space-y-4">
            <div>
              <h4 class="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {{ $t('admin.backup.title') }}
              </h4>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {{ $t('admin.backup.subtitle') }}
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <!-- Export global -->
              <div class="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4">
                <div class="space-y-1.5">
                  <div class="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Download class="w-4 h-4 text-sky-500" />
                    <span>{{ $t('admin.backup.exportTitle') }}</span>
                  </div>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ $t('admin.backup.exportDesc') }}
                  </p>
                </div>
                <button
                  type="button"
                  :disabled="exportingBackup || importingBackup"
                  class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
                  @click="handleExportBackup"
                >
                  <Download class="w-4 h-4" />
                  <span>{{ exportingBackup ? $t('admin.backup.exporting') : $t('admin.backup.exportButton') }}</span>
                </button>
              </div>

              <!-- Import global -->
              <div class="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4">
                <div class="space-y-1.5">
                  <div class="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Upload class="w-4 h-4 text-amber-500" />
                    <span>{{ $t('admin.backup.importTitle') }}</span>
                  </div>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ $t('admin.backup.importDesc') }}
                  </p>
                </div>

                <input
                  ref="backupFileInput"
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  class="hidden"
                  @change="onBackupFileSelected"
                />

                <button
                  type="button"
                  :disabled="importingBackup || exportingBackup"
                  class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
                  @click="triggerBackupImport"
                >
                  <Upload class="w-4 h-4" />
                  <span>{{ importingBackup ? $t('admin.backup.importing') : $t('admin.backup.importButton') }}</span>
                </button>
              </div>
            </div>

            <div class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
              {{ $t('admin.backup.warning') }}
            </div>

            <p v-if="backupError" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
              {{ backupError }}
            </p>
          </div>
        </template>

        <!-- Onglet Membres -->
        <template v-else-if="activeTab === 'membres'">
        <!-- Liste des utilisateurs -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <h4 class="text-sm font-semibold text-slate-800 dark:text-slate-200">{{ $t('admin.membersCount', { count: store.users.length }) }}</h4>
            <button
              v-if="editingUser"
              type="button"
              class="text-xs text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300"
              @click="resetForm"
            >
              {{ $t('admin.newMemberButton') }}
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
                    {{ member.role === 'admin' ? $t('admin.roles.adminShort') : $t('admin.roles.userShort') }}
                  </span>
                  <span
                    v-if="member.is_locked"
                    class="inline-flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                  >
                    <Lock class="w-3 h-3" />
                    <span>{{ $t('admin.badges.locked') }}</span>
                  </span>
                  <span
                    v-if="member.parental_control"
                    class="inline-flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                  >
                    <span>{{ $t('admin.badges.parentalControl') }}</span>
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
                  {{ member.is_locked ? $t('admin.actions.unlock') : $t('admin.actions.lock') }}
                </button>

                <button
                  type="button"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 transition-colors"
                  @click="openMemberTransfer(member)"
                >
                  <ArrowUpDown class="w-3.5 h-3.5" />
                  <span>{{ $t('admin.actions.importExport') }}</span>
                </button>

                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-sky-600 dark:text-sky-300 transition-colors"
                  @click="previewProfile(member)"
                >
                  {{ $t('admin.actions.viewPage') }}
                </button>

                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 transition-colors"
                  @click="startEdit(member)"
                >
                  {{ $t('common.edit') }}
                </button>

                <button
                  v-if="member.id !== store.user?.id"
                  type="button"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-500/15 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-xs text-rose-600 dark:text-rose-300 transition-colors"
                  @click="removeUser(member)"
                >
                  {{ $t('common.delete') }}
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
            {{ editingUser ? $t('admin.form.editTitle', { name: editingUser.display_name }) : $t('admin.form.addTitle') }}
          </h4>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('admin.form.usernameLabel') }}</label>
              <input
                v-model="form.username"
                type="text"
                required
                :placeholder="$t('admin.form.usernamePlaceholder')"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('admin.form.displayNameLabel') }}</label>
              <input
                v-model="form.display_name"
                type="text"
                required
                :placeholder="$t('admin.form.displayNamePlaceholder')"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {{ editingUser ? $t('admin.form.newPasswordLabel') : $t('admin.form.passwordLabel') }}
              </label>
              <input
                v-model="form.password"
                type="password"
                :required="!editingUser"
                minlength="4"
                :placeholder="editingUser ? $t('admin.form.newPasswordPlaceholder') : $t('admin.form.passwordPlaceholder')"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('admin.form.roleLabel') }}</label>
              <select
                v-model="form.role"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              >
                <option value="user">{{ $t('admin.roles.user') }}</option>
                <option value="admin">{{ $t('admin.roles.admin') }}</option>
              </select>
            </div>
          </div>

          <div class="max-w-xs">
            <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{{ $t('admin.form.birthDateLabel') }}</label>
            <input
              v-model="form.birth_date"
              type="date"
              :max="today"
              class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
            <p class="text-[0.6875rem] text-slate-500 mt-1">
              {{ $t('admin.form.birthDateHint') }}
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
            <i18n-t
              keypath="admin.form.isLockedLabel"
              tag="label"
              for="user-locked"
              class="text-sm text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <template #code>
                <code class="text-xs text-amber-600 dark:text-amber-300">is_locked</code>
              </template>
            </i18n-t>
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
              {{ $t('admin.form.parentalControlLabel') }}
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
              {{ $t('admin.form.cancelEdit') }}
            </button>
            <button
              type="submit"
              :disabled="submitting"
              class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            >
              {{ submitting ? $t('common.saving') : editingUser ? $t('common.update') : $t('admin.form.createSubmit') }}
            </button>
          </div>
        </form>
        </template>

        <!-- Onglet Paramètres (Langues) -->
        <template v-else-if="activeTab === 'parametres'">
          <div class="space-y-2.5">
            <h4 class="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {{ $t('admin.languages.titleCount', { count: store.languageTags.length }) }}
            </h4>

            <div
              v-if="store.languageTags.length === 0"
              class="p-5 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-slate-800"
            >
              {{ $t('admin.languages.empty') }}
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
                  :title="$t('admin.languages.deleteTooltip', { name: lang.name })"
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
              {{ $t('admin.languages.createTitle') }}
            </h4>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {{ $t('admin.languages.codeLabel') }}
                </label>
                <input
                  v-model="langForm.code"
                  type="text"
                  required
                  minlength="2"
                  maxlength="2"
                  pattern="[A-Za-z]{2}"
                  :placeholder="$t('admin.languages.codePlaceholder')"
                  class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white uppercase focus:outline-none focus:border-sky-500"
                />
              </div>

              <div class="sm:col-span-2">
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {{ $t('admin.languages.nameLabel') }}
                </label>
                <input
                  v-model="langForm.name"
                  type="text"
                  required
                  maxlength="50"
                  :placeholder="$t('admin.languages.namePlaceholder')"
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
                {{ submittingLang ? $t('admin.languages.creating') : $t('admin.languages.createSubmit') }}
              </button>
            </div>
          </form>
        </template>

        <!-- Onglet Réseau -->
        <template v-else-if="activeTab === 'reseau'">
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 class="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {{ $t('admin.lan.title') }}
                </h4>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ $t('admin.lan.subtitle') }}
                </p>
              </div>
              <span
                class="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border"
                :class="
                  detectedIsLan
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                "
              >
                <span
                  class="w-2 h-2 rounded-full"
                  :class="detectedIsLan ? 'bg-emerald-500' : 'bg-slate-400'"
                />
                <span>
                  {{ detectedIsLan ? $t('admin.lan.statusLocal') : $t('admin.lan.statusRemote') }}
                  <span v-if="currentBrowserHost" class="opacity-75">({{ currentBrowserHost }})</span>
                </span>
              </span>
            </div>

            <div
              v-if="store.localAddresses.length === 0"
              class="p-4 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-slate-800"
            >
              {{ $t('admin.lan.empty') }}
            </div>

            <div
              v-else
              class="flex flex-wrap gap-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60"
            >
              <div
                v-for="addr in store.localAddresses"
                :key="addr"
                class="inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
              >
                <span class="font-mono text-slate-700 dark:text-slate-200">{{ addr }}</span>
                <button
                  type="button"
                  :disabled="submittingLan"
                  class="p-0.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                  :title="$t('admin.lan.deleteTooltip', { address: addr })"
                  @click="removeLocalAddress(addr)"
                >
                  <X class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <form
              class="flex flex-wrap items-center gap-2"
              @submit.prevent="addLocalAddress"
            >
              <input
                v-model="lanAddressInput"
                type="text"
                maxlength="255"
                :placeholder="$t('admin.lan.placeholder')"
                class="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                :disabled="submittingLan || !lanAddressInput.trim()"
                class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-sm font-semibold transition-colors"
              >
                {{ $t('admin.lan.addSubmit') }}
              </button>
              <button
                v-if="currentBrowserHost && !canSkipCurrentHostButton"
                type="button"
                :disabled="submittingLan"
                class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors"
                @click="addCurrentBrowserHost"
              >
                {{ $t('admin.lan.addCurrentHost', { host: currentBrowserHost }) }}
              </button>
            </form>

            <p v-if="lanError" class="text-sm text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
              {{ lanError }}
            </p>
          </div>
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
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ArrowUpDown, Download, Lock, Network, Settings, SlidersHorizontal, Upload, Users, X } from 'lucide-vue-next';
import { api } from '../api/client';
import {
  store,
  detectedIsLan,
  loadUsers,
  loadTabs,
  loadCategories,
  loadRssCards,
  loadWidgets,
  loadLanguageTags,
  loadLocalAddresses,
  loadSearchBoxes,
  selectProfile,
  showToast
} from '../stores/app';
import SitesImportModal from './SitesImportModal.vue';

const { t } = useI18n();

const emit = defineEmits(['close']);

const TABS = [
  { id: 'general', labelKey: 'admin.tabs.general', icon: SlidersHorizontal },
  { id: 'membres', labelKey: 'admin.tabs.members', icon: Users },
  { id: 'parametres', labelKey: 'admin.tabs.settings', icon: Settings },
  { id: 'reseau', labelKey: 'admin.tabs.network', icon: Network }
];
const activeTab = ref('general');

const backupFileInput = ref(null);
const exportingBackup = ref(false);
const importingBackup = ref(false);
const backupError = ref('');

async function handleExportBackup() {
  backupError.value = '';
  exportingBackup.value = true;
  try {
    const { blob, filename } = await api.exportGlobalBackup();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(t('admin.backup.exportSuccessToast'), 'success');
  } catch (err) {
    backupError.value = err.message || t('admin.backup.exportError');
  } finally {
    exportingBackup.value = false;
  }
}

function triggerBackupImport() {
  backupError.value = '';
  backupFileInput.value?.click();
}

async function onBackupFileSelected(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  const confirmed = window.confirm(t('admin.backup.confirmRestore', { filename: file.name }));
  if (!confirmed) return;

  backupError.value = '';
  importingBackup.value = true;
  try {
    const res = await api.importGlobalBackup(file);
    showToast(t('admin.backup.importSuccessToast'), 'success');
    if (res?.session_preserved) {
      await Promise.all([
        loadUsers(),
        loadLanguageTags(),
        loadLocalAddresses(),
        loadTabs(),
        loadCategories(),
        loadRssCards(),
        loadSearchBoxes(),
        loadWidgets()
      ]);
    } else {
      window.location.reload();
    }
  } catch (err) {
    backupError.value = err.message || t('admin.backup.importError');
  } finally {
    importingBackup.value = false;
  }
}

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
      !member.is_locked
        ? t('admin.lockedToast', { name: member.display_name })
        : t('admin.unlockedToast', { name: member.display_name }),
      'success'
    );
  } catch (err) {
    showToast(err.message || t('common.updateError'), 'error');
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
      ...(sitesData.sites || []).map((s) => s.url || s.lan_url).filter(Boolean),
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
    parts.push(t('admin.importSummaryCreated', { count: createdCount }, createdCount));
  }
  if (updatedCount > 0) {
    parts.push(t('admin.importSummaryUpdated', { count: updatedCount }, updatedCount));
  }
  if (skippedCount > 0) {
    parts.push(t('admin.importSummarySkipped', { count: skippedCount }, skippedCount));
  }
  if (layoutImported) {
    parts.push(t('admin.importSummaryLayout'));
  }
  if (parts.length === 0) {
    parts.push(t('common.noChanges'));
  }
  showToast(t('admin.importFinishedToast', { summary: parts.join(' · ') }), 'success');

  const targetId = importTargetUser.value?.id;
  if (targetId && (store.activeProfileId === targetId || store.user?.id === targetId)) {
    await loadUsers();
    await loadTabs();
    await Promise.all([loadCategories(), loadRssCards(), loadSearchBoxes(), loadWidgets()]);
  }
}

async function removeUser(member) {
  const ok = window.confirm(
    t('admin.deleteUserConfirm', { name: member.display_name })
  );
  if (!ok) return;

  try {
    await api.deleteUser(member.id);
    await loadUsers();
    if (editingUser.value?.id === member.id) resetForm();
    showToast(t('admin.userDeletedToast'), 'success');
  } catch (err) {
    showToast(err.message || t('common.deleteError'), 'error');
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
      showToast(t('admin.userUpdatedToast'), 'success');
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
      showToast(t('admin.userCreatedToast'), 'success');
    }

    await loadUsers();
    resetForm();
  } catch (err) {
    error.value = err.message || t('common.saveError');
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
    langError.value = t('admin.languages.invalidCodeError');
    return;
  }
  if (!name) {
    langError.value = t('admin.languages.nameRequiredError');
    return;
  }

  submittingLang.value = true;
  try {
    await api.createLanguage({ code, name });
    await loadLanguageTags();
    langForm.code = '';
    langForm.name = '';
    showToast(t('admin.languages.createdToast'), 'success');
  } catch (err) {
    langError.value = err.message || t('admin.languages.createError');
  } finally {
    submittingLang.value = false;
  }
}

async function removeLanguage(lang) {
  const ok = window.confirm(t('admin.languages.deleteConfirm', { code: lang.code.toUpperCase(), name: lang.name }));
  if (!ok) return;

  try {
    await api.deleteLanguage(lang.code);
    await loadLanguageTags();
    showToast(t('admin.languages.deletedToast'), 'success');
  } catch (err) {
    showToast(err.message || t('common.deleteError'), 'error');
  }
}

// ---------------------------------------------------------------------------
// Onglet Paramètres : Adresses locales (LAN)
// ---------------------------------------------------------------------------
const lanAddressInput = ref('');
const lanError = ref('');
const submittingLan = ref(false);
const currentBrowserHost = typeof window !== 'undefined' ? (window.location.host || '').toLowerCase() : '';

const canSkipCurrentHostButton = computed(() => {
  if (!currentBrowserHost) return true;
  return store.localAddresses.some((a) => a.toLowerCase() === currentBrowserHost);
});

async function saveLocalAddressesList(nextList, successMsg) {
  lanError.value = '';
  submittingLan.value = true;
  try {
    const res = await api.updateLocalAddresses(nextList);
    store.localAddresses = Array.isArray(res?.local_addresses) ? res.local_addresses : [];
    if (successMsg) showToast(successMsg, 'success');
  } catch (err) {
    lanError.value = err.message || t('common.saveError');
  } finally {
    submittingLan.value = false;
  }
}

async function addLocalAddress() {
  const parts = lanAddressInput.value
    .split(/[\r\n,;]+/)
    .map((s) => s.trim().toLowerCase().replace(/\/+$/, ''))
    .filter(Boolean);
  if (parts.length === 0) return;

  const merged = [...store.localAddresses];
  for (const p of parts) {
    if (!merged.includes(p)) merged.push(p);
  }
  await saveLocalAddressesList(merged, t('admin.lan.savedToast'));
  if (!lanError.value) {
    lanAddressInput.value = '';
  }
}

async function addCurrentBrowserHost() {
  if (!currentBrowserHost) return;
  const merged = store.localAddresses.includes(currentBrowserHost)
    ? store.localAddresses
    : [...store.localAddresses, currentBrowserHost];
  await saveLocalAddressesList(merged, t('admin.lan.savedToast'));
}

async function removeLocalAddress(addr) {
  const next = store.localAddresses.filter((item) => item !== addr);
  await saveLocalAddressesList(next, t('admin.lan.savedToast'));
}

onMounted(() => {
  loadLanguageTags();
  loadLocalAddresses();
});
</script>
