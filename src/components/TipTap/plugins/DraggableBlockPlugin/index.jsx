import { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { DraggableBlockPlugin_EXPERIMENTAL } from "@lexical/react/LexicalDraggableBlockPlugin";
import {
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
} from "@lexical/list";
import { $createHeadingNode, $createQuoteNode } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import {
  $createParagraphNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
} from "lexical";

import "./index.css";

const DRAGGABLE_BLOCK_MENU_CLASSNAME = "draggable-block-menu";
const DRAGGABLE_BLOCK_POPOVER_CLASSNAME = "draggable-block-popover";

function isOnMenu(element) {
  return Boolean(
    element.closest(
      `.${DRAGGABLE_BLOCK_MENU_CLASSNAME}, .${DRAGGABLE_BLOCK_POPOVER_CLASSNAME}`
    )
  );
}

function buildOptions(editor) {
  return [
    {
      key: "paragraph",
      label: "Paragraph",
      onSelect: () => {
        const selection = $getSelection();

        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createParagraphNode());
        }
      },
    },
    {
      key: "heading-1",
      label: "Heading 1",
      onSelect: () => {
        const selection = $getSelection();

        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createHeadingNode("h1"));
        }
      },
    },
    {
      key: "quote",
      label: "Quote",
      onSelect: () => {
        const selection = $getSelection();

        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createQuoteNode());
        }
      },
    },
    {
      key: "bullet-list",
      label: "Bulleted List",
      onSelect: () => {
        editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
      },
    },
    {
      key: "numbered-list",
      label: "Numbered List",
      onSelect: () => {
        editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
      },
    },
  ];
}

export default function DraggableBlockPlugin({ anchorElem = document.body }) {
  const [editor] = useLexicalComposerContext();
  const menuRef = useRef(null);
  const targetLineRef = useRef(null);
  const popupRef = useRef(null);
  const targetNodeKeyRef = useRef(null);
  const [menuPosition, setMenuPosition] = useState(null);
  const [isInsertMenuOpen, setIsInsertMenuOpen] = useState(false);
  const [targetNodeKey, setTargetNodeKey] = useState(null);
  const options = useMemo(() => buildOptions(editor), [editor]);

  useEffect(() => {
    if (!isInsertMenuOpen) {
      return undefined;
    }

    const handleOutsideClick = (event) => {
      if (
        popupRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }

      setIsInsertMenuOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isInsertMenuOpen]);

  const openInsertMenu = (event) => {
    event.preventDefault();
    event.stopPropagation();

    const rect = menuRef.current?.getBoundingClientRect();
    const activeTargetNodeKey = targetNodeKeyRef.current;

    if (!rect || !activeTargetNodeKey) {
      return;
    }

    setMenuPosition({
      top: rect.top + window.scrollY + rect.height + 8,
      left: rect.left + window.scrollX,
    });
    setTargetNodeKey(activeTargetNodeKey);
    setIsInsertMenuOpen(true);
  };

  const selectOption = (option) => {
    editor.update(() => {
      if (!targetNodeKey) {
        return;
      }

      const targetNode = $getNodeByKey(targetNodeKey);

      if (!targetNode) {
        return;
      }

      targetNode.select(0, 0);
      option.onSelect();
    });

    setIsInsertMenuOpen(false);
    editor.focus();
  };

  return (
    <>
      {isInsertMenuOpen && menuPosition
        ? ReactDOM.createPortal(
            <div
              ref={popupRef}
              className={DRAGGABLE_BLOCK_POPOVER_CLASSNAME}
              style={{
                position: "absolute",
                top: menuPosition.top,
                left: menuPosition.left,
                zIndex: 30,
              }}
            >
              {options.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className="draggable-block-popover-item"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    selectOption(option);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>,
            document.body
          )
        : null}

      <DraggableBlockPlugin_EXPERIMENTAL
        anchorElem={anchorElem}
        menuRef={menuRef}
        targetLineRef={targetLineRef}
        isOnMenu={isOnMenu}
        onElementChanged={(element) => {
          if (element) {
            editor.getEditorState().read(() => {
              const node = $getNearestNodeFromDOMNode(element);
              const nextKey = node?.getKey() ?? null;
              targetNodeKeyRef.current = nextKey;
              setTargetNodeKey(nextKey);
            });
          }

          if (!element) {
            setIsInsertMenuOpen(false);
            targetNodeKeyRef.current = null;
            setTargetNodeKey(null);
          }
        }}
        menuComponent={
          <div
            ref={menuRef}
            className={`${DRAGGABLE_BLOCK_MENU_CLASSNAME} flex items-center gap-1`}
          >
            <button
              type="button"
              className="draggable-block-action-button"
              aria-label="Insert block"
              onMouseDown={openInsertMenu}
            >
              +
            </button>
            <button
              type="button"
              className="draggable-block-drag-handle"
              aria-label="Drag block"
            >
              <span />
              <span />
            </button>
          </div>
        }
        targetLineComponent={
          <div ref={targetLineRef} className="draggable-block-target-line" />
        }
      />
    </>
  );
}
