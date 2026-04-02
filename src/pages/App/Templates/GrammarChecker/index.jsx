import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import React, { useState } from "react";
import { useLocation, useParams } from "react-router";
import Editor from "../../../../components/TipTap/Editor";
import GrammarCheckerSideBar from "./GrammarCheckerSideBar";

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
  const html = location.state?.html || "";
  const [textId] = useState(() => id || crypto.randomUUID());
  const [selectedAudience, setSelectedAudience] = useState(audienceOptions[0]);
  const [selectedTone, setSelectedTone] = useState(toneOptions[1]);
  const [grammarResults, setGrammarResults] = useState([]);
  const [grammarStatus, setGrammarStatus] = useState("idle");
  const [editorText, setEditorText] = useState("");
  const [plagiarismResult, setPlagiarismResult] = useState(null);
  const [activeMatchedSegment, setActiveMatchedSegment] = useState("");
  const [aiDetectionResult, setAiDetectionResult] = useState(null);
  const [activeAiSentence, setActiveAiSentence] = useState("");


  return (
    <Layout title="Translator">
      <Section className="relative overflow-x-hidden pt-2">
        <div className="flex w-full items-start overflow-hidden">
          <div className="h-[calc(100vh-120px)] flex-1 overflow-auto scrollbar-hide">
            <Editor
              html={html}
              textId={textId}
              audience={selectedAudience.value}
              tone={selectedTone.value}
              onGrammarUpdate={setGrammarResults}
              onGrammarStatusChange={setGrammarStatus}
              onTextChange={setEditorText}
              plagiarismSources={plagiarismResult?.matched_sources || []}
              activeMatchedSegment={activeMatchedSegment}
              onMatchedSegmentSelect={setActiveMatchedSegment}
              aiSentences={aiDetectionResult?.sentences || []}
              activeAiSentence={activeAiSentence}
              onAiSentenceSelect={setActiveAiSentence}
            />
          </div>

          <GrammarCheckerSideBar
            grammarResults={grammarResults}
            grammarStatus={grammarStatus}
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
