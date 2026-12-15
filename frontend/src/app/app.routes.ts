import { Routes } from "@angular/router";
import { authGuard, guestOnlyGuard } from "./core/guards/auth.guard";

export const routes: Routes = [
  {
    path: "",
    loadComponent: () =>
      import("./features/explore/explore.component").then(
        (m) => m.ExploreComponent
      ),
  },
  {
    path: "stories/:slug",
    loadComponent: () =>
      import("./features/story-detail/story-detail.component").then(
        (m) => m.StoryDetailComponent
      ),
  },
  {
    path: "studio",
    canActivate: [authGuard],
    loadComponent: () =>
      import("./features/studio/studio.component").then(
        (m) => m.StudioComponent
      ),
  },
  {
    path: "saved",
    canActivate: [authGuard],
    loadComponent: () =>
      import("./features/saved/saved.component").then((m) => m.SavedComponent),
  },
  {
    path: "profile",
    canActivate: [authGuard],
    loadComponent: () =>
      import("./features/auth/profile.component").then(
        (m) => m.ProfileComponent
      ),
  },
  {
    path: "auth/login",
    canActivate: [guestOnlyGuard],
    loadComponent: () =>
      import("./features/auth/login.component").then((m) => m.LoginComponent),
  },
  {
    path: "auth/register",
    canActivate: [guestOnlyGuard],
    loadComponent: () =>
      import("./features/auth/register.component").then(
        (m) => m.RegisterComponent
      ),
  },
  {
    path: "**",
    redirectTo: "",
  },
];
