import type { SystemDesignProblem } from "../types/systemDesign";
import type { Requirement } from "../types/requirements";
import { isSafeProblemSlug } from "./problemSlug";

type PublicCatalogProblem = Partial<SystemDesignProblem> & {
  title: string;
  description: string;
  difficulty: string;
  category: string;
  estimated_time: string;
  slug: string;
  tags: string[];
  requirements?: string[];
  constraints?: string[];
};

export type PublicProblemLookupResult = {
  problem?: PublicCatalogProblem;
  source: "detail" | "catalog" | "none";
};

const LOOKUP_TIMEOUT_MS = 8_000;
const CATALOG_PAGE_SIZE = 24;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const isRequirement = (value: unknown): value is Requirement =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.text === "string" &&
  (value.scope === "core" || value.scope === "extension") &&
  (value.category === undefined || typeof value.category === "string");

const isRequirementSpec = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (isRecord(value) &&
    value.schemaVersion === 1 &&
    typeof value.revision === "string" &&
    Array.isArray(value.functional) &&
    value.functional.every(isRequirement) &&
    Array.isArray(value.nonFunctional) &&
    value.nonFunctional.every(isRequirement) &&
    isStringArray(value.assumptions));

const isSafeProblemId = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]+$/.test(value);

const matchesSlug = (
  value: unknown,
  slug: string,
): value is PublicCatalogProblem => {
  if (!isRecord(value)) return false;
  return (
    isSafeProblemSlug(value.slug) &&
    value.slug === slug &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    typeof value.description === "string" &&
    typeof value.difficulty === "string" &&
    typeof value.category === "string" &&
    typeof value.estimated_time === "string" &&
    isStringArray(value.tags) &&
    (value.requirements === undefined || isStringArray(value.requirements)) &&
    (value.constraints === undefined || isStringArray(value.constraints)) &&
    isRequirementSpec(value.requirementSpec) &&
    (value.has_guided_walkthrough === undefined ||
      typeof value.has_guided_walkthrough === "boolean") &&
    (value.id === undefined || isSafeProblemId(value.id))
  );
};

const usableId = (
  problem: PublicCatalogProblem,
): problem is PublicCatalogProblem & { id: string } =>
  isSafeProblemId(problem.id);

/** Resolve an exact public slug in one bounded catalog page; this does not establish global uniqueness. */
export async function lookupPublicProblem(
  apiUrl: string,
  slug: string,
  options: {
    signal?: AbortSignal;
    timeoutMs?: number;
    fetcher?: typeof fetch;
  } = {},
): Promise<PublicProblemLookupResult> {
  if (!isSafeProblemSlug(slug)) return { source: "none" };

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
    let idlessDetail: PublicCatalogProblem | undefined;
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
