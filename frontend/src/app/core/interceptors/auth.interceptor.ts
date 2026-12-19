import {
  HttpErrorResponse,
  type HttpInterceptorFn,
} from "@angular/common/http";
import { inject } from "@angular/core";
import { catchError, switchMap, throwError } from "rxjs";
import { isApiRequest } from "../config/api-config";
import { AuthService } from "../services/auth.service";

const RETRY_HEADER = "X-Auth-Retry";
const AUTH_SKIP_REFRESH_PATHS = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/refresh",
  "/api/auth/logout",
];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.accessToken();

  let requestToSend = req;
  if (isApiRequest(req.url)) {
    const headers: Record<string, string> = {};
    if (token && !req.headers.has("Authorization")) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    requestToSend = req.clone({
      withCredentials: true,
      setHeaders: headers,
    });
  }

  return next(requestToSend).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }

      const isAlreadyRetried = requestToSend.headers.has(RETRY_HEADER);
      const isSkipPath = AUTH_SKIP_REFRESH_PATHS.some((path) =>
        requestToSend.url.includes(path)
      );

      if (isAlreadyRetried || isSkipPath) {
        return throwError(() => error);
      }

      return authService.refreshAccessToken().pipe(
        switchMap((newToken) => {
          if (!newToken) {
            return throwError(() => error);
          }
          const retried = requestToSend.clone({
            setHeaders: {
              Authorization: `Bearer ${newToken}`,
              [RETRY_HEADER]: "1",
            },
          });
          return next(retried);
        }),
        catchError((refreshErr) => {
          authService.clearSession();
          return throwError(() => refreshErr);
        })
      );
    })
  );
};
