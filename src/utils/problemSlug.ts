import featuredProblems from "../data/featuredProblems.json";

type ProblemSlugSource = {
  title: string;
  slug?: unknown;
};

type ProblemRouteSource = ProblemSlugSource & { id?: string };

const curatedSlugs = new Map(
  featuredProblems.map((problem) => [problem.title, problem.slug]),
);

export const slugifyProblemTitle = (title: string): string =>
  title
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "");

const safeSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isSafeProblemSlug = (slug: unknown): slug is string =>
  typeof slug === "string" && safeSlugPattern.test(slug);

export const getProblemSlug = (problem: ProblemSlugSource): string => {
  if (problem.slug !== undefined) {
    return typeof problem.slug === "string" ? problem.slug : "";
  }
  return curatedSlugs.get(problem.title) || slugifyProblemTitle(problem.title);
};

export const getProblemDetailsPath = (problem: ProblemSlugSource): string => {
  const slug = getProblemSlug(problem);
  return isSafeProblemSlug(slug) ? `/problems/${slug}/` : "/problems/";
};

export const getProblemStartPath = (
  problem: ProblemRouteSource,
  tab?: string,
): string | undefined =>
  problem.id
    ? `/playground/${problem.id}${tab ? `?tab=${encodeURIComponent(tab)}` : ""}`
    : undefined;

export const getFeaturedProblem = (slug: string) =>
  featuredProblems.find((problem) => problem.slug === slug);

export { featuredProblems };
