function normalizeWhitespace(value = "") {
  return String(value).replace(/\s+/g, " ").trim();
}

function pickFirstString(values = []) {
  return values.find(
    (value) => typeof value === "string" && normalizeWhitespace(value)
  );
}

function getReplacementOptions(item) {
  if (Array.isArray(item?.replacements)) {
    return item.replacements
      .map((entry) =>
        typeof entry === "string"
          ? entry
          : entry?.value || entry?.text || entry?.suggestion || ""
      )
      .map(normalizeWhitespace)
      .filter(Boolean);
  }

  if (Array.isArray(item?.suggestions)) {
    return item.suggestions
      .map((entry) =>
        typeof entry === "string"
          ? entry
          : entry?.value || entry?.text || entry?.suggestion || ""
      )
      .map(normalizeWhitespace)
      .filter(Boolean);
  }

  const singleSuggestion = pickFirstString([
    item?.suggestion,
    item?.replacement,
    item?.recommended,
    item?.correction,
  ]);

  return singleSuggestion ? [normalizeWhitespace(singleSuggestion)] : [];
}

function getOriginalText(item) {
  const directValue = pickFirstString([
    item?.original,
    item?.original_text,
    item?.text,
    item?.word,
    item?.token,
    item?.incorrect_text,
    item?.error_text,
  ]);

  if (directValue) {
    return normalizeWhitespace(directValue);
  }

  const contextText = item?.context?.text || item?.sentence || "";
  const contextOffset = Number(item?.context?.offset);
  const length = Number(item?.length);

  if (
    contextText &&
    Number.isFinite(contextOffset) &&
    Number.isFinite(length) &&
    length > 0
  ) {
    return normalizeWhitespace(
      contextText.slice(contextOffset, contextOffset + length)
    );
  }

  return "";
}

function getMessage(item, original, replacementOptions) {
  return (
    item?.message ||
    item?.rule?.message ||
    item?.description ||
    item?.shortMessage ||
    (original && replacementOptions[0]
      ? `Replace "${original}" with "${replacementOptions[0]}".`
      : original
        ? `Grammar issue in "${original}".`
        : "Grammar suggestion")
  );
}

function getStartOffset(item) {
  const candidates = [item?.start, item?.offset, item?.from, item?.begin];

  for (const candidate of candidates) {
    const value = Number(candidate);

    if (Number.isFinite(value) && value >= 0) {
      return value;
    }
  }

  return null;
}

function getEndOffset(item, start, original) {
  const directCandidates = [item?.end, item?.to];

  for (const candidate of directCandidates) {
    const value = Number(candidate);

    if (Number.isFinite(value) && value >= 0) {
      return value;
    }
  }

  const length = Number(item?.length);

  if (start !== null && Number.isFinite(length) && length >= 0) {
    return start + length;
  }

  if (start !== null && original) {
    return start + original.length;
  }

  return null;
}

export function normalizeGrammarSuggestions(items = []) {
  return items
    .map((item, index) => {
      const replacementOptions = getReplacementOptions(item);
      const original = getOriginalText(item);
      const start = getStartOffset(item);
      const end = getEndOffset(item, start, original);
      const suggestion = replacementOptions[0] || "";
      const id =
        item?.id ||
        `${start ?? "na"}-${end ?? "na"}-${original || "unknown"}-${suggestion || index}-${index}`;

      return {
        ...item,
        id,
        original,
        suggestion,
        replacements: replacementOptions,
        lineType: item?.line_type || item?.lineType || "red",
        message: getMessage(item, original, replacementOptions),
        start,
        end,
      };
    })
    .filter((item) => item.original || item.suggestion || item.message);
}
