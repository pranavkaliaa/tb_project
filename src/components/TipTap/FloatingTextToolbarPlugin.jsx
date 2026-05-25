import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $findMatchingParent } from "@lexical/utils";
import { $isLinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import {
  Bold,
  Code2,
  Italic,
  Link2,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
} from "lucide-react";
import {
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_LOW,
  FORMAT_TEXT_COMMAND,
  SELECTION_CHANGE_COMMAND,
} from "lexical";

const INITIAL_STATE = {
  visible: false,
  top: 0,
  left: 0,
  isBold: false,
  isItalic: false,
  isUnderline: false,
  isStrikethrough: false,
  isSubscript: false,
  isSuperscript: false,
  isCode: false,
  isLink: false,
};

function ToolbarButton({ active, label, onMouseDown, children }) {
  return (
    <button
      type="button"
      onMouseDown={onMouseDown}
      title={label}
      aria-label={label}
      className={`flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm font-medium transition ${
        active
          ? "bg-slate-900 text-white"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {children}
    </button>
  );
}

export default function FloatingTextToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const [toolbarState, setToolbarState] = useState(INITIAL_STATE);

  useEffect(() => {
    const updateToolbar = () => {
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        const nativeSelection = window.getSelection();
        const rootElement = editor.getRootElement();
        const anchorNode = nativeSelection?.anchorNode;
        const lexicalAnchorNode = selection?.anchor.getNode();
        const linkNode =
          lexicalAnchorNode &&
          $findMatchingParent(lexicalAnchorNode, (node) => $isLinkNode(node));

        if (
          !$isRangeSelection(selection) ||
          selection.isCollapsed() ||
          !nativeSelection ||
          nativeSelection.rangeCount === 0 ||
          !rootElement ||
          !anchorNode ||
          !rootElement.contains(anchorNode)
        ) {
          setToolbarState(INITIAL_STATE);
          return;
        }

        const range = nativeSelection.getRangeAt(0);
        const rect = range.getBoundingClientRect();

        if (!rect.width && !rect.height) {
          setToolbarState(INITIAL_STATE);
          return;
        }

        setToolbarState({
          visible: true,
          top: Math.max(rect.top - 56, 12),
          left: rect.left + rect.width / 2,
          isBold: selection.hasFormat("bold"),
          isItalic: selection.hasFormat("italic"),
          isUnderline: selection.hasFormat("underline"),
          isStrikethrough: selection.hasFormat("strikethrough"),
          isSubscript: selection.hasFormat("subscript"),
          isSuperscript: selection.hasFormat("superscript"),
          isCode: selection.hasFormat("code"),
          isLink: Boolean(linkNode),
        });
      });
    };

    const unregisterUpdateListener = editor.registerUpdateListener(() => {
      updateToolbar();
    });

    const unregisterSelectionListener = editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        updateToolbar();
        return false;
      },
      COMMAND_PRIORITY_LOW
    );

    document.addEventListener("selectionchange", updateToolbar);
    window.addEventListener("resize", updateToolbar);
    window.addEventListener("scroll", updateToolbar, true);

    return () => {
      unregisterUpdateListener();
      unregisterSelectionListener();
      document.removeEventListener("selectionchange", updateToolbar);
      window.removeEventListener("resize", updateToolbar);
      window.removeEventListener("scroll", updateToolbar, true);
    };
  }, [editor]);

  if (!toolbarState.visible) {
    return null;
  }

  const applyFormat = (format) => (event) => {
    event.preventDefault();
    editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
  };

  const transformSelectedText = (transform) => (event) => {
    event.preventDefault();

    editor.update(() => {
      const selection = $getSelection();

      if (!$isRangeSelection(selection) || selection.isCollapsed()) {
        return;
      }

      const nextText = transform(selection.getTextContent());
      selection.insertText(nextText);
    });
  };

  const toggleLink = (event) => {
    event.preventDefault();

    if (toolbarState.isLink) {
      editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
      return;
    }

    const url = window.prompt("Enter link URL");

    if (!url) {
      return;
    }

    editor.dispatchCommand(TOGGLE_LINK_COMMAND, url);
  };

  return createPortal(
    <div
      style={{
        position: "fixed",
        top: toolbarState.top,
        left: toolbarState.left,
        transform: "translateX(-50%)",
      }}
      className="z-[999] flex items-center gap-1 rounded-2xl border border-slate-200 bg-white px-2 py-1.5 shadow-xl"
    >
      <ToolbarButton
        label="Bold"
        active={toolbarState.isBold}
        onMouseDown={applyFormat("bold")}
      >
        <Bold className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        active={toolbarState.isItalic}
        onMouseDown={applyFormat("italic")}
      >
        <Italic className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Underline"
        active={toolbarState.isUnderline}
        onMouseDown={applyFormat("underline")}
      >
        <Underline className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Strikethrough"
        active={toolbarState.isStrikethrough}
        onMouseDown={applyFormat("strikethrough")}
      >
        <Strikethrough className="h-4 w-4" />
      </ToolbarButton>

      <div className="mx-1 h-6 w-px bg-slate-200" />

      <ToolbarButton
        label="Subscript"
        active={toolbarState.isSubscript}
        onMouseDown={applyFormat("subscript")}
      >
        <Subscript className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Superscript"
        active={toolbarState.isSuperscript}
        onMouseDown={applyFormat("superscript")}
      >
        <Superscript className="h-4 w-4" />
      </ToolbarButton>

      <div className="mx-1 h-6 w-px bg-slate-200" />

      <ToolbarButton
        label="Uppercase"
        active={false}
        onMouseDown={transformSelectedText((text) => text.toUpperCase())}
      >
        <span className="text-xs font-semibold tracking-wide">ABC</span>
      </ToolbarButton>
      <ToolbarButton
        label="Lowercase"
        active={false}
        onMouseDown={transformSelectedText((text) => text.toLowerCase())}
      >
        <span className="text-xs font-semibold tracking-wide">abc</span>
      </ToolbarButton>
      <ToolbarButton
        label="Capitalize"
        active={false}
        onMouseDown={transformSelectedText((text) =>
          text.replace(/\b\w/g, (letter) => letter.toUpperCase())
        )}
      >
        <span className="text-xs font-semibold tracking-wide">Tt</span>
      </ToolbarButton>
      <ToolbarButton
        label="Code"
        active={toolbarState.isCode}
        onMouseDown={applyFormat("code")}
      >
        <Code2 className="h-4 w-4" />
      </ToolbarButton>

      <div className="mx-1 h-6 w-px bg-slate-200" />

      <ToolbarButton
        label={toolbarState.isLink ? "Remove Link" : "Add Link"}
        active={toolbarState.isLink}
        onMouseDown={toggleLink}
      >
        <Link2 className="h-4 w-4" />
      </ToolbarButton>
    </div>,
    document.body
  );
}
