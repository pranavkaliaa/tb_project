import { useState } from "react";
import Plagiarism from "./Plagiarism";
import AiDetector from "./AiDetector";
import { ChevronRight } from "lucide-react";
import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import ReviewSuggest from "./ReviewSuggest";

function classNames(...classes) {
  return classes.filter(Boolean).join(" ");
}

function GrammarCheckerSideBar({
  grammarResults = [],
  grammarStatus = "idle",
  activeSidebarTab = 0,
  onActiveSidebarTabChange,
  activeGrammarSuggestionId = "",
  onActiveGrammarSuggestionChange,
  onApplyGrammarSuggestion,
  activeGrammarFilter = "red",
  onActiveGrammarFilterChange,
  editorText = "",
  plagiarismResult = null,
  onPlagiarismResultChange,
  activeMatchedSegment = "",
  onMatchedSegmentSelect,
  aiDetectionResult = null,
  onAiDetectionResultChange,
  activeAiSentence = "",
  onActiveAiSentenceChange,
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex h-[calc(100vh-120px)] overflow-hidden bg-white">
      <div
        className={classNames(
          "overflow-hidden bg-white transition-all duration-300 ease-in-out",
          open ? "w-0 opacity-0" : "w-[220px] opacity-100"
        )}
      >
        <div className="flex h-full w-[220px] flex-col gap-4 border-r bg-white px-3 py-4">
        <button
          className="w-fit rounded-lg bg-gradient-to-r from-[#F75384] to-[#fa9a92] px-3 py-1.5 font-semibold text-white"
          onClick={() => setOpen(true)}
        >
          CORRECT WITH ASSISTANT
        </button>

        <p>
          <span className="font-base rounded-full bg-[#F75384] px-2 py-0.5 text-white">
            {grammarResults.length}
          </span>{" "}
          Critical
        </p>
        <p>
          <span className="font-base rounded-full bg-[#fa9a92] px-2 py-0.5 text-white">
            {grammarStatus}
          </span>{" "}
          Status
        </p>

        {grammarResults.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onActiveGrammarSuggestionChange?.(item.id);
              setOpen(true);
            }}
            className={`block w-full border-b py-3 text-left ${
              item.id === activeGrammarSuggestionId ? "bg-rose-50" : ""
            }`}
          >
            <p className="font-medium">{item.message}</p>
            <p className="text-sm text-gray-500">
              {item.original} &gt; {item.suggestion}
            </p>
          </button>
        ))}
      </div>
      </div>

      <div
        className={classNames(
          "h-full overflow-hidden bg-white transition-all duration-300 ease-in-out",
          open ? "w-[450px] border-l opacity-100" : "w-0 opacity-0"
        )}
      >
        <div className="flex h-full min-w-[450px] flex-col gap-4 px-2 py-4">
          <div className="flex justify-start ">
            <button
              className="rounded-lg  text-slate-700 transition-colors duration-200 hover:bg-slate-100"
              onClick={() => setOpen(false)}
              aria-label="Close grammar checker tabs"
            >
              <ChevronRight className="rotate-180" />
            </button>
          </div>

          <TabGroup
            selectedIndex={activeSidebarTab}
            onChange={onActiveSidebarTabChange}
          >
            <div className="mb-4 w-full rounded-lg bg-white px-2">
              <TabList className="flex space-x-1 rounded-xl bg-[#6A4262] p-1">
                <Tab
                  className={({ selected }) =>
                    classNames(
                      "w-full rounded-lg py-2.5 leading-5 md:text-md md:font-medium",
                      selected
                        ? "bg-gradient-to-r from-[#F75384] to-[#fa9a92] py-3 text-white shadow"
                        : "text-blue-50 hover:bg-white/[0.12] hover:text-white"
                    )
                  }
                >
                  Review Suggestions
                </Tab>
                 <Tab
                  className={({ selected }) =>
                    classNames(
                      "w-full rounded-lg py-2.5 leading-5 md:text-md md:font-medium",
                      selected
                        ? "bg-gradient-to-r from-[#F75384] to-[#fa9a92] py-3 text-white shadow"
                        : "text-blue-50 hover:bg-white/[0.12] hover:text-white"
                    )
                  }
                >
                  Check for AI text
                </Tab>
                <Tab
                  className={({ selected }) =>
                    classNames(
                      "w-full rounded-lg py-2.5 leading-5 md:text-md md:font-medium",
                      selected
                        ? "bg-gradient-to-r from-[#F75384] to-[#fa9a92] py-3 text-white shadow"
                        : "text-blue-50 hover:bg-white/[0.12] hover:text-white"
                    )
                  }
                >
                  Check for plagiarism
                </Tab>
              </TabList>
            </div>

            <div className="container min-w-full flex-1 overflow-auto rounded-lg px-6 min-h-[calc(95vh-theme(space.52))] max-h-[calc(95vh-theme(space.52))] max-xl:min-h-[calc(100vh-theme(space.40)-theme(space.2))] max-xl:max-h-[calc(100vh-theme(space.40)-theme(space.2))]">
              <TabPanels>
                <TabPanel>
                  <ReviewSuggest
                    suggestions={grammarResults}
                    activeSuggestionId={activeGrammarSuggestionId}
                    onSuggestionSelect={onActiveGrammarSuggestionChange}
                    onSuggestionApply={onApplyGrammarSuggestion}
                    activeFilter={activeGrammarFilter}
                    onActiveFilterChange={onActiveGrammarFilterChange}
                  />
                </TabPanel>
                <TabPanel>
                  <AiDetector
                    text={editorText}
                    result={aiDetectionResult}
                    onResultChange={onAiDetectionResultChange}
                    activeSentence={activeAiSentence}
                    onActiveSentenceChange={onActiveAiSentenceChange}
                  />
                </TabPanel>
                <TabPanel>
                  <Plagiarism
                    text={editorText}
                    result={plagiarismResult}
                    onResultChange={onPlagiarismResultChange}
                    activeMatchedSegment={activeMatchedSegment}
                    onMatchedSegmentSelect={onMatchedSegmentSelect}
                  />
                </TabPanel>
              </TabPanels>
            </div>
          </TabGroup>
        </div>
      </div>
    </div>
  );
}

export default GrammarCheckerSideBar;
