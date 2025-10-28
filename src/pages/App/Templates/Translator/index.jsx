import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";

import UploadZone from "../../../../components/forms/UploadZone";
import { Languages,ArrowRight ,Trash} from "lucide-react";

import React,{useState} from "react";
import { ChevronUp , ChevronDown,Paperclip} from "lucide-react";
import languages from "@/store/language";
import {
    Label,
    Input,
    Checkbox,
    Button,
    Radio,
    Textarea
} from "@/components";
import Select from 'react-select'
import makeAnimated from 'react-select/animated';


const animatedComponents = makeAnimated();


function Translator(){
  const [showLang,setShowLang] = useState(false);
  const [active,setActive] = useState(false);
  const [insertText,setInsertText] = useState("");
    const [selectedLanguages, setSelectedLanguages] = useState([]);
  
   const wordCount = insertText.length;
   const options  = languages.map((lang) => ({
    value: lang.code,
    label: lang.name,
  }));

    const handleChange = (selectedOptions) => {
    setSelectedLanguages(selectedOptions);
    console.log("Selected payload:", selectedOptions);
  };


    return(
        <Layout title="Translator">
                   <Section className="py-10">
                       <Container>
 <div className="flex flex-row items-center mt-4 overflow-auto">
                           <div className=" w-full   bg-white dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                            <div className=" p-5 xs:p-7 w-full h-full lg:basis-3/4  border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-slate-800  overflow-y-auto  dark:scrollbar-none scrollbar-thin">
                                <h3 className="font-bold text-2xl text-slate-700 dark:text-white "><span className="text-blue-500">Multi-Language</span> Translator</h3>     
                                <h2 className="text-xl mt-6 font-semibold text-slate-600 dark:text-white">Translate A Word Into Multiple Languages in One Go</h2>
                                <div onClick={()=> setActive(true)} className={`mt-6  border-2 flex flex-col   rounded-3xl p-4 h-1/2 ${active ? "border-blue-500" : "border-blue-200"}`} >
<div className="basis-2/3 mb-2">
<textarea
value={insertText}
  placeholder="Insert Your Text here to Translate *"
  onChange={(e)=>setInsertText(e.target.value)}
  className="w-full p-2 h-full rounded-lg border-none focus:outline-none focus:ring-0 resize-none bg-white dark:bg-slate-900"
/>
</div>
<div className="basis-1/3 mx-4">
  <div className="flex flex-row justify-between items-center">
    <div className="flex flex-row items-center gap-1" onClick={()=>"hii"}>
    <div className="p-2 border-2  rounded-lg border-blue-300"><Paperclip color="#2196f3" /></div>
        <span>(.doc, .docx, .pdf)</span> </div> 
         <div className={`p-2 border-2 rounded-lg border-red-300 ${insertText === "" ? "bg-gray-100 cursor-not-allowed opacity-50"   : ""}`}  onClick={()=>setInsertText("")}>                    
                               <Trash color="#ec0909" />
</div> 
                                </div>
                                </div>
</div>          
<div className="flex flex-row justify-between my-4 mx-4">
  <span className="text-lg text-gray-700">{wordCount}/100000</span>
  <button className="px-6 py-3 flex gap-2 hover:bg-blue-600 rounded-full bg-blue-500 text-white">
   Translate
  </button></div>   


    <div className="py-5 xs:py-7 w-full h-full lg:basis-3/4 border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-slate-800">
                        
                            <div className="  flex flex-col gap-3 ">
                                <Label htmlFor="selectlanguages" className="mb-2">
                                    <span className="text-lg">Select Languages</span>
                                </Label>

                               <Select
      closeMenuOnSelect={false}
      components={animatedComponents}
      isMulti
     options={options}
        value={selectedLanguages}
        onChange={handleChange}
        placeholder="Select Languages"
         menuPortalTarget={document.body}   // ✅ key fix
  styles={{
    menuPortal: (base) => ({ ...base, zIndex: 9999 }), // ensures it's above other UI
  }}
    />
                         
                           
                        </div>
                        </div>
                        <div className="mt-3">
        <strong>Selected Languages:</strong>{" "}
        {selectedLanguages.map((lang) => lang.label).join(", ")}
      </div>
    

                        </div>
                        </div>
                        </div>
                        
                        </Container>
                        </Section>
                        </Layout>
    )
}

export default Translator;



