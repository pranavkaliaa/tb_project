import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getSelection } from "lexical";

export default function ActiveStatePlugin({ onChange }) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if (!selection) return;

        const text = selection.getTextContent();

        onChange({
          text,
          anchorOffset: selection.anchor.offset,
          focusOffset: selection.focus.offset,
        });
      });
    });
  }, [editor, onChange]);

  return null;
}