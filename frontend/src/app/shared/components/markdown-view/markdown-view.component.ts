import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from "@angular/core";
import { resolveImageUrl } from "../../../core/config/api-config";
import { MarkdownService } from "../../../core/services/markdown.service";

@Component({
  selector: "app-markdown-view",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5 text-[16px] leading-[1.75] text-[#292524]">
      @for (block of blocks(); track $index) {
        @switch (block.type) {
          @case ("h2") {
            <h2
              class="pt-4 font-serif text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl"
            >
              @for (seg of block.segments; track $index) {
                @switch (seg.kind) {
                  @case ("bold") { <strong class="font-semibold">{{ seg.value }}</strong> }
                  @case ("italic") { <em class="italic">{{ seg.value }}</em> }
                  @case ("code") { <code class="rounded bg-[#F2EFE9] px-1.5 py-0.5 font-mono text-sm">{{ seg.value }}</code> }
                  @default { {{ seg.value }} }
                }
              }
            </h2>
          }
          @case ("h3") {
            <h3 class="pt-2 font-serif text-xl font-semibold text-[#1C1917]">
              @for (seg of block.segments; track $index) {
                @switch (seg.kind) {
                  @case ("bold") { <strong class="font-semibold">{{ seg.value }}</strong> }
                  @case ("italic") { <em class="italic">{{ seg.value }}</em> }
                  @case ("code") { <code class="rounded bg-[#F2EFE9] px-1.5 py-0.5 font-mono text-sm">{{ seg.value }}</code> }
                  @default { {{ seg.value }} }
                }
              }
            </h3>
          }
          @case ("blockquote") {
            <blockquote
              class="border-y border-[#E5E0D8] py-4 font-serif text-xl italic text-[#44403C]"
            >
              @for (seg of block.segments; track $index) {
                @switch (seg.kind) {
                  @case ("bold") { <strong class="font-semibold">{{ seg.value }}</strong> }
                  @case ("italic") { <em class="italic">{{ seg.value }}</em> }
                  @case ("code") { <code class="rounded bg-[#F2EFE9] px-1.5 py-0.5 font-mono text-sm">{{ seg.value }}</code> }
                  @default { {{ seg.value }} }
                }
              }
            </blockquote>
          }
          @case ("list") {
            <ul class="list-disc space-y-2 pl-6 text-[#292524]">
              @for (item of block.items; track $index) {
                <li>
                  @for (seg of item; track $index) {
                    @switch (seg.kind) {
                      @case ("bold") { <strong class="font-semibold text-[#1C1917]">{{ seg.value }}</strong> }
                      @case ("italic") { <em class="italic">{{ seg.value }}</em> }
                      @case ("code") { <code class="rounded bg-[#F2EFE9] px-1.5 py-0.5 font-mono text-sm">{{ seg.value }}</code> }
                      @default { {{ seg.value }} }
                    }
                  }
                </li>
              }
            </ul>
          }
          @case ("image") {
            <figure class="my-6 overflow-hidden rounded-xl border border-[#E5E0D8] bg-[#EAE5DC]">
              <img
                [src]="resolveUrl(block.url)"
                [alt]="block.alt"
                loading="lazy"
                referrerPolicy="no-referrer"
                class="w-full max-h-[520px] object-cover"
              />
              @if (block.alt) {
                <figcaption class="border-t border-[#E5E0D8] bg-white px-4 py-2.5 text-xs text-[#57534E]">
                  {{ block.alt }}
                </figcaption>
              }
            </figure>
          }
          @default {
            <p>
              @for (seg of block.segments; track $index) {
                @switch (seg.kind) {
                  @case ("bold") { <strong class="font-semibold text-[#1C1917]">{{ seg.value }}</strong> }
                  @case ("italic") { <em class="italic">{{ seg.value }}</em> }
                  @case ("code") { <code class="rounded bg-[#F2EFE9] px-1.5 py-0.5 font-mono text-sm">{{ seg.value }}</code> }
                  @default { {{ seg.value }} }
                }
              }
            </p>
          }
        }
      }
    </div>
  `,
})
export class MarkdownViewComponent {
  private readonly markdownService = inject(MarkdownService);
  readonly markdown = input.required<string>();
  readonly blocks = computed(() =>
    this.markdownService.parseBlocks(this.markdown())
  );

  resolveUrl(url: string): string {
    return resolveImageUrl(url);
  }
}
