import { Tab, TabGroup } from '@headlessui/react'
import { ChevronDown ,ChevronUp,ArrowRightLeft} from 'lucide-react';
import { useState } from 'react';
import SelectLanguages from '../../../../components/forms/SelectLanguages';
function RealTimeTrans(){

    const [selectedLanguage,setSelectedLanguage] = useState();
    const [isToggle,setIsToggle] = useState(false);

      const handleLanguageChange = (selectedOption) => {
    setSelectedLanguage(selectedOption.value);
    console.log("Selected (parent):", selectedOption); // ✅ always latest
  };

    return(
    <div className='relative w-full h-full'>

        <div className='w-full h-full flex flex-row p-4  justify-center itmems-center'>
            <div className='w-1/2 h-full flex-1'>
            <div className='flex flex-col gap-2 h-full'>
                <div className="h-10 w-full flex flex-row gap-4">
 <Tab.Group defaultIndex={0}>
      <Tab.List>
        <Tab
  className="
    relative px-2 py-2 
    ui-selected:text-[#F75384] 
    ui-not-selected:text-white
  "
>
  <span className="relative px-2 py-2">
   Detect Languages
    {/* Animated underline */}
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
    {/* Animated underline */}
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
    {/* Animated underline */}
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
    {/* Animated underline */}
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
    </Tab.Group>
    <button className='px-2 rounded-full hover:bg-[#6A4262]' onClick={()=>setIsToggle(!isToggle)}>{isToggle?<ChevronUp className='h-6 w-6 text-white'/>:<ChevronDown className='h-6 w-6 text-white'/>}</button>
    

    </div>
    <div className='flex-1 h-full'>
        <textarea rows="5" cols="33" placeholder='Enter text to Translate' className='placeholder:text-gray-200 w-full text-lg p-4 bg-[#6A4262] border border-[#F75384] rounded-lg h-110 text-gray-200'/>
    </div>
    </div>
    </div>
    <button className='px-3 rounded-full hover:bg-[#6A4262] h-12 w-12 flex-none text-white' ><ArrowRightLeft /></button>
 
  <div className='w-1/2 h-full flex-1'>
            <div className='flex flex-col gap-2 h-full'>
                <div className="h-10 w-full flex flex-row gap-4">
 <Tab.Group defaultIndex={0}>
      <Tab.List>
        <Tab
  className="
    relative px-2 py-2 
     ui-selected:text-[#F75384] 
    ui-not-selected:text-white
  "
>
  <span className="relative px-2 py-2">
  Danish
    {/* Animated underline */}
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
    {/* Animated underline */}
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
    {/* Animated underline */}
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
    </Tab.Group>
    <button className='px-2 rounded-full hover:bg-[#6A4262]' onClick={()=>setIsToggle(!isToggle)}>{isToggle?<ChevronUp className='h-6 w-6 text-white'/>:<ChevronDown className='h-6 w-6 text-white'/>}</button>

    </div>
    <div className='flex-1 h-full'>
        <textarea rows="5" cols="33" placeholder='Translation' className='placeholder:text-gray-200 w-full text-lg p-4 bg-[#6A4262] border border-[#F75384] rounded-lg h-110 text-gray-200'/>
    </div>
    </div>
    </div>
 
    </div>
         <div className='absolute top-9 w-full px-2'> {isToggle && <SelectLanguages language={selectedLanguage} onLanguageChange={handleLanguageChange}/>}</div> 
      </div>
    )
}


export default RealTimeTrans;