import { Tab, TabGroup } from '@headlessui/react'
import { ChevronDown ,ChevronUp,ArrowRightLeft,Loader2} from 'lucide-react';
import { useState,useRef,useEffect } from 'react';
import SelectLanguages from '../../../../components/forms/SelectLanguages';
import { startRealTimeTextStream } from '../../../../services/api';
import data from '../../../../store/language';
import Tooltip from '@mui/material/Tooltip';
// const SOURCE_LANGS = ["auto", "English", "Hindi", "French"];
// const TARGET_LANGS = ["Danish"]; // Added a few common ones 




function RealTimeTrans(){

   
  const [detectLanguage,setDetectLanguage]= useState("Detect language");
    const [sourceText, setSourceText] = useState("");
    const [targetText, setTargetText] = useState("");
     const [sourceLang, setSourceLang] = useState("auto"); // or "auto"
      const [targetLang, setTargetLang] = useState("Danish");
      const [count,setCount] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(
    sourceLang === "auto" ? 0 : 1
  );
  const [selectedIndex2, setSelectedIndex2] = useState(
    targetLang === "Danish" ? 0 : 1
  );
  const [isToggle, setIsToggle] = useState(false); 
   
    const [isTranslating, setIsTranslating] = useState(false);
const [isTargetToggle,setIsTargetToggle] = useState(false);

    // -- Refs for Stream Management --
    const chunksRef = useRef({});
    const wsRef = useRef(null);
  const toggleRef = useRef(null);
    useEffect(() => {
    const handleClickOutside = (event) => {
      if (toggleRef.current && !toggleRef.current.contains(event.target)) {
        setIsToggle(false);
         setIsTargetToggle(false); // 🔴 turn OFF
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

    // -- Handler: Start Translation --

    useEffect(() => {
setSelectedIndex(sourceLang === "auto" ? 0 : 1);
setSelectedIndex2(targetLang === "Danish" ? 0 : 1);
}, [sourceLang,targetLang]);

const getLanguageNameFromCode = (code) => {
  const found = data.find((l) => l.code.includes(code));
  return found ? found.name : code;
};

 
    useEffect(() => {
        // 1. Don't translate if empty
        if (!sourceText.trim()) return;

        // 2. Set a timer to wait 1000ms (1 second) after the last keystroke
        const getData = setTimeout(() => {
            handleTranslate(); // Call your existing translate function
        }, 1000);

        // 3. Cleanup: If user types again before 1 second, cancel the timer
        return () => clearTimeout(getData);
    }, [sourceText, sourceLang, targetLang]);

    const handleTranslate = () => {
        if (!sourceText.trim()) return;
     
        setIsTranslating(true);
        setTargetText("");      // Clear previous output
        chunksRef.current = {}; // Reset chunk storage

        // Close any existing connection before starting a new one
        if (wsRef.current) {
            wsRef.current.close();
        }

        // Call the helper from api.js
        wsRef.current = startRealTimeTextStream(
            sourceText,
            sourceLang,
          [targetLang],
            {
              onMessage:(event)=>{
                console.log(event.data);
              },
                onChunk: (data) => {
                    // 1. Store the chunk by index (handles out-of-order arrival)
                    chunksRef.current[data.chunk_index] = data.text;

                    // 2. Reassemble the text in order
                    const sortedKeys = Object.keys(chunksRef.current).sort((a, b) => Number(a) - Number(b));
                    const fullText = sortedKeys.map(key => chunksRef.current[key]).join("");
                 
                    setTargetText(fullText);
                    console.log(data);
                },
                 
                onStatus: (data) => {
                // --- CHANGE 2: Handle FastText Codes ---
                // Backend sends: "Detected language: hin_Deva"
                if (data.message && data.message.includes("Detected language:")) {
                    const rawCode = data.message.split(":")[1].trim(); // Extract 'hin_Deva'
                    const readableName = getLanguageNameFromCode(rawCode); // Convert to 'Hindi'
                    setDetectLanguage(readableName ? `${readableName} - detected` : "Detected");
                    
                } else if (data.message) {
                    // Fallback for other status messages
                    // Only update if it looks like a language name, otherwise ignore status updates like "Translating..."
                    if (!data.message.includes("...")) {
                         setDetectLanguage(data.message);
                    }
                }
                console.log("Status from server:", data);
            },
                onComplete: () => {
                    setIsTranslating(false);
                    wsRef.current = null;
                },
                onError: (msg) => {
                    console.error("Translation Error:", msg);
                    setIsTranslating(false);
                    wsRef.current = null;
                },
                onClose: () => {
                    // Optional cleanup
                }
            }
        );
    };

  const handleTabChange = (index) => {
    setSelectedIndex(index);
    if (index === 0) {
      // Detect Language tab clicked
      setSourceLang("auto");
    } else {
      // Selected-language tab clicked: keep current sourceLang if already a language,
      // otherwise set a sensible default
      if (sourceLang === "auto") setSourceLang("English");
    }
  };
  const handleTabChange2 = (index) => {
    setSelectedIndex2(index);
    if (index === 0) {
      // Detect Language tab clicked
      setTargetLang("Danish")
    } else {
      // Selected-language tab clicked: keep current sourceLang if already a language,
      // otherwise set a sensible default
      if (targetLang === "Danish") setTargetLang("Hindi");
    }
  };

    const handleInputChange = (options)=>{
      setSourceLang(options.value);
      setIsToggle(false);
    }

 const handleTargetInputChange = (options)=>{
setTargetLang(options.value);
setIsTargetToggle(false);
 }

 const handleTextArea = (e)=>{
 
 setCount(e.target.value.length);
 if(e.target.value.length >= 1000){
  alert("Maximum Character limit reached . limit = 1000 ");
  return;
 }
 setSourceText(e.target.value);
 }

 const handleSwapLangauge = ()=>{
  if(sourceLang === "auto"){
    setTargetLang(detectLanguage.split("-")[0]);
    setSourceLang(targetLang);
    setTargetText(sourceText);
    setSourceText(targetText);
  }else{
setSourceLang(targetLang);
  setTargetLang(sourceLang);
  setTargetText(sourceText);
    setSourceText(targetText);
  }
  
  
 }

    return(
    <div className='relative w-full h-full' >

        <div className='w-full h-full flex flex-col md:flex-row  p-4  justify-center' >
            <div className='w-full md:w-1/2 h-full  flex-1'>
            <div className='flex flex-col gap-2 h-full'>
                <div className="h-10 w-full flex flex-row gap-4" ref={toggleRef}>
    
    <Tab.Group
        selectedIndex={selectedIndex}
        onChange={handleTabChange}
        defaultIndex={selectedIndex}
      >
        <Tab.List className="flex gap-4">
          <Tooltip  title="this will only work when text is more than 50 Characters" followCursor slotProps={{
    tooltip: {
      sx: {
        fontSize: "16px",        // 🔥 text size
        maxWidth: 400,           // 🔥 tooltip width
        padding: "12px 16px",    // 🔥 box size
        lineHeight: 1.6,
      },
    },
  }}>
      
    
          <Tab
            className={`
    relative  px-0 py-0 md:px-2 md:py-2
    ui-selected:text-[#F75384]
    ui-not-selected:text-white
    ${count <= 30 ? "opacity-50 cursor-not-allowed" : ""}
  `}
          >
            <span className="relative px-0 py-0  md:px-2 md:py-2">
              {detectLanguage}
              <span
                className="
                  absolute left-0 -bottom-1 w-full h-[2px] bg-[#F75384]
                  transition-all duration-300
                  ui-not-selected:scale-x-0
                  ui-selected:scale-x-100
                  origin-left
                "
              />
            </span>
          </Tab>
</Tooltip>

          <Tab
            className="
              relative px-2 py-2
              ui-selected:text-[#F75384]
              ui-not-selected:text-white
            "
          >
            <span className="relative px-2 py-2">
              {sourceLang === "auto" ? "English" : sourceLang}
              <span
                className="
                  absolute left-0 -bottom-1 w-full h-[2px] bg-[#F75384]
                  transition-all duration-300
                  ui-not-selected:scale-x-0
                  ui-selected:scale-x-100
                  origin-left
                "
              />
            </span>
          </Tab>
        </Tab.List>

        {/* Optional panels; keep empty or show preview */}
        <Tab.Panels>
          <Tab.Panel />
          <Tab.Panel />
        </Tab.Panels>
      </Tab.Group>
    <button className='px-2 rounded-full hover:bg-[#6A4262]' onClick={()=>setIsToggle(!isToggle)}>{isToggle?<ChevronUp className='h-6 w-6 text-white'/>:<ChevronDown className='h-6 w-6 text-white'/>}</button>
    

    </div>
    <div className='flex-1 h-full'>
        <textarea rows="5" cols="33" value={sourceText}
                                onChange={handleTextArea} maxlength="1000" required placeholder='Enter text to Translate' className='placeholder:text-gray-200 w-full text-lg p-4 bg-[#6A4262] border border-[#F75384] rounded-lg h-[150px]  md:h-90 text-gray-200'/>
    </div>
    <div className="w-full text-right px-3 "><p className='text-white'>Total Characters : {count}</p></div>
    </div>
    </div>


    {/* <div 
                                onClick={handleTranslate}
                                disabled={isTranslating}
                                className='absolute z- bottom-4 right-4 bg-[#F75384] hover:bg-[#d63d6b] text-white px-4 py-2 rounded-full shadow-lg disabled:opacity-50 flex items-center gap-2 transition-all z-10'
                            >
                                {isTranslating ? <Loader2 className="animate-spin h-5 w-5"/> : <ArrowRightLeft className="h-5 w-5"/>}
                                {isTranslating ? "Translating..." : "Translate"}
                            </div> */}
    <button onClick={handleSwapLangauge} className='px-3 rounded-full hover:bg-[#6A4262] h-12 w-12 self-center md:self-start md:flex-none text-white' ><ArrowRightLeft /></button>
 
  <div className='w-full md:w-1/2 h-full flex-1'>
            <div className='flex flex-col gap-2 h-full'>
                <div className="h-10 w-full flex flex-row gap-4">
  <Tab.Group
        selectedIndex={selectedIndex2}
        onChange={handleTabChange2}
        defaultIndex={selectedIndex2}
      >
        <Tab.List className="flex gap-4">
          <Tab
            className="
              relative px-2 py-2
              ui-selected:text-[#F75384]
              ui-not-selected:text-white
            "
          >
            <span className="relative px-2 py-2">
              Danish
              <span
                className="
                  absolute left-0 -bottom-1 w-full h-[2px] bg-[#F75384]
                  transition-all duration-300
                  ui-not-selected:scale-x-0
                  ui-selected:scale-x-100
                  origin-left
                "
              />
            </span>
          </Tab>

          <Tab
            className="
              relative px-2 py-2
              ui-selected:text-[#F75384]
              ui-not-selected:text-white
            "
          >
            <span className="relative px-2 py-2">
              {targetLang === "Danish" ? "Hindi" : targetLang}
              <span
                className="
                  absolute left-0 -bottom-1 w-full h-[2px] bg-[#F75384]
                  transition-all duration-300
                  ui-not-selected:scale-x-0
                  ui-selected:scale-x-100
                  origin-left
                "
              />
            </span>
          </Tab>
        </Tab.List>

        {/* Optional panels; keep empty or show preview */}
        
         </Tab.Group>
    <button className='px-2 rounded-full hover:bg-[#6A4262]' onClick={()=>setIsTargetToggle(!isTargetToggle)}>{isTargetToggle?<ChevronUp className='h-6 w-6 text-white'/>:<ChevronDown className='h-6 w-6 text-white'/>}</button>

    </div>
    <div className='relative flex w-full flex-1 h-full'>
        <textarea rows="5" cols="33" value={targetText}  onChange={(event)=>setCount(event.target.value.length)}
                                readOnly placeholder={isTranslating ? "Translating..." : "Translate"} className='placeholder:text-gray-200 w-full text-lg p-4 bg-[#6A4262] border border-[#F75384] rounded-lg h-[150px]  md:h-90 text-gray-200'/>
   {isTranslating && (
  <div className="absolute w-full  inset-0 flex items-center justify-center bg-black/30 backdrop-blur-sm z-50">
    <div className="flex flex-col items-center gap-3 p-6  g">
      <Loader2 className="animate-spin h-8 w-8 text-gray-200" />
      <p className="text-gray-800 font-semibold text-lg text-white">Translating...</p>
    </div>
  </div>
)}
   
    </div>
    </div>
    </div>
 
    </div>
         <div className='absolute top-9 w-full px-2'> {isToggle && <SelectLanguages language={sourceLang} onLanguageChange={handleInputChange} />}</div> 
         <div className='absolute top-9 w-full px-2'> {isTargetToggle && <SelectLanguages language={sourceLang} onLanguageChange={handleTargetInputChange} />}</div> 
      </div>
    )
}


export default RealTimeTrans;