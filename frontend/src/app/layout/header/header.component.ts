import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from "@angular/core";
import { Router, RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService } from "../../core/services/auth.service";

@Component({
  selector: "app-header",
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      class="sticky top-0 z-30 border-b border-[#E5E0D8] bg-[#FAF8F5]/95 backdrop-blur-sm"
    >
      <div
        class="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4"
      >
        <a
          routerLink="/"
          class="shrink-0 whitespace-nowrap font-serif text-2xl font-semibold tracking-tight text-[#1C1917]"
        >
          TravelHub
        </a>

        <nav
          aria-label="Primary navigation"
          class="hidden items-center gap-7 text-sm font-medium text-[#57534E] md:flex"
        >
          <a
            routerLink="/"
            routerLinkActive="text-[#1C1917] underline decoration-[#1E3A8A] decoration-2 underline-offset-8"
            [routerLinkActiveOptions]="{ exact: true }"
            class="shrink-0 whitespace-nowrap transition-colors hover:text-[#1C1917]"
          >
            Explore
          </a>
          <a
            routerLink="/studio"
            routerLinkActive="text-[#1C1917] underline decoration-[#1E3A8A] decoration-2 underline-offset-8"
            class="shrink-0 whitespace-nowrap transition-colors hover:text-[#1C1917]"
          >
            Author Studio
          </a>
          <a
            routerLink="/saved"
            routerLinkActive="text-[#1C1917] underline decoration-[#1E3A8A] decoration-2 underline-offset-8"
            class="shrink-0 whitespace-nowrap transition-colors hover:text-[#1C1917]"
          >
            Saved
          </a>
          <a
            routerLink="/profile"
            routerLinkActive="text-[#1C1917] underline decoration-[#1E3A8A] decoration-2 underline-offset-8"
            class="shrink-0 whitespace-nowrap transition-colors hover:text-[#1C1917]"
          >
            Profile
          </a>
        </nav>

        <div class="flex shrink-0 items-center gap-3">
          @if (auth.isAuthenticated()) {
            <a
              [routerLink]="auth.isAuthor() ? '/studio' : '/profile'"
              class="hidden shrink-0 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172554] sm:inline-flex"
            >
              {{ auth.isAuthor() ? "Write Story" : auth.user()?.name }}
            </a>
          } @else {
            <a
              routerLink="/auth/login"
              class="hidden shrink-0 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172554] sm:inline-flex"
            >
              Sign In
            </a>
          }

          <button
            type="button"
            (click)="toggleMobileMenu()"
            [attr.aria-expanded]="mobileOpen()"
            aria-controls="mobile-nav"
            aria-label="Toggle navigation menu"
            class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5E0D8] text-[#1C1917] md:hidden"
          >
            @if (mobileOpen()) {
              <svg
                class="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            } @else {
              <svg
                class="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M4 7h16M4 12h16M4 17h16"
                />
              </svg>
            }
          </button>
        </div>
      </div>

      @if (mobileOpen()) {
        <nav
          id="mobile-nav"
          aria-label="Mobile navigation"
          class="border-t border-[#E5E0D8] bg-[#FAF8F5] px-6 py-4 md:hidden"
        >
          <div class="flex flex-col gap-3 text-base font-medium text-[#292524]">
            <a
              routerLink="/"
              (click)="closeMenu()"
              class="py-1.5 hover:text-[#1E3A8A]"
            >
              Explore
            </a>
            <a
              routerLink="/studio"
              (click)="closeMenu()"
              class="py-1.5 hover:text-[#1E3A8A]"
            >
              Author Studio
            </a>
            <a
              routerLink="/saved"
              (click)="closeMenu()"
              class="py-1.5 hover:text-[#1E3A8A]"
            >
              Saved
            </a>
            <a
              routerLink="/profile"
              (click)="closeMenu()"
              class="py-1.5 hover:text-[#1E3A8A]"
            >
              Profile
            </a>
            @if (auth.isAuthenticated()) {
              <button
                type="button"
                (click)="signOut()"
                class="mt-2 rounded-lg border border-[#E5E0D8] px-4 py-2.5 text-left text-sm font-medium text-[#1C1917]"
              >
                Sign Out
              </button>
            } @else {
              <a
                routerLink="/auth/login"
                (click)="closeMenu()"
                class="mt-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-center text-sm font-medium text-white"
              >
                Sign In
              </a>
            }
          </div>
        </nav>
      }
    </header>
  `,
})
export class HeaderComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly mobileOpen = signal(false);

  toggleMobileMenu(): void {
    this.mobileOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.mobileOpen.set(false);
  }

  signOut(): void {
    this.closeMenu();
    this.auth.logout().subscribe(() => {
      void this.router.navigate(["/"]);
    });
  }
}
