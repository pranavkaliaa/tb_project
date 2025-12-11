import { Tab, TabGroup } from '@headlessui/react'
import { ChevronDown ,ChevronUp,ArrowRightLeft,Loader2} from 'lucide-react';
import { useState,useRef,useEffect } from 'react';
import SelectLanguages from '../../../../components/forms/SelectLanguages';
import { startRealTimeTextStream } from '../../../../services/api';

const SOURCE_LANGS = ["auto", "English", "Hindi", "French"];
const TARGET_LANGS = ["Danish", "Urdu", "Arabic", "Hindi", "English", "Spanish"]; // Added a few common ones 

function RealTimeTrans(){

   
    const [isToggle,setIsToggle] = useState(false);

    const [sourceText, setSourceText] = useState("");
    const [targetText, setTargetText] = useState("");
    const [sourceLang, setSourceLang] = useState("auto");
    const [targetLang, setTargetLang] = useState("Danish");
    const [isTranslating, setIsTranslating] = useState(false);

    // -- Refs for Stream Management --
    const chunksRef = useRef({});
    const wsRef = useRef(null);

    // -- Handler: Start Translation --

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
            targetLang,
            {
                onChunk: (data) => {
                    // 1. Store the chunk by index (handles out-of-order arrival)
                    chunksRef.current[data.chunk_index] = data.text;

                    // 2. Reassemble the text in order
                    const sortedKeys = Object.keys(chunksRef.current).sort((a, b) => Number(a) - Number(b));
                    const fullText = sortedKeys.map(key => chunksRef.current[key]).join("");
                    
                    setTargetText(fullText);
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

    return(
    <div className='relative w-full h-full'>

        <div className='w-full h-full flex flex-row p-4  justify-center itmems-center'>
            <div className='w-1/2 h-full flex-1'>
            <div className='flex flex-col gap-2 h-full'>
                <div className="h-10 w-full flex flex-row gap-4">
 <Tab.Group onChange={(index) => setSourceLang(SOURCE_LANGS[index])}>
      <Tab.List>
        {/* <Tab
  className="
    relative px-2 py-2 
    ui-selected:text-[#F75384] 
    ui-not-selected:text-white
  "
>
  <span className="relative px-2 py-2">
   Detect Language
    {/* Animated underline 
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
   English
    {/* Animated underline 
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
   Hindi
    {/* Animated underline 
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
  French
    {/* Animated underline 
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
</Tab>  */}

{/* <Tab className="relative px-2 py-2 ui-selected:text-[#F75384] ui-not-selected:text-white outline-none">
                                        <span className="relative px-2 py-2">
                                            Detect Languages
                                            <span className="absolute left-0 -bottom-1 w-full h-[2px] bg-[#F75384] transition-all duration-300 ui-not-selected:scale-x-0 ui-selected:scale-x-100 origin-left" />
                                        </span>
                                    </Tab> */}
                                    {/* Other Source Tabs */}
                                    {SOURCE_LANGS.slice(1).map((lang) => (
                                        <Tab key={lang} className="relative px-2 py-2 ui-selected:text-[#F75384] ui-not-selected:text-white outline-none">
                                            <span className="relative px-2 py-2">
                                                {lang}
                                                <span className="absolute left-0 -bottom-1 w-full h-[2px] bg-[#F75384] transition-all duration-300 ui-not-selected:scale-x-0 ui-selected:scale-x-100 origin-left" />
                                            </span>
                                        </Tab>
                                    ))}

      </Tab.List>
    </Tab.Group>
    <button className='px-2 rounded-full hover:bg-[#6A4262]' onClick={()=>setIsToggle(!isToggle)}>{isToggle?<ChevronUp className='h-6 w-6 text-white'/>:<ChevronDown className='h-6 w-6 text-white'/>}</button>
    

    </div>
    <div className='flex-1 h-full'>
        <textarea rows="5" cols="33" value={sourceText}
                                onChange={(e) => setSourceText(e.target.value)} placeholder='Enter text to Translate' className='placeholder:text-gray-200 w-full text-lg p-4 bg-[#6A4262] border border-[#F75384] rounded-lg h-110 text-gray-200'/>
    </div>
    </div>
    </div>

    <button 
                                onClick={handleTranslate}
                                disabled={isTranslating}
                                className='absolute bottom-4 right-4 bg-[#F75384] hover:bg-[#d63d6b] text-white px-4 py-2 rounded-full shadow-lg disabled:opacity-50 flex items-center gap-2 transition-all z-10'
                            >
                                {isTranslating ? <Loader2 className="animate-spin h-5 w-5"/> : <ArrowRightLeft className="h-5 w-5"/>}
                                {isTranslating ? "Translating..." : "Translate"}
                            </button>
    <button className='px-3 rounded-full hover:bg-[#6A4262] h-12 w-12 flex-none text-white' ><ArrowRightLeft /></button>
 
  <div className='w-1/2 h-full flex-1'>
            <div className='flex flex-col gap-2 h-full'>
                <div className="h-10 w-full flex flex-row gap-4">
 <Tab.Group onChange={(index) => setTargetLang(TARGET_LANGS[index])}>
      <Tab.List>
        {/* <Tab
  className="
    relative px-2 py-2 
     ui-selected:text-[#F75384] 
    ui-not-selected:text-white
  "
>
  <span className="relative px-2 py-2">
  Danish
    {/* Animated underline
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
   Urdu
    {/* Animated underline 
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
  Hindi
    {/* Animated underline 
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
</Tab> */}

{TARGET_LANGS.slice(0, 3).map((lang) => (
                                        <Tab key={lang} className="relative px-2 py-2 ui-selected:text-[#F75384] ui-not-selected:text-white outline-none">
                                            <span className="relative px-2 py-2">
                                                {lang}
                                                <span className="absolute left-0 -bottom-1 w-full h-[2px] bg-[#F75384] transition-all duration-300 ui-not-selected:scale-x-0 ui-selected:scale-x-100 origin-left" />
                                            </span>
                                        </Tab>
                                    ))}
      
      </Tab.List>
    </Tab.Group>
    <button className='px-2 rounded-full hover:bg-[#6A4262]' onClick={()=>setIsToggle(!isToggle)}>{isToggle?<ChevronUp className='h-6 w-6 text-white'/>:<ChevronDown className='h-6 w-6 text-white'/>}</button>

    </div>
    <div className='flex-1 h-full'>
        <textarea rows="5" cols="33" value={targetText}
                                readOnly placeholder='Translation' className='placeholder:text-gray-200 w-full text-lg p-4 bg-[#6A4262] border border-[#F75384] rounded-lg h-110 text-gray-200'/>
    </div>
    </div>
    </div>
 
    </div>
         <div className='absolute top-9 w-full px-2'> {isToggle && <SelectLanguages language={selectedLanguage} onLanguageChange={handleLanguageChange}/>}</div> 
      </div>
    )
}


export default RealTimeTrans;