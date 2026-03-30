import {
  LexicalComposer,
} from "@lexical/react/LexicalComposer";

import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { ListNode, ListItemNode } from "@lexical/list";
import { DraggableBlockPlugin_EXPERIMENTAL } from "@lexical/react/LexicalDraggableBlockPlugin";

import { useRef } from "react";

import Toolbar from "./Toolbar";
import GrammarPlugin from "./GrammarPlugin";
import LoadContentPlugin from "./LoadContentPlugin";

const theme = {
  text: {
    bold: "font-bold",
    italic: "italic",
    underline: "underline",
  },
};

export default function Editor({ html }) {
 const anchorElem = useRef(null);

  const initialConfig = {
    namespace: "MyEditor",
    theme,
    onError(error) {
      console.error(error);
    },
    nodes: [
      HeadingNode,
      QuoteNode,
      ListNode,
      ListItemNode,
    ],
  };

  return (
    <LexicalComposer initialConfig={initialConfig}>
      <div className="min-h-screen bg-gray-100 py-10 oveflow-auto">

        <div
          ref={anchorElem}
          className="w-[816px] min-h-[1056px] overflow-auto mx-auto bg-white shadow-sm rounded-sm px-[72px] py-[96px]"
        >

          <div className="mb-6">
            <Toolbar />
          </div>

          <RichTextPlugin
            contentEditable={
              <ContentEditable
                className="prose prose-lg max-w-none outline-none font-sans leading-7"
              />
            }
            placeholder={
              <div className="text-gray-400 max-w-[680px] mx-auto">
                Start typing...
              </div>
            }
          />

          <HistoryPlugin />
          <LoadContentPlugin html={html} />
          <GrammarPlugin />

          {/* 🔥 THIS ADDS + and ⋮⋮ */}
         {anchorElem.current && (
            <DraggableBlockPlugin_EXPERIMENTAL
              anchorElem={anchorElem.current}
            />
          )}

        </div>
      </div>
    </LexicalComposer>
  );
}