import { createRouter, createWebHistory } from 'vue-router'
import { useAgentAuthStore } from '@/stores/agentAuth'

// Route names are unchanged from agentRoutes.js, so the layout, login page
// and every router-link keep working. Only the paths lose the /agent prefix.
const routes = [
  {
    path: '/login',
    name: 'agent-login',
    component: () => import('@/views/agent/AgentLogin.vue'),
    meta: { guest: true }
  },
  {
    path: '/',
    component: () => import('@/layouts/agent/AgentLayout.vue'),
    meta: { auth: true },
    children: [
      { path: '', redirect: { name: 'agent-dashboard' } },
      {
        path: 'dashboard',
        name: 'agent-dashboard',
        component: () => import('@/views/agent/AgentDashboard.vue')
      },
      {
        path: 'portfolio',
        name: 'agent-portfolio',
        component: () => import('@/views/agent/AgentPortfolio.vue')
      }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

router.beforeEach(async (to) => {
  const store = useAgentAuthStore()
  await store.init()

  if (to.matched.some((r) => r.meta.auth) && !store.isAuthed) {
    return { name: 'agent-login', query: { redirect: to.fullPath } }
  }
  if (to.matched.some((r) => r.meta.guest) && store.isAuthed) {
    return { name: 'agent-dashboard' }
  }
  return true
})

export default router
