import {
  HttpClient,
  HttpErrorResponse,
  HttpEvent,
  HttpEventType,
  HttpProgressEvent,
  HttpResponse,
} from "@angular/common/http";
import { Injectable, computed, inject, signal } from "@angular/core";
import {
  Observable,
  catchError,
  filter,
  finalize,
  firstValueFrom,
  map,
  of,
  shareReplay,
  tap,
  throwError,
} from "rxjs";
import { API_AUTH_URL, resolveImageUrl } from "../config/api-config";
import type {
  ApiErrorBody,
  ApiSuccess,
  AuthSessionData,
  User,
} from "../models/api.models";

export function extractApiError(error: unknown): {
  message: string;
  details?: Record<string, string[]>;
} {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as ApiErrorBody | undefined;
    if (body?.error?.message) {
      return { message: body.error.message, details: body.error.details };
    }
    if (error.status === 0) {
      return { message: "Unable to reach the server. Please try again." };
    }
    return { message: error.message || "Request failed." };
  }
  if (error instanceof Error) {
    return { message: error.message };
  }
  return { message: "An unexpected error occurred." };
}

@Injectable({
  providedIn: "root",
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly authBaseUrl = API_AUTH_URL;

  // Access token is kept strictly in memory (never localStorage/sessionStorage)
  private readonly accessTokenSignal = signal<string | null>(null);
  private readonly userSignal = signal<User | null>(null);
  private readonly initializedSignal = signal<boolean>(false);

  private refreshInFlight$: Observable<string | null> | null = null;

  readonly user = this.userSignal.asReadonly();
  readonly accessToken = this.accessTokenSignal.asReadonly();
  readonly initialized = this.initializedSignal.asReadonly();
  readonly isAuthenticated = computed(
    () => Boolean(this.userSignal() && this.accessTokenSignal())
  );
  readonly isAuthor = computed(() => {
    const role = this.userSignal()?.role;
    return role === "author" || role === "admin";
  });

  async initializeSession(): Promise<void> {
    if (this.initializedSignal()) return;
    try {
      await firstValueFrom(
        this.refreshAccessToken().pipe(catchError(() => of(null)))
      );
    } finally {
      this.initializedSignal.set(true);
    }
  }

  register(payload: {
    name: string;
    email: string;
    password: string;
    role: "reader" | "author";
    bio?: string;
  }): Observable<User> {
    return this.http
      .post<ApiSuccess<AuthSessionData>>(
        `${this.authBaseUrl}/register`,
        payload,
        { withCredentials: true }
      )
      .pipe(
        tap((res) => this.applySession(res.data)),
        map((res) => res.data.user)
      );
  }

  login(payload: { email: string; password: string }): Observable<User> {
    return this.http
      .post<ApiSuccess<AuthSessionData>>(`${this.authBaseUrl}/login`, payload, {
        withCredentials: true,
      })
      .pipe(
        tap((res) => this.applySession(res.data)),
        map((res) => res.data.user)
      );
  }

  refreshAccessToken(): Observable<string | null> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    this.refreshInFlight$ = this.http
      .post<ApiSuccess<AuthSessionData>>(
        `${this.authBaseUrl}/refresh`,
        {},
        {
          withCredentials: true,
          headers: { "X-Requested-With": "XMLHttpRequest" },
        }
      )
      .pipe(
        tap((res) => this.applySession(res.data)),
        map((res) => res.data.accessToken),
        catchError((err) => {
          this.clearSession();
          return throwError(() => err);
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }

  logout(): Observable<void> {
    return this.http
      .post<ApiSuccess<{ loggedOut: boolean }>>(
        `${this.authBaseUrl}/logout`,
        {},
        {
          withCredentials: true,
          headers: { "X-Requested-With": "XMLHttpRequest" },
        }
      )
      .pipe(
        map(() => undefined),
        catchError(() => of(undefined)),
        finalize(() => this.clearSession())
      );
  }

  fetchMe(): Observable<User> {
    return this.http
      .get<ApiSuccess<{ user: User }>>(`${this.authBaseUrl}/me`)
      .pipe(
        tap((res) => this.userSignal.set(res.data.user)),
        map((res) => res.data.user)
      );
  }

  updateProfile(payload: {
    name?: string;
    bio?: string;
    avatarUrl?: string;
  }): Observable<User> {
    return this.http
      .patch<ApiSuccess<{ user: User }>>(`${this.authBaseUrl}/me`, payload)
      .pipe(
        tap((res) => this.userSignal.set(res.data.user)),
        map((res) => res.data.user)
      );
  }

  uploadAvatar(
    file: File
  ): Observable<
    { type: "progress"; percent: number } | { type: "complete"; url: string }
  > {
    const formData = new FormData();
    formData.append("image", file, file.name);
    return this.http
      .post<ApiSuccess<{ url: string }>>(
        `${this.authBaseUrl}/upload-avatar`,
        formData,
        {
          reportProgress: true,
          observe: "events",
        }
      )
      .pipe(
        filter(
          (
            event: HttpEvent<ApiSuccess<{ url: string }>>
          ): event is HttpProgressEvent | HttpResponse<ApiSuccess<{ url: string }>> =>
            event.type === HttpEventType.UploadProgress ||
            event.type === HttpEventType.Response
        ),
        map((event) => {
          if (event.type === HttpEventType.Response) {
            const rawUrl = event.body?.data.url ?? "";
            return { type: "complete" as const, url: resolveImageUrl(rawUrl) };
          }
          const total = event.total ?? file.size;
          const percent = total > 0 ? Math.round((event.loaded / total) * 100) : 0;
          return { type: "progress" as const, percent: Math.min(99, percent) };
        })
      );
  }

  clearSession(): void {
    this.accessTokenSignal.set(null);
    this.userSignal.set(null);
  }

  private applySession(session: AuthSessionData): void {
    this.accessTokenSignal.set(session.accessToken);
    this.userSignal.set(session.user);
  }
}
