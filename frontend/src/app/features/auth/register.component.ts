import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AuthService, extractApiError } from "../../core/services/auth.service";

@Component({
  selector: "app-register",
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto flex min-h-[85vh] max-w-md items-center px-6 py-12">
      <section class="w-full rounded-2xl border border-[#E5E0D8] bg-white p-8">
        <a
          routerLink="/"
          class="font-serif text-xl font-semibold text-[#1C1917]"
        >
          TravelHub
        </a>
        <h1 class="mt-4 font-serif text-2xl font-semibold text-[#1C1917]">
          Create your account
        </h1>
        <p class="mt-1.5 text-sm text-[#57534E]">
          Join as a Reader to bookmark routes, or as an Author to publish
          stories.
        </p>

        <form
          [formGroup]="form"
          (ngSubmit)="submit()"
          class="mt-6 space-y-4"
          novalidate
        >
          <div>
            <label
              for="reg-name"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              formControlName="name"
              autocomplete="name"
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              for="reg-email"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              formControlName="email"
              autocomplete="email"
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              for="reg-role"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Account Role
            </label>
            <select
              id="reg-role"
              formControlName="role"
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="author">Author (Publish &amp; manage stories)</option>
              <option value="reader">Reader (Bookmark, like &amp; comment)</option>
            </select>
          </div>

          <div>
            <label
              for="reg-password"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              formControlName="password"
              autocomplete="new-password"
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2.5 text-sm"
            />
            <p class="mt-1 text-xs text-[#78716C]">
              Minimum 8 characters with uppercase, lowercase, and a number.
            </p>
          </div>

          <div>
            <label
              for="reg-bio"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Short Bio (optional)
            </label>
            <textarea
              id="reg-bio"
              formControlName="bio"
              rows="2"
              placeholder="Slow-rail traveler and documentary photographer..."
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] p-3 text-sm"
            ></textarea>
          </div>

          @if (errorMessage()) {
            <p class="text-sm text-[#B91C1C]" role="alert">
              {{ errorMessage() }}
            </p>
          }

          <button
            type="submit"
            [disabled]="submitting()"
            class="w-full rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
          >
            {{ submitting() ? "Creating account..." : "Create Account" }}
          </button>
        </form>

        <p class="mt-6 text-center text-sm text-[#57534E]">
          Already registered?
          <a
            routerLink="/auth/login"
            class="font-medium text-[#1E3A8A] hover:underline"
          >
            Sign in
          </a>
        </p>
      </section>
    </main>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    email: ["", [Validators.required, Validators.email]],
    role: ["author" as "reader" | "author", [Validators.required]],
    password: [
      "",
      [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/),
      ],
    ],
    bio: [""],
  });

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.errorMessage.set(
        "Check your name, email, and password requirements (8+ chars, upper, lower, number)."
      );
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth.register(this.form.getRawValue()).subscribe({
      next: (user) => {
        this.submitting.set(false);
        void this.router.navigate([user.role === "author" ? "/studio" : "/"]);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(extractApiError(err).message);
      },
    });
  }
}
