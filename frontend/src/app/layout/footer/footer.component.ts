import { ChangeDetectionStrategy, Component } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "app-footer",
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="mt-20 border-t border-[#E5E0D8] bg-[#F2EFE9]/60">
      <div
        class="mx-auto flex max-w-[1280px] flex-col justify-between gap-8 px-6 py-12 md:flex-row md:items-center"
      >
        <div class="space-y-2">
          <p class="font-serif text-xl font-semibold text-[#1C1917]">
            TravelHub
          </p>
          <p class="max-w-md text-sm leading-relaxed text-[#57534E]">
            Field notes, slow-rail dispatches, and verified destination
            itineraries written by independent travelers.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          class="flex flex-wrap items-center gap-6 text-sm font-medium text-[#57534E]"
        >
          <a routerLink="/" class="transition-colors hover:text-[#1C1917]">
            Explore
          </a>
          <a routerLink="/studio" class="transition-colors hover:text-[#1C1917]">
            Author Studio
          </a>
          <a routerLink="/saved" class="transition-colors hover:text-[#1C1917]">
            Saved Stories
          </a>
          <a
            routerLink="/auth/register"
            class="transition-colors hover:text-[#1C1917]"
          >
            Become an Author
          </a>
        </nav>
      </div>
      <div
        class="border-t border-[#E5E0D8]/80 px-6 py-4 text-center text-xs text-[#78716C]"
      >
        © 2026 TravelHub Editorial Journal
      </div>
    </footer>
  `,
})
export class FooterComponent {}
