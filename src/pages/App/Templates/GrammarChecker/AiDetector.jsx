

import { GCLoader } from "../../../../components";
import { checkAiContent } from "../../../../services/api";
import { useState } from "react";
import GaugeChart from 'react-gauge-chart'

function AiDetector({
  text,
  result,
  onResultChange,
  activeSentence = "",
  onActiveSentenceChange,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const normalizedActiveSentence = activeSentence.trim().toLowerCase();

  const handleCheck = async () => {
    if (!text.trim()) {
      setError("Please enter some text in the editor first.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const { data } = await checkAiContent(text);
      onResultChange?.(data);
      onActiveSentenceChange?.("");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to run AI detection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-[520px] space-y-4 overflow-auto">
      <div className="flex flex-row items-center justify-center">
        <div className="flex-1 space-y-3">
          <p className="text-xl font-bold"> {loading ? "Checking for AI text..." : "AI Detector"}</p>
          <p className="text-slate-400">
           {loading ? " We're comparing your document to billions of web pages and academic papers, and detecting patterns often used by AI." 
           : "This tool analyzes writing patterns to determine if content is AI-generated or human-written."}
          </p>
        </div>
        {/* <img
          src={plagiarismImage}
          alt="Plagiarism Check"
          className="h-24 w-24 shrink-0 rounded-lg object-contain"
        /> */}
      </div>

      <button
        onClick={handleCheck}
        disabled={loading}
        className="rounded-lg bg-gradient-to-r from-[#F75384] to-[#fa9a92] px-4 py-2 font-semibold text-white disabled:opacity-50"
      >
        {loading ? "Checking..." : "Check Ai Content"}
      </button>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {loading &&   <div className="mt-10"><GCLoader/></div>}

      {!loading && result && (
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
           <p className="text-lg text-center"> Overall AI Probability</p>
                   <div className="w-full px-10">
                <GaugeChart
                  id="gauge-chart2"
                  nrOfLevels={20}
                  percent={(result?.overall_ai_probability ?? 0) / 100}
                  hideText={true}       
                  />
              </div>
              <p
            className={`font-bold text-center text-2xl ${
              (result?.overall_ai_probability ?? 0) > 70
                ? "text-red-500"
                : (result?.overall_ai_probability ?? 0) > 40
                ? "text-yellow-500"
                : "text-green-500"
            }`}
          >
           {result?.overall_ai_probability  ?? 0}%
          </p>
         

          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold">Sentence Analysis</p>
              <div className="flex gap-2 text-xs">
                <span className="rounded-full bg-green-100 px-2 py-1 font-medium text-green-700">
                  Human text
                </span>
                <span className="rounded-full bg-red-100 px-2 py-1 font-medium text-red-700">
                  AI text
                </span>
              </div>
            </div>

            {result.sentences?.length ? (
              <div className="mt-2 space-y-3">
                {result.sentences.map((item, index) => {
                  const isAi = item.label?.toLowerCase() === "ai";
                  const isActive =
                    item.sentence?.trim().toLowerCase() === normalizedActiveSentence;

                  return (
                    <button
                      key={`${item.sentence}-${index}`}
                      type="button"
                      onClick={() => onActiveSentenceChange?.(item.sentence || "")}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        isActive
                          ? isAi
                            ? "border-red-400 bg-red-50"
                            : "border-green-400 bg-green-50"
                          : isAi
                          ? "border-red-200 bg-red-50/60 hover:bg-red-50"
                          : "border-green-200 bg-green-50/60 hover:bg-green-50"
                      }`}
                      title="Highlight this sentence in the editor"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            isAi
                              ? "bg-red-100 text-red-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {item.label || "Unknown"}
                        </span>
                        <span
                          className={`text-sm font-semibold ${
                            isAi ? "text-red-600" : "text-green-600"
                          }`}
                        >
                          {(item.ai_probability ?? 0).toFixed(2)}%
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-700">
                        {item.sentence}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No sentence analysis found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AiDetector;
