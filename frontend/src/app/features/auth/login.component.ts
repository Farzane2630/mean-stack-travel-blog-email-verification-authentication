import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { AuthService, extractApiError } from "../../core/services/auth.service";

@Component({
  selector: "app-login",
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto flex min-h-[80vh] max-w-md items-center px-6 py-12">
      <section class="w-full rounded-2xl border border-[#E5E0D8] bg-white p-8">
        <a
          routerLink="/"
          class="font-serif text-xl font-semibold text-[#1C1917]"
        >
          TravelHub
        </a>
        <h1 class="mt-4 font-serif text-2xl font-semibold text-[#1C1917]">
          Sign in to your account
        </h1>
        <p class="mt-1.5 text-sm text-[#57534E]">
          Continue reading, save routes, or manage your field drafts.
        </p>

        <form
          [formGroup]="form"
          (ngSubmit)="submit()"
          class="mt-6 space-y-4"
          novalidate
        >
          <div>
            <label
              for="login-email"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              formControlName="email"
              autocomplete="email"
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              for="login-password"
              class="block text-sm font-medium text-[#1C1917]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              formControlName="password"
              autocomplete="current-password"
              class="mt-1.5 w-full rounded-lg border border-[#D6D0C4] px-3.5 py-2.5 text-sm"
            />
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
            {{ submitting() ? "Signing in..." : "Sign In" }}
          </button>
        </form>

        <p class="mt-6 text-center text-sm text-[#57534E]">
          New to TravelHub?
          <a
            routerLink="/auth/register"
            class="font-medium text-[#1E3A8A] hover:underline"
          >
            Create an account
          </a>
        </p>
      </section>
    </main>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ["", [Validators.required, Validators.email]],
    password: ["", [Validators.required]],
  });

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.errorMessage.set("Enter a valid email and password.");
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.submitting.set(false);
        const returnUrl =
          this.route.snapshot.queryParamMap.get("returnUrl") || "/";
        void this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(extractApiError(err).message);
      },
    });
  }
}
