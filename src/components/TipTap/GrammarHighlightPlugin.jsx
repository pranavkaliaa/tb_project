import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getRoot,
  $isElementNode,
  $isLineBreakNode,
  $isTextNode,
  $createRangeSelection, // <-- ADD THIS
  $setSelection,
  $getSelection,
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
  const words = target.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const flexibleTarget = words.map(escapeRegExp).join('\\s+');

  // 1. PRIMARY SEARCH: Strict word boundaries (Protects "in" from replacing "inside")
  const regexPattern = `(^|\\W)(${flexibleTarget})(?=\\W|$)`;
  const regex = new RegExp(regexPattern, 'gi');

  let match;
  while ((match = regex.exec(text)) !== null) {
    const prefixLength = match[1].length;
    const start = match.index + prefixLength;
    const actualMatchLength = match[2].length;

    matches.push({
      start: start,
      end: start + actualMatchLength,
    });
  }

  // 2. AGGRESSIVE FALLBACK: If regex fails (due to invisible chars, punctuation, etc), 
  // brute-force the search so the Accept button never dies.
  if (matches.length === 0) {
    const lowerText = text.toLowerCase();
    const lowerTarget = target.trim().toLowerCase();
    let idx = lowerText.indexOf(lowerTarget);

    while (idx !== -1) {
      matches.push({ start: idx, end: idx + lowerTarget.length });
      idx = lowerText.indexOf(lowerTarget, idx + lowerTarget.length);
    }
  }

  return matches;
}

function resolveSuggestionMatches(text, suggestion, textId, docId) {
  // If exact coordinates were provided, use them immediately
  if (
    suggestion.start !== null &&
    suggestion.end !== null &&
    suggestion.start !== undefined &&
    suggestion.end !== undefined
  ) {
    return [{ start: suggestion.start, end: suggestion.end }];
  }

  const originalText = suggestion.original || suggestion.original_text || "";
  let matches = [];

  // Try to find the match locally inside the specific sentence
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

      if (
        generatedId === suggestion.paragraph_id ||
        (safeLabel !== "sentence" && suggestion.paragraph_id.endsWith(`-${safeLabel}`))
      ) {
        sentenceText = sentence;
        sentenceOffset = text.indexOf(sentence, segmentData.index);
        break;
      }
      index++;
    }

    if (sentenceText) {
      const localStart = suggestion.local_start ?? suggestion.offset;
      const localEnd = suggestion.local_end ?? (suggestion.offset !== undefined && suggestion.length !== undefined ? suggestion.offset + suggestion.length : undefined);

      if (typeof localStart === "number" && typeof localEnd === "number") {
        matches = [{
          start: sentenceOffset + localStart,
          end: sentenceOffset + localEnd,
        }];
      } else {
        const localMatches = findAllMatches(sentenceText, originalText);
        matches = localMatches.map((match) => ({
          start: sentenceOffset + match.start,
          end: sentenceOffset + match.end,
        }));
      }
    }
  }

  // 3. FINAL FALLBACK: If sentence ID changed (user edited the text slightly),
  // search the entire document to find the word.
 // ❌ DO NOT fallback globally if paragraph_id exists
if (suggestion.paragraph_id) {
  return matches; // even if empty → DO NOT fallback
}

// ✅ Only fallback if NO paragraph_id at all
if (matches.length === 0) {
  matches = findAllMatches(text, originalText);
}

  return matches;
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

    let customText = "";
    const nodeMap = [];

    // 🔹 Build linear text + mapping
    const traverse = (node) => {
      if ($isTextNode(node)) {
        const nodeText = node.getTextContent();

        nodeMap.push({
          node,
          startOffset: customText.length,
          endOffset: customText.length + nodeText.length,
        });

        customText += nodeText;
      } else if ($isLineBreakNode(node)) {
        customText += "\n";
      } else if ($isElementNode(node)) {
        const children = node.getChildren();

        for (let i = 0; i < children.length; i++) {
          const child = children[i];
          traverse(child);

          // Maintain spacing between blocks
          if (
            $isElementNode(child) &&
            !child.isInline() &&
            i !== children.length - 1
          ) {
            customText += "\n\n";
          }
        }
      }
    };

    traverse(root);

    let globalStart = -1;
    let globalEnd = -1;

    // =========================================================
    // ✅ STEP 1: STRICT POSITION-BASED MATCH (BEST CASE)
    // =========================================================
    if (
      typeof suggestion.start === "number" &&
      typeof suggestion.end === "number"
    ) {
      globalStart = suggestion.start;
      globalEnd = suggestion.end;
    } else {
      // =========================================================
      // ⚠️ STEP 2: SAFE MATCH RESOLUTION (NO WRONG FALLBACK)
      // =========================================================
      const matches = resolveSuggestionMatches(
        customText,
        suggestion,
        textId,
        docId
      );

      if (!matches || matches.length === 0) {
        return; // ❗ SAFE EXIT (don't replace wrong word)
      }

      let bestMatch = null;

      if (matches.length === 1) {
        bestMatch = matches[0];
      } else {
        // 🔹 Try cursor-based disambiguation
        const selection = $getSelection();

        if (selection && selection.anchor) {
          let selectionOffset = -1;

          for (const item of nodeMap) {
            if (item.node.getKey() === selection.anchor.key) {
              selectionOffset = item.startOffset + selection.anchor.offset;
              break;
            }
          }

          if (selectionOffset !== -1) {
            let minDistance = Infinity;

            for (const match of matches) {
              const distance = Math.abs(match.start - selectionOffset);

              if (distance < minDistance) {
                minDistance = distance;
                bestMatch = match;
              }
            }
          }
        }
      }

      // ❗ If still ambiguous → DO NOT REPLACE
      if (!bestMatch) {
        return;
      }

      globalStart = bestMatch.start;
      globalEnd = bestMatch.end;
    }

    // =========================================================
    // ✅ STEP 3: MAP GLOBAL OFFSETS → LEXICAL NODES
    // =========================================================
    let startNode = null;
    let endNode = null;
    let startNodeOffset = 0;
    let endNodeOffset = 0;

    let prevItem = null;

    for (const item of nodeMap) {
      // Start node
      if (!startNode) {
        if (globalStart < item.startOffset) {
          startNode = item.node;
          startNodeOffset = 0;
        } else if (
          globalStart >= item.startOffset &&
          globalStart < item.endOffset
        ) {
          startNode = item.node;
          startNodeOffset = globalStart - item.startOffset;
        }
      }

      // End node
      if (!endNode) {
        if (globalEnd < item.startOffset && prevItem) {
          endNode = prevItem.node;
          endNodeOffset = prevItem.node.getTextContent().length;
        } else if (
          globalEnd > item.startOffset &&
          globalEnd <= item.endOffset
        ) {
          endNode = item.node;
          endNodeOffset = globalEnd - item.startOffset;
        }
      }

      prevItem = item;
    }

    // Fallback safety
    if (!startNode || !endNode) {
      return;
    }

    // =========================================================
    // ✅ STEP 4: ACTUAL REPLACEMENT (LEXICAL SAFE)
    // =========================================================
    const selection = $createRangeSelection();

    selection.anchor.set(
      startNode.getKey(),
      startNodeOffset,
      "text"
    );

    selection.focus.set(
      endNode.getKey(),
      endNodeOffset,
      "text"
    );

    $setSelection(selection);
    selection.insertText(suggestion.suggestion || "");

    didReplace = true;
  }, { tag: "ai-replacement" });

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
