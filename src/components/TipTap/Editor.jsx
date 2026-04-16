import { useState } from "react";
import { useEffect, useRef } from "react";

import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { ListNode, ListItemNode } from "@lexical/list";
import { LinkNode } from "@lexical/link";
import GrammarPlugin from "./GrammarPlugin";
import LoadContentPlugin from "./LoadContentPlugin";
import FloatingTextToolbarPlugin from "./FloatingTextToolbarPlugin";
import PlagiarismHighlightPlugin from "./PlagiarismHighlightPlugin";
import AiHighlightPlugin from "./AiHighlightPlugin";
import GrammarHighlightPlugin from "./GrammarHighlightPlugin";
import DraggableBlockPlugin from "./plugins/DraggableBlockPlugin";
import SaveHTMLPlugin from "./SaveHTMLPlugin";
import { saveDoc } from "../../services/api";



const theme = {
  text: {
    bold: "font-bold",
    italic: "italic",
    underline: "underline",
  },
  link: "text-sky-600 underline underline-offset-2",
};



export default function Editor({
  html,
  textId,
  docId,
  audience,
  tone,
  onGrammarUpdate,
  onGrammarStatusChange,
  onTextChange,
  grammarSuggestions = [],
  visibleGrammarFilter = "red",
  activeGrammarSuggestionId = "",
  onActiveGrammarSuggestionChange,
  pendingGrammarReplacement = null,
  onGrammarReplacementApplied,
  plagiarismSources = [],
  activeMatchedSegment = "",
  onMatchedSegmentSelect,
  aiSentences = [],
  activeAiSentence = "",
  onAiSentenceSelect,
}) {
  const [anchorElem, setAnchorElem] = useState(null);
  const saveTimeoutRef = useRef(null);
const [editorHtml, setEditorHtml] = useState("");
  const initialConfig = {
    namespace: "MyEditor",
    theme,
    onError(error) {
      console.error(error);
    },
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode],
  };


  useEffect(() => {
  if (!editorHtml) return;

  // Clear previous timer
  if (saveTimeoutRef.current) {
    clearTimeout(saveTimeoutRef.current);
  }

  // Set new timer (4 seconds)
  saveTimeoutRef.current = setTimeout(async () => {
    console.log("Auto-saving...", editorHtml);

    await saveDoc({
      doc_id: docId,
      content: editorHtml,
    });
  }, 3000);

  // Cleanup
  return () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
  };
}, [editorHtml]);


  const handleSave = async () => {
  console.log("Saving content:", editorHtml);

};

  return (
    <LexicalComposer initialConfig={initialConfig}>

            <button onClick={handleSave}>Save</button>
      <div className="min-h-screen bg-gray-100 py-10 oveflow-auto scrollbar-hide">
        <div
          ref={setAnchorElem}
          className="relative mx-auto min-h-[1056px] w-[816px] overflow-auto scrollbar-hide rounded-sm bg-white px-[72px] py-[24px] shadow-sm"
        >
          <RichTextPlugin
            contentEditable={
              <ContentEditable
                className="ContentEditable__root prose prose-lg max-w-none outline-none font-sans leading-7"
                spellCheck={false}
              />
            }
            placeholder={
              <div className="mx-auto max-w-[680px] text-gray-400">
                Start typing...
              </div>
            }
          />

          <HistoryPlugin />
          <LinkPlugin />
          <LoadContentPlugin html={html} />
          <FloatingTextToolbarPlugin />
          {anchorElem ? <DraggableBlockPlugin anchorElem={anchorElem} /> : null}
          <GrammarPlugin
            textId={textId}
            docId={docId}
            audience={audience}
            tone={tone}
            onGrammarUpdate={onGrammarUpdate}
            onGrammarStatusChange={onGrammarStatusChange}
            onTextChange={onTextChange}
            replacementRequest={pendingGrammarReplacement}
          />
          <GrammarHighlightPlugin
            suggestions={grammarSuggestions}
            visibleLineType={visibleGrammarFilter}
            activeSuggestionId={activeGrammarSuggestionId}
            onSuggestionSelect={onActiveGrammarSuggestionChange}
            replacementRequest={pendingGrammarReplacement}
            onReplacementApplied={onGrammarReplacementApplied}
          />
          <PlagiarismHighlightPlugin
            matchedSources={plagiarismSources}
            activeMatchedSegment={activeMatchedSegment}
            onMatchedSegmentSelect={onMatchedSegmentSelect}
          />
          <AiHighlightPlugin
            sentences={aiSentences}
            activeSentence={activeAiSentence}
            onSentenceSelect={onAiSentenceSelect}
          />
         <SaveHTMLPlugin
  onChange={(html) => {
    setEditorHtml(html); // updated editor HTML
  }}
/>
        </div>
      </div>
    </LexicalComposer>
  );
}
