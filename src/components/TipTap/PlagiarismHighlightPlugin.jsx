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

function normalizeSegment(segment = "") {
  return segment.trim().replace(/\s+/g, " ").toLowerCase();
}

function collectSegments(matchedSources = []) {
  const segmentMap = new Map();

  matchedSources.forEach((source) => {
    source.matched_segments?.forEach((segment) => {
      const normalized = normalizeSegment(segment);

      if (!normalized) {
        return;
      }

      if (!segmentMap.has(normalized)) {
        segmentMap.set(normalized, {
          text: segment,
          normalized,
          urls: new Set(),
        });
      }

      segmentMap.get(normalized).urls.add(source.url);
    });
  });

  return Array.from(segmentMap.values()).map((segment) => ({
    ...segment,
    urls: Array.from(segment.urls),
  }));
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

function findSegmentMatches(text, segment) {
  if (!text || !segment) {
    return [];
  }

  const matches = [];
  const lowerText = text.toLowerCase();
  const lowerSegment = segment.toLowerCase();
  let startIndex = 0;

  while (startIndex < lowerText.length) {
    const nextIndex = lowerText.indexOf(lowerSegment, startIndex);

    if (nextIndex === -1) {
      break;
    }

    matches.push({
      start: nextIndex,
      end: nextIndex + lowerSegment.length,
    });
    startIndex = nextIndex + lowerSegment.length;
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

export default function PlagiarismHighlightPlugin({
  matchedSources = [],
  activeMatchedSegment = "",
  onMatchedSegmentSelect,
}) {
  const [editor] = useLexicalComposerContext();
  const matchRecordsRef = useRef([]);
  const [editorVersion, setEditorVersion] = useState(0);
  const segments = useMemo(() => collectSegments(matchedSources), [matchedSources]);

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
    const allRanges = [];
    const activeRanges = [];
    const normalizedActiveSegment = normalizeSegment(activeMatchedSegment);
    const nextMatchRecords = [];

    segments.forEach((segment) => {
      const matches = findSegmentMatches(text, segment.text);
      const ranges = matches
        .map((match) => createRangeFromOffsets(mappings, match.start, match.end))
        .filter(Boolean);

      if (!ranges.length) {
        return;
      }

      nextMatchRecords.push({
        ...segment,
        matches,
      });
      allRanges.push(...ranges);

      if (segment.normalized === normalizedActiveSegment) {
        activeRanges.push(...ranges);
      }
    });

    matchRecordsRef.current = nextMatchRecords;
    CSS.highlights.set("plagiarism-match", new Highlight(...allRanges));
    CSS.highlights.set("plagiarism-match-active", new Highlight(...activeRanges));

    if (activeRanges[0]) {
      activeRanges[0].startContainer.parentElement?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }

    return () => {
      CSS.highlights.delete("plagiarism-match");
      CSS.highlights.delete("plagiarism-match-active");
    };
  }, [activeMatchedSegment, editor, editorVersion, segments]);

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

      onMatchedSegmentSelect?.(clickedMatch?.text || "");
    };

    rootElement.addEventListener("click", handleClick);

    return () => {
      rootElement.removeEventListener("click", handleClick);
    };
  }, [editor, onMatchedSegmentSelect]);

  return null;
}
