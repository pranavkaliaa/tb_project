import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect, useRef } from "react";
import { $getRoot } from "lexical";
import { startGrammarStream } from "@/services/api";

const RECONNECT_DELAY_MS = 1500;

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
  audience = "General",
  tone = "Neutral",
  onGrammarUpdate,
  onGrammarStatusChange,
  onTextChange,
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
  const activeTextRef = useRef("");

  useEffect(() => {
    grammarUpdateRef.current = onGrammarUpdate;
  }, [onGrammarUpdate]);

  useEffect(() => {
    grammarStatusChangeRef.current = onGrammarStatusChange;
  }, [onGrammarStatusChange]);

  useEffect(() => {
    textChangeRef.current = onTextChange;
  }, [onTextChange]);

  const resetGrammarState = () => {
    accumulatedSuggestionsRef.current = [];
    lastSentPayloadRef.current = "";
    grammarUpdateRef.current?.([]);
  };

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
              }))
            : [];
          const nextSuggestions = [...accumulatedSuggestionsRef.current];
          const seenKeys = new Set(
            accumulatedSuggestionsRef.current.map((item) =>
              buildSuggestionKey(item)
            )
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
          grammarStatusChangeRef.current?.(data.status || "updated");
          grammarUpdateRef.current?.(nextSuggestions);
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

      clearReconnectTimeout();
      accumulatedSuggestionsRef.current = [];
      activeTextRef.current = "";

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
          resetGrammarState();
          grammarStatusChangeRef.current?.("idle");
          return;
        }

        if (activeTextRef.current !== text) {
          activeTextRef.current = text;
          resetGrammarState();
        }

        const nextPayload = {
          text_id: textId,
          text,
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
      audience,
      tone,
    };
    const serializedPayload = JSON.stringify(refreshedPayload);
    latestPayloadRef.current = refreshedPayload;

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(serializedPayload);
      lastSentPayloadRef.current = serializedPayload;
    }
  }, [audience, textId, tone]);

  return null;
}
