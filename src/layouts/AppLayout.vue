<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { listOrders } from '@/api'
import AppButton from '@/components/ui/AppButton.vue'
import AppToast from '@/components/AppToast.vue'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { useIdleLogout } from '@/composables/useIdleLogout'
import { useMailbox } from '@/composables/useMailbox'
import { useAuthStore } from '@/stores/auth'
import type { Role } from '@/types'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const { t } = useI18n()

type MenuItem = { to: string; label: string; badge?: number; badgeLabel?: string; icon?: 'mail' }
type MenuGroup = { title?: string; items: MenuItem[]; primary?: { to: string; label: string } }

// Counts shown as red badges in the menu.
const returnedCount = ref(0)
const pendingCount = ref(0)
const mail = useMailbox(10000)

async function refreshCounts(): Promise<void> {
  try {
    if (auth.role === 'warehouse') {
      const mine = await listOrders('mine')
      returnedCount.value = mine.filter((o) => o.status === '差し戻し').length
    } else if (auth.role === 'approver') {
      pendingCount.value = (await listOrders('pending')).length
    }
  } catch {
    // Badges are a convenience. Ignore failures here.
  }
}

const menu = computed<MenuGroup[]>(() => {
  const role: Role | null = auth.role
  if (role === 'warehouse') {
    return [
      {
        primary: { to: '/orders/new', label: t('nav.newOrder') },
        items: [
          { to: '/orders', label: t('nav.myOrders'), badge: returnedCount.value },
          { to: '/drafts', label: t('nav.drafts') },
          { to: '/latest', label: t('nav.latest') },
          {
            to: '/mail',
            label: t('nav.mail'),
            icon: 'mail' as const,
            badge: mail.unread.value,
            badgeLabel: t('nav.newMail', { count: mail.unread.value }),
          },
        ],
      },
    ]
  }
  if (role === 'approver') {
    return [
      {
        primary: { to: '/proxy', label: t('nav.proxyOrder') },
        items: [
          { to: '/pending', label: t('nav.pending'), badge: pendingCount.value },
          { to: '/received', label: t('nav.received') },
        ],
      },
      {
        items: [
          { to: '/sendlog', label: t('nav.sendLog') },
          { to: '/billing', label: t('nav.billing') },
          { to: '/reconciliation', label: t('nav.reconciliation') },
          { to: '/csv-spec', label: t('nav.csvSpec') },
          {
            to: '/mail',
            label: t('nav.mail'),
            icon: 'mail' as const,
            badge: mail.unread.value,
            badgeLabel: t('nav.newMail', { count: mail.unread.value }),
          },
        ],
      },
    ]
  }
  if (role === 'admin') {
    return [
      {
        items: [
          { to: '/sendlog', label: t('nav.sendLog') },
          { to: '/csv-spec', label: t('nav.csvSpec') },
          { to: '/billing', label: t('nav.billing') },
          { to: '/reconciliation', label: t('nav.reconciliation') },
        ],
      },
      {
        items: [
          { to: '/items', label: t('nav.items') },
          { to: '/destinations', label: t('nav.destinations') },
          { to: '/accounts', label: t('nav.accounts') },
          {
            to: '/mail',
            label: t('nav.mail'),
            icon: 'mail' as const,
            badge: mail.unread.value,
            badgeLabel: t('nav.newMail', { count: mail.unread.value }),
          },
        ],
      },
    ]
  }
  return []
})

const roleName = computed(() => (auth.role ? t(`common.roles.${auth.role}`) : ''))

watch(() => route.fullPath, refreshCounts)
watch(() => auth.role, refreshCounts)
onMounted(refreshCounts)

// Sign out after 30 minutes without activity, and say why on the sign-in page.
const { warning, secondsLeft, stayActive } = useIdleLogout(async () => {
  await auth.logout()
  await router.push({ name: 'login', query: { reason: 'idle' } })
})

/** Settings in the header: opens Change password. Log out is a separate button beside it. */
const menuOpen = ref(false)
const userMenu = ref<HTMLElement | null>(null)

function closeMenuOnOutsideClick(event: MouseEvent): void {
  if (menuOpen.value && userMenu.value && !userMenu.value.contains(event.target as Node)) {
    menuOpen.value = false
  }
}
function closeMenuOnEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape') menuOpen.value = false
}
onMounted(() => {
  document.addEventListener('click', closeMenuOnOutsideClick)
  document.addEventListener('keydown', closeMenuOnEscape)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeMenuOnOutsideClick)
  document.removeEventListener('keydown', closeMenuOnEscape)
})

