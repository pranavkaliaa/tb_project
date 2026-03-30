import { useState } from "react";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import TabContext from "@mui/lab/TabContext";
import TabList from "@mui/lab/TabList";
import TabPanel from "@mui/lab/TabPanel";
import * as React from "react";
import { Label, Select } from "../../../../components";
import Plagiarism from "./Plagiarism";
import AiDetector from "./AiDetector";

function GrammarCheckerSideBar({
  grammarResults = [],
  grammarStatus,
  audienceOptions = [],
  selectedAudience = null,
  setSelectedAudience,
  toneOptions = [],
  selectedTone = null,
  setSelectedTone,
  editorText = "",
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = React.useState("1");

  const handleChange = (event, newValue) => {
    setValue(newValue);
  };

  return (
    <div className="h-[calc(100vh-120px)] bg-white">
      {open ? (
        <div className="flex h-full flex-col gap-4 px-2 py-4">
          <button
            className="rounded-lg bg-gradient-to-r from-[#F75384] to-[#fa9a92] px-2 py-1 font-semibold text-white"
            onClick={() => setOpen(!open)}
          >
            CORRECT WITH ASSISTANT
          </button>
          <p>
            <span className="font-base rounded-full bg-[#F75384] px-2 py-0.5 text-white">
              12
            </span>{" "}
            Critical
          </p>
          <p>
            <span className="font-base rounded-full bg-[#fa9a92] px-2 py-0.5 text-white">
              1
            </span>{" "}
            Advanced
          </p>

          {grammarResults.map((item, index) => (
  <div key={index} className="border-b py-3">
    <p className="font-medium">{item.message}</p>
    <p className="text-sm text-gray-500">
      {item.original} &gt; {item.suggestion}
    </p>
  </div>
))}

        </div>
      ) : (
        <div className="mx-2 w-[410px] pt-4">
          <button
            className="rounded-lg bg-gradient-to-r from-[#F75384] to-[#fa9a92] px-2 py-1 font-semibold text-white"
            onClick={() => setOpen(!open)}
          >
            Show Corrections
          </button>

          <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <Label
                htmlFor="grammar-audience"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Audience
              </Label>
              <Select
                id="grammar-audience"
                options={audienceOptions}
                selected={selectedAudience}
                onChange={setSelectedAudience}
                className="border-slate-200 bg-slate-50 text-slate-900"
              />
            </div>

            <div>
              <Label
                htmlFor="grammar-tone"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Tone
              </Label>
              <Select
                id="grammar-tone"
                options={toneOptions}
                selected={selectedTone}
                onChange={setSelectedTone}
                className="border-slate-200 bg-slate-50 text-slate-900"
              />
            </div>
          </div>

          {grammarStatus && (
            <p className="mt-3 text-sm text-slate-500">
              Status: {grammarStatus}
            </p>
          )}

          <Box sx={{ width: "100%", typography: "body1" }}>
            <TabContext value={value}>
              <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
                <TabList onChange={handleChange} aria-label="grammar sidebar tabs">
                  <Tab label="Review Suggestions" value="1" />
                  <Tab label="Check For AI text & plagiarism" value="2" />
                </TabList>
              </Box>
              <TabPanel value="1">
                <AiDetector />
              </TabPanel>
              <TabPanel value="2">
                <Plagiarism text={editorText}/>
              </TabPanel>
            </TabContext>
          </Box>
        </div>
      )}
    </div>
  );
}

export default GrammarCheckerSideBar;
