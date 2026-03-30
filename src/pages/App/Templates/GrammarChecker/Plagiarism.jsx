import { RefreshCw,TextWrap,ArrowUp } from "lucide-react";
import { useState } from "react";
import { checkPlagiarism } from "../../../../services/api";


function Plagiarism({ text }){
const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");


   const handleCheck = async () => {
    if (!text.trim()) {
      setError("Please enter some text in the editor first.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const { data } = await checkPlagiarism(text);
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to run plagiarism check.");
    } finally {
      setLoading(false);
    }
  };

  console.log(text);


    return(
     <div className="space-y-4 h-[310px] overflow-auto">
      <button
        onClick={handleCheck}
        disabled={loading}
        className="rounded-lg bg-gradient-to-r from-[#F75384] to-[#fa9a92] px-4 py-2 font-semibold text-white disabled:opacity-50"
      >
        {loading ? "Checking..." : "Check Plagiarism"}
      </button>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {result && (
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <p>AI Probability: {result.ai_probability}%</p>
          <p>Plagiarism Score: {result.plagiarism_score}%</p>

          <div>
            <p className="font-semibold">Matched Sources</p>
            {result.matched_sources?.length ? (
              <div className="space-y-2 mt-2">
                {result.matched_sources.map((source, index) => (
                  <div key={index} className="rounded-lg border p-3">
                    <p>{source.title || "Untitled source"}</p>
                    <p className="text-sm text-slate-500">
                      {source.url || "No URL available"}
                    </p>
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
    )
}


export default Plagiarism;