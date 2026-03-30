import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect, useRef } from "react";
import { $getRoot } from "lexical";
import { startGrammarStream } from "@/services/api";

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

  useEffect(() => {
    const ws = startGrammarStream({
      onOpen: () => {
        onGrammarStatusChange?.("connected");

        if (!latestPayloadRef.current) {
          return;
        }

        const serializedPayload = JSON.stringify(latestPayloadRef.current);
        ws.send(serializedPayload);
        lastSentPayloadRef.current = serializedPayload;
      },
      onMessage: (data) => {
        onGrammarStatusChange?.(data.status || "updated");
        onGrammarUpdate?.(data.suggestions || data.matches || []);
      },
      onError: (message) => {
        console.error(message);
        onGrammarStatusChange?.("error");
      },
      onClose: () => {
        onGrammarStatusChange?.("closed");
      },
    });

    socketRef.current = ws;

    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }

      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [onGrammarStatusChange, onGrammarUpdate, textId]);

  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const root = $getRoot();
        const text = root.getTextContent().trim();
        onTextChange?.(text);

        if (!text) {
          latestPayloadRef.current = null;
          lastSentPayloadRef.current = "";
          onGrammarUpdate?.([]);
          onGrammarStatusChange?.("idle");
          return;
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
    onGrammarStatusChange,
    onGrammarUpdate,
    onTextChange,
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
