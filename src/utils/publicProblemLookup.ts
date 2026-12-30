import type { SystemDesignProblem } from "../types/systemDesign";
import { getProblemSlug } from "./problemSlug";

type CatalogProblem = Partial<SystemDesignProblem> & { title?: string };
type TitledCatalogProblem = CatalogProblem & { title: string };

export type PublicProblemLookupResult = {
  problem?: TitledCatalogProblem;
  source: "detail" | "catalog" | "none";
};

const LOOKUP_TIMEOUT_MS = 8_000;
const CATALOG_PAGE_SIZE = 24;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const matchesSlug = (
  value: unknown,
  slug: string,
): value is TitledCatalogProblem =>
  isRecord(value) &&
  typeof value.title === "string" &&
  getProblemSlug(
    value as Pick<SystemDesignProblem, "title"> & { slug?: string },
  ) === slug;

const usableId = (
  problem: CatalogProblem,
): problem is CatalogProblem & { id: string } =>
  typeof problem.id === "string" && problem.id.trim().length > 0;

/** Resolve a public guide to a canonical challenge ID without guessing or paging indefinitely. */
export async function lookupPublicProblem(
  apiUrl: string,
  slug: string,
  options: {
    signal?: AbortSignal;
    timeoutMs?: number;
    fetcher?: typeof fetch;
  } = {},
): Promise<PublicProblemLookupResult> {
  const controller = new AbortController();
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? LOOKUP_TIMEOUT_MS;
  let timedOut = false;
  const abortFromCaller = () => controller.abort();
  if (options.signal?.aborted) return { source: "none" };
  options.signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    let idlessDetail: TitledCatalogProblem | undefined;
    try {
      const response = await fetcher(
        `${apiUrl}/api/v1/problem/slug/${encodeURIComponent(slug)}`,
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return { source: "none" };
      if (response.ok) {
        const detail: unknown = await response.json();
        if (controller.signal.aborted) return { source: "none" };
        if (matchesSlug(detail, slug)) {
          if (usableId(detail)) return { problem: detail, source: "detail" };
          idlessDetail = detail;
        }
      }
    } catch {
      if (controller.signal.aborted) return { source: "none" };
    }

    if (controller.signal.aborted || timedOut) return { source: "none" };
    try {
      const response = await fetcher(
        `${apiUrl}/api/v1/all-problems?limit=${CATALOG_PAGE_SIZE}`,
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return { source: "none" };
      if (!response.ok) {
        return idlessDetail
          ? { problem: idlessDetail, source: "detail" }
          : { source: "none" };
      }
      const page: unknown = await response.json();
      if (controller.signal.aborted) return { source: "none" };
      if (!isRecord(page) || !Array.isArray(page.items)) {
        return idlessDetail
          ? { problem: idlessDetail, source: "detail" }
          : { source: "none" };
      }
      const matches = page.items.filter((item) => matchesSlug(item, slug));
      if (matches.length === 1 && usableId(matches[0])) {
        return {
          problem: {
            ...matches[0],
            ...(idlessDetail ?? {}),
            id: matches[0].id,
          },
          source: "catalog",
        };
      }
      return idlessDetail
        ? { problem: idlessDetail, source: "detail" }
        : { source: "none" };
    } catch {
      return idlessDetail && !controller.signal.aborted && !timedOut
        ? { problem: idlessDetail, source: "detail" }
        : { source: "none" };
    }
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abortFromCaller);
  }
}
