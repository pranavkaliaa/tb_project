import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { DraggableBlockPlugin_EXPERIMENTAL } from "@lexical/react/LexicalDraggableBlockPlugin";

import {
  $createParagraphNode,
  $createTextNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $isParagraphNode,
  $isTextNode,
} from "lexical";

import useModal from "../../hooks/useModal";
import {
  ComponentPickerMenuItem,
  getBaseOptions,
  getDynamicOptions,
} from "../ComponentPickerPlugin";

import "./index.css";

const DRAGGABLE_BLOCK_MENU_CLASSNAME = "draggable-block-menu";

function isOnMenu(element) {
  return !!element.closest(`.${DRAGGABLE_BLOCK_MENU_CLASSNAME}`);
}

export default function DraggableBlockPlugin({ anchorElem = document.body }) {
  const [editor] = useLexicalComposerContext();
  const [modal, showModal] = useModal();

  const menuRef = useRef(null);
  const pickerRef = useRef(null);
  const searchInputRef = useRef(null);
  const targetLineRef = useRef(null);

  const [draggableElement, setDraggableElement] = useState(null);
  const [pickerState, setPickerState] = useState(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [queryString, setQueryString] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [pickerPosition, setPickerPosition] = useState(null);

  // 🔥 Options
  const options = useMemo(() => {
    const baseOptions = getBaseOptions(editor, showModal);

    if (!queryString) return baseOptions;

    const regex = new RegExp(queryString, "i");

    return [
      ...getDynamicOptions(editor, queryString),
      ...baseOptions.filter(
        (option) =>
          regex.test(option.title) ||
          option.keywords.some((k) => regex.test(k))
      ),
    ];
  }, [editor, queryString, showModal]);

  // 🔥 Focus input
  useEffect(() => {
    if (isPickerOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isPickerOpen]);

  // 🔥 Fix index overflow
  useEffect(() => {
    if (!isPickerOpen || !options.length) return;

    setHighlightedIndex((i) =>
      Math.min(i, Math.max(options.length - 1, 0))
    );
  }, [isPickerOpen, options.length]);

  // 🔥 Close on outside click
  useEffect(() => {
    if (!isPickerOpen) return;

    const handleClickOutside = (e) => {
      if (
        (pickerRef.current && pickerRef.current.contains(e.target)) ||
        (menuRef.current && menuRef.current.contains(e.target))
      ) {
        return;
      }
      setIsPickerOpen(false);
      setPickerState(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isPickerOpen]);

  // 🔥 Select option
  const selectOption = useCallback(
    (option) => {
      if (!pickerState) {
        setIsPickerOpen(false);
        return;
      }

      setIsPickerOpen(false);

      editor.update(() => {
        const node = $getNodeByKey(pickerState.targetNodeKey);
        if (!node) return;

        const paragraph = $createParagraphNode();
        const textNode = $createTextNode("");

        paragraph.append(textNode);

        if (pickerState.insertBefore) {
          node.insertBefore(paragraph);
        } else {
          node.insertAfter(paragraph);
        }

        textNode.select();
        option.onSelect(queryString);

        const latest = paragraph.getLatest();
        if ($isParagraphNode(latest)) {
          const child = latest.getFirstChild();
          if (
            $isTextNode(child) &&
            child.getTextContent() === "" &&
            latest.getChildrenSize() === 1
          ) {
            latest.remove();
          }
        }
      });
    },
    [editor, pickerState, queryString]
  );

  // 🔥 Keyboard navigation
  useEffect(() => {
    if (!isPickerOpen) return;

    const handleKey = (e) => {
      if (!options.length) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((i) => (i + 1) % options.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex((i) =>
          i - 1 < 0 ? options.length - 1 : i - 1
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        selectOption(options[highlightedIndex]);
      } else if (e.key === "Escape") {
        setIsPickerOpen(false);
        setPickerState(null);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [highlightedIndex, isPickerOpen, options, selectOption]);

  // 🔥 Open picker
  function openComponentPicker(e) {
    if (!draggableElement) return;

    let targetNodeKey = null;

    editor.read(() => {
      const node = $getNearestNodeFromDOMNode(draggableElement);
      if (node) targetNodeKey = node.getKey();
    });

    if (!targetNodeKey) return;

    const rect = menuRef.current?.getBoundingClientRect();

    setPickerPosition(
      rect
        ? {
            left: rect.left + rect.width + window.scrollX + 8,
            top: rect.top + window.scrollY,
          }
        : null
    );

    setPickerState({
      insertBefore: e.altKey || e.ctrlKey,
      targetNodeKey,
    });

    setQueryString("");
    setHighlightedIndex(0);
    setIsPickerOpen(true);
  }

  return (
    <>
      {modal}

      {/* 🔥 Picker UI */}
      {isPickerOpen && pickerPosition &&
        ReactDOM.createPortal(
          <div
            ref={pickerRef}
            className="typeahead-popover draggable-block-component-picker"
            style={{
              position: "absolute",
              top: pickerPosition.top,
              left: pickerPosition.left,
              zIndex: 10,
            }}
          >
            <input
              ref={searchInputRef}
              value={queryString}
              onChange={(e) => setQueryString(e.target.value)}
              placeholder="Filter blocks..."
              className="border p-2 w-full"
            />

            <ul>
              {options.map((option, i) => (
                <ComponentPickerMenuItem
                  key={option.key}
                  index={i}
                  option={option}
                  isSelected={highlightedIndex === i}
                  onClick={() => {
                    setHighlightedIndex(i);
                    selectOption(option);
                  }}
                  onMouseEnter={() => setHighlightedIndex(i)}
                />
              ))}
            </ul>
          </div>,
          document.body
        )}

      {/* 🔥 MAIN DRAGGABLE BLOCK */}
      <DraggableBlockPlugin_EXPERIMENTAL
        anchorElem={anchorElem}
        menuRef={menuRef}
        targetLineRef={targetLineRef}
        isOnMenu={isOnMenu}
        onElementChanged={setDraggableElement}
        menuComponent={
          <div ref={menuRef} className="draggable-block-menu flex gap-2">
            <button
              className="bg-gray-200 px-2 rounded"
              onClick={openComponentPicker}
            >
              +
            </button>
            <div className="cursor-grab">⋮⋮</div>
          </div>
        }
        targetLineComponent={
          <div ref={targetLineRef} className="h-[2px] bg-blue-400" />
        }
      />
    </>
  );
}