type ERTableNodeData = {
  componentId?: unknown;
  nodeType?: unknown;
  dataModel?: {
    kind?: unknown;
    paradigm?: unknown;
  };
};

export type TableUniqueConstraint = {
  name?: string;
  columnIds: string[];
};

export const readTableUniqueConstraints = (
  value: unknown,
): TableUniqueConstraint[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== "object" || !("columnIds" in entry)) {
      return [];
    }
    const ids: unknown = entry.columnIds;
    if (
      !Array.isArray(ids) ||
      ids.length < 2 ||
      !ids.every((id): id is string => typeof id === "string" && id.length > 0) ||
      new Set(ids).size !== ids.length
    ) {
      return [];
    }
    const name = "name" in entry && typeof entry.name === "string" ? entry.name : undefined;
    return [{ name, columnIds: ids }];
  });
};

const ER_TABLE_IDENTIFIERS = new Set([
  "entity",
  "weak-entity",
  "er-view",
  "view",
]);

const CONTENT_SIZED_TABLE_IDENTIFIERS = new Set([
  ...ER_TABLE_IDENTIFIERS,
  "uml-class",
  "uml-interface",
  "uml-abstract-class",
  "uml-enum",
]);

const getNodeIdentifiers = (data: ERTableNodeData | null | undefined) => {
  const componentId =
    typeof data?.componentId === "string" ? data.componentId : undefined;
  const nodeType =
    typeof data?.nodeType === "string" ? data.nodeType : undefined;

  return [componentId, nodeType].filter((identifier): identifier is string =>
    Boolean(identifier),
  );
};

/** Table-like nodes that should grow to their content instead of scrolling. */
export const isContentSizedTableNode = (
  data: ERTableNodeData | null | undefined,
): boolean => {
  if (data?.dataModel?.kind && data?.dataModel?.paradigm) return true;
  return getNodeIdentifiers(data).some((identifier) =>
    CONTENT_SIZED_TABLE_IDENTIFIERS.has(identifier),
  );
};

/**
 * ER tables share field-level handles and content-sized rendering, regardless
 * of whether the source component is an entity, weak entity, or view.
 */
export const isFieldAddressableERTable = (
  data: ERTableNodeData | null | undefined,
): boolean =>
  getNodeIdentifiers(data).some((identifier) =>
    ER_TABLE_IDENTIFIERS.has(identifier),
  );