function openPassword(): void {
  menuOpen.value = false
  void router.push('/password')
}

async function onLogout(): Promise<void> {
  await auth.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <div class="theme-tenso">
    <header
      class="sticky top-0 z-20 border-b border-slate-700 bg-slate-900 text-slate-100 shadow print:hidden"
    >
      <div class="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
        <div class="flex items-center gap-3">
          <span
            class="flex h-9 w-9 items-center justify-center rounded bg-[#fbf7f4] text-lg font-extrabold text-[#7a1626]"
            aria-hidden="true"
          >
            T
          </span>
          <div class="text-xl font-extrabold tracking-wide">{{ t('common.appName') }}</div>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <LanguageSwitch />
          <span class="flex items-center gap-2 text-base text-slate-200">
            <svg
              viewBox="0 0 24 24"
              class="h-5 w-5 shrink-0"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" stroke-linecap="round" />
            </svg>
            {{ auth.user?.label }} ({{ roleName }})
          </span>
          <div ref="userMenu" class="relative">
            <button
              id="settings-button"
              type="button"
              class="min-h-10 rounded border border-slate-400 bg-white px-4 py-1.5 text-base font-semibold text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
              aria-haspopup="menu"
              :aria-expanded="menuOpen ? 'true' : 'false'"
              aria-controls="settings-menu"
              @click="menuOpen = !menuOpen"
            >
              {{ t('common.settings') }}
            </button>
            <div
              v-if="menuOpen"
              id="settings-menu"
              role="menu"
              class="absolute right-0 z-50 mt-2 flex w-60 flex-col gap-1 rounded-lg border border-slate-400 bg-white p-2 text-slate-900 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                class="min-h-12 rounded-md px-3 py-2 text-left text-lg font-semibold hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                @click="openPassword"
              >
                {{ t('common.changePassword') }}
              </button>
            </div>
          </div>
          <button
            type="button"
            class="min-h-10 rounded border border-slate-400 bg-slate-300 px-4 py-1.5 text-base font-semibold text-slate-900 hover:bg-slate-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
            @click="onLogout"
          >
            {{ t('common.logOut') }}
          </button>
        </div>
      </div>
    </header>

    <div class="flex w-full flex-col gap-6 px-4 py-6 md:flex-row md:gap-6 md:px-6 md:py-0">
      <nav
        :aria-label="t('common.menu')"
        class="w-full shrink-0 rounded-lg bg-slate-800 p-3 text-slate-100 shadow md:sticky md:top-[65px] md:h-[calc(100vh-65px)] md:w-56 md:overflow-y-auto print:hidden"
      >
        <div v-for="(group, index) in menu" :key="index" class="mb-6 flex flex-col gap-2">
          <RouterLink
            v-if="group.primary"
            :to="group.primary.to"
            class="rounded-md bg-blue-600 px-4 py-2 text-center font-bold text-white hover:bg-blue-500"
          >
            {{ group.primary.label }}
          </RouterLink>
          <ul class="flex flex-col gap-1 border-t border-slate-600 pt-2">
            <li v-for="item in group.items" :key="item.to">
              <RouterLink
                :to="item.to"
                class="flex items-center justify-between rounded px-3 py-2 text-base text-slate-200 hover:bg-slate-700 hover:text-white"
                active-class="bg-slate-700 font-bold text-white"
              >
                <span class="flex items-center gap-2">
                  <svg
                    v-if="item.icon === 'mail'"
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    class="h-5 w-5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="M3 7l9 6 9-6" />
                  </svg>
                  <span>{{ item.label }}</span>
                </span>
                <span
                  v-if="item.badge"
                  class="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-red-800 px-2 text-sm font-bold text-white"
                  :aria-label="item.badgeLabel ?? t('nav.needAttention', { count: item.badge })"
                >
                  {{ item.badge }}
                </span>
              </RouterLink>
            </li>
          </ul>
        </div>
      </nav>

      <main class="min-w-0 flex-1 md:py-6">
        <RouterView />
      </main>
    </div>
    <div
      v-if="warning"
      role="alertdialog"
      aria-live="assertive"
      :aria-label="t('idle.title')"
      class="fixed inset-x-4 top-4 z-40 mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-amber-500 bg-amber-50 p-4 text-slate-900 shadow-lg"
    >
      <span class="font-bold">{{ t('idle.warning', { seconds: secondsLeft }) }}</span>
      <AppButton variant="accent" @click="stayActive">{{ t('idle.stay') }}</AppButton>
    </div>
    <AppToast />
  </div>
</template>
