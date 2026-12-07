import type { SavedDiagramSummary } from "../types/auth";

export function matchesDesignSearch(diagram: SavedDiagramSummary, searchLower: string): boolean {
  return (
    diagram.title.toLowerCase().includes(searchLower) ||
    diagram.description?.toLowerCase().includes(searchLower) ||
    diagram.owner?.name?.toLowerCase().includes(searchLower) ||
    diagram.owner?.email?.toLowerCase().includes(searchLower) ||
    false
  );
}
