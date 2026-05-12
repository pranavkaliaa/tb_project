import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import { normalizeGrammarSuggestions } from "@/components/TipTap/grammarUtils";
import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router";
import Editor from "../../../../components/TipTap/Editor";
import GrammarCheckerSideBar from "./GrammarCheckerSideBar";
import { getDoc } from "../../../../services/api";


const audienceOptions = [
  { name: "General", value: "General" },
  { name: "Academic", value: "Academic" },
  { name: "Business", value: "Business" },
  { name: "Technical", value: "Technical" },
  { name: "Students", value: "Students" },
];

const toneOptions = [
  { name: "Neutral", value: "Neutral" },
  { name: "Professional", value: "Professional" },
  { name: "Formal", value: "Formal" },
  { name: "Friendly", value: "Friendly" },
  { name: "Confident", value: "Confident" },
];

function GrammarChecker() {
  const location = useLocation();
  const { id } = useParams();
  const [html, setHtml] = useState("");
  const [textId] = useState(() => id || crypto.randomUUID());
  const [selectedAudience, setSelectedAudience] = useState(audienceOptions[0]);
  const [selectedTone, setSelectedTone] = useState(toneOptions[1]);
  const [grammarResults, setGrammarResults] = useState([]);
  const [grammarStatus, setGrammarStatus] = useState("idle");
  const [activeSidebarTab, setActiveSidebarTab] = useState(0);
  const [activeGrammarSuggestionId, setActiveGrammarSuggestionId] = useState("");
  const [activeGrammarFilter, setActiveGrammarFilter] = useState("red");
  const [pendingGrammarReplacement, setPendingGrammarReplacement] = useState(null);
  const [editorText, setEditorText] = useState("");
  const [plagiarismResult, setPlagiarismResult] = useState(null);
  const [activeMatchedSegment, setActiveMatchedSegment] = useState("");
  const [aiDetectionResult, setAiDetectionResult] = useState(null);
  const [activeAiSentence, setActiveAiSentence] = useState("");
  const [gc, setGc] = useState();
  const [acceptedSuggestionIds, setAcceptedSuggestionIds] = useState(new Set());

  useEffect(() => {
    const getDocContent = async () => {
      try {
        const res = await getDoc(id);
        console.log(res.data);
        setHtml(res.data.content);
        setGc(res.data.grammar_state);
        const apiSuggestions = res.data.grammar_suggestions || [];

        const formatted = apiSuggestions.map((item, index) => ({
          ...item,
          id: item.id || `${item.original_text || item.original}-${item.suggestion || item.replacement}-${index}`,
          original: item.original_text || item.original,
          suggestion: item.suggestion || item.replacement,
          message: item.explanation || item.message || "",
          line_type: item.line_type || item.lineType || "red",
          paragraph_id: item.paragraph_id || "",
        }));

        // ✅ store in state
        setGrammarResults(formatted);
      }
      catch (err) {
        console.log(err);
      }
    }; getDocContent()
  }, []);

  console.log(grammarResults, "grammarResults");

  const normalizedGrammarResults = useMemo(() => {
    const normalized = normalizeGrammarSuggestions(grammarResults);

    return normalized.filter(
      (item) => !acceptedSuggestionIds.has(item.id)
    );
  }, [grammarResults, acceptedSuggestionIds]);

  const handleGrammarUpdate = (nextResults) => {
    const newResults = [...grammarResults];
    const existingIds = new Set(grammarResults.map((item) => item.id));

    nextResults.forEach((item) => {
      const itemId = item.id || `${item.original_text || item.original}-${item.suggestion || item.replacement}-${Date.now()}`;
      item.id = itemId;
      if (!existingIds.has(itemId)) {
        newResults.push(item);
        existingIds.add(itemId);
      }
    });

    setGrammarResults(newResults);

    const normalizedResults = normalizeGrammarSuggestions(newResults);

    setActiveGrammarSuggestionId((currentId) => {
      if (!currentId) {
        return "";
      }

      if (normalizedResults.some((item) => item.id === currentId)) {
        return currentId;
      }

      return "";
    });
  };

  const handleApplyGrammarSuggestion = (suggestion) => {
    if (!suggestion?.id) {
      return;
    }

    setActiveGrammarSuggestionId(suggestion.id);

    setPendingGrammarReplacement({
      requestId: `${suggestion.id}-${Date.now()}`,
      suggestionId: suggestion.id,
    });
  };

  const handleGrammarReplacementApplied = (
    requestId,
    wasApplied,
    suggestionId
  ) => {
    setPendingGrammarReplacement((currentRequest) =>
      currentRequest?.requestId === requestId ? null : currentRequest
    );

    if (!wasApplied) return;

    // ✅ mark as accepted
    setAcceptedSuggestionIds((prev) => new Set(prev).add(suggestionId));

    // ✅ remove from UI
    setGrammarResults((currentResults) =>
      currentResults.filter((item) => item.id !== suggestionId)
    );

    setActiveGrammarSuggestionId((currentId) =>
      currentId === suggestionId ? "" : currentId
    );
  };


  return (
    <Layout title="Translator">
      <Section className="relative overflow-x-hidden pt-2">
        <div className="flex w-full items-start overflow-hidden">
          <div className="h-[calc(100vh-120px)] flex-1 overflow-auto scrollbar-hide">
            <Editor
              html={html}
              textId={textId}
              docId={id}
              audience={selectedAudience.value}
              tone={selectedTone.value}
              onGrammarUpdate={handleGrammarUpdate}
              onGrammarStatusChange={setGrammarStatus}
              onTextChange={setEditorText}
              grammarSuggestions={
                activeSidebarTab === 0 ? normalizedGrammarResults : []
              }
              allGrammarSuggestions={normalizedGrammarResults}
              hasGrammarSuggestions={normalizedGrammarResults.length > 0}
              visibleGrammarFilter={activeGrammarFilter}
              activeGrammarSuggestionId={activeGrammarSuggestionId}
              onActiveGrammarSuggestionChange={setActiveGrammarSuggestionId}
              pendingGrammarReplacement={pendingGrammarReplacement}
              onGrammarReplacementApplied={handleGrammarReplacementApplied}
              plagiarismSources={
                activeSidebarTab === 2
                  ? plagiarismResult?.matched_sources || []
                  : []
              }
              activeMatchedSegment={activeMatchedSegment}
              onMatchedSegmentSelect={setActiveMatchedSegment}
              aiSentences={
                activeSidebarTab === 1 ? aiDetectionResult?.sentences || [] : []
              }
              activeAiSentence={activeAiSentence}
              onAiSentenceSelect={setActiveAiSentence}
              initialGrammarState={gc}
            />
          </div>

          <GrammarCheckerSideBar
            grammarResults={normalizedGrammarResults}
            grammarStatus={grammarStatus}
            activeSidebarTab={activeSidebarTab}
            onActiveSidebarTabChange={setActiveSidebarTab}
            activeGrammarSuggestionId={activeGrammarSuggestionId}
            onActiveGrammarSuggestionChange={setActiveGrammarSuggestionId}
            onApplyGrammarSuggestion={handleApplyGrammarSuggestion}
            activeGrammarFilter={activeGrammarFilter}
            onActiveGrammarFilterChange={setActiveGrammarFilter}
            audienceOptions={audienceOptions}
            selectedAudience={selectedAudience}
            setSelectedAudience={setSelectedAudience}
            toneOptions={toneOptions}
            selectedTone={selectedTone}
            setSelectedTone={setSelectedTone}
            editorText={editorText}
            plagiarismResult={plagiarismResult}
            onPlagiarismResultChange={setPlagiarismResult}
            activeMatchedSegment={activeMatchedSegment}
            onMatchedSegmentSelect={setActiveMatchedSegment}
            aiDetectionResult={aiDetectionResult}
            onAiDetectionResultChange={setAiDetectionResult}
            activeAiSentence={activeAiSentence}
            onActiveAiSentenceChange={setActiveAiSentence}
          />
        </div>
      </Section>
    </Layout>
  );
}

export default GrammarChecker;
