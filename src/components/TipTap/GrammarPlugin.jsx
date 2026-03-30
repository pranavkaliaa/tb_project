import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect } from "react";
import {
  $getRoot,
  $createTextNode,
} from "lexical";

export default function GrammarPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const root = $getRoot();
        const text = root.getTextContent();

        // 🔥 Fake grammar check
        if (text.includes("teh")) {
          highlightWord(editor, "teh");
        }
      });
    });
  }, [editor]);

  return null;
}