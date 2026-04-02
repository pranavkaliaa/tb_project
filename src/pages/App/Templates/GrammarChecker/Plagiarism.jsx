import { ExternalLink } from "lucide-react";
import { useState } from "react";
import Skeleton from "@mui/material/Skeleton";
import { checkPlagiarism } from "../../../../services/api";
import plagiarismImage from "../../../../assets/magnifier.jpg";
import GaugeChart from 'react-gauge-chart'

function Plagiarism({
  text,
  result,
  onResultChange,
  activeMatchedSegment = "",
  onMatchedSegmentSelect,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const normalizedActiveSegment = activeMatchedSegment.trim().toLowerCase();

  const handleCheck = async () => {
    if (!text.trim()) {
      setError("Please enter some text in the editor first.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const { data } = await checkPlagiarism(text);
      onResultChange?.(data);
      onMatchedSegmentSelect?.("");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to run plagiarism check.");
    } finally {
      setLoading(false);
    }
  };

  const isSourceActive = (source) =>
    source.matched_segments?.some(
      (segment) => segment.trim().toLowerCase() === normalizedActiveSegment
    );

  return (
    <div className="h-[520px] space-y-4 overflow-auto">
      <div className="flex flex-row items-center justify-center">
        <div className="flex-1 space-y-3">
          <p className="text-xl font-bold">Checking for plagiarism and AI text...</p>
          <p className="text-slate-400">
            We're comparing your document to billions of web pages and academic
            papers, and detecting patterns often used by AI.
          </p>
        </div>
        <img
          src={plagiarismImage}
          alt="Plagiarism Check"
          className="h-24 w-24 shrink-0 rounded-lg object-contain"
        />
      </div>

      <button
        onClick={handleCheck}
        disabled={loading}
        className="rounded-lg bg-gradient-to-r from-[#F75384] to-[#fa9a92] px-4 py-2 font-semibold text-white disabled:opacity-50"
      >
        {loading ? "Checking..." : "Check Plagiarism"}
      </button>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {loading && (
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <Skeleton variant="text" width="45%" height={32} />
          <Skeleton variant="text" width="40%" height={28} />

          <div className="space-y-2 pt-2">
            <Skeleton variant="text" width="32%" height={28} />
            <Skeleton variant="rounded" height={72} />
            <Skeleton variant="rounded" height={72} />
          </div>
        </div>
      )}

      {!loading && result && (
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
        <p className="text-lg text-center"> Plagiarism Score</p>
         <div style={{ width: "300px" }} className="text-center">
      <GaugeChart
        id="gauge-chart2"
        nrOfLevels={20}
        percent={(result?.plagiarism_score ?? 0) / 100}
      />
    </div>
    <p
  className={`font-bold text-center text-2xl ${
    (result?.plagiarism_score ?? 0) > 70
      ? "text-red-500"
      : (result?.plagiarism_score ?? 0) > 40
      ? "text-yellow-500"
      : "text-green-500"
  }`}
>
 {result?.plagiarism_score ?? 0}%
</p>
          <div>
            <p className="font-semibold">Matched Sources</p>
            {result.matched_sources?.length ? (
              <div className="mt-2 space-y-3">
                {result.matched_sources.map((source, index) => (
                  <div
                    key={`${source.url}-${index}`}
                    className={`rounded-lg border p-3 transition-colors ${
                      isSourceActive(source)
                        ? "border-[#F75384] bg-rose-50"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col">
                      <p className="font-medium text-slate-700">
                        {source.matched_segments?.length || 0} matches found
                      </p>
                      <a
                        className={`inline-flex items-center gap-1 text-sm hover:underline ${
                          isSourceActive(source)
                            ? "font-semibold text-[#F75384]"
                            : "text-blue-500"
                        }`}
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span className="line-clamp-1 max-w-[220px]">
                          {source.url || "No URL available"}
                        </span>
                        <ExternalLink size={14} />
                      </a>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {source.matched_segments?.map((segment, segmentIndex) => {
                        const isActive =
                          segment.trim().toLowerCase() === normalizedActiveSegment;

                        return (
                          <button
                            key={`${source.url}-${segmentIndex}`}
                            type="button"
                            onClick={() => onMatchedSegmentSelect?.(segment)}
                            className={`rounded-full border px-3 py-1 text-left text-xs transition-colors ${
                              isActive
                                ? "border-[#F75384] bg-[#FDE7EE] text-[#B4235A]"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#F9A7BC] hover:bg-[#FFF1F5]"
                            }`}
                            title="Highlight this sentence in the editor"
                          >
                            {segment}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No matched sources found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}




export default Plagiarism;
