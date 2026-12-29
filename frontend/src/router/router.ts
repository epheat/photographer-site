import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router'
import Home from "@/pages/Home.vue";
import PostsPage from "@/pages/PostsPage.vue";
import PostPage from "@/pages/PostPage.vue";
import MusicPage from "@/pages/MusicPage.vue";
import AuthPage from "@/pages/AuthPage.vue";
import EditorPage from "@/pages/EditorPage.vue";
import GamesPage from "@/pages/GamesPage.vue";
import SurvivorGamePage from "@/pages/SurvivorGamePage.vue";
import BattleTDPage from "@/pages/BattleTDPage.vue";
import MukHuntPage from "@/pages/MukHuntPage.vue";
import RecipeListPage from "@/pages/recipes/RecipeListPage.vue";
import RecipePage from "@/pages/recipes/RecipePage.vue";
import RecipeEditorPage from "@/pages/recipes/RecipeEditorPage.vue";
import { isDevSite } from "@/utils/stage";

// annotated rather than inferred: without this, TS tries to unify the option types of every page
// component into one union, and adding or changing a component's shape can make the whole array
// stop being assignable to RouteRecordRaw[] for reasons that point at unrelated pages.
const routes: RouteRecordRaw[] = [
  { path: '/', component: Home },
  { path: '/posts', component: PostsPage },
  { path: '/posts/new', component: EditorPage },
  { path: '/posts/:postId', component: PostPage, props: true },
  { path: '/recipes', component: RecipeListPage },
  { path: '/recipes/new', component: RecipeEditorPage },
  { path: '/recipes/:postId/edit', component: RecipeEditorPage, props: true },
  { path: '/recipes/:postId', component: RecipePage, props: true },
  { path: '/games', component: GamesPage },
  { path: '/games/FantasySurvivor', component: SurvivorGamePage },
  { path: '/games/BattleTD', component: BattleTDPage },
  { path: '/games/MukHunt', component: MukHuntPage },
  // still in development. It's a separate download, which the live site doesn't have
  ...(isDevSite ? [{ path: '/games/snap', component: () => import("@/pages/SnapPage.vue") }] : []),
  { path: '/music', component: MusicPage },
  { path: '/auth/:flowRoute', component: AuthPage, props: true },
]
export const router = createRouter({
  history: createWebHistory(),
  routes: routes,
});