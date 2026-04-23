import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getRoot,
  $isElementNode,
  $isLineBreakNode,
  $isTextNode,
} from "lexical";
import { useEffect, useRef, useState } from "react";

import "./plagiarismHighlights.css";

function normalizeValue(value = "") {
  return String(value).trim().replace(/\s+/g, " ").toLowerCase();
}

function buildDomTextIndex(rootElement) {
  const mappings = [];
  let text = "";

  const appendText = (node, value) => {
    if (!value) {
      return;
    }

    mappings.push({
      node,
      start: text.length,
      end: text.length + value.length,
    });
    text += value;
  };

  const appendBreak = () => {
    if (!text || text.endsWith("\n")) {
      return;
    }

    text += "\n";
  };

  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      appendText(node, node.textContent || "");
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    if (node.nodeName === "BR") {
      appendBreak();
      return;
    }

    const isBlockElement = /^(P|DIV|LI|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|PRE)$/.test(
      node.nodeName
    );

    node.childNodes.forEach(walk);

    if (isBlockElement) {
      appendBreak();
    }
  };

  walk(rootElement);

  return { text, mappings };
}

function createRangeFromOffsets(mappings, start, end) {
  let startPoint = null;
  let endPoint = null;

  for (const mapping of mappings) {
    if (!startPoint && start >= mapping.start && start <= mapping.end) {
      startPoint = {
        node: mapping.node,
        offset: Math.min(start - mapping.start, mapping.node.textContent.length),
      };
    }

    if (!endPoint && end >= mapping.start && end <= mapping.end) {
      endPoint = {
        node: mapping.node,
        offset: Math.min(end - mapping.start, mapping.node.textContent.length),
      };
    }

    if (startPoint && endPoint) {
      break;
    }
  }

  if (!startPoint || !endPoint) {
    return null;
  }

  const range = document.createRange();
  range.setStart(startPoint.node, startPoint.offset);
  range.setEnd(endPoint.node, endPoint.offset);
  return range;
}

// Add this helper function to escape special characters in the text (like periods or commas)
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findAllMatches(text, target) {
  if (!text || !target) {
    return [];
  }

  const matches = [];
  const escapedTarget = escapeRegExp(target);
  
  // Use a Regex to enforce word boundaries. 
  // (^|\\W) ensures the match starts at the beginning of the text or after a non-word char (like a space).
  // (?=\\W|$) uses a lookahead to ensure it ends at the end of the text or before a non-word char.
  const regex = new RegExp(`(^|\\W)(${escapedTarget})(?=\\W|$)`, 'gi');
  
  let match;
  while ((match = regex.exec(text)) !== null) {
    // match[1] contains the preceding non-word character (if any). 
    // We add its length to get the exact starting index of the target word.
    const prefixLength = match[1].length;
    const start = match.index + prefixLength;
    
    matches.push({
      start: start,
      end: start + target.length,
    });
  }

  return matches;
}

function resolveSuggestionMatches(text, suggestion, textId, docId) {
  if (
    suggestion.start !== null &&
    suggestion.end !== null &&
    suggestion.start !== undefined &&
    suggestion.end !== undefined
  ) {
    return [
      {
        start: suggestion.start,
        end: suggestion.end,
      },
    ];
  }

  const originalText = suggestion.original || suggestion.original_text || "";

  if (suggestion.paragraph_id) {
    const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
    const segments = Array.from(segmenter.segment(String(text || "")));
    const payloadBase = textId || docId || "grammar";

    let sentenceOffset = 0;
    let sentenceText = "";

    let index = 0;
    for (const segmentData of segments) {
      const sentence = segmentData.segment.trim();
      if (!sentence) continue;

      const safeLabel = String(sentence || "")
        .slice(0, 30)
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 30);
      const generatedId = `${payloadBase}-${index}-${safeLabel || "sentence"}`;

      if (generatedId === suggestion.paragraph_id) {
        sentenceText = sentence;
        sentenceOffset = text.indexOf(sentence, segmentData.index);
        break;
      }
      index++;
    }

    if (sentenceText) {
      // ✅ NEW LOGIC: Use exact local coordinates if the backend provided them
      if (typeof suggestion.local_start === "number" && typeof suggestion.local_end === "number") {
        return [{
          start: sentenceOffset + suggestion.local_start,
          end: sentenceOffset + suggestion.local_end,
        }];
      }

      // Fallback for older backend responses without local coordinates
      const localMatches = findAllMatches(sentenceText, originalText);
      return localMatches.map((match) => ({
        start: sentenceOffset + match.start,
        end: sentenceOffset + match.end,
      }));
    }
  }

  return findAllMatches(text, originalText);
}

function getHighlightName(lineType = "red", isActive = false) {
  const safeLineType = ["red", "blue", "green", "purple"].includes(lineType)
    ? lineType
    : "red";

  return isActive
    ? `grammar-match-${safeLineType}-active`
    : `grammar-match-${safeLineType}`;
}

function normalizeLineType(lineType = "") {
  return ["red", "blue", "green", "purple"].includes(lineType)
    ? lineType
    : "gray";
}

function buildLexicalTextIndex(root) {
  const mappings = [];
  let text = "";

  const appendText = (node, value) => {
    if (!value) {
      return;
    }

    mappings.push({
      node,
      start: text.length,
      end: text.length + value.length,
    });
    text += value;
  };

  const appendBreak = () => {
    if (!text || text.endsWith("\n")) {
      return;
    }

    text += "\n";
  };

  const walk = (node) => {
    if ($isTextNode(node)) {
      appendText(node, node.getTextContent());
      return;
    }

    if ($isLineBreakNode(node)) {
      appendBreak();
      return;
    }

    if (!$isElementNode(node)) {
      return;
    }

    const children = node.getChildren();

    children.forEach((child) => walk(child));

    if (node.getParent() === root && children.length > 0) {
      appendBreak();
    }
  };

  root.getChildren().forEach((child) => walk(child));

  return { text, mappings };
}

function replaceTextInEditor(editor, suggestion, textId, docId) {
  let didReplace = false;

  editor.update(() => {
    const root = $getRoot();
    const { text, mappings } = buildLexicalTextIndex(root);
    let start = suggestion.start;
    let end = suggestion.end;

    if (
      start === null ||
      end === null ||
      start === undefined ||
      end === undefined
    ) {
      const matches = resolveSuggestionMatches(text, suggestion, textId, docId);
      const normalizedOriginal = normalizeValue(
        suggestion.original || suggestion.original_text
      );

      const matchedRecord = mappings.length
        ? matches.find(
          ({ start: matchStart, end: matchEnd }) =>
            normalizeValue(text.slice(matchStart, matchEnd)) ===
            normalizedOriginal
        )
        : null;

      if (!matchedRecord) {
        return;
      }

      start = matchedRecord.start;
      end = matchedRecord.end;
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return;
    }

    const overlappingMappings = mappings.filter(
      (mapping) => mapping.end > start && mapping.start < end
    );

    if (!overlappingMappings.length) {
      return;
    }

    const firstMapping = overlappingMappings[0];
    const lastMapping = overlappingMappings[overlappingMappings.length - 1];
    const startOffset = Math.max(0, start - firstMapping.start);
    const endOffset = Math.max(0, end - lastMapping.start);

    if (firstMapping.node === lastMapping.node) {
      firstMapping.node.spliceText(
        startOffset,
        end - start,
        suggestion.suggestion,
        true
      );
      didReplace = true;
      return;
    }

    firstMapping.node.spliceText(
      startOffset,
      firstMapping.end - start,
      suggestion.suggestion,
      true
    );

    overlappingMappings.slice(1, -1).forEach(({ node }) => {
      node.remove();
    });

    lastMapping.node.spliceText(0, endOffset, "", true);

    if (!lastMapping.node.getTextContent()) {
      lastMapping.node.remove();
    }

    didReplace = true;
  },{ tag: 'ai-replacement' });

  return didReplace;
}

