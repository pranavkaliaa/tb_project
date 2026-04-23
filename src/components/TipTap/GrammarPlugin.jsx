import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect, useRef } from "react";
import { $getRoot } from "lexical";
import { startGrammarStream } from "@/services/api";

const RECONNECT_DELAY_MS = 1500;
const SUGGESTION_EMIT_DELAY_MS = 120;

function buildSentenceId(baseId, index, sentence) {
  const safeLabel = String(sentence || "")
    .slice(0, 30)
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
  return `${baseId}-${index}-${safeLabel || "sentence"}`;
}

function buildParagraphs(text, textId, docId) {
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

  // Inside your parsing logic:
  const rawSentences = Array.from(segmenter.segment(String(text || "")))
    .map((segmentData) => segmentData.segment.trim())
    .filter(Boolean);

  const payloadBase = textId || docId || "grammar";

  return rawSentences.map((sentence, index) => ({
    id: buildSentenceId(payloadBase, index, sentence),
    text: sentence,
    locked: false,
  }));
}

function buildSuggestionKey(item = {}) {
  return [
    item?.id || "",
    item?.original_text || item?.original || item?.text || "",
    item?.suggestion || item?.replacement || "",
    item?.line_type || "",
    item?.offset ?? item?.start ?? "",
    item?.length ?? "",
  ].join("::");
}

