const sqlQuoteClosers = new Map([
  ["'", "'"],
  ['"', '"'],
  ["`", "`"],
  ["[", "]"],
]);

const skipSqlQuote = (
  source: string,
  start: number,
  closer: string,
  backslashEscapes = false,
) => {
  let index = start + 1;
  while (index < source.length) {
    if (backslashEscapes && source[index] === "\\") {
      index += 2;
      continue;
    }
    if (source[index] !== closer) {
      index += 1;
      continue;
    }
    if (source[index + 1] !== closer) return index;
    index += 2;
  }
  return source.length - 1;
};

const sqlLiteralEnd = (source: string, index: number): number | undefined => {
  const closer = sqlQuoteClosers.get(source[index]);
  if (closer) {
    const escapeString =
      closer === "'" &&
      source[index - 1]?.toLowerCase() === "e" &&
      !/[\w$]/.test(source[index - 2] ?? "");
    return skipSqlQuote(source, index, closer, escapeString);
  }
  if (source[index] !== "$" || /[\w$]/.test(source[index - 1] ?? "")) {
    return undefined;
  }
  const delimiter = /^\$(?:[a-z_]\w*)?\$/i.exec(source.slice(index))?.[0];
  if (!delimiter) return undefined;
  const end = source.indexOf(delimiter, index + delimiter.length);
  return end < 0 ? undefined : end + delimiter.length - 1;
};

const blockCommentEnd = (source: string, start: number): number => {
  let depth = 1;
  let index = start + 2;
  while (index < source.length && depth > 0) {
    if (source.startsWith("/*", index)) {
      depth += 1;
      index += 2;
    } else if (source.startsWith("*/", index)) {
      depth -= 1;
      index += 2;
    } else {
      index += 1;
    }
  }
  return index;
};

export const stripSqlComments = (source: string): string => {
  const fragments: string[] = [];
  let start = 0;
  for (let index = 0; index < source.length; index += 1) {
    const literalEnd = sqlLiteralEnd(source, index);
    if (literalEnd !== undefined) {
      index = literalEnd;
      continue;
    }
    let end: number;
    if (source.startsWith("--", index)) {
      const newline = source.indexOf("\n", index + 2);
      end = newline < 0 ? source.length : newline;
    } else if (source.startsWith("/*", index)) {
      end = blockCommentEnd(source, index);
    } else {
      continue;
    }
    fragments.push(source.slice(start, index), " ");
    start = end;
    index = end - 1;
  }
  fragments.push(source.slice(start));
  return fragments.join("");
};

const splitSql = (source: string, separator: "," | ";"): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    const literalEnd = sqlLiteralEnd(source, index);
    if (literalEnd !== undefined) {
      index = literalEnd + 1;
      continue;
    }
    if (separator === ";" && depth === 0 && (index === 0 || source[index - 1] === "\n")) {
      const newline = source.indexOf("\n", index);
      const end = newline === -1 ? source.length : newline;
      if (/^[ \t]*GO(?:[ \t]+\d+)?[ \t\r]*$/i.test(source.slice(index, end))) {
        parts.push(source.slice(start, index));
        start = index = end + 1;
        continue;
      }
    }
    if (char === "(") depth += 1;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (char === separator && depth === 0) {
      parts.push(source.slice(start, index));
      start = index + 1;
    }
    index += 1;
  }
  parts.push(source.slice(start));
  return parts;
};

/** Split column definitions without splitting types, expressions, or strings. */
export const splitSqlDefinitions = (body: string): string[] => splitSql(body, ",");

export const splitSqlStatements = (source: string): string[] =>
  splitSql(stripSqlComments(source), ";");

export const readSqlTableBody = (statement: string, open: number) => {
  let depth = 1;
  for (let index = open + 1; index < statement.length; index += 1) {
    const literalEnd = sqlLiteralEnd(statement, index);
    if (literalEnd !== undefined) {
      index = literalEnd;
    } else if (statement[index] === "(") {
      depth += 1;
    } else if (statement[index] === ")" && --depth === 0) {
      return statement.slice(open + 1, index);
    }
  }
};

/** Mask quoted tokens when finding keywords, keeping their source offsets. */
export const maskSqlQuotedTokens = (source: string): string => {
  const fragments: string[] = [];
  let start = 0;
  for (let index = 0; index < source.length; index += 1) {
    const end = sqlLiteralEnd(source, index);
    if (end === undefined) continue;
    fragments.push(source.slice(start, index), " ".repeat(end + 1 - index));
    start = end + 1;
    index = end;
  }
  fragments.push(source.slice(start));
  return fragments.join("");
};

type MermaidDeclaration = { key: string; label: string };

/** Consume each declaration once, including its label, before finding edges. */
export const scanMermaidLine = (line: string) => {
  const declarations: MermaidDeclaration[] = [];
  const keyPattern = /[A-Za-z0-9_:-]+/g;
  const closers = new Map([
    ["[", "]"],
    ["{", "}"],
    ["(", ")"],
  ]);
  let edgeSource = "";
  let copiedUntil = 0;
  for (const key of line.matchAll(keyPattern)) {
    // matchAll uses its own cursor; ignore identifiers inside consumed labels.
    if (key.index < copiedUntil) continue;
    let opening = key.index + key[0].length;
    while (line[opening] === " " || line[opening] === "\t") opening += 1;
    const closer = closers.get(line[opening]);
    if (!closer) continue;
    const isCircle = line.startsWith("((", opening);
    const labelStart = opening + (isCircle ? 2 : 1);
    const closingToken = isCircle ? "))" : closer;
    const end = line.indexOf(closingToken, labelStart);
    if (end === -1) break;
    declarations.push({ key: key[0], label: line.slice(labelStart, end) });
    edgeSource += line.slice(copiedUntil, opening);
    copiedUntil = end + closingToken.length;
  }
  edgeSource += line.slice(copiedUntil);
  return { declarations, edgeSource };
};

export const parseMermaidEdge = (line: string) => {
  const arrow = /-->|-\.->|==>|---|--\s+/.exec(line);
  if (!arrow) return null;
  const source = /^([A-Za-z0-9_:-]+)/.exec(line.slice(0, arrow.index));
  let remainder = line.slice(arrow.index + arrow[0].length).trim();
  let label: string | undefined;
  if (remainder.startsWith("|")) {
    const end = remainder.indexOf("|", 1);
    if (end === -1) return null;
    label = remainder.slice(1, end);
    remainder = remainder.slice(end + 1).trim();
  }
  const target = /^([A-Za-z0-9_:-]+)/.exec(remainder);
  if (!source || !target) return null;
  const trailingLabel = /^\s*\|([^|]+)\|/.exec(
    remainder.slice(target[0].length),
  );
  return {
    source: source[1],
    target: target[1],
    label: label ?? trailingLabel?.[1],
  };
};
