import { createRouter, createWebHistory } from 'vue-router'
import { designRoutes } from '@/design/routes'

export default createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: designRoutes,
  scrollBehavior: (_to, _from, saved) => saved || { top: 0 },
})
