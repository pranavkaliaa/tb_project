import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  FORMAT_TEXT_COMMAND,
} from "lexical";

export default function Toolbar() {
  const [editor] = useLexicalComposerContext();

  return (
    <div className="flex gap-2 border-b p-2">
      <button onMouseDown={(e) => {
        e.preventDefault();
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold");
      }}>
        Bold
      </button>

      <button onMouseDown={(e) => {
        e.preventDefault();
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic");
      }}>
        Italic
      </button>

      <button onMouseDown={(e) => {
        e.preventDefault();
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, "underline");
      }}>
        Underline
      </button>
    </div>
  );
}