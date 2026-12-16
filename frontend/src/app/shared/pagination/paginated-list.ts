import { Signal, computed, signal } from '@angular/core';

export interface PaginatedListOptions<T> {
  pageSize?: number;
  pageSizeOptions?: number[];
  filter?: () => ((item: T) => boolean) | null;
  sort?: () => ((a: T, b: T) => number) | null;
}

export class PaginatedList<T> {
  readonly pageSizeOptions: number[];
  readonly pageSize = signal(25);
  private readonly requestedPage = signal(1);

  readonly items = computed<readonly T[]>(() => {
    let list: readonly T[] = this.source();
    const predicate = this.options.filter?.();
    if (predicate) list = list.filter(predicate);
    const comparator = this.options.sort?.();
    if (comparator) list = [...list].sort(comparator);
    return list;
  });

  readonly total = computed(() => this.items().length);
  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.total() / this.pageSize())),
  );
  readonly page = computed(() =>
    Math.min(this.requestedPage(), this.totalPages()),
  );
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.items().slice(start, start + this.pageSize());
  });
  readonly rangeStart = computed(() =>
    this.total() ? (this.page() - 1) * this.pageSize() + 1 : 0,
  );
  readonly rangeEnd = computed(
    () => (this.page() - 1) * this.pageSize() + this.paged().length,
  );
  readonly pages = computed(() => {
    const first = Math.max(1, Math.min(this.page() - 2, this.totalPages() - 4));
    const last = Math.min(this.totalPages(), first + 4);
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  });

  constructor(
    private readonly source: Signal<readonly T[]>,
    private readonly options: PaginatedListOptions<T> = {},
  ) {
    this.pageSizeOptions = options.pageSizeOptions ?? [10, 25, 50, 100];
    this.pageSize.set(options.pageSize ?? 25);
  }

  goTo(page: number): void {
    this.requestedPage.set(Math.min(Math.max(1, page), this.totalPages()));
  }

  first(): void {
    this.requestedPage.set(1);
  }

  setPageSize(size: number): void {
    this.pageSize.set(size);
    this.requestedPage.set(1);
  }
}
