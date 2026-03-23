
import { SearchCode,MessageSquareCode,TextWrap,X } from "lucide-react";
import { useState } from "react";
import { Tooltip } from "@mui/material";
import AiChat from "./AiChat";
import Paraphraser from "./Paraphraser";
import AiDetector from "./AiDetector";


function GrammarCheckerSideBar(){
   const [showTooltip, setShowTooltip] = useState(false);
   const [openAi,setOpenAi] = useState(false);
   const [visiblePhraser,setVisiblePhraser] = useState(false);
   const [openAiDetector,setOpenAiDetector] = useState(false);
    return(
   
     <> 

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
         </div>}



    <div className={`
    flex flex-col 
    gap-40 items-center justify-center
    bg-[#f0f4fa] 
    w-16  
  `}
   onMouseEnter={() => setShowTooltip(true)}
  onMouseLeave={() => setShowTooltip(false)}
  >
      
        <div className={`flex flex-col bg-[#321236] border border-2 py-4 px-2 rounded-lg gap-4 `}>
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
        </div>
</div>
       
    
    </> 
    )
}

export default GrammarCheckerSideBar;