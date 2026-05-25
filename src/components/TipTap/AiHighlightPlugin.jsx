import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect, useMemo, useRef, useState } from "react";

import "./plagiarismHighlights.css";

const BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "LI",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "PRE",
]);

function normalizeSentence(sentence = "") {
  return sentence.trim().replace(/\s+/g, " ").toLowerCase();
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

    const isBlockElement = BLOCK_TAGS.has(node.nodeName);

    node.childNodes.forEach(walk);

    if (isBlockElement) {
      appendBreak();
    }
  };

  walk(rootElement);

  return { text, mappings };
}

function findSentenceMatches(text, sentence) {
  if (!text || !sentence) {
    return [];
  }

  const matches = [];
  const lowerText = text.toLowerCase();
  const lowerSentence = sentence.toLowerCase();
  let startIndex = 0;

  while (startIndex < lowerText.length) {
    const nextIndex = lowerText.indexOf(lowerSentence, startIndex);

    if (nextIndex === -1) {
      break;
    }

    matches.push({
      start: nextIndex,
      end: nextIndex + lowerSentence.length,
    });
    startIndex = nextIndex + lowerSentence.length;
  }

  return matches;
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

function getCaretFromClick(event) {
  if (document.caretPositionFromPoint) {
    const position = document.caretPositionFromPoint(event.clientX, event.clientY);

    if (position) {
      return {
        node: position.offsetNode,
        offset: position.offset,
      };
    }
  }

  if (document.caretRangeFromPoint) {
    const range = document.caretRangeFromPoint(event.clientX, event.clientY);

    if (range) {
      return {
        node: range.startContainer,
        offset: range.startOffset,
      };
    }
  }

  return null;
}

function getTextOffsetFromCaret(caret, mappings) {
  if (!caret?.node || caret.node.nodeType !== Node.TEXT_NODE) {
    return null;
  }

  const mapping = mappings.find((item) => item.node === caret.node);

  if (!mapping) {
    return null;
  }

  return mapping.start + Math.min(caret.offset, mapping.node.textContent.length);
}

function collectSentences(sentences = []) {
  const sentenceMap = new Map();

  sentences.forEach((item) => {
    const normalized = normalizeSentence(item?.sentence);

    if (!normalized) {
      return;
    }

    if (!sentenceMap.has(normalized)) {
      sentenceMap.set(normalized, {
        sentence: item.sentence,
        normalized,
        label: item.label || "Unknown",
        ai_probability: item.ai_probability ?? 0,
      });
    }
  });

  return Array.from(sentenceMap.values());
}

export default function AiHighlightPlugin({
  sentences = [],
  activeSentence = "",
  onSentenceSelect,
}) {
  const [editor] = useLexicalComposerContext();
  const [editorVersion, setEditorVersion] = useState(0);
  const matchRecordsRef = useRef([]);
  const uniqueSentences = useMemo(() => collectSentences(sentences), [sentences]);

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
    const aiRanges = [];
    const humanRanges = [];
    const activeAiRanges = [];
    const activeHumanRanges = [];
    const normalizedActiveSentence = normalizeSentence(activeSentence);
    const nextMatchRecords = [];

    uniqueSentences.forEach((item) => {
      const matches = findSentenceMatches(text, item.sentence);
      const ranges = matches
        .map((match) => createRangeFromOffsets(mappings, match.start, match.end))
        .filter(Boolean);

      if (!ranges.length) {
        return;
      }

      const isAi = item.label?.toLowerCase() === "ai";

      nextMatchRecords.push({
        ...item,
        matches,
      });

      if (isAi) {
        aiRanges.push(...ranges);
      } else {
        humanRanges.push(...ranges);
      }

      if (item.normalized === normalizedActiveSentence) {
        if (isAi) {
          activeAiRanges.push(...ranges);
        } else {
          activeHumanRanges.push(...ranges);
        }
      }
    });

    matchRecordsRef.current = nextMatchRecords;
    CSS.highlights.set("ai-text-match", new Highlight(...aiRanges));
    CSS.highlights.set("human-text-match", new Highlight(...humanRanges));
    CSS.highlights.set("ai-text-match-active", new Highlight(...activeAiRanges));
    CSS.highlights.set("human-text-match-active", new Highlight(...activeHumanRanges));

    const firstActiveRange = activeAiRanges[0] || activeHumanRanges[0];

    if (firstActiveRange) {
      firstActiveRange.startContainer.parentElement?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }

    return () => {
      CSS.highlights.delete("ai-text-match");
      CSS.highlights.delete("human-text-match");
      CSS.highlights.delete("ai-text-match-active");
      CSS.highlights.delete("human-text-match-active");
    };
  }, [activeSentence, editor, editorVersion, uniqueSentences]);

  useEffect(() => {
    const rootElement = editor.getRootElement();

    if (!rootElement) {
      return undefined;
    }

    const handleClick = (event) => {
      const caret = getCaretFromClick(event);
      const { mappings } = buildDomTextIndex(rootElement);
      const offset = getTextOffsetFromCaret(caret, mappings);

      if (offset === null) {
        return;
      }

      const clickedMatch = matchRecordsRef.current.find((record) =>
        record.matches.some(
          (match) => offset >= match.start && offset <= match.end
        )
      );

      onSentenceSelect?.(clickedMatch?.sentence || "");
    };

    rootElement.addEventListener("click", handleClick);

    return () => {
      rootElement.removeEventListener("click", handleClick);
    };
  }, [editor, onSentenceSelect]);

  return null;
}
