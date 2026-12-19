import {
  HttpClient,
  HttpEvent,
  HttpEventType,
  HttpParams,
  HttpProgressEvent,
  HttpResponse,
} from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { Observable, filter, map } from "rxjs";
import { API_URL, resolveImageUrl } from "../config/api-config";
import type {
  ApiSuccess,
  CommentItem,
  CreatePostPayload,
  PaginationMeta,
  PostQueryParams,
  TravelPost,
  UpdatePostPayload,
} from "../models/api.models";

@Injectable({
  providedIn: "root",
})
export class PostsService {
  private readonly http = inject(HttpClient);
  private readonly postsUrl = `${API_URL}/posts`;
  private readonly commentsUrl = `${API_URL}/comments`;

  listPosts(
    query: PostQueryParams = {}
  ): Observable<{ items: TravelPost[]; meta: PaginationMeta }> {
    let params = new HttpParams();
    if (query.page) params = params.set("page", String(query.page));
    if (query.limit) params = params.set("limit", String(query.limit));
    if (query.q?.trim()) params = params.set("q", query.q.trim());
    if (query.country?.trim()) params = params.set("country", query.country.trim());
    if (query.tag?.trim()) params = params.set("tag", query.tag.trim());
    if (query.budgetTier) params = params.set("budgetTier", query.budgetTier);
    if (query.authorId) params = params.set("authorId", query.authorId);
    if (query.status) params = params.set("status", query.status);
    if (query.bookmarked) params = params.set("bookmarked", "true");

    return this.http
      .get<ApiSuccess<TravelPost[]>>(this.postsUrl, { params })
      .pipe(
        map((res) => ({
          items: res.data,
          meta: res.meta ?? {
            page: 1,
            limit: res.data.length,
            total: res.data.length,
            totalPages: 1,
          },
        }))
      );
  }

  getPostBySlug(slug: string): Observable<TravelPost> {
    return this.http
      .get<ApiSuccess<TravelPost>>(`${this.postsUrl}/${encodeURIComponent(slug)}`)
      .pipe(map((res) => res.data));
  }

  createPost(payload: CreatePostPayload): Observable<TravelPost> {
    return this.http
      .post<ApiSuccess<TravelPost>>(this.postsUrl, payload)
      .pipe(map((res) => res.data));
  }

  updatePost(id: string, payload: UpdatePostPayload): Observable<TravelPost> {
    return this.http
      .patch<ApiSuccess<TravelPost>>(
        `${this.postsUrl}/${encodeURIComponent(id)}`,
        payload
      )
      .pipe(map((res) => res.data));
  }

  deletePost(id: string): Observable<void> {
    return this.http
      .delete<ApiSuccess<{ deleted: boolean }>>(
        `${this.postsUrl}/${encodeURIComponent(id)}`
      )
      .pipe(map(() => undefined));
  }

  toggleLike(
    postId: string
  ): Observable<{ liked: boolean; likesCount: number }> {
    return this.http
      .post<ApiSuccess<{ liked: boolean; likesCount: number }>>(
        `${this.postsUrl}/${encodeURIComponent(postId)}/like`,
        {}
      )
      .pipe(map((res) => res.data));
  }

  toggleBookmark(
    postId: string
  ): Observable<{ bookmarked: boolean; bookmarksCount: number }> {
    return this.http
      .post<ApiSuccess<{ bookmarked: boolean; bookmarksCount: number }>>(
        `${this.postsUrl}/${encodeURIComponent(postId)}/bookmark`,
        {}
      )
      .pipe(map((res) => res.data));
  }

  listComments(postId: string): Observable<CommentItem[]> {
    return this.http
      .get<ApiSuccess<CommentItem[]>>(
        `${this.postsUrl}/${encodeURIComponent(postId)}/comments`
      )
      .pipe(map((res) => res.data));
  }

  addComment(postId: string, body: string): Observable<CommentItem> {
    return this.http
      .post<ApiSuccess<CommentItem>>(
        `${this.postsUrl}/${encodeURIComponent(postId)}/comments`,
        { body }
      )
      .pipe(map((res) => res.data));
  }

  deleteComment(commentId: string): Observable<void> {
    return this.http
      .delete<ApiSuccess<{ deleted: boolean }>>(
        `${this.commentsUrl}/${encodeURIComponent(commentId)}`
      )
      .pipe(map(() => undefined));
  }

  uploadCoverImage(file: File): Observable<string> {
    const formData = new FormData();
    formData.append("image", file, file.name);
    return this.http
      .post<ApiSuccess<{ url: string }>>(
        `${this.postsUrl}/upload-cover`,
        formData
      )
      .pipe(map((res) => resolveImageUrl(res.data.url)));
  }

  uploadBlogImageWithProgress(
    file: File
  ): Observable<
    { type: "progress"; percent: number } | { type: "complete"; url: string }
  > {
    const formData = new FormData();
    formData.append("image", file, file.name);
    return this.http
      .post<ApiSuccess<{ url: string }>>(
        `${this.postsUrl}/upload-cover`,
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
}
