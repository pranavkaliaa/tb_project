function ReviewSuggest({
  suggestions = [],
  activeSuggestionId = "",
  onSuggestionSelect,
  onSuggestionApply,
}) {
  const colorClasses = {
    red: "bg-red-100 text-red-700",
    blue: "bg-blue-100 text-blue-700",
    green: "bg-emerald-100 text-emerald-700",
    purple: "bg-purple-100 text-purple-700",
  };

  if (!suggestions.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
        Start typing in the editor to receive grammar suggestions here.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {suggestions.map((item) => {
        const isActive = item.id === activeSuggestionId;
        const lineType = item.lineType || "red";
        const lineTypeClasses = colorClasses[lineType] || colorClasses.red;

        return (
          <div
            key={item.id}
            onClick={() => onSuggestionSelect?.(item.id)}
            className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
              isActive
                ? "border-[#F75384] bg-[#fff1f5] shadow-sm"
                : "border-slate-200 bg-white hover:border-[#fa9a92] hover:bg-rose-50/40"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold uppercase ${lineTypeClasses}`}
                  >
                    {lineType}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  {item.message}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {item.original ? (
                    <span className="rounded-full bg-red-100 px-3 py-1 text-red-700 line-through">
                      {item.original}
                    </span>
                  ) : null}
                  {item.suggestion ? (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-700">
                      {item.suggestion}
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
                }}
                disabled={!item.suggestion}
                className="rounded-lg bg-gradient-to-r from-[#F75384] to-[#fa9a92] px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Apply
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default ReviewSuggest;
