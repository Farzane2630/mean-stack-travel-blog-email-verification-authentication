import { DatePipe } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import type {
  BudgetTier,
  PaginationMeta,
  TravelPost,
} from "../../core/models/api.models";
import { extractApiError } from "../../core/services/auth.service";
import { PostsService } from "../../core/services/posts.service";

@Component({
  selector: "app-explore",
  standalone: true,
  imports: [RouterLink, FormsModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-[1280px] px-6 py-10">
      <!-- Editorial Lead Intro -->
      <section class="border-b border-[#E5E0D8] pb-10">
        <p class="text-xs font-medium uppercase tracking-[0.14em] text-[#57534E]">
          Field Dispatches &amp; Slow Itineraries
        </p>
        <div
          class="mt-3 flex flex-col justify-between gap-6 lg:flex-row lg:items-end"
        >
          <h1
            class="max-w-3xl font-serif text-4xl font-semibold tracking-tight text-[#1C1917] sm:text-5xl"
          >
            Stories shaped by early trains, local craft, and unhurried routes.
          </h1>
          <p class="max-w-md text-base leading-relaxed text-[#57534E]">
            Browse firsthand trip notes filtered by country, budget discipline,
            and field tags.
          </p>
        </div>
      </section>

      <!-- Search & Filter Bar -->
      <section
        aria-label="Filter stories"
        class="mt-8 grid gap-4 border-b border-[#E5E0D8] pb-8 md:grid-cols-12 md:items-end"
      >
        <div class="md:col-span-5">
          <label
            for="explore-search"
            class="mb-1.5 block text-xs font-medium text-[#57534E]"
          >
            Search destinations, titles, or topics
          </label>
          <div class="flex gap-2">
            <input
              id="explore-search"
              type="search"
              [ngModel]="searchInput()"
              (ngModelChange)="searchInput.set($event)"
              (keyup.enter)="applySearch()"
              placeholder="e.g. Kyoto, rail, Patagonia..."
              class="w-full rounded-lg border border-[#D6D0C4] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E]"
            />
            <button
              type="button"
              (click)="applySearch()"
              class="shrink-0 whitespace-nowrap rounded-lg bg-[#1C1917] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#292524]"
            >
              Search
            </button>
          </div>
        </div>

        <div class="md:col-span-3">
          <label
            for="country-select"
            class="mb-1.5 block text-xs font-medium text-[#57534E]"
          >
            Country
          </label>
          <select
            id="country-select"
            [ngModel]="selectedCountry()"
            (ngModelChange)="onCountryChange($event)"
            class="w-full rounded-lg border border-[#D6D0C4] bg-white px-3.5 py-2.5 text-sm text-[#1C1917]"
          >
            <option value="">All countries</option>
            @for (country of countryOptions; track country) {
              <option [value]="country">{{ country }}</option>
            }
          </select>
        </div>

        <div class="md:col-span-4">
          <span class="mb-1.5 block text-xs font-medium text-[#57534E]">
            Budget tier
          </span>
          <div
            role="group"
            aria-label="Filter by budget tier"
            class="grid grid-cols-4 gap-1 rounded-lg bg-[#F2EFE9] p-1"
          >
            @for (tier of budgetOptions; track tier.value) {
              <button
                type="button"
                (click)="onBudgetChange(tier.value)"
                [attr.aria-pressed]="selectedBudget() === tier.value"
                class="whitespace-nowrap rounded-md px-2.5 py-2 text-xs font-medium transition-colors"
                [class]="
                  selectedBudget() === tier.value
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                "
              >
                {{ tier.label }}
              </button>
            }
          </div>
        </div>

        @if (hasActiveFilters()) {
          <div
            class="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm text-[#57534E] md:col-span-12"
          >
            <div class="flex flex-wrap items-center gap-2">
              <span>Active filters:</span>
              @if (appliedQuery()) {
                <span class="font-medium text-[#1C1917]">
                  "{{ appliedQuery() }}"
                </span>
              }
              @if (selectedCountry()) {
                <span class="font-medium text-[#1C1917]">
                  · {{ selectedCountry() }}
                </span>
              }
              @if (selectedBudget()) {
                <span class="font-medium text-[#1C1917]">
                  · {{ formatBudget(selectedBudget()) }}
                </span>
              }
              @if (selectedTag()) {
                <span class="font-medium text-[#1E3A8A]">
                  · #{{ selectedTag() }}
                </span>
              }
            </div>
            <button
              type="button"
              (click)="clearFilters()"
              class="text-sm font-medium text-[#1E3A8A] underline-offset-4 hover:underline"
            >
              Clear filters
            </button>
          </div>
        }
      </section>

      <!-- Loading Skeletons -->
      @if (loading()) {
        <section
          aria-label="Loading stories"
          class="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3"
        >
          @for (item of skeletonSlots; track item) {
            <div
              class="animate-pulse overflow-hidden rounded-xl border border-[#E5E0D8] bg-white"
            >
              <div class="aspect-[4/3] bg-[#E7E2D8]"></div>
              <div class="space-y-3 p-5">
                <div class="h-3 w-2/3 rounded bg-[#E7E2D8]"></div>
                <div class="h-6 w-5/6 rounded bg-[#E7E2D8]"></div>
                <div class="h-4 w-full rounded bg-[#EFECE6]"></div>
                <div class="h-4 w-4/5 rounded bg-[#EFECE6]"></div>
              </div>
            </div>
          }
        </section>
      } @else if (errorMessage()) {
        <!-- Error State -->
        <section
          role="alert"
          class="mt-12 rounded-xl border border-[#E5E0D8] bg-white p-8 text-center"
        >
          <p class="font-serif text-xl font-semibold text-[#1C1917]">
            Could not load stories
          </p>
          <p class="mt-2 text-sm text-[#57534E]">{{ errorMessage() }}</p>
          <button
            type="button"
            (click)="loadPosts()"
            class="mt-5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#172554]"
          >
            Retry
          </button>
        </section>
      } @else if (posts().length === 0) {
        <!-- Empty State -->
        <section
          class="mt-12 rounded-xl border border-[#E5E0D8] bg-white p-10 text-center"
        >
          <p class="font-serif text-2xl font-semibold text-[#1C1917]">
            No matching travel stories
          </p>
          <p class="mx-auto mt-2 max-w-md text-sm text-[#57534E]">
            Try broadening your search terms or removing country, budget, and
            tag filters.
          </p>
          @if (hasActiveFilters()) {
            <button
              type="button"
              (click)="clearFilters()"
              class="mt-5 rounded-lg bg-[#1C1917] px-4 py-2 text-sm font-medium text-white hover:bg-[#292524]"
            >
              Reset all filters
            </button>
          }
        </section>
      } @else {
        <!-- Lead Story Spotlight (only on page 1 when unfiltered) -->
        @if (leadPost(); as lead) {
          <article
            class="mt-10 grid items-stretch overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white lg:grid-cols-12"
          >
            <a
              [routerLink]="['/stories', lead.slug]"
              class="relative block aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#E7E2D8] to-[#D6CEBE] lg:col-span-7 lg:aspect-auto lg:min-h-[380px]"
            >
              @if (lead.coverImageUrl && !brokenImages().has(lead.id)) {
                <img
                  [src]="lead.coverImageUrl"
                  [alt]="lead.title"
                  (error)="markImageBroken(lead.id)"
                  referrerPolicy="no-referrer"
                  class="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                />
              } @else {
                <div
                  class="flex h-full w-full items-center justify-center p-8 text-center font-serif text-xl text-[#57534E]"
                >
                  {{ lead.city }}, {{ lead.country }}
                </div>
              }
            </a>

            <div
              class="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5"
            >
              <div>
                <div
                  class="flex flex-wrap items-center gap-2 text-xs text-[#57534E]"
                >
                  <span>Featured Dispatch</span>
                  <span aria-hidden="true">·</span>
                  <span>{{ lead.country }}</span>
                  <span aria-hidden="true">·</span>
                  <span class="tabular-nums">{{ lead.durationDays }} days</span>
                  <span aria-hidden="true">·</span>
                  <span class="tabular-nums">{{ lead.readTimeMinutes }} min read</span>
                </div>

                <h2
                  class="mt-4 font-serif text-2xl font-semibold leading-snug text-[#1C1917] sm:text-3xl"
                >
                  <a
                    [routerLink]="['/stories', lead.slug]"
                    class="transition-colors hover:text-[#1E3A8A]"
                  >
                    {{ lead.title }}
                  </a>
                </h2>

                <p class="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
                  {{ lead.summary }}
                </p>
              </div>

              <div
                class="mt-6 flex items-center justify-between border-t border-[#E5E0D8] pt-4 text-xs text-[#57534E]"
              >
                <div>
                  <span class="font-medium text-[#1C1917]">
                    {{ lead.author?.name || "TravelHub Correspondent" }}
                  </span>
                  <span class="mx-1.5" aria-hidden="true">·</span>
                  <span>{{ formatBudget(lead.budgetTier) }}</span>
                </div>
                <span class="tabular-nums">
                  {{ lead.likesCount }} likes · {{ lead.bookmarksCount }} saves
                </span>
              </div>
            </div>
          </article>
        }

        <!-- Editorial Grid -->
        <section
          aria-label="Travel stories"
          class="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3"
        >
          @for (post of gridPosts(); track post.id) {
            <article
              class="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E5E0D8] bg-white transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div>
                <a
                  [routerLink]="['/stories', post.slug]"
                  class="block aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#EAE5DC] to-[#D8D1C4]"
                >
                  @if (post.coverImageUrl && !brokenImages().has(post.id)) {
                    <img
                      [src]="post.coverImageUrl"
                      [alt]="post.title"
                      (error)="markImageBroken(post.id)"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      class="h-full w-full object-cover"
                    />
                  } @else {
                    <div
                      class="flex h-full w-full items-center justify-center p-6 text-center font-serif text-lg text-[#57534E]"
                    >
                      {{ post.city }}, {{ post.country }}
                    </div>
                  }
                </a>

                <div class="p-5">
                  <div
                    class="flex flex-wrap items-center gap-1.5 text-xs text-[#57534E]"
                  >
                    <span class="font-medium text-[#1C1917]">{{
                      post.country
                    }}</span>
                    <span aria-hidden="true">·</span>
                    <span>{{ post.city }}</span>
                    <span aria-hidden="true">·</span>
                    <span class="tabular-nums"
                      >{{ post.readTimeMinutes }} min read</span
                    >
                    <span aria-hidden="true">·</span>
                    <span>{{ formatBudget(post.budgetTier) }}</span>
                  </div>

                  <h3
                    class="mt-2.5 font-serif text-xl font-semibold leading-snug text-[#1C1917]"
                  >
                    <a
                      [routerLink]="['/stories', post.slug]"
                      class="transition-colors hover:text-[#1E3A8A]"
                    >
                      {{ post.title }}
                    </a>
                  </h3>

                  <p class="mt-2 line-clamp-3 text-sm leading-relaxed text-[#57534E]">
                    {{ post.summary }}
                  </p>
                </div>
              </div>

              <div class="px-5 pb-5">
                @if (post.tags.length > 0) {
                  <div class="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    @for (tag of post.tags.slice(0, 3); track tag) {
                      <button
                        type="button"
                        (click)="onTagSelect(tag)"
                        class="text-[#57534E] underline-offset-2 hover:text-[#1E3A8A] hover:underline"
                      >
                        #{{ tag }}
                      </button>
                    }
                  </div>
                }

                <div
                  class="flex items-center justify-between border-t border-[#E5E0D8] pt-3 text-xs text-[#57534E]"
                >
                  <span>
                    {{ post.author?.name || "TravelHub Writer" }}
                    @if (post.publishedAt) {
                      <span aria-hidden="true"> · </span>
                      <span class="tabular-nums">{{
                        post.publishedAt | date: "MMM d, y"
                      }}</span>
                    }
                  </span>
                  <span class="tabular-nums">
                    {{ post.likesCount }} likes
                  </span>
                </div>
              </div>
            </article>
          }
        </section>

        <!-- Pagination -->
        @if (meta().totalPages > 1) {
          <nav
            aria-label="Pagination"
            class="mt-12 flex items-center justify-between border-t border-[#E5E0D8] pt-6"
          >
            <button
              type="button"
              [disabled]="meta().page <= 1"
              (click)="goToPage(meta().page - 1)"
              class="rounded-lg border border-[#D6D0C4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <p class="tabular-nums text-sm text-[#57534E]">
              Page {{ meta().page }} of {{ meta().totalPages }} ({{
                meta().total
              }}
              stories)
            </p>

            <button
              type="button"
              [disabled]="meta().page >= meta().totalPages"
              (click)="goToPage(meta().page + 1)"
              class="rounded-lg border border-[#D6D0C4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        }
      }
    </main>
  `,
})
export class ExploreComponent implements OnInit {
  private readonly postsService = inject(PostsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly posts = signal<TravelPost[]>([]);
  readonly meta = signal<PaginationMeta>({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1,
  });
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly brokenImages = signal<Set<string>>(new Set());

  readonly searchInput = signal("");
  readonly appliedQuery = signal("");
  readonly selectedCountry = signal("");
  readonly selectedTag = signal("");
  readonly selectedBudget = signal<BudgetTier | "">("");
  readonly currentPage = signal(1);

  readonly skeletonSlots = [1, 2, 3, 4, 5, 6];
  readonly countryOptions = [
    "Japan",
    "Argentina",
    "Portugal",
    "Morocco",
    "Switzerland",
    "Italy",
    "Peru",
  ];
  readonly budgetOptions: Array<{ value: BudgetTier | ""; label: string }> = [
    { value: "", label: "All" },
    { value: "budget", label: "Budget" },
    { value: "midrange", label: "Midrange" },
    { value: "luxury", label: "Luxury" },
  ];

  readonly hasActiveFilters = computed(() =>
    Boolean(
      this.appliedQuery() ||
        this.selectedCountry() ||
        this.selectedBudget() ||
        this.selectedTag()
    )
  );

  readonly leadPost = computed(() => {
    const list = this.posts();
    if (
      this.currentPage() === 1 &&
      !this.hasActiveFilters() &&
      list.length > 1
    ) {
      return list[0];
    }
    return null;
  });

  readonly gridPosts = computed(() => {
    const list = this.posts();
    return this.leadPost() ? list.slice(1) : list;
  });

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const tag = params.get("tag") ?? "";
      const country = params.get("country") ?? "";
      const q = params.get("q") ?? "";
      const budget = (params.get("budgetTier") as BudgetTier | null) ?? "";
      const page = Number(params.get("page") ?? "1") || 1;

      this.selectedTag.set(tag);
      this.selectedCountry.set(country);
      this.searchInput.set(q);
      this.appliedQuery.set(q);
      this.selectedBudget.set(budget);
      this.currentPage.set(page);

      this.loadPosts();
    });
  }

  loadPosts(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.postsService
      .listPosts({
        page: this.currentPage(),
        limit: 9,
        q: this.appliedQuery(),
        country: this.selectedCountry(),
        tag: this.selectedTag(),
        budgetTier: this.selectedBudget(),
      })
      .subscribe({
        next: ({ items, meta }) => {
          this.posts.set(items);
          this.meta.set(meta);
          this.loading.set(false);
        },
        error: (err) => {
          this.errorMessage.set(extractApiError(err).message);
          this.loading.set(false);
        },
      });
  }

  applySearch(): void {
    this.appliedQuery.set(this.searchInput().trim());
    this.syncQueryParams(1);
  }

  onCountryChange(country: string): void {
    this.selectedCountry.set(country);
    this.syncQueryParams(1);
  }

  onBudgetChange(budget: BudgetTier | ""): void {
    this.selectedBudget.set(budget);
    this.syncQueryParams(1);
  }

  onTagSelect(tag: string): void {
    this.selectedTag.set(tag);
    this.syncQueryParams(1);
  }

  clearFilters(): void {
    this.searchInput.set("");
    this.appliedQuery.set("");
    this.selectedCountry.set("");
    this.selectedBudget.set("");
    this.selectedTag.set("");
    this.syncQueryParams(1);
  }

  goToPage(page: number): void {
    this.syncQueryParams(page);
  }

  markImageBroken(postId: string): void {
    this.brokenImages.update((prev) => {
      const next = new Set(prev);
      next.add(postId);
      return next;
    });
  }

  formatBudget(tier: BudgetTier | ""): string {
    if (tier === "budget") return "Budget";
    if (tier === "midrange") return "Midrange";
    if (tier === "luxury") return "Luxury";
    return "All";
  }

  private syncQueryParams(page: number): void {
    this.currentPage.set(page);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: this.appliedQuery() || null,
        country: this.selectedCountry() || null,
        budgetTier: this.selectedBudget() || null,
        tag: this.selectedTag() || null,
        page: page > 1 ? page : null,
      },
    });
  }
}
