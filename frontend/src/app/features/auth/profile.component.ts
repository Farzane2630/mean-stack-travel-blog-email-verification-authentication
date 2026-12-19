import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { AuthService, extractApiError } from "../../core/services/auth.service";
import { ImageDropzoneComponent } from "../../shared/components/image-dropzone/image-dropzone.component";

@Component({
  selector: "app-profile",
  standalone: true,
  imports: [ReactiveFormsModule, ImageDropzoneComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-2xl px-6 py-10">
      <header
        class="flex items-center justify-between gap-4 border-b border-[#E5E0D8] pb-6"
      >
        <div>
          <p class="text-xs font-medium uppercase tracking-[0.14em] text-[#57534E]">
            Account Profile
          </p>
          <h1 class="mt-2 font-serif text-3xl font-semibold text-[#1C1917]">
            {{ auth.user()?.name }}
          </h1>
          <p class="mt-1 text-sm text-[#57534E]">
            {{ auth.user()?.email }} · Role:
            <span class="capitalize">{{ auth.user()?.role }}</span>
          </p>
        </div>

        <button
          type="button"
          (click)="signOut()"
          class="shrink-0 rounded-lg border border-[#D6D0C4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1C1917]"
        >
          Sign Out
        </button>
      </header>

      <section class="mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-8">
        <form [formGroup]="form" (ngSubmit)="save()" class="space-y-6" novalidate>
          <app-image-dropzone
            #avatarDropzone
            variant="avatar"
            label="Profile Photograph"
            ariaLabel="Upload profile photograph by dragging and dropping, pasting, or clicking to browse"
            [imageUrl]="form.controls.avatarUrl.value"
            [fallbackInitial]="(form.controls.name.value || auth.user()?.name || 'T').charAt(0).toUpperCase()"
            [uploading]="uploadingAvatar()"
            [progress]="uploadProgress()"
            [externalError]="uploadError()"
            (filesSelected)="onAvatarFilesSelected($event)"
            (cleared)="onAvatarCleared()"
          />

          <div>
            <label
              for="prof-avatar"
              class="block text-xs font-medium text-[#57534E]"
            >
              Or paste an image URL
            </label>
            <input
              id="prof-avatar"
              type="text"
              formControlName="avatarUrl"
              placeholder="https://... or /images/..."
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2 text-sm text-[#1C1917]"
            />
          </div>

          <div>
            <label
              for="prof-name"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              formControlName="name"
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2.5 text-sm text-[#1C1917]"
            />
          </div>

          <div>
            <label
              for="prof-bio"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Bio
            </label>
            <textarea
              id="prof-bio"
              formControlName="bio"
              rows="3"
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] p-3.5 text-sm text-[#1C1917]"
            ></textarea>
          </div>

          @if (statusMessage()) {
            <p
              role="status"
              class="text-sm"
              [class]="isError() ? 'text-[#B91C1C]' : 'text-[#14532D]'"
            >
              {{ statusMessage() }}
            </p>
          }

          <button
            type="submit"
            [disabled]="saving() || uploadingAvatar()"
            class="rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
          >
            {{ saving() ? "Saving..." : "Update Profile" }}
          </button>
        </form>
      </section>
    </main>
  `,
})
export class ProfileComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);

  private readonly avatarDropzone =
    viewChild<ImageDropzoneComponent>("avatarDropzone");

  readonly saving = signal(false);
  readonly uploadingAvatar = signal(false);
  readonly uploadProgress = signal(0);
  readonly uploadError = signal<string | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly isError = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    bio: [""],
    avatarUrl: [""],
  });

  ngOnInit(): void {
    const u = this.auth.user();
    if (u) {
      this.form.patchValue({
        name: u.name,
        bio: u.bio,
        avatarUrl: u.avatarUrl,
      });
    }
  }

  onAvatarFilesSelected(files: File[]): void {
    const file = files[0];
    if (!file) return;

    this.uploadingAvatar.set(true);
    this.uploadProgress.set(0);
    this.uploadError.set(null);
    this.statusMessage.set(null);

    this.auth.uploadAvatar(file).subscribe({
      next: (event) => {
        if (event.type === "progress") {
          this.uploadProgress.set(event.percent);
          return;
        }
        this.form.controls.avatarUrl.setValue(event.url);
        this.uploadProgress.set(100);
        this.uploadingAvatar.set(false);
        this.avatarDropzone()?.clearLocalPreview();
        this.isError.set(false);
        this.statusMessage.set("Photo uploaded. Click Update Profile to save.");
      },
      error: (err) => {
        this.uploadingAvatar.set(false);
        this.uploadProgress.set(0);
        this.uploadError.set(extractApiError(err).message);
        this.avatarDropzone()?.rollbackOnError();
      },
    });
  }

  onAvatarCleared(): void {
    this.form.controls.avatarUrl.setValue("");
    this.uploadError.set(null);
    this.statusMessage.set("Photo cleared. Click Update Profile to save.");
    this.isError.set(false);
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.statusMessage.set(null);

    this.auth.updateProfile(this.form.getRawValue()).subscribe({
      next: () => {
        this.saving.set(false);
        this.isError.set(false);
        this.statusMessage.set("Profile updated.");
      },
      error: (err) => {
        this.saving.set(false);
        this.isError.set(true);
        this.statusMessage.set(extractApiError(err).message);
      },
    });
  }

  signOut(): void {
    this.auth.logout().subscribe(() => {
      void this.router.navigate(["/"]);
    });
  }
}
