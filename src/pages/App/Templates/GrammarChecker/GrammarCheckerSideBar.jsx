
import { SearchCode,MessageSquareCode,TextWrap,X } from "lucide-react";
import { useState } from "react";
import { Tooltip } from "@mui/material";
import AiChat from "./AiChat";
import Plagiarism from "./Plagiarism";
import AiDetector from "./AiDetector";
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import TabContext from '@mui/lab/TabContext';
import TabList from '@mui/lab/TabList';
import TabPanel from '@mui/lab/TabPanel';
 import * as React from 'react';


function GrammarCheckerSideBar(){
   const [showTooltip, setShowTooltip] = useState(false);
   const [openAi,setOpenAi] = useState(false);
   const [visiblePhraser,setVisiblePhraser] = useState(false);
   const [openAiDetector,setOpenAiDetector] = useState(false);
   const [open,setOpen] = useState(false);

 const [value, setValue] = React.useState('1');

  const handleChange = (event, newValue) => {
    setValue(newValue);
  };

    return(
   <div className="h-[calc(100vh-120px)] bg-white">
     {/* <div className="fixed top-20 right-4 z-[1015] flex h-fit">  */}
{/* 
      {openAi && 
        <div className="w-100 h-[calc(100vh-120px)] bg-white border px-3 py-2">
         <button onClick={()=>setOpenAi(false)}><X /></button>
         <AiChat/>
         </div>}

         {visiblePhraser && 
         <div className="w-100 h-[calc(100vh-120px)] bg-white border px-3 py-2">
         <button onClick={()=>setVisiblePhraser(false)}><X /></button>
         <Paraphraser/>
         </div>}

           {openAiDetector && 
         <div className="w-100 h-[calc(100vh-120px)] bg-white border px-3 py-2">
         <button onClick={()=>setOpenAiDetector(false)}><X /></button>
         <AiDetector/>
         </div>} */}



    {/* <div className={`
    flex flex-col 
    gap-40 items-start justify-center
    
  `}
   onMouseEnter={() => setShowTooltip(true)}
  onMouseLeave={() => setShowTooltip(false)}
  > */}
      
        {/* <div className={`flex flex-col bg-[#321236] border border-2 py-4 px-2 rounded-lg gap-4 `}>
             <Tooltip title="AI Chat" placement="left-start" open={showTooltip}  disableHoverListener
          disableFocusListener
          disableTouchListener
          >
             <button className="text-white" onClick={()=> {setOpenAi(true);
  setOpenAiDetector(false);
  setVisiblePhraser(false);}}><MessageSquareCode /></button>
          </Tooltip>
             <Tooltip title="AI Detector" placement="left-start" open={showTooltip}  disableHoverListener
          disableFocusListener
          disableTouchListener>
             <button className="text-white" onClick={()=> {setOpenAi(false);
  setOpenAiDetector(true);
  setVisiblePhraser(false);}}><SearchCode /></button>
          </Tooltip>
           <Tooltip title="Paraphraser" placement="left-start" open={showTooltip}>
             <button className="text-white" onClick={()=> {setOpenAi(false);
  setOpenAiDetector(false);
  setVisiblePhraser(true);}}><TextWrap /></button>
          </Tooltip>
        </div> */}

{open ? <div className={` h-full flex flex-col  py-4 px-2 gap-4 `}>
  <button className="px-2 py-1 rounded-lg bg-gradient-to-r from-[#F75384] text-white font-semibold to-[#fa9a92]" onClick={()=>setOpen(!open)}>CORRECT WITH ASSISTANT</button>
  <p><span className="font-base rounded-full bg-[#F75384] text-white px-2 py-0.5">12</span> Critical</p>
  <p><span className="font-base rounded-full bg-[#fa9a92] text-white px-2 py-0.5">1</span> Advanced</p>

</div> : 
<div className="w-[410px] mx-2 pt-4">
<button className="px-2 py-1 rounded-lg bg-gradient-to-r from-[#F75384] text-white font-semibold to-[#fa9a92]" onClick={()=>setOpen(!open)}>Show Corrections</button>

 <Box sx={{ width: '100%', typography: 'body1' }}>
      <TabContext value={value}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <TabList onChange={handleChange} aria-label="lab API tabs example">
            <Tab label="Review Suggestions" value="1" />
            <Tab label="Check For AI text & plagiarism" value="2" />
          
          </TabList>
        </Box>
        <TabPanel value="1"><AiDetector/></TabPanel>
        <TabPanel value="2"><Plagiarism/></TabPanel>
       
      </TabContext>
    </Box>
</div>
        }
        {/* </div>
       
    
       
    </div>  */}
    </div>
    )
}

export default GrammarCheckerSideBar;
