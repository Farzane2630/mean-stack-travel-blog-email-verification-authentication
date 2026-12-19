import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";

export type DropzoneVariant = "avatar" | "cover" | "inline";

const DEFAULT_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

@Component({
  selector: "app-image-dropzone",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-2">
      @if (label()) {
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-medium text-[#1C1917]">{{ label() }}</span>
          <span class="tabular-nums text-xs text-[#78716C]">
            JPEG, PNG, WebP, AVIF · Max {{ maxSizeMb() }} MB
          </span>
        </div>
      }

      <input
        #fileInput
        type="file"
        [attr.accept]="acceptAttr()"
        [attr.multiple]="multiple() ? '' : null"
        (change)="onFileSelected($event)"
        class="sr-only"
      />

      <!-- Avatar Variant -->
      @if (variant() === "avatar") {
        <div
          class="flex flex-col items-start gap-5 rounded-xl border-2 border-dashed p-5 transition-colors sm:flex-row sm:items-center"
          [class]="dropzoneBorderClass()"
          role="button"
          tabindex="0"
          [attr.aria-label]="ariaLabel()"
          [attr.aria-busy]="uploading()"
          (click)="openPicker()"
          (keydown.enter)="openPicker()"
          (keydown.space)="onKeySpace($event)"
          (dragenter)="onDragEnter($event)"
          (dragover)="onDragOver($event)"
          (dragleave)="onDragLeave($event)"
          (drop)="onDrop($event)"
          (paste)="onPaste($event)"
        >
          <div
            class="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-[#E5E0D8] bg-[#F2EFE9]"
          >
            @if (displayUrl()) {
              <img
                [src]="displayUrl()"
                alt="Profile avatar preview"
                (error)="onPreviewImageError()"
                referrerPolicy="no-referrer"
                class="h-full w-full object-cover"
              />
            } @else {
              <div
                class="flex h-full w-full items-center justify-center font-serif text-2xl font-semibold text-[#57534E]"
              >
                {{ fallbackInitial() }}
              </div>
            }

            @if (uploading()) {
              <div
                class="absolute inset-0 flex items-center justify-center bg-[#1C1917]/60 text-xs font-medium text-white tabular-nums"
              >
                {{ progress() }}%
              </div>
            }
          </div>

          <div class="min-w-0 flex-1 space-y-1.5">
            <p class="text-sm font-medium text-[#1C1917]">
              @if (dragging()) {
                Drop your photo to upload
              } @else if (uploading()) {
                Uploading profile photo…
              } @else {
                Drag and drop a photo here, or click to browse
              }
            </p>
            <p class="text-xs text-[#57534E]">
              You can also paste an image from your clipboard while focused.
            </p>

            @if (uploading()) {
              <div
                class="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[#E5E0D8]"
                role="progressbar"
                [attr.aria-valuenow]="progress()"
                aria-valuemin="0"
                aria-valuemax="100"
              >
                <div
                  class="h-full bg-[#1E3A8A] transition-[width] duration-150"
                  [style.width.%]="progress()"
                ></div>
              </div>
            } @else {
              <div class="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  (click)="triggerBrowseClick($event)"
                  class="rounded-lg border border-[#D6D0C4] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#1C1917]"
                >
                  {{ displayUrl() ? "Replace Photo" : "Choose Photo" }}
                </button>
                @if (displayUrl()) {
                  <button
                    type="button"
                    (click)="onRemove($event)"
                    class="text-xs font-medium text-[#B91C1C] hover:underline"
                  >
                    Remove
                  </button>
                }
              </div>
            }
          </div>
        </div>
      } @else if (variant() === "cover") {
        <!-- Cover Image Variant (16:9 editorial preview) -->
        <div
          class="group relative overflow-hidden rounded-xl border-2 border-dashed transition-colors"
          [class]="dropzoneBorderClass()"
          role="button"
          tabindex="0"
          [attr.aria-label]="ariaLabel()"
          [attr.aria-busy]="uploading()"
          (click)="openPicker()"
          (keydown.enter)="openPicker()"
          (keydown.space)="onKeySpace($event)"
          (dragenter)="onDragEnter($event)"
          (dragover)="onDragOver($event)"
          (dragleave)="onDragLeave($event)"
          (drop)="onDrop($event)"
          (paste)="onPaste($event)"
        >
          @if (displayUrl()) {
            <div class="relative aspect-[16/9] w-full bg-[#EAE5DC]">
              <img
                [src]="displayUrl()"
                alt="Story cover preview"
                (error)="onPreviewImageError()"
                referrerPolicy="no-referrer"
                class="h-full w-full object-cover"
              />

              <div
                class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#1C1917]/55 px-4 text-center text-white transition-opacity"
                [class]="
                  dragging() || uploading()
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                "
              >
                @if (uploading()) {
                  <p class="text-sm font-medium tabular-nums">
                    Uploading cover… {{ progress() }}%
                  </p>
                  <div
                    class="h-1.5 w-48 overflow-hidden rounded-full bg-white/30"
                    role="progressbar"
                    [attr.aria-valuenow]="progress()"
                    aria-valuemin="0"
                    aria-valuemax="100"
                  >
                    <div
                      class="h-full bg-white transition-[width] duration-150"
                      [style.width.%]="progress()"
                    ></div>
                  </div>
                } @else if (dragging()) {
                  <p class="text-sm font-medium">Drop to replace cover photo</p>
                } @else {
                  <p class="text-sm font-medium">
                    Drop a new photo here or click to replace
                  </p>
                  <div class="flex items-center gap-3">
                    <button
                      type="button"
                      (click)="triggerBrowseClick($event)"
                      class="rounded-lg bg-white px-3.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#FAF8F5]"
                    >
                      Replace Image
                    </button>
                    <button
                      type="button"
                      (click)="onRemove($event)"
                      class="rounded-lg border border-white/60 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/15"
                    >
                      Remove
                    </button>
                  </div>
                }
              </div>
            </div>
          } @else {
            <div
              class="flex flex-col items-center justify-center gap-2.5 px-6 py-10 text-center"
            >
              <svg
                class="h-8 w-8 text-[#57534E]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M12 16V4m0 0L8 8m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                />
              </svg>
              <p class="text-sm font-medium text-[#1C1917]">
                @if (dragging()) {
                  Drop your cover image to upload
                } @else {
                  Drag and drop a cover photograph, or click to browse
                }
              </p>
              <p class="text-xs text-[#57534E]">
                Recommended 16:9 landscape · Paste supported when focused
              </p>
            </div>
          }
        </div>
      } @else {
        <!-- Inline Blog Images Variant (compact, multi-file) -->
        <div
          class="flex flex-col items-center justify-between gap-3 rounded-lg border-2 border-dashed px-4 py-3.5 transition-colors sm:flex-row"
          [class]="dropzoneBorderClass()"
          role="button"
          tabindex="0"
          [attr.aria-label]="ariaLabel()"
          [attr.aria-busy]="uploading()"
          (click)="openPicker()"
          (keydown.enter)="openPicker()"
          (keydown.space)="onKeySpace($event)"
          (dragenter)="onDragEnter($event)"
          (dragover)="onDragOver($event)"
          (dragleave)="onDragLeave($event)"
          (drop)="onDrop($event)"
          (paste)="onPaste($event)"
        >
          <div class="flex items-center gap-3 text-left">
            <svg
              class="h-5 w-5 shrink-0 text-[#57534E]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              aria-hidden="true"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3 16l5-5 4 4 3-3 6 6"
              />
            </svg>
            <div>
              <p class="text-xs font-medium text-[#1C1917]">
                @if (dragging()) {
                  Drop image(s) to insert into your story
                } @else if (uploading()) {
                  Uploading blog image… {{ progress() }}%
                } @else {
                  Drag &amp; drop blog images here to insert Markdown at cursor
                }
              </p>
              <p class="text-[11px] text-[#78716C]">
                Supports multiple images at once · inserts
                <span class="font-mono">![Caption](url)</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            [disabled]="uploading()"
            (click)="triggerBrowseClick($event)"
            class="shrink-0 rounded-lg border border-[#D6D0C4] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#1C1917] disabled:opacity-50"
          >
            {{ uploading() ? progress() + "%" : "Insert Image" }}
          </button>
        </div>

        @if (uploading()) {
          <div
            class="h-1 w-full overflow-hidden rounded-full bg-[#E5E0D8]"
            role="progressbar"
            [attr.aria-valuenow]="progress()"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="h-full bg-[#1E3A8A] transition-[width] duration-150"
              [style.width.%]="progress()"
            ></div>
          </div>
        }
      }

      @if (displayError()) {
        <div
          role="alert"
          class="flex items-center justify-between gap-2 text-xs text-[#B91C1C]"
        >
          <span>{{ displayError() }}</span>
          @if (lastFailedFiles().length > 0 && !uploading()) {
            <button
              type="button"
              (click)="retryLastFiles()"
              class="shrink-0 font-medium underline underline-offset-2"
            >
              Retry
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class ImageDropzoneComponent implements OnDestroy {
  readonly variant = input<DropzoneVariant>("cover");
  readonly label = input<string>("");
  readonly ariaLabel = input<string>("Upload image via drag and drop or browse");
  readonly imageUrl = input<string>("");
  readonly fallbackInitial = input<string>("T");
  readonly multiple = input<boolean>(false);
  readonly maxBytes = input<number>(DEFAULT_MAX_BYTES);
  readonly acceptedTypes = input<string[]>(DEFAULT_ACCEPTED_TYPES);
  readonly uploading = input<boolean>(false);
  readonly progress = input<number>(0);
  readonly externalError = input<string | null>(null);

  readonly filesSelected = output<File[]>();
  readonly cleared = output<void>();

  private readonly fileInputRef =
    viewChild<ElementRef<HTMLInputElement>>("fileInput");

  readonly dragging = signal(false);
  readonly localPreviewUrl = signal<string | null>(null);
  readonly localError = signal<string | null>(null);
  readonly previewBroken = signal(false);
  readonly lastFailedFiles = signal<File[]>([]);

  private dragDepth = 0;

  readonly acceptAttr = () => this.acceptedTypes().join(",");
  readonly maxSizeMb = () => Math.round(this.maxBytes() / (1024 * 1024));

  displayUrl(): string {
    if (this.previewBroken() && !this.localPreviewUrl()) {
      return "";
    }
    return this.localPreviewUrl() || this.imageUrl();
  }

  displayError(): string | null {
    return this.localError() || this.externalError();
  }

  dropzoneBorderClass(): string {
    if (this.dragging()) {
      return "border-[#1E3A8A] bg-[#EFF6FF]";
    }
    if (this.displayError()) {
      return "border-[#B91C1C]/70 bg-[#FEF2F2]/50";
    }
    return "border-[#D6D0C4] bg-[#FAF8F5] hover:border-[#78716C]";
  }

  ngOnDestroy(): void {
    this.revokeLocalPreview();
  }

  /** Called by parent once upload finishes successfully to clear transient blob preview. */
  clearLocalPreview(): void {
    this.revokeLocalPreview();
    this.previewBroken.set(false);
    this.lastFailedFiles.set([]);
    this.localError.set(null);
  }

  /** Called by parent if upload fails so preview rolls back and retry stays available. */
  rollbackOnError(): void {
    this.revokeLocalPreview();
  }

  openPicker(): void {
    if (this.uploading()) return;
    this.fileInputRef()?.nativeElement.click();
  }

  triggerBrowseClick(event: Event): void {
    event.stopPropagation();
    this.openPicker();
  }

  onKeySpace(event: Event): void {
    event.preventDefault();
    this.openPicker();
  }

  onDragEnter(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragDepth += 1;
    if (!this.uploading()) {
      this.dragging.set(true);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = this.uploading() ? "none" : "copy";
    }
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) {
      this.dragging.set(false);
    }
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragDepth = 0;
    this.dragging.set(false);
    if (this.uploading()) return;

    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length > 0) {
      this.processFiles(files);
    }
  }

  onPaste(event: ClipboardEvent): void {
    if (this.uploading()) return;
    const items = Array.from(event.clipboardData?.items ?? []);
    const imageFiles = items
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);

    if (imageFiles.length > 0) {
      event.preventDefault();
      this.processFiles(imageFiles);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length > 0) {
      this.processFiles(files);
    }
  }

  onRemove(event: Event): void {
    event.stopPropagation();
    this.revokeLocalPreview();
    this.localError.set(null);
    this.lastFailedFiles.set([]);
    this.previewBroken.set(false);
    this.cleared.emit();
  }

  onPreviewImageError(): void {
    this.previewBroken.set(true);
  }

  retryLastFiles(): void {
    const files = this.lastFailedFiles();
    if (files.length === 0) return;
    this.processFiles(files);
  }

  private processFiles(incoming: File[]): void {
    this.localError.set(null);
    const allowed = new Set(this.acceptedTypes());
    const maxBytes = this.maxBytes();
    const candidates = this.multiple() ? incoming : [incoming[0]];

    const valid: File[] = [];
    for (const file of candidates) {
      if (!allowed.has(file.type)) {
        this.localError.set(
          `"${file.name}" is not supported. Use JPEG, PNG, WebP, or AVIF.`
        );
        return;
      }
      if (file.size === 0) {
        this.localError.set(`"${file.name}" is empty.`);
        return;
      }
      if (file.size > maxBytes) {
        this.localError.set(
          `"${file.name}" exceeds the ${this.maxSizeMb()} MB limit.`
        );
        return;
      }
      valid.push(file);
    }

    if (valid.length === 0) return;

    this.lastFailedFiles.set(valid);
    if (this.variant() !== "inline") {
      this.revokeLocalPreview();
      this.previewBroken.set(false);
      this.localPreviewUrl.set(URL.createObjectURL(valid[0]));
    }
    this.filesSelected.emit(valid);
  }

  private revokeLocalPreview(): void {
    const prev = this.localPreviewUrl();
    if (prev) {
      URL.revokeObjectURL(prev);
      this.localPreviewUrl.set(null);
    }
  }
}