export default function GrammarPlugin({
  textId,
  docId,
  audience = "General",
  tone = "Neutral",
  onGrammarUpdate,
  onGrammarStatusChange,
  onTextChange,
  replacementRequest,
}) {
  const [editor] = useLexicalComposerContext();
  const socketRef = useRef(null);
  const debounceRef = useRef(null);
  const latestPayloadRef = useRef(null);
  const lastSentPayloadRef = useRef("");
  const grammarUpdateRef = useRef(onGrammarUpdate);
  const grammarStatusChangeRef = useRef(onGrammarStatusChange);
  const textChangeRef = useRef(onTextChange);
  const reconnectTimeoutRef = useRef(null);
  const shouldReconnectRef = useRef(true);
  const accumulatedSuggestionsRef = useRef([]);
  const visibleSuggestionsRef = useRef([]);
  const activeTextRef = useRef("");
  const preserveSuggestionsUntilRefreshRef = useRef(false);
  const pendingFreshSuggestionsRef = useRef(false);
  const emitSuggestionsTimeoutRef = useRef(null);

  useEffect(() => {
    grammarUpdateRef.current = onGrammarUpdate;
  }, [onGrammarUpdate]);

  useEffect(() => {
    grammarStatusChangeRef.current = onGrammarStatusChange;
  }, [onGrammarStatusChange]);

  useEffect(() => {
    textChangeRef.current = onTextChange;
  }, [onTextChange]);

  const clearScheduledSuggestionEmit = () => {
    if (emitSuggestionsTimeoutRef.current) {
      window.clearTimeout(emitSuggestionsTimeoutRef.current);
      emitSuggestionsTimeoutRef.current = null;
    }
  };

  const emitSuggestions = (nextSuggestions) => {
    clearScheduledSuggestionEmit();
    visibleSuggestionsRef.current = nextSuggestions;
    grammarUpdateRef.current?.(nextSuggestions);
  };

  const scheduleSuggestionsEmit = (nextSuggestions) => {
    clearScheduledSuggestionEmit();
    emitSuggestionsTimeoutRef.current = window.setTimeout(() => {
      emitSuggestionsTimeoutRef.current = null;
      visibleSuggestionsRef.current = nextSuggestions;
      grammarUpdateRef.current?.(nextSuggestions);
    }, SUGGESTION_EMIT_DELAY_MS);
  };

  const resetGrammarState = ({ preserveVisibleSuggestions = false } = {}) => {
    accumulatedSuggestionsRef.current = [];
    lastSentPayloadRef.current = "";

    if (!preserveVisibleSuggestions) {
      emitSuggestions([]);
    }
  };

  useEffect(() => {
    if (!replacementRequest?.requestId) {
      return;
    }

    preserveSuggestionsUntilRefreshRef.current = true;
  }, [replacementRequest]);

  useEffect(() => {
    shouldReconnectRef.current = true;

    const clearReconnectTimeout = () => {
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    const connect = () => {
      clearReconnectTimeout();

      const ws = startGrammarStream({
        onOpen: () => {
          grammarStatusChangeRef.current?.("connected");

          if (!latestPayloadRef.current) {
            return;
          }

          const serializedPayload = JSON.stringify(latestPayloadRef.current);
          ws.send(serializedPayload);
          lastSentPayloadRef.current = serializedPayload;
        },
        onMessage: (data) => {
          const rawSuggestions = data.suggestions || data.matches || [];
          const suggestionsWithLineType = Array.isArray(rawSuggestions)
            ? rawSuggestions.map((item) => ({
              ...item,
              line_type: item?.line_type || data.line_type || "red",
              paragraph_id: item?.paragraph_id || data.paragraph_id,
              original: item?.original_text || item?.original || "",
              suggestion: item?.suggestion || item?.replacement || "",
            }))
            : [];
          const baseSuggestions = pendingFreshSuggestionsRef.current
            ? []
            : accumulatedSuggestionsRef.current;
          const nextSuggestions = [...baseSuggestions];
          const seenKeys = new Set(
            baseSuggestions.map((item) => buildSuggestionKey(item))
          );

          suggestionsWithLineType.forEach((item) => {
            const key = buildSuggestionKey(item);

            if (seenKeys.has(key)) {
              return;
            }

            seenKeys.add(key);
            nextSuggestions.push(item);
          });

          accumulatedSuggestionsRef.current = nextSuggestions;
          pendingFreshSuggestionsRef.current = false;
          preserveSuggestionsUntilRefreshRef.current = false;
          grammarStatusChangeRef.current?.(data.status || "updated");
          scheduleSuggestionsEmit(nextSuggestions);
        },
        onError: (message) => {
          console.error(message);
          grammarStatusChangeRef.current?.("error");
        },
        onClose: () => {
          if (socketRef.current === ws) {
            socketRef.current = null;
          }

          if (!shouldReconnectRef.current) {
            grammarStatusChangeRef.current?.("closed");
            return;
          }

          grammarStatusChangeRef.current?.("reconnecting");
          reconnectTimeoutRef.current = window.setTimeout(() => {
            connect();
          }, RECONNECT_DELAY_MS);
        },
      });

      socketRef.current = ws;
    };

    connect();

    return () => {
      shouldReconnectRef.current = false;

      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }

      clearScheduledSuggestionEmit();
      clearReconnectTimeout();
      accumulatedSuggestionsRef.current = [];
      visibleSuggestionsRef.current = [];
      activeTextRef.current = "";
      pendingFreshSuggestionsRef.current = false;
      preserveSuggestionsUntilRefreshRef.current = false;

      const currentSocket = socketRef.current;

      if (
        currentSocket &&
        (currentSocket.readyState === WebSocket.OPEN ||
          currentSocket.readyState === WebSocket.CONNECTING)
      ) {
        currentSocket.close();
      }

      socketRef.current = null;
    };
  }, [textId]);

  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const root = $getRoot();
        const text = root.getTextContent();
        const normalizedText = text.trim();
        textChangeRef.current?.(text);

        if (!normalizedText) {
          latestPayloadRef.current = null;
          activeTextRef.current = "";
          pendingFreshSuggestionsRef.current = false;
          preserveSuggestionsUntilRefreshRef.current = false;
          clearScheduledSuggestionEmit();
          resetGrammarState();
          grammarStatusChangeRef.current?.("idle");
          return;
        }

        if (activeTextRef.current !== text) {
          const shouldPreserveVisibleSuggestions =
            preserveSuggestionsUntilRefreshRef.current ||
            visibleSuggestionsRef.current.length > 0;

          activeTextRef.current = text;
          pendingFreshSuggestionsRef.current = true;
          resetGrammarState({
            preserveVisibleSuggestions: shouldPreserveVisibleSuggestions,
          });

          if (shouldPreserveVisibleSuggestions) {
            grammarStatusChangeRef.current?.("refreshing");
          }
        }

        const nextPayload = {
          text_id: textId,
          document_id: docId,
          paragraphs: buildParagraphs(text, textId, docId),
          audience,
          tone,
        };

        latestPayloadRef.current = nextPayload;

        if (debounceRef.current) {
          window.clearTimeout(debounceRef.current);
        }

        debounceRef.current = window.setTimeout(() => {
          const serializedPayload = JSON.stringify(nextPayload);

          if (serializedPayload === lastSentPayloadRef.current) {
            return;
          }

          if (socketRef.current?.readyState === WebSocket.OPEN) {
            socketRef.current.send(serializedPayload);
            lastSentPayloadRef.current = serializedPayload;
          }
        }, 500);
      });
    });
  }, [
    audience,
    docId,
    editor,
    textId,
    tone,
  ]);

  useEffect(() => {
    if (!latestPayloadRef.current) {
      return;
    }

    const refreshedPayload = {
      ...latestPayloadRef.current,
      text_id: textId,
      document_id: docId,
      audience,
      tone,
    };
    const serializedPayload = JSON.stringify(refreshedPayload);
    latestPayloadRef.current = refreshedPayload;

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(serializedPayload);
      lastSentPayloadRef.current = serializedPayload;
    }
  }, [audience, docId, textId, tone]);

  return null;
}
