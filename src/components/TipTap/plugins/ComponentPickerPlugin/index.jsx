import React, { useCallback, useMemo, useState } from "react";

import { $createCodeNode } from "@lexical/code";
import {
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
} from "@lexical/list";
import { INSERT_EMBED_COMMAND } from "@lexical/react/LexicalAutoEmbedPlugin";
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from "@lexical/react/LexicalTypeaheadMenuPlugin";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createHeadingNode, $createQuoteNode } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";

import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
  FORMAT_ELEMENT_COMMAND,
} from "lexical";

import useModal from "../../hooks/useModal";

// ---------------- OPTION CLASS ----------------
export class ComponentPickerOption extends MenuOption {
  constructor(title, options) {
    super(title);
    this.title = title;
    this.keywords = options.keywords || [];
    this.icon = options.icon;
    this.onSelect = options.onSelect;
  }
}

// ---------------- MENU ITEM ----------------
export function ComponentPickerMenuItem({
  index,
  isSelected,
  onClick,
  onMouseEnter,
  option,
}) {
  let className = "p-2 cursor-pointer flex gap-2";

  if (isSelected) {
    className += " bg-gray-200";
  }

  return (
    <li
      key={option.key}
      className={className}
      onMouseEnter={onMouseEnter}
      onClick={onClick}
    >
      {option.icon}
      <span>{option.title}</span>
    </li>
  );
}

// ---------------- BASE OPTIONS ----------------
export function getBaseOptions(editor, showModal) {
  return [
    new ComponentPickerOption("Paragraph", {
      onSelect: () =>
        editor.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $setBlocksType(selection, () => $createParagraphNode());
          }
        }),
    }),

    new ComponentPickerOption("Heading 1", {
      onSelect: () =>
        editor.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $setBlocksType(selection, () => $createHeadingNode("h1"));
          }
        }),
    }),

    new ComponentPickerOption("Bulleted List", {
      onSelect: () =>
        editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND),
    }),

    new ComponentPickerOption("Numbered List", {
      onSelect: () =>
        editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND),
    }),

    new ComponentPickerOption("Check List", {
      onSelect: () =>
        editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND),
    }),

    new ComponentPickerOption("Quote", {
      onSelect: () =>
        editor.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $setBlocksType(selection, () => $createQuoteNode());
          }
        }),
    }),

    new ComponentPickerOption("Code", {
      onSelect: () =>
        editor.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $setBlocksType(selection, () => $createCodeNode());
          }
        }),
    }),

    new ComponentPickerOption("Align Center", {
      onSelect: () =>
        editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "center"),
    }),
  ];
}

// ---------------- MAIN PLUGIN ----------------
export default function ComponentPickerMenuPlugin() {
  const [editor] = useLexicalComposerContext();
  const [modal, showModal] = useModal();
  const [queryString, setQueryString] = useState(null);

  const checkForTriggerMatch = useBasicTypeaheadTriggerMatch("/", {
    allowWhitespace: true,
    minLength: 0,
  });

  const options = useMemo(() => {
    const baseOptions = getBaseOptions(editor, showModal);

    if (!queryString) return baseOptions;

    const regex = new RegExp(queryString, "i");

    return baseOptions.filter(
      (option) =>
        regex.test(option.title) ||
        option.keywords.some((k) => regex.test(k))
    );
  }, [editor, queryString, showModal]);

  const onSelectOption = useCallback(
    (selectedOption, nodeToRemove, closeMenu, matchingString) => {
      editor.update(() => {
        if (nodeToRemove) nodeToRemove.remove();
        selectedOption.onSelect(matchingString);
        closeMenu();
      });
    },
    [editor]
  );

  return (
    <>
      {modal}
      <LexicalTypeaheadMenuPlugin
        onQueryChange={setQueryString}
        onSelectOption={onSelectOption}
        triggerFn={checkForTriggerMatch}
        options={options}
      />
    </>
  );
}