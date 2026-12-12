/**
 * Reusable pagination for the **unbounded list endpoints** (the audit trail; any list that grows without a
 * domain bound). Returns a self-describing envelope with navigation **links** (`self` / `next` / `prev`) —
 * so a response stays bounded AND carries links to the adjacent pages (the one place hypermedia genuinely
 * pays off here; see the REST-maturity ADR). Catalog lists (apps/roles/service-accounts/SoD rules) are
 * domain-bounded and returned whole by design.
 */
export interface PageParams {
  page: number;
  limit: number;
  skip: number;
}

export interface Paginated<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  links: { self: string; next: string | null; prev: string | null };
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

/** Parse + clamp `?page`/`?limit` (page ≥ 1; 1 ≤ limit ≤ 200, default 50). */
export function parsePage(pageRaw?: string, limitRaw?: string): PageParams {
  const page = Math.max(1, Math.floor(Number(pageRaw)) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(Number(limitRaw)) || DEFAULT_LIMIT));
  return { page, limit, skip: (page - 1) * limit };
}

/** Wrap a page of rows + the total into the paginated envelope, with `buildUrl(page)` producing each link. */
export function paginate<T>(
  data: T[],
  total: number,
  p: PageParams,
  buildUrl: (page: number) => string,
): Paginated<T> {
  const lastPage = Math.max(1, Math.ceil(total / p.limit));
  return {
    data,
    page: p.page,
    limit: p.limit,
    total,
    links: {
      self: buildUrl(p.page),
      next: p.page < lastPage ? buildUrl(p.page + 1) : null,
      prev: p.page > 1 ? buildUrl(p.page - 1) : null,
    },
  };
}
