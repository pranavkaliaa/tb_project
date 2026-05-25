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

function buildParagraphs(text, textId, docId, previousLocked, previousTexts, isAiReplacement, nextLockedOut, nextTextsOut) {
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

  const rawSentences = Array.from(segmenter.segment(String(text || "")))
    .map((segmentData) => segmentData.segment.trim())
    .filter(Boolean);

  const payloadBase = textId || docId || "grammar";

  return rawSentences.map((sentence, index) => {
    const id = buildSentenceId(payloadBase, index, sentence);
    let isLocked = false;

    // 1. Keep previously locked sentences locked ONLY IF their exact text hasn't changed.
    // If a user types even one letter, previousTexts.has(sentence) becomes false, unlocking it.
    if (previousLocked.has(id) && previousTexts.has(sentence)) {
      isLocked = true;
    }
    // 2. Lock brand new text ONLY if it was introduced by clicking "Accept" (AI Replacement).
    else if (isAiReplacement) {
      isLocked = true;
    }

    // Save state for the next update cycle
    if (isLocked) {
      nextLockedOut.add(id);
    }
    nextTextsOut.add(sentence);

    return {
      id,
      text: sentence,
      locked: isLocked,
    };
  });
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
  initialState,         // <-- ADD PROP
  onGrammarStateChange,
  hasGrammarSuggestions
}) {
  const [editor] = useLexicalComposerContext();
  // <-- HYDRATE FROM DB ON LOAD
  const lockedSentencesRef = useRef(new Set(initialState?.locked_ids || []));
  const previousTextsRef = useRef(new Set(initialState?.previous_texts || []));

  // <-- 1. ADD THIS NEW REF TO PREVENT INFINITE LOOPS
  const isHydratedRef = useRef(false);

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

  // <-- 2. ADD THIS HYDRATION EFFECT
  useEffect(() => {
    console.log(isHydratedRef.current, "hydrated value")
    console.log(initialState, "initialState");
    // If we receive the state from the DB and haven't applied it yet...
    if (initialState && !isHydratedRef.current) {
      const hasLocks = initialState.locked_ids?.length > 0;
      const hasTexts = initialState.previous_texts?.length > 0;

      if (hasLocks || hasTexts) {
        // Hydrate the memory with the DB data
        lockedSentencesRef.current = new Set(initialState.locked_ids || []);
        previousTextsRef.current = new Set(initialState.previous_texts || []);
        isHydratedRef.current = true;

        // Force a re-evaluation to send the correct 'locked: true' state to the WebSocket
        editor.getEditorState().read(() => {
          const root = $getRoot();
          const text = root.getTextContent();
          if (!text.trim()) return;

          const nextLocked = new Set();
          const nextTexts = new Set();

          const paragraphs = buildParagraphs(
            text,
            textId,
            docId,
            lockedSentencesRef.current,
            previousTextsRef.current,
            isAiReplacement, // Not an AI replacement right now
            nextLocked,
            nextTexts
          );

          // Sync refs
          lockedSentencesRef.current = nextLocked;
          previousTextsRef.current = nextTexts;

          const nextPayload = {
            text_id: textId,
            document_id: docId,
            paragraphs: paragraphs,
            audience,
            tone,
          };

          latestPayloadRef.current = nextPayload;

          // Push the corrected payload to the backend
          if (socketRef.current?.readyState === WebSocket.OPEN) {
            const serializedPayload = JSON.stringify(nextPayload);
            socketRef.current.send(serializedPayload);
            lastSentPayloadRef.current = serializedPayload;
          }
        });
      }
    }
  }, [initialState, editor, textId, docId, audience, tone]);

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
    lastSentPayloadRef.current = "";

    // ❌ DO NOT clear accumulated suggestions
    // accumulatedSuggestionsRef.current = [];

    if (!preserveVisibleSuggestions) {
      // optional: don't clear UI either
      // emitSuggestions([]);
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

          // 🔥 LOCK ALL SENTENCES AFTER RESPONSE
          // =========================================================
          editor.getEditorState().read(() => {
            const root = $getRoot();
            const text = root.getTextContent();

            const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

            const sentences = Array.from(segmenter.segment(text))
              .map(s => s.segment.trim())
              .filter(Boolean);

            const payloadBase = textId || docId || "grammar";

            const newLocked = new Set();

            sentences.forEach((sentence, index) => {
              const id = buildSentenceId(payloadBase, index, sentence);
              newLocked.add(id);
            });

            lockedSentencesRef.current = newLocked;
          });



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

          // =========================================================
          // 🔥 ✅ NEW: LOCK SENTENCES ON RESPONSE
          // =========================================================
          const idsToLock = new Set();

          // Case 1: paragraph_id comes per suggestion
          suggestionsWithLineType.forEach((item) => {
            if (item.paragraph_id) {
              idsToLock.add(item.paragraph_id);
            }
          });

          // Case 2: fallback (single paragraph response)
          if (data.paragraph_id) {
            idsToLock.add(data.paragraph_id);
          }

          // Apply locks
          if (idsToLock.size > 0) {
            idsToLock.forEach((id) => {
              lockedSentencesRef.current.add(id);
            });

            // 🔁 Sync to parent / DB
            onGrammarStateChange?.({
              locked_ids: Array.from(lockedSentencesRef.current),
              previous_texts: Array.from(previousTextsRef.current),
            });
          }

          // =========================================================
          // 🔽 EXISTING LOGIC (unchanged)
          // =========================================================
          const baseSuggestions = accumulatedSuggestionsRef.current;

          const nextSuggestions = [...baseSuggestions];

          const seenKeys = new Set(
            baseSuggestions.map((item) => buildSuggestionKey(item))
          );

          suggestionsWithLineType.forEach((item) => {
            const key = buildSuggestionKey(item);

            if (seenKeys.has(key)) return;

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
    return editor.registerUpdateListener(({ editorState, tags }) => {
      // 2. CHECK FOR THE AI TAG
      const isAiReplacement = tags ? tags.has('ai-replacement') : false;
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
          lockedSentencesRef.current = new Set();
          previousTextsRef.current = new Set();
          return;
        }

        if (activeTextRef.current !== text) {
          activeTextRef.current = text;

          // ✅ DO NOT reset suggestions
          pendingFreshSuggestionsRef.current = true;

          // optional: just update status
          grammarStatusChangeRef.current?.("refreshing");
        }

        // Prepare memory for the next cycle
        const nextLocked = new Set();
        const nextTexts = new Set();;
        const paragraphs = buildParagraphs(
          text,
          textId,
          docId,
          lockedSentencesRef.current,
          previousTextsRef.current,
          isAiReplacement,
          nextLocked,
          nextTexts
        );
        lockedSentencesRef.current = nextLocked; // Store locks for the next keystroke
        previousTextsRef.current = nextTexts;

        onGrammarStateChange?.({
          locked_ids: Array.from(nextLocked),
          previous_texts: Array.from(nextTexts)
        });

        const unlockedParagraphs = paragraphs.filter(p => !p.locked);

        // ❗ Skip API call if nothing changed
        if (unlockedParagraphs.length === 0) {
          return;
        }

        const nextPayload = {
          text_id: textId,
          document_id: docId,
          paragraphs: unlockedParagraphs,
          audience,
          tone,
        };

        latestPayloadRef.current = nextPayload;

        if (debounceRef.current) {
          window.clearTimeout(debounceRef.current);
        }

        debounceRef.current = setTimeout(() => {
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
