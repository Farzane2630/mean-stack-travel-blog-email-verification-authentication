import { DatePipe } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import type { CommentItem, TravelPost } from "../../core/models/api.models";
import { AuthService, extractApiError } from "../../core/services/auth.service";
import { PostsService } from "../../core/services/posts.service";
import { MarkdownViewComponent } from "../../shared/components/markdown-view/markdown-view.component";

@Component({
  selector: "app-story-detail",
  standalone: true,
  imports: [RouterLink, DatePipe, ReactiveFormsModule, MarkdownViewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-[1120px] px-6 py-10">
      <a
        routerLink="/"
        class="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] transition-colors hover:text-[#1C1917]"
      >
        <span aria-hidden="true">←</span>
        Back to all stories
      </a>

      @if (loading()) {
        <div class="mt-8 animate-pulse space-y-6">
          <div class="h-4 w-1/3 rounded bg-[#E7E2D8]"></div>
          <div class="h-12 w-3/4 rounded bg-[#E7E2D8]"></div>
          <div class="aspect-[16/9] rounded-2xl bg-[#E7E2D8]"></div>
        </div>
      } @else if (errorMessage()) {
        <section
          role="alert"
          class="mt-10 rounded-xl border border-[#E5E0D8] bg-white p-8 text-center"
        >
          <p class="font-serif text-2xl font-semibold text-[#1C1917]">
            Story unavailable
          </p>
          <p class="mt-2 text-sm text-[#57534E]">{{ errorMessage() }}</p>
          <a
            routerLink="/"
            class="mt-5 inline-block rounded-lg bg-[#1C1917] px-4 py-2 text-sm font-medium text-white"
          >
            Return to Explore
          </a>
        </section>
      } @else {
        @if (post(); as story) {
          <article class="mt-8">
          <!-- Editorial Header -->
          <header class="max-w-3xl">
            <div class="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
              <span class="font-medium text-[#1C1917]">{{ story.country }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ story.region }}</span>
              <span aria-hidden="true">·</span>
              @if (story.publishedAt) {
                <span class="tabular-nums">{{
                  story.publishedAt | date: "MMMM d, y"
                }}</span>
              } @else {
                <span class="font-medium text-[#B45309]"
                  >Status: {{ story.status }}</span
                >
              }
              <span aria-hidden="true">·</span>
              <span class="tabular-nums">{{ story.readTimeMinutes }} min read</span>
            </div>

            <h1
              class="mt-4 font-serif text-3xl font-semibold leading-tight tracking-tight text-[#1C1917] sm:text-5xl"
            >
              {{ story.title }}
            </h1>

            <p class="mt-4 text-lg leading-relaxed text-[#57534E]">
              {{ story.summary }}
            </p>

            <!-- Action Strip -->
            <div class="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                (click)="toggleLike()"
                [attr.aria-pressed]="!!story.viewerHasLiked"
                class="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
                [class]="
                  story.viewerHasLiked
                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                    : 'border-[#D6D0C4] bg-white text-[#1C1917] hover:border-[#1C1917]'
                "
              >
                <span aria-hidden="true">♥</span>
                <span>{{ story.viewerHasLiked ? "Liked" : "Like" }}</span>
                <span class="tabular-nums">({{ story.likesCount }})</span>
              </button>

              <button
                type="button"
                (click)="toggleBookmark()"
                [attr.aria-pressed]="!!story.viewerHasBookmarked"
                class="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
                [class]="
                  story.viewerHasBookmarked
                    ? 'border-[#1C1917] bg-[#1C1917] text-white'
                    : 'border-[#D6D0C4] bg-white text-[#1C1917] hover:border-[#1C1917]'
                "
              >
                <span>{{
                  story.viewerHasBookmarked ? "Saved" : "Save story"
                }}</span>
                <span class="tabular-nums">({{ story.bookmarksCount }})</span>
              </button>

              <button
                type="button"
                (click)="copyShareLink()"
                class="inline-flex items-center gap-2 rounded-lg border border-[#D6D0C4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1C1917]"
              >
                {{ shareCopied() ? "Link copied" : "Share link" }}
              </button>

              @if (canEditStory()) {
                <a
                  [routerLink]="['/studio']"
                  [queryParams]="{ edit: story.slug }"
                  class="inline-flex items-center rounded-lg border border-[#D6D0C4] bg-[#F2EFE9] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#E7E2D8]"
                >
                  Edit in Studio
                </a>
              }
            </div>

            @if (actionNotice()) {
              <p class="mt-3 text-sm text-[#B45309]" role="status">
                {{ actionNotice() }}
              </p>
            }
          </header>

          <!-- Cover Photo -->
          <figure class="mt-8 overflow-hidden rounded-2xl border border-[#E5E0D8] bg-[#EAE5DC]">
            @if (story.coverImageUrl && !coverBroken()) {
              <img
                [src]="story.coverImageUrl"
                [alt]="story.title"
                (error)="coverBroken.set(true)"
                referrerPolicy="no-referrer"
                class="aspect-[16/9] w-full object-cover"
              />
            } @else {
              <div
                class="flex aspect-[16/9] w-full items-center justify-center font-serif text-2xl text-[#57534E]"
              >
                {{ story.city }}, {{ story.country }}
              </div>
            }
            <figcaption
              class="border-t border-[#E5E0D8] bg-white px-5 py-3 text-xs text-[#57534E]"
            >
              Field Location: {{ story.city }}, {{ story.region }} ·
              {{ story.country }}
            </figcaption>
          </figure>

          <!-- 2-Column Editorial Reading Layout -->
          <div class="mt-10 grid gap-10 lg:grid-cols-12">
            <!-- Story Body -->
            <div class="lg:col-span-8">
              <div class="max-w-[68ch]">
                <app-markdown-view [markdown]="story.contentMarkdown" />
              </div>

              @if (story.tags.length > 0) {
                <div
                  class="mt-10 flex flex-wrap items-center gap-3 border-t border-[#E5E0D8] pt-6 text-sm"
                >
                  <span class="text-xs font-medium uppercase tracking-wider text-[#57534E]">
                    Topics
                  </span>
                  @for (tag of story.tags; track tag) {
                    <a
                      routerLink="/"
                      [queryParams]="{ tag }"
                      class="text-[#1E3A8A] underline-offset-4 hover:underline"
                    >
                      #{{ tag }}
                    </a>
                  }
                </div>
              }
            </div>

            <!-- Itinerary & Author Sidebar -->
            <aside class="space-y-6 lg:col-span-4">
              <section
                aria-label="Trip itinerary metadata"
                class="rounded-xl border border-[#E5E0D8] bg-white p-6"
              >
                <h2 class="font-serif text-lg font-semibold text-[#1C1917]">
                  Trip Dossier
                </h2>
                <dl class="mt-4 divide-y divide-[#EFECE6] text-sm">
                  <div class="flex justify-between gap-4 py-3">
                    <dt class="text-[#57534E]">Destination</dt>
                    <dd class="text-right font-medium text-[#1C1917]">
                      {{ story.city }}, {{ story.country }}
                    </dd>
                  </div>
                  <div class="flex justify-between gap-4 py-3">
                    <dt class="text-[#57534E]">Region</dt>
                    <dd class="text-right font-medium text-[#1C1917]">
                      {{ story.region }}
                    </dd>
                  </div>
                  <div class="flex justify-between gap-4 py-3">
                    <dt class="text-[#57534E]">Travel Dates</dt>
                    <dd class="tabular-nums text-right font-medium text-[#1C1917]">
                      {{ story.startDate | date: "MMM d" }} –
                      {{ story.endDate | date: "MMM d, y" }}
                    </dd>
                  </div>
                  <div class="flex justify-between gap-4 py-3">
                    <dt class="text-[#57534E]">Duration</dt>
                    <dd class="tabular-nums text-right font-medium text-[#1C1917]">
                      {{ story.durationDays }}
                      {{ story.durationDays === 1 ? "day" : "days" }}
                    </dd>
                  </div>
                  <div class="flex justify-between gap-4 py-3">
                    <dt class="text-[#57534E]">Budget Tier</dt>
                    <dd class="text-right font-medium text-[#1C1917]">
                      {{ formatBudget(story.budgetTier) }}
                    </dd>
                  </div>
                  @if (story.coordinates) {
                    <div class="flex justify-between gap-4 py-3">
                      <dt class="text-[#57534E]">Coordinates</dt>
                      <dd class="font-mono tabular-nums text-right text-xs text-[#1C1917]">
                        {{ story.coordinates.lat.toFixed(4) }},
                        {{ story.coordinates.lng.toFixed(4) }}
                      </dd>
                    </div>
                  }
                  <div class="flex justify-between gap-4 py-3">
                    <dt class="text-[#57534E]">Reads</dt>
                    <dd class="tabular-nums text-right font-medium text-[#1C1917]">
                      {{ story.viewsCount }}
                    </dd>
                  </div>
                </dl>
              </section>

              @if (story.author; as author) {
                <section
                  aria-label="Author biography"
                  class="rounded-xl border border-[#E5E0D8] bg-[#F2EFE9]/70 p-6"
                >
                  <div class="flex items-center gap-3.5">
                    @if (author.avatarUrl && !avatarBroken()) {
                      <img
                        [src]="author.avatarUrl"
                        [alt]="author.name"
                        (error)="avatarBroken.set(true)"
                        referrerPolicy="no-referrer"
                        class="h-12 w-12 rounded-full object-cover"
                      />
                    } @else {
                      <div
                        class="flex h-12 w-12 items-center justify-center rounded-full bg-[#1C1917] font-serif text-base font-semibold text-white"
                      >
                        {{ author.name.charAt(0) }}
                      </div>
                    }
                    <div>
                      <p class="font-medium text-[#1C1917]">
                        {{ author.name }}
                      </p>
                      <p class="text-xs capitalize text-[#57534E]">
                        {{ author.role }}
                      </p>
                    </div>
                  </div>
                  @if (author.bio) {
                    <p class="mt-4 text-sm leading-relaxed text-[#57534E]">
                      {{ author.bio }}
                    </p>
                  }
                </section>
              }
            </aside>
          </div>

          <!-- Comments Section -->
          <section
            aria-label="Reader comments"
            class="mt-14 max-w-3xl border-t border-[#E5E0D8] pt-10"
          >
            <h2 class="font-serif text-2xl font-semibold text-[#1C1917]">
              Reader Notes ({{ comments().length }})
            </h2>

            @if (auth.isAuthenticated()) {
              <form
                [formGroup]="commentForm"
                (ngSubmit)="submitComment()"
                class="mt-6 space-y-3"
              >
                <label
                  for="comment-body"
                  class="block text-sm font-medium text-[#292524]"
                >
                  Share a question or route update
                </label>
                <textarea
                  id="comment-body"
                  formControlName="body"
                  rows="3"
                  placeholder="Write a thoughtful note for the author and fellow travelers..."
                  class="w-full rounded-xl border border-[#D6D0C4] bg-white p-3.5 text-sm text-[#1C1917]"
                ></textarea>
                @if (commentError()) {
                  <p class="text-sm text-[#B91C1C]" role="alert">
                    {{ commentError() }}
                  </p>
                }
                <button
                  type="submit"
                  [disabled]="commentForm.invalid || commentSubmitting()"
                  class="rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {{ commentSubmitting() ? "Posting..." : "Post Note" }}
                </button>
              </form>
            } @else {
              <p class="mt-4 text-sm text-[#57534E]">
                <a
                  routerLink="/auth/login"
                  [queryParams]="{ returnUrl: '/stories/' + story.slug }"
                  class="font-medium text-[#1E3A8A] underline underline-offset-4"
                >
                  Sign in
                </a>
                to leave a note or save this itinerary.
              </p>
            }

            <div class="mt-8 space-y-4">
              @if (comments().length === 0) {
                <p class="text-sm text-[#78716C]">
                  No reader notes yet. Be the first to add one.
                </p>
              } @else {
                @for (comment of comments(); track comment.id) {
                  <div
                    class="rounded-xl border border-[#E5E0D8] bg-white p-5"
                  >
                    <div class="flex items-center justify-between gap-4">
                      <div class="text-sm">
                        <span class="font-medium text-[#1C1917]">
                          {{ comment.author?.name || "TravelHub Member" }}
                        </span>
                        <span class="mx-1.5 text-[#A8A29E]" aria-hidden="true"
                          >·</span
                        >
                        <span class="tabular-nums text-xs text-[#78716C]">
                          {{ comment.createdAt | date: "MMM d, y" }}
                        </span>
                      </div>

                      @if (canDeleteComment(comment)) {
                        <button
                          type="button"
                          (click)="removeComment(comment.id)"
                          class="text-xs font-medium text-[#B91C1C] hover:underline"
                        >
                          Delete
                        </button>
                      }
                    </div>
                    <p class="mt-2.5 text-sm leading-relaxed text-[#292524]">
                      {{ comment.body }}
                    </p>
                  </div>
                }
              }
            </div>
          </section>
        </article>
        }
      }
    </main>
  `,
})
export class StoryDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly postsService = inject(PostsService);
  private readonly fb = inject(FormBuilder);
  readonly auth = inject(AuthService);

  readonly post = signal<TravelPost | null>(null);
  readonly comments = signal<CommentItem[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly actionNotice = signal<string | null>(null);
  readonly shareCopied = signal(false);
  readonly coverBroken = signal(false);
  readonly avatarBroken = signal(false);
  readonly commentSubmitting = signal(false);
  readonly commentError = signal<string | null>(null);

  readonly commentForm = this.fb.nonNullable.group({
    body: ["", [Validators.required, Validators.maxLength(2000)]],
  });

  readonly canEditStory = computed(() => {
    const user = this.auth.user();
    const story = this.post();
    if (!user || !story) return false;
    return user.role === "admin" || user.id === story.authorId;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const slug = params.get("slug");
      if (!slug) {
        this.errorMessage.set("Missing story slug.");
        this.loading.set(false);
        return;
      }
      this.fetchStory(slug);
    });
  }

  private fetchStory(slug: string): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.coverBroken.set(false);

    this.postsService.getPostBySlug(slug).subscribe({
      next: (story) => {
        this.post.set(story);
        this.loading.set(false);
        this.fetchComments(story.id);
      },
      error: (err) => {
        this.errorMessage.set(extractApiError(err).message);
        this.loading.set(false);
      },
    });
  }

  private fetchComments(postId: string): void {
    this.postsService.listComments(postId).subscribe({
      next: (items) => this.comments.set(items),
      error: () => this.comments.set([]),
    });
  }

  toggleLike(): void {
    const story = this.post();
    if (!story) return;
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(["/auth/login"], {
        queryParams: { returnUrl: `/stories/${story.slug}` },
      });
      return;
    }

    this.postsService.toggleLike(story.id).subscribe({
      next: (res) => {
        this.post.update((current) =>
          current
            ? {
                ...current,
                viewerHasLiked: res.liked,
                likesCount: res.likesCount,
              }
            : null
        );
      },
      error: (err) => this.actionNotice.set(extractApiError(err).message),
    });
  }

  toggleBookmark(): void {
    const story = this.post();
    if (!story) return;
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(["/auth/login"], {
        queryParams: { returnUrl: `/stories/${story.slug}` },
      });
      return;
    }

    this.postsService.toggleBookmark(story.id).subscribe({
      next: (res) => {
        this.post.update((current) =>
          current
            ? {
                ...current,
                viewerHasBookmarked: res.bookmarked,
                bookmarksCount: res.bookmarksCount,
              }
            : null
        );
      },
      error: (err) => this.actionNotice.set(extractApiError(err).message),
    });
  }

  async copyShareLink(): Promise<void> {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.href);
      this.shareCopied.set(true);
      setTimeout(() => this.shareCopied.set(false), 2000);
    }
  }

  submitComment(): void {
    const story = this.post();
    if (!story || this.commentForm.invalid) return;

    this.commentSubmitting.set(true);
    this.commentError.set(null);

    this.postsService
      .addComment(story.id, this.commentForm.controls.body.value)
      .subscribe({
        next: (comment) => {
          this.comments.update((prev) => [comment, ...prev]);
          this.commentForm.reset({ body: "" });
          this.commentSubmitting.set(false);
        },
        error: (err) => {
          this.commentError.set(extractApiError(err).message);
          this.commentSubmitting.set(false);
        },
      });
  }

  canDeleteComment(comment: CommentItem): boolean {
    const user = this.auth.user();
    const story = this.post();
    if (!user) return false;
    return (
      user.role === "admin" ||
      user.id === comment.authorId ||
      user.id === story?.authorId
    );
  }

  removeComment(commentId: string): void {
    this.postsService.deleteComment(commentId).subscribe({
      next: () => {
        this.comments.update((prev) => prev.filter((c) => c.id !== commentId));
      },
      error: (err) => this.commentError.set(extractApiError(err).message),
    });
  }

  formatBudget(tier: string): string {
    if (tier === "budget") return "Budget";
    if (tier === "midrange") return "Midrange";
    if (tier === "luxury") return "Luxury";
    return tier;
  }
}