export default function GrammarHighlightPlugin({
  textId,
  docId,
  suggestions = [],
  visibleLineType = "red",
  activeSuggestionId = "",
  onSuggestionSelect,
  replacementRequest,
  onReplacementApplied,
}) {
  const [editor] = useLexicalComposerContext();
  const [editorVersion, setEditorVersion] = useState(0);
  const matchRecordsRef = useRef([]);
  const lastAppliedRequestRef = useRef(null);
  const previousActiveSuggestionIdRef = useRef("");

  useEffect(() => {
    return editor.registerUpdateListener(() => {
      setEditorVersion((value) => value + 1);
    });
  }, [editor]);

  useEffect(() => {
    const rootElement = editor.getRootElement();

    if (!rootElement || typeof CSS === "undefined" || !CSS.highlights) {
      matchRecordsRef.current = [];
      return undefined;
    }

    const { text, mappings } = buildDomTextIndex(rootElement);
    const rangesByHighlight = new Map();
    const nextMatchRecords = [];

    suggestions.forEach((suggestion) => {
      const suggestionLineType = normalizeLineType(
        suggestion.lineType || suggestion.line_type
      );

      if (suggestionLineType !== visibleLineType) {
        return;
      }

      const matches = resolveSuggestionMatches(text, suggestion, textId, docId);
      const ranges = matches
        .map((match) => createRangeFromOffsets(mappings, match.start, match.end))
        .filter(Boolean);

      if (!ranges.length) {
        return;
      }

      nextMatchRecords.push({
        ...suggestion,
        matches,
      });

      const defaultHighlightName = getHighlightName(suggestionLineType, false);
      const activeHighlightName = getHighlightName(suggestionLineType, true);

      if (!rangesByHighlight.has(defaultHighlightName)) {
        rangesByHighlight.set(defaultHighlightName, []);
      }

      rangesByHighlight.get(defaultHighlightName).push(...ranges);

      if (suggestion.id === activeSuggestionId) {
        if (!rangesByHighlight.has(activeHighlightName)) {
          rangesByHighlight.set(activeHighlightName, []);
        }

        rangesByHighlight.get(activeHighlightName).push(...ranges);
      }
    });

    matchRecordsRef.current = nextMatchRecords;
    [
      "grammar-match-red",
      "grammar-match-blue",
      "grammar-match-green",
      "grammar-match-purple",
      "grammar-match-red-active",
      "grammar-match-blue-active",
      "grammar-match-green-active",
      "grammar-match-purple-active",
    ].forEach((highlightName) => {
      CSS.highlights.delete(highlightName);

      const ranges = rangesByHighlight.get(highlightName) || [];

      if (ranges.length) {
        CSS.highlights.set(highlightName, new Highlight(...ranges));
      }
    });

    const activeRange =
      rangesByHighlight.get("grammar-match-red-active")?.[0] ||
      rangesByHighlight.get("grammar-match-blue-active")?.[0] ||
      rangesByHighlight.get("grammar-match-green-active")?.[0] ||
      rangesByHighlight.get("grammar-match-purple-active")?.[0];

    const shouldScrollToActiveSuggestion =
      activeSuggestionId &&
      previousActiveSuggestionIdRef.current !== activeSuggestionId;

    if (activeRange && shouldScrollToActiveSuggestion) {
      activeRange.startContainer.parentElement?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }

    previousActiveSuggestionIdRef.current = activeSuggestionId;

    return () => {
      [
        "grammar-match-red",
        "grammar-match-blue",
        "grammar-match-green",
        "grammar-match-purple",
        "grammar-match-red-active",
        "grammar-match-blue-active",
        "grammar-match-green-active",
        "grammar-match-purple-active",
      ].forEach((highlightName) => {
        CSS.highlights.delete(highlightName);
      });
    };
  }, [activeSuggestionId, editor, editorVersion, suggestions, visibleLineType]);

  useEffect(() => {
    const rootElement = editor.getRootElement();

    if (!rootElement) {
      return undefined;
    }

    const handleClick = (event) => {
      const range =
        document.caretRangeFromPoint?.(event.clientX, event.clientY) || null;
      const textNode = range?.startContainer;

      if (!textNode || textNode.nodeType !== Node.TEXT_NODE) {
        return;
      }

      const { mappings } = buildDomTextIndex(rootElement);
      const mapping = mappings.find((item) => item.node === textNode);

      if (!mapping) {
        return;
      }

      const offset =
        mapping.start + Math.min(range.startOffset, textNode.textContent.length);

      const clickedMatch = matchRecordsRef.current.find((record) =>
        record.matches.some(
          (match) => offset >= match.start && offset <= match.end
        )
      );

      onSuggestionSelect?.(clickedMatch?.id || "");
    };

    rootElement.addEventListener("click", handleClick);

    return () => {
      rootElement.removeEventListener("click", handleClick);
    };
  }, [editor, onSuggestionSelect]);

  useEffect(() => {
    if (!replacementRequest?.requestId) {
      return;
    }

    if (lastAppliedRequestRef.current === replacementRequest.requestId) {
      return;
    }

    const suggestion = suggestions.find(
      (item) => item.id === replacementRequest.suggestionId
    );

    if (!suggestion?.suggestion) {
      onReplacementApplied?.(
        replacementRequest.requestId,
        false,
        replacementRequest.suggestionId
      );
      lastAppliedRequestRef.current = replacementRequest.requestId;
      return;
    }

    const didReplace = replaceTextInEditor(editor, suggestion, textId, docId);
    onReplacementApplied?.(
      replacementRequest.requestId,
      didReplace,
      replacementRequest.suggestionId
    );
    lastAppliedRequestRef.current = replacementRequest.requestId;
  }, [editor, onReplacementApplied, replacementRequest, suggestions]);

  return null;
}
