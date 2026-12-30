import featuredProblems from "../data/featuredProblems.json";

type ProblemSlugSource = {
  title: string;
  slug?: string;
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

export const getProblemSlug = (problem: ProblemSlugSource): string =>
  curatedSlugs.get(problem.title) ||
  problem.slug ||
  slugifyProblemTitle(problem.title);

export const getProblemDetailsPath = (problem: ProblemSlugSource): string =>
  `/problems/${getProblemSlug(problem)}/`;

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
