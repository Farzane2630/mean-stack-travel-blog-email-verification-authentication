import { DatePipe } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import type {
  BudgetTier,
  CreatePostPayload,
  PostStatus,
  TravelPost,
} from "../../core/models/api.models";
import { AuthService, extractApiError } from "../../core/services/auth.service";
import { MarkdownService } from "../../core/services/markdown.service";
import { PostsService } from "../../core/services/posts.service";
import { ImageDropzoneComponent } from "../../shared/components/image-dropzone/image-dropzone.component";
import { MarkdownViewComponent } from "../../shared/components/markdown-view/markdown-view.component";

@Component({
  selector: "app-studio",
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    MarkdownViewComponent,
    ImageDropzoneComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-[1280px] px-6 py-10">
      <header
        class="flex flex-col justify-between gap-4 border-b border-[#E5E0D8] pb-8 sm:flex-row sm:items-end"
      >
        <div>
          <p class="text-xs font-medium uppercase tracking-[0.14em] text-[#57534E]">
            Author Studio
          </p>
          <h1 class="mt-2 font-serif text-3xl font-semibold text-[#1C1917]">
            {{ editingPostId() ? "Edit Travel Story" : "Compose & Manage Stories" }}
          </h1>
        </div>

        @if (auth.isAuthor()) {
          <button
            type="button"
            (click)="resetEditor()"
            class="self-start rounded-lg border border-[#D6D0C4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:border-[#1C1917]"
          >
            New Story Draft
          </button>
        }
      </header>

      @if (!auth.isAuthor()) {
        <section
          class="mt-8 rounded-xl border border-[#E5E0D8] bg-white p-8"
        >
          <h2 class="font-serif text-2xl font-semibold text-[#1C1917]">
            Author role required to publish stories
          </h2>
          <p class="mt-2 max-w-2xl text-sm leading-relaxed text-[#57534E]">
            You are currently signed in as a Reader. Readers can bookmark
            itineraries, like dispatches, and post notes. To publish your own
            travel stories, create an Author account.
          </p>
          <div class="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              (click)="switchToRegisterAuthor()"
              class="rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#172554]"
            >
              Register an Author Account
            </button>
            <a
              routerLink="/"
              class="rounded-lg border border-[#D6D0C4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917]"
            >
              Browse Explore
            </a>
          </div>
        </section>
      } @else {
        <div class="mt-8 grid gap-10 lg:grid-cols-12">
          <!-- Left: Story Composer -->
          <section
            aria-label="Story composer"
            class="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-8 lg:col-span-7"
          >
            <form
              [formGroup]="form"
              (ngSubmit)="saveStory()"
              class="space-y-6"
              novalidate
            >
              <div>
                <label
                  for="story-title"
                  class="block text-sm font-medium text-[#1C1917]"
                >
                  Title
                </label>
                <input
                  id="story-title"
                  type="text"
                  formControlName="title"
                  placeholder="Before the Lanterns Fade: Five Quiet Dawns in Kyoto"
                  class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] bg-white px-3.5 py-2.5 text-sm text-[#1C1917]"
                />
                <p class="mt-1.5 font-mono text-xs text-[#57534E]">
                  Slug preview: /stories/{{ slugPreview() }}
                </p>
                @if (fieldError("title")) {
                  <p class="mt-1 text-xs text-[#B91C1C]">{{ fieldError("title") }}</p>
                }
              </div>

              <div>
                <div class="flex items-center justify-between">
                  <label
                    for="story-summary"
                    class="block text-sm font-medium text-[#1C1917]"
                  >
                    Summary Deck
                  </label>
                  <span class="tabular-nums text-xs text-[#78716C]">
                    {{ form.controls.summary.value.length }} / 400
                  </span>
                </div>
                <textarea
                  id="story-summary"
                  formControlName="summary"
                  rows="2"
                  placeholder="A concise two-sentence overview of the route and season..."
                  class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] bg-white p-3 text-sm text-[#1C1917]"
                ></textarea>
                @if (fieldError("summary")) {
                  <p class="mt-1 text-xs text-[#B91C1C]">{{ fieldError("summary") }}</p>
                }
              </div>

              <!-- Location Metadata -->
              <div class="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    for="story-country"
                    class="block text-sm font-medium text-[#1C1917]"
                  >
                    Country
                  </label>
                  <input
                    id="story-country"
                    type="text"
                    formControlName="country"
                    placeholder="Japan"
                    class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3 py-2 text-sm"
                  />
                  @if (fieldError("country")) {
                    <p class="mt-1 text-xs text-[#B91C1C]">{{ fieldError("country") }}</p>
                  }
                </div>

                <div>
                  <label
                    for="story-city"
                    class="block text-sm font-medium text-[#1C1917]"
                  >
                    City
                  </label>
                  <input
                    id="story-city"
                    type="text"
                    formControlName="city"
                    placeholder="Kyoto"
                    class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3 py-2 text-sm"
                  />
                  @if (fieldError("city")) {
                    <p class="mt-1 text-xs text-[#B91C1C]">{{ fieldError("city") }}</p>
                  }
                </div>

                <div>
                  <label
                    for="story-region"
                    class="block text-sm font-medium text-[#1C1917]"
                  >
                    Region
                  </label>
                  <input
                    id="story-region"
                    type="text"
                    formControlName="region"
                    placeholder="Kansai"
                    class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3 py-2 text-sm"
                  />
                  @if (fieldError("region")) {
                    <p class="mt-1 text-xs text-[#B91C1C]">{{ fieldError("region") }}</p>
                  }
                </div>
              </div>

              <!-- Dates & Budget -->
              <div class="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    for="story-start"
                    class="block text-sm font-medium text-[#1C1917]"
                  >
                    Start Date
                  </label>
                  <input
                    id="story-start"
                    type="date"
                    formControlName="startDate"
                    class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label
                    for="story-end"
                    class="block text-sm font-medium text-[#1C1917]"
                  >
                    End Date
                  </label>
                  <input
                    id="story-end"
                    type="date"
                    formControlName="endDate"
                    class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3 py-2 text-sm"
                  />
                  @if (fieldError("endDate")) {
                    <p class="mt-1 text-xs text-[#B91C1C]">{{ fieldError("endDate") }}</p>
                  }
                </div>

                <div>
                  <label
                    for="story-budget"
                    class="block text-sm font-medium text-[#1C1917]"
                  >
                    Budget Tier
                  </label>
                  <select
                    id="story-budget"
                    formControlName="budgetTier"
                    class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] bg-white px-3 py-2 text-sm"
                  >
                    <option value="budget">Budget</option>
                    <option value="midrange">Midrange</option>
                    <option value="luxury">Luxury</option>
                  </select>
                </div>
              </div>

              <p class="tabular-nums text-xs text-[#57534E]">
                Computed trip duration: {{ estimatedDuration() }}
                {{ estimatedDuration() === 1 ? "day" : "days" }} · Estimated
                reading time: {{ estimatedReadTime() }} min read
              </p>

              <!-- Cover Image Drag & Drop + Manual URL -->
              <div class="space-y-2">
                <app-image-dropzone
                  #coverDropzone
                  variant="cover"
                  label="Cover Photograph"
                  ariaLabel="Upload story cover photograph by dragging and dropping, pasting, or clicking to browse"
                  [imageUrl]="form.controls.coverImageUrl.value"
                  [uploading]="uploadingImage()"
                  [progress]="coverUploadProgress()"
                  [externalError]="coverUploadError()"
                  (filesSelected)="onCoverFilesSelected($event)"
                  (cleared)="onCoverCleared()"
                />
                <div>
                  <label
                    for="story-cover-url"
                    class="block text-xs font-medium text-[#57534E]"
                  >
                    Or paste a cover image URL
                  </label>
                  <input
                    id="story-cover-url"
                    type="text"
                    formControlName="coverImageUrl"
                    placeholder="/images/story_kyoto_morning_1797354191699.jpg"
                    class="mt-1 w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2 text-sm text-[#1C1917]"
                  />
                </div>
                @if (fieldError("coverImageUrl")) {
                  <p class="text-xs text-[#B91C1C]">{{ fieldError("coverImageUrl") }}</p>
                }
              </div>

              <!-- Tag Chips -->
              <div>
                <label
                  for="tag-input"
                  class="block text-sm font-medium text-[#1C1917]"
                >
                  Tags
                </label>
                <div class="mt-1.5 flex gap-2">
                  <input
                    id="tag-input"
                    type="text"
                    [value]="tagDraft()"
                    (input)="onTagInput($event)"
                    (keydown.enter)="addTagFromInput($event)"
                    placeholder="Add tag (e.g. slow-rail) and press Enter"
                    class="w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2 text-sm"
                  />
                  <button
                    type="button"
                    (click)="addTagFromInput()"
                    class="shrink-0 rounded-lg border border-[#D6D0C4] bg-[#F2EFE9] px-4 py-2 text-sm font-medium text-[#1C1917]"
                  >
                    Add
                  </button>
                </div>
                @if (tags().length > 0) {
                  <div class="mt-2.5 flex flex-wrap gap-2">
                    @for (tag of tags(); track tag) {
                      <span
                        class="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D8] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#1C1917]"
                      >
                        #{{ tag }}
                        <button
                          type="button"
                          (click)="removeTag(tag)"
                          [attr.aria-label]="'Remove tag ' + tag"
                          class="text-[#78716C] hover:text-[#B91C1C]"
                        >
                          ×
                        </button>
                      </span>
                    }
                  </div>
                }
              </div>

              <!-- Markdown Content + Preview Toggle -->
              <div>
                <div class="mb-1.5 flex items-center justify-between">
                  <label
                    for="story-markdown"
                    class="text-sm font-medium text-[#1C1917]"
                  >
                    Story Body (Markdown)
                  </label>
                  <div class="flex gap-1 rounded-lg bg-[#F2EFE9] p-0.5 text-xs">
                    <button
                      type="button"
                      (click)="previewMode.set(false)"
                      class="rounded-md px-2.5 py-1 font-medium"
                      [class]="
                        !previewMode()
                          ? 'bg-white text-[#1C1917] shadow-sm'
                          : 'text-[#57534E]'
                      "
                    >
                      Write
                    </button>
                    <button
                      type="button"
                      (click)="previewMode.set(true)"
                      class="rounded-md px-2.5 py-1 font-medium"
                      [class]="
                        previewMode()
                          ? 'bg-white text-[#1C1917] shadow-sm'
                          : 'text-[#57534E]'
                      "
                    >
                      Preview
                    </button>
                  </div>
                </div>

                @if (!previewMode()) {
                  <div class="space-y-2.5">
                    <app-image-dropzone
                      #inlineDropzone
                      variant="inline"
                      ariaLabel="Upload one or more blog images to insert Markdown at cursor"
                      [multiple]="true"
                      [uploading]="uploadingInline()"
                      [progress]="inlineUploadProgress()"
                      [externalError]="inlineUploadError()"
                      (filesSelected)="onInlineImagesSelected($event)"
                    />
                    <textarea
                      #markdownTextarea
                      id="story-markdown"
                      formControlName="contentMarkdown"
                      rows="11"
                      placeholder="## Morning Dispatch&#10;&#10;Write your field notes using headings (##), bullet lists (-), quotes (>), or drag images above..."
                      class="w-full rounded-lg border border-[#D6D0C4] bg-white p-3.5 font-mono text-xs leading-relaxed text-[#1C1917]"
                    ></textarea>
                  </div>
                } @else {
                  <div
                    class="min-h-[260px] rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] p-5"
                  >
                    <app-markdown-view
                      [markdown]="form.controls.contentMarkdown.value || 'Nothing written yet.'"
                    />
                  </div>
                }

                @if (fieldError("contentMarkdown")) {
                  <p class="mt-1 text-xs text-[#B91C1C]">
                    {{ fieldError("contentMarkdown") }}
                  </p>
                }
              </div>

              <!-- Status Toggle & Submit -->
              <div
                class="flex flex-col justify-between gap-4 border-t border-[#E5E0D8] pt-5 sm:flex-row sm:items-center"
              >
                <div class="flex items-center gap-3">
                  <label
                    for="story-status"
                    class="text-sm font-medium text-[#1C1917]"
                  >
                    Workflow Status
                  </label>
                  <select
                    id="story-status"
                    formControlName="status"
                    class="rounded-lg border border-[#D6D0C4] bg-white px-3 py-2 text-sm"
                  >
                    <option value="draft">Draft (private)</option>
                    <option value="published">Published (public)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <button
                  type="submit"
                  [disabled]="saving()"
                  class="rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
                >
                  {{
                    saving()
                      ? "Saving..."
                      : editingPostId()
                        ? "Update Story"
                        : "Save Story"
                  }}
                </button>
              </div>

              @if (submitFeedback()) {
                <p
                  role="status"
                  class="text-sm"
                  [class]="
                    submitError() ? 'text-[#B91C1C]' : 'text-[#14532D]'
                  "
                >
                  {{ submitFeedback() }}
                </p>
              }
            </form>
          </section>

          <!-- Right: Author's Stories & Drafts -->
          <section aria-label="Your stories" class="space-y-4 lg:col-span-5">
            <div class="flex items-center justify-between">
              <h2 class="font-serif text-xl font-semibold text-[#1C1917]">
                Your Stories
              </h2>
              <div class="flex gap-1 rounded-lg bg-[#F2EFE9] p-1 text-xs">
                @for (tab of statusTabs; track tab.value) {
                  <button
                    type="button"
                    (click)="setStatusFilter(tab.value)"
                    class="rounded-md px-2.5 py-1.5 font-medium"
                    [class]="
                      statusFilter() === tab.value
                        ? 'bg-white text-[#1C1917] shadow-sm'
                        : 'text-[#57534E]'
                    "
                  >
                    {{ tab.label }}
                  </button>
                }
              </div>
            </div>

            @if (loadingList()) {
              <p class="text-sm text-[#57534E]">Loading your stories...</p>
            } @else if (myPosts().length === 0) {
              <div
                class="rounded-xl border border-[#E5E0D8] bg-white p-6 text-sm text-[#57534E]"
              >
                No stories in this status yet. Use the composer to save a draft
                or publish your first dispatch.
              </div>
            } @else {
              <div class="space-y-3">
                @for (item of myPosts(); track item.id) {
                  <article
                    class="rounded-xl border border-[#E5E0D8] bg-white p-5"
                  >
                    <div class="flex items-center justify-between gap-2 text-xs">
                      <span class="font-medium capitalize text-[#1C1917]">
                        Status: {{ item.status }}
                      </span>
                      <span class="tabular-nums text-[#78716C]">
                        {{ item.updatedAt | date: "MMM d, y" }}
                      </span>
                    </div>

                    <h3 class="mt-2 font-serif text-lg font-semibold text-[#1C1917]">
                      {{ item.title }}
                    </h3>
                    <p class="mt-1 text-xs text-[#57534E]">
                      {{ item.city }}, {{ item.country }} ·
                      {{ item.readTimeMinutes }} min read
                    </p>

                    <div class="mt-4 flex flex-wrap items-center gap-3 text-xs font-medium">
                      <button
                        type="button"
                        (click)="loadIntoEditor(item)"
                        class="text-[#1E3A8A] hover:underline"
                      >
                        Edit
                      </button>
                      <a
                        [routerLink]="['/stories', item.slug]"
                        class="text-[#1C1917] hover:underline"
                      >
                        Preview
                      </a>
                      @if (item.status !== "published") {
                        <button
                          type="button"
                          (click)="quickPublish(item)"
                          class="text-[#14532D] hover:underline"
                        >
                          Publish
                        </button>
                      }
                      @if (confirmDeleteId() === item.id) {
                        <button
                          type="button"
                          (click)="confirmDelete(item.id)"
                          class="text-[#B91C1C] underline"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          (click)="confirmDeleteId.set(null)"
                          class="text-[#57534E]"
                        >
                          Cancel
                        </button>
                      } @else {
                        <button
                          type="button"
                          (click)="confirmDeleteId.set(item.id)"
                          class="text-[#B91C1C] hover:underline"
                        >
                          Delete
                        </button>
                      }
                    </div>
                  </article>
                }
              </div>
            }
          </section>
        </div>
      }
    </main>
  `,
})
export class StudioComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly postsService = inject(PostsService);
  private readonly markdownService = inject(MarkdownService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly coverDropzone =
    viewChild<ImageDropzoneComponent>("coverDropzone");
  private readonly inlineDropzone =
    viewChild<ImageDropzoneComponent>("inlineDropzone");
  private readonly markdownTextarea =
    viewChild<ElementRef<HTMLTextAreaElement>>("markdownTextarea");

  readonly myPosts = signal<TravelPost[]>([]);
  readonly loadingList = signal(false);
  readonly editingPostId = signal<string | null>(null);
  readonly statusFilter = signal<PostStatus | "all">("all");
  readonly tags = signal<string[]>(["slow-travel"]);
  readonly tagDraft = signal("");
  readonly previewMode = signal(false);
  readonly uploadingImage = signal(false);
  readonly coverUploadProgress = signal(0);
  readonly coverUploadError = signal<string | null>(null);
  readonly uploadingInline = signal(false);
  readonly inlineUploadProgress = signal(0);
  readonly inlineUploadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly submitFeedback = signal<string | null>(null);
  readonly submitError = signal(false);
  readonly serverFieldErrors = signal<Record<string, string[]>>({});
  readonly confirmDeleteId = signal<string | null>(null);

  readonly statusTabs: Array<{ value: PostStatus | "all"; label: string }> = [
    { value: "all", label: "All" },
    { value: "published", label: "Published" },
    { value: "draft", label: "Drafts" },
    { value: "archived", label: "Archived" },
  ];

  readonly form = this.fb.nonNullable.group({
    title: ["", [Validators.required, Validators.minLength(3), Validators.maxLength(140)]],
    summary: ["", [Validators.required, Validators.minLength(10), Validators.maxLength(400)]],
    country: ["", [Validators.required, Validators.minLength(2)]],
    city: ["", [Validators.required, Validators.minLength(2)]],
    region: ["", [Validators.required, Validators.minLength(2)]],
    startDate: ["2026-05-01", [Validators.required]],
    endDate: ["2026-05-05", [Validators.required]],
    budgetTier: ["midrange" as BudgetTier, [Validators.required]],
    coverImageUrl: ["/images/story_kyoto_morning_1797354191699.jpg"],
    contentMarkdown: ["", [Validators.required, Validators.minLength(20)]],
    status: ["draft" as PostStatus, [Validators.required]],
  });

  readonly slugPreview = signal("travel-story");
  readonly estimatedReadTime = signal(1);
  readonly estimatedDuration = signal(5);

  ngOnInit(): void {
    this.form.controls.title.valueChanges.subscribe((title) => {
      this.slugPreview.set(this.markdownService.slugPreview(title));
    });
    this.form.controls.contentMarkdown.valueChanges.subscribe((md) => {
      this.estimatedReadTime.set(this.markdownService.estimateReadTime(md));
    });
    this.form.controls.startDate.valueChanges.subscribe(() => this.recomputeDuration());
    this.form.controls.endDate.valueChanges.subscribe(() => this.recomputeDuration());

    if (this.auth.isAuthor()) {
      this.loadAuthorPosts();
    }

    const editSlug = this.route.snapshot.queryParamMap.get("edit");
    if (editSlug && this.auth.isAuthor()) {
      this.postsService.getPostBySlug(editSlug).subscribe({
        next: (post) => this.loadIntoEditor(post),
      });
    }
  }

  private recomputeDuration(): void {
    const start = new Date(this.form.controls.startDate.value);
    const end = new Date(this.form.controls.endDate.value);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
      const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
      this.estimatedDuration.set(Math.max(1, days));
    }
  }

  loadAuthorPosts(): void {
    const userId = this.auth.user()?.id;
    if (!userId) return;
    this.loadingList.set(true);

    this.postsService
      .listPosts({
        authorId: userId,
        status: this.statusFilter(),
        limit: 50,
      })
      .subscribe({
        next: ({ items }) => {
          this.myPosts.set(items);
          this.loadingList.set(false);
        },
        error: () => this.loadingList.set(false),
      });
  }

  setStatusFilter(status: PostStatus | "all"): void {
    this.statusFilter.set(status);
    this.loadAuthorPosts();
  }

  onTagInput(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    this.tagDraft.set(input?.value ?? "");
  }

  addTagFromInput(event?: Event): void {
    if (event) event.preventDefault();
    const clean = this.tagDraft()
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-");
    if (!clean) return;
    if (!this.tags().includes(clean) && this.tags().length < 10) {
      this.tags.update((prev) => [...prev, clean]);
    }
    this.tagDraft.set("");
  }

  removeTag(tag: string): void {
    this.tags.update((prev) => prev.filter((t) => t !== tag));
  }

  onCoverFilesSelected(files: File[]): void {
    const file = files[0];
    if (!file) return;

    this.uploadingImage.set(true);
    this.coverUploadProgress.set(0);
    this.coverUploadError.set(null);

    this.postsService.uploadBlogImageWithProgress(file).subscribe({
      next: (event) => {
        if (event.type === "progress") {
          this.coverUploadProgress.set(event.percent);
          return;
        }
        this.form.controls.coverImageUrl.setValue(event.url);
        this.coverUploadProgress.set(100);
        this.uploadingImage.set(false);
        this.coverDropzone()?.clearLocalPreview();
      },
      error: (err) => {
        this.uploadingImage.set(false);
        this.coverUploadProgress.set(0);
        this.coverUploadError.set(extractApiError(err).message);
        this.coverDropzone()?.rollbackOnError();
      },
    });
  }

  onCoverCleared(): void {
    this.form.controls.coverImageUrl.setValue("");
    this.coverUploadError.set(null);
  }

  async onInlineImagesSelected(files: File[]): Promise<void> {
    if (files.length === 0) return;

    this.uploadingInline.set(true);
    this.inlineUploadProgress.set(0);
    this.inlineUploadError.set(null);

    const snippets: string[] = [];
    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const finalUrl = await this.uploadSingleInlineWithProgress(
          file,
          i,
          files.length
        );

        const caption = this.deriveCaptionFromFilename(file.name);
        snippets.push(`![${caption}](${finalUrl})`);
      }

      if (snippets.length > 0) {
        this.insertMarkdownAtCursor(snippets.join("\n\n"));
      }
      this.inlineUploadProgress.set(100);
      this.inlineDropzone()?.clearLocalPreview();
    } catch (err) {
      this.inlineUploadError.set(extractApiError(err).message);
    } finally {
      this.uploadingInline.set(false);
      this.inlineUploadProgress.set(0);
    }
  }

  private uploadSingleInlineWithProgress(
    file: File,
    index: number,
    total: number
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let resolvedUrl = "";
      this.postsService.uploadBlogImageWithProgress(file).subscribe({
        next: (event) => {
          if (event.type === "progress") {
            const overall = Math.round(
              ((index + event.percent / 100) / total) * 100
            );
            this.inlineUploadProgress.set(overall);
          } else {
            resolvedUrl = event.url;
          }
        },
        error: (err) => reject(err),
        complete: () => {
          if (resolvedUrl) {
            resolve(resolvedUrl);
          } else {
            reject(new Error("Upload completed without an image URL."));
          }
        },
      });
    });
  }

  private deriveCaptionFromFilename(filename: string): string {
    const withoutExt = filename.replace(/\.[^/.]+$/, "");
    const cleaned = withoutExt
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) return "Story photograph";
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  private insertMarkdownAtCursor(snippet: string): void {
    const control = this.form.controls.contentMarkdown;
    const current = control.value;
    const el = this.markdownTextarea()?.nativeElement;

    if (el && typeof el.selectionStart === "number") {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const before = current.slice(0, start);
      const after = current.slice(end);
      const prefix = before && !before.endsWith("\n\n") ? "\n\n" : "";
      const suffix = after && !after.startsWith("\n\n") ? "\n\n" : "";
      const next = `${before}${prefix}${snippet}${suffix}${after}`;
      control.setValue(next);
      control.markAsDirty();
      queueMicrotask(() => {
        const nextPos = (before + prefix + snippet).length;
        el.focus();
        el.setSelectionRange(nextPos, nextPos);
      });
    } else {
      const separator = current.trim() ? "\n\n" : "";
      control.setValue(`${current}${separator}${snippet}`);
      control.markAsDirty();
    }
  }

  loadIntoEditor(post: TravelPost): void {
    this.editingPostId.set(post.id);
    this.tags.set(post.tags);
    this.form.patchValue({
      title: post.title,
      summary: post.summary,
      country: post.country,
      city: post.city,
      region: post.region,
      startDate: post.startDate.slice(0, 10),
      endDate: post.endDate.slice(0, 10),
      budgetTier: post.budgetTier,
      coverImageUrl: post.coverImageUrl,
      contentMarkdown: post.contentMarkdown,
      status: post.status,
    });
    this.slugPreview.set(post.slug);
    this.estimatedReadTime.set(post.readTimeMinutes);
    this.recomputeDuration();
    this.submitFeedback.set(null);
    this.serverFieldErrors.set({});
  }

  resetEditor(): void {
    this.editingPostId.set(null);
    this.tags.set(["slow-travel"]);
    this.form.reset({
      title: "",
      summary: "",
      country: "",
      city: "",
      region: "",
      startDate: "2026-05-01",
      endDate: "2026-05-05",
      budgetTier: "midrange",
      coverImageUrl: "/images/story_kyoto_morning_1797354191699.jpg",
      contentMarkdown: "",
      status: "draft",
    });
    this.slugPreview.set("travel-story");
    this.submitFeedback.set(null);
    this.serverFieldErrors.set({});
  }

  saveStory(): void {
    this.form.markAllAsTouched();
    this.serverFieldErrors.set({});
    this.submitFeedback.set(null);

    if (this.form.invalid) {
      this.submitError.set(true);
      this.submitFeedback.set("Please complete all required story fields.");
      return;
    }

    const raw = this.form.getRawValue();
    const payload: CreatePostPayload = {
      ...raw,
      tags: this.tags(),
    };

    this.saving.set(true);
    const editId = this.editingPostId();
    const request$ = editId
      ? this.postsService.updatePost(editId, payload)
      : this.postsService.createPost(payload);

    request$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.submitError.set(false);
        this.editingPostId.set(saved.id);
        this.slugPreview.set(saved.slug);
        this.submitFeedback.set(
          saved.status === "published"
            ? "Story published and live on Explore."
            : "Draft saved to your studio."
        );
        this.loadAuthorPosts();
      },
      error: (err) => {
        this.saving.set(false);
        this.submitError.set(true);
        const parsed = extractApiError(err);
        this.submitFeedback.set(parsed.message);
        if (parsed.details) {
          this.serverFieldErrors.set(parsed.details);
        }
      },
    });
  }

  quickPublish(post: TravelPost): void {
    this.postsService.updatePost(post.id, { status: "published" }).subscribe({
      next: () => this.loadAuthorPosts(),
    });
  }

  confirmDelete(postId: string): void {
    this.postsService.deletePost(postId).subscribe({
      next: () => {
        this.confirmDeleteId.set(null);
        if (this.editingPostId() === postId) {
          this.resetEditor();
        }
        this.loadAuthorPosts();
      },
    });
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const serverErr = this.serverFieldErrors()[name]?.[0];
    if (serverErr) return serverErr;

    const ctrl = this.form.controls[name];
    if (ctrl.touched && ctrl.invalid) {
      if (ctrl.errors?.["required"]) return "This field is required.";
      if (ctrl.errors?.["minlength"]) return "Value is too short.";
      if (ctrl.errors?.["maxlength"]) return "Value exceeds maximum length.";
    }
    return null;
  }

  switchToRegisterAuthor(): void {
    this.auth.logout().subscribe(() => {
      void this.router.navigate(["/auth/register"]);
    });
  }
}
