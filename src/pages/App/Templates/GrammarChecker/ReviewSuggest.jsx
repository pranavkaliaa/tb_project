import { useMemo } from "react";

const FILTERS = [
  {
    id: "red",
    label: "Correctness",
    description: "Grammar, spelling, and article usage",
    accent: "bg-red-500",
    badge: "bg-red-100 text-red-700",
  },
  {
    id: "blue",
    label: "Clarity",
    description: "Sentence rewrites and readability",
    accent: "bg-blue-500",
    badge: "bg-blue-100 text-blue-700",
  },
  {
    id: "green",
    label: "Vocab",
    description: "Word choice and stronger vocabulary",
    accent: "bg-emerald-500",
    badge: "bg-emerald-100 text-emerald-700",
  },
  {
    id: "purple",
    label: "Tone",
    description: "Tone, delivery, and voice",
    accent: "bg-purple-500",
    badge: "bg-purple-100 text-purple-700",
  },
  
];

function normalizeLineType(lineType = "") {
  if (["red", "blue", "green", "purple"].includes(lineType)) {
    return lineType;
  }

  return "gray";
}

function ReviewSuggest({
  suggestions = [],
  activeSuggestionId = "",
  onSuggestionSelect,
  onSuggestionApply,
  activeFilter = "red",
  onActiveFilterChange,
}) {
  const categorizedSuggestions = useMemo(() => {
    return suggestions.reduce(
      (result, item) => {
        const key = normalizeLineType(item.lineType || item.line_type);
        result[key].push(item);
        return result;
      },
      {
        red: [],
        blue: [],
        green: [],
        purple: [],
        gray: [],
      }
    );
  }, [suggestions]);

  const filteredSuggestions = categorizedSuggestions[activeFilter] || [];

  if (!suggestions.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
        Start typing in the editor to receive grammar suggestions here.
      </div>
    );
  }

  return (
    <div className="overflow-hidden mb-6 rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2">
          <h2 className="text-2xl font-semibold text-slate-900">
            Review suggestions
          </h2>
          <span className="rounded-full bg-slate-500 px-2 py-0.5 text-xs font-semibold text-white">
            {suggestions.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-4 border-b border-slate-200">
        {FILTERS.map((filter) => {
          const isActive = activeFilter === filter.id;
          const count = categorizedSuggestions[filter.id]?.length || 0;

          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => onActiveFilterChange?.(filter.id)}
              className={`border-r border-slate-200 px-3 py-4 text-left transition last:border-r-0 ${
                isActive ? "bg-slate-50" : "bg-white hover:bg-slate-50/70"
              }`}
            >
              <div className={`mb-2 h-1.5 w-12 rounded-full ${filter.accent}`} />
              <p className="text-md -ml-2 font-medium text-slate-700">{filter.label}</p>
              <p className="text-xs text-slate-400">{count} suggestions</p>
            </button>
          );
        })}
      </div>

      <div className=" space-y-3 overflow-auto px-5 py-4">
        {filteredSuggestions.length ? null : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-500">
            No suggestions in this category for the current text.
          </div>
        )}

        {filteredSuggestions.map((item) => {
        const isActive = item.id === activeSuggestionId;
        const lineType = normalizeLineType(item.lineType || item.line_type);
        const filterMeta =
          FILTERS.find((filter) => filter.id === lineType) || FILTERS[0];

        return (
          <div
            key={item.id}
            onClick={() => onSuggestionSelect?.(item.id)}
            className={`w-full cursor-pointer border-b border-slate-200 pb-4 text-left transition last:border-b-0 ${
              isActive
                ? "rounded-2xl border border-[#F75384] bg-[#fff1f5] px-4 pt-4 shadow-sm"
                : "px-1 pt-1 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${filterMeta.badge}`}
                  >
                    {filterMeta.label}
                  </span>
                  <span className="text-sm text-slate-500">
                    {filterMeta.description}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  {item.message}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {item.original ? (
                    <span className="rounded-full bg-red-100 px-3 py-1 text-red-700 line-through">
                      {item.original?.slice(0, 30)+"..."}
                    </span>
                  ) : null}
                  {item.suggestion ? (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-700">
                      {item.suggestion?.slice(0, 30)+"..."}
                    </span>
                  ) : null}
                </div>
                {item.replacements?.length > 1 ? (
                  <p className="text-xs text-slate-500">
                    Alternatives: {item.replacements.slice(1).join(", ")}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onSuggestionApply?.(item);
                  console.log("Apply clicked for suggestion:", item);
                }}
                disabled={!item.suggestion}
                className="rounded-lg bg-gradient-to-r from-[#0c8f78] to-[#12a38a] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Accept
              </button>
            </div>
          </div>
        );
        })}
      </div>
    </div>
  );
}

export default ReviewSuggest;
