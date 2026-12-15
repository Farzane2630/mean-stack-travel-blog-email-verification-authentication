import { DatePipe } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import type { TravelPost } from "../../core/models/api.models";
import { extractApiError } from "../../core/services/auth.service";
import { PostsService } from "../../core/services/posts.service";

@Component({
  selector: "app-saved-stories",
  standalone: true,
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-[1120px] px-6 py-10">
      <header class="border-b border-[#E5E0D8] pb-6">
        <p class="text-xs font-medium uppercase tracking-[0.14em] text-[#57534E]">
          Reading List
        </p>
        <h1 class="mt-2 font-serif text-3xl font-semibold text-[#1C1917]">
          Saved Travel Stories
        </h1>
      </header>

      @if (loading()) {
        <p class="mt-8 text-sm text-[#57534E]">Loading your reading list...</p>
      } @else if (errorMessage()) {
        <div
          role="alert"
          class="mt-8 rounded-xl border border-[#E5E0D8] bg-white p-6"
        >
          <p class="text-sm text-[#B91C1C]">{{ errorMessage() }}</p>
          <button
            type="button"
            (click)="loadSaved()"
            class="mt-3 rounded-lg bg-[#1C1917] px-4 py-2 text-xs font-medium text-white"
          >
            Retry
          </button>
        </div>
      } @else if (posts().length === 0) {
        <section
          class="mt-10 rounded-xl border border-[#E5E0D8] bg-white p-10 text-center"
        >
          <p class="font-serif text-xl font-semibold text-[#1C1917]">
            No saved stories yet
          </p>
          <p class="mt-2 text-sm text-[#57534E]">
            Bookmark any story on Explore to collect itineraries for your next
            trip.
          </p>
          <a
            routerLink="/"
            class="mt-5 inline-block rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white"
          >
            Explore Stories
          </a>
        </section>
      } @else {
        <div class="mt-8 grid gap-6 md:grid-cols-2">
          @for (post of posts(); track post.id) {
            <article
              class="flex flex-col justify-between rounded-xl border border-[#E5E0D8] bg-white p-6"
            >
              <div>
                <div class="text-xs text-[#57534E]">
                  <span class="font-medium text-[#1C1917]">{{
                    post.country
                  }}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{{ post.city }}</span>
                  <span aria-hidden="true"> · </span>
                  <span class="tabular-nums">{{ post.durationDays }} days</span>
                </div>
                <h2 class="mt-2 font-serif text-xl font-semibold text-[#1C1917]">
                  <a
                    [routerLink]="['/stories', post.slug]"
                    class="hover:text-[#1E3A8A]"
                  >
                    {{ post.title }}
                  </a>
                </h2>
                <p class="mt-2 text-sm text-[#57534E]">{{ post.summary }}</p>
              </div>

              <div
                class="mt-5 flex items-center justify-between border-t border-[#E5E0D8] pt-3 text-xs"
              >
                <span class="tabular-nums text-[#78716C]">
                  @if (post.publishedAt) {
                    {{ post.publishedAt | date: "MMM d, y" }}
                  }
                </span>
                <button
                  type="button"
                  (click)="removeBookmark(post.id)"
                  class="font-medium text-[#B91C1C] hover:underline"
                >
                  Remove from saved
                </button>
              </div>
            </article>
          }
        </div>
      }
    </main>
  `,
})
export class SavedComponent implements OnInit {
  private readonly postsService = inject(PostsService);

  readonly posts = signal<TravelPost[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.loadSaved();
  }

  loadSaved(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.postsService.listPosts({ bookmarked: true, limit: 50 }).subscribe({
      next: ({ items }) => {
        this.posts.set(items);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(extractApiError(err).message);
        this.loading.set(false);
      },
    });
  }

  removeBookmark(postId: string): void {
    this.postsService.toggleBookmark(postId).subscribe({
      next: () => {
        this.posts.update((prev) => prev.filter((p) => p.id !== postId));
      },
    });
  }
}
