
import {Trash,FileText, Loader2, Paperclip,Download} from "lucide-react";
import React,{useState,useRef} from "react";
import { uploadForTranslation, startTranslationStream, handleFileDownload } from "@/services/api";
import toast from "react-hot-toast";
import languages from "@/store/language";
import Select from 'react-select'
import makeAnimated from 'react-select/animated';
import { components } from "react-select";
import {Label} from "@/components";



const animatedComponents = makeAnimated();


function BookTranslator(){
  const CheckboxOption = (props) => {
  const { isSelected, label } = props;

  return (
     <components.Option {...props}>
      <div className="flex items-center gap-2 w-full">
        {/* Custom checkbox */}
        <div
          style={{
            width: 16,
            height: 16,
            border: "2px solid #F75384",
            borderRadius: 4,
            backgroundColor: isSelected ? "#F75384" : "transparent",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {isSelected && (
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </div>

        {/* Label */}
        <span style={{ color: "white", fontSize: 14 }}>{label}</span>
      </div>
    </components.Option>
  );
};
  const [active,setActive] = useState(false);
  const [insertText,setInsertText] = useState("");
  const [selectedLanguages, setSelectedLanguages] = useState([]);
  const [sourceLanguage, setSourceLanguage] = useState({ value: "auto", label: "Auto Detect" });
  const [outputFormat, setOutputFormat] = useState("pdf"); // [cite: 33]
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationStatus, setTranslationStatus] = useState("Ready to translate.");
  const [translationProgress, setTranslationProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState(null); // ⬅️ ADD THIS
  const [downloadFilename, setDownloadFilename] = useState(null); // ⬅️ ADD THIS
  const ws = useRef(null); 
  
  // Get the token (needed for the initial file upload)


  const fileInputRef = useRef(null); // To trigger file input
  
   const wordCount = insertText.length;
   const options  = languages.map((lang) => ({
    value: lang.name,
    label: lang.name,
  }));
    const sourceOptions = [
    { value: "auto", label: "Auto Detect (Default)" },
    ...languages.map((lang) => ({
        value: lang.name,
        label: lang.name,
    }))
  ];
    const handleChange = (selectedOptions, actionMeta) => {
  // If cleared using backspace / clear button
  if (!selectedOptions || selectedOptions.length === 0) {
    setSelectedLanguages([]);
    return;
  }

  // Select All clicked
  if (selectedOptions.some(opt => opt.value === "__all__")) {
    // Toggle behavior
    if (selectedLanguages.length === options.length) {
      // 🔥 DESELECT ALL (force clear)
      setSelectedLanguages([]);
    } else {
      // 🔥 SELECT ALL
      setSelectedLanguages(options);
    }
    return;
  }

  // Normal selection (filter out __all__ just in case)
  const cleaned = selectedOptions.filter(
    opt => opt.value !== "__all__"
  );

  setSelectedLanguages(cleaned);
};


const SELECT_ALL_OPTION = {
  value: "__all__",
  label: "Select All Languages",
   isFirst: true
};

const allOptions = [SELECT_ALL_OPTION, ...options];

const isAllSelected =
  selectedLanguages.length > 0 &&
  selectedLanguages.length === options.length;

const valueWithSelectAll = isAllSelected
  ? [...selectedLanguages]   // ❌ DO NOT include SELECT_ALL_OPTION
  : selectedLanguages;

 const handleSelectAll = (e) => {
  e.preventDefault();
  setSelectedLanguages(options);  // <-- This selects ALL items
};
    const ALLOWED_FILE_TYPES = [
  "application/pdf", // .pdf [cite: 12]
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx [cite: 11]
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" // .xlsx [cite: 13]
];
const MAX_FILE_SIZE_MB = 50;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

// 🚀 ADDED file and form handlers
const handleUploadClick = () => {
    if (insertText) {
        toast.error("You can either translate text or a file, not both.");
        return;
    }
    fileInputRef.current.click();
};

const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      if (!ALLOWED_FILE_TYPES.includes(file.type)) {
        toast.error("Invalid file type. Please upload a PDF, DOCX, or XLSX file.");
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        toast.error(`File is too large. Maximum size is ${MAX_FILE_SIZE_MB}MB.`);
        return;
      }
      setUploadedFile(file);
      setInsertText(""); // Clear text input
      setActive(false); // De-focus text area
    }
};

const handleRemoveFile = () => {
    setUploadedFile(null);
    if (fileInputRef.current) {
        fileInputRef.current.value = null; // Reset file input
    }
};

const handleTranslate = async () => {
    if (isTranslating) return; // Prevent double-clicks

    // --- ✅ START OF CORRECTION ---
    // Get the token directly from localStorage
    const token = localStorage.getItem('jwt_token');
    
    // Check for languages, file, AND token
    if (selectedLanguages.length === 0) {
        toast.error("Please select at least one target language.");
        return;
    }
    if (!uploadedFile && !insertText.trim()) {
        toast.error("Please provide text or upload a file to translate.");
        return;
    }
    if (!token) {
      toast.error("Authentication error. Please log in again.");
      return;
    } // Prevent double-clicks

    setIsTranslating(true);
    setTranslationStatus("Starting...");
    setTranslationProgress(0);
    setDownloadUrl(null); // ⬅️ ADD THIS
    setDownloadFilename(null); // ⬅️ ADD THIS

    try {
      const jobPayload = {
        target_languages: selectedLanguages.map(lang => lang.value),
        output_format: outputFormat,
        source_language: sourceLanguage ? sourceLanguage.value : "auto"
      };

      // 1. Define the callbacks for the WebSocket manager
      const callbacks = {
        onStatus: (message) => setTranslationStatus(message),
        onProgress: (value, message) => {
          setTranslationProgress(value);
          if (message) setTranslationStatus(message);
        },
        onDownloadReady: async (url, filename) => { 
          toast.success("Translation complete!");
          setTranslationStatus("Download ready.");
          setTranslationProgress(1); // Set progress to 100%
          setIsTranslating(false); // No longer "translating"
          setDownloadUrl(url); // ⬅️ SET THE URL
          setDownloadFilename(filename); // ⬅️ SET THE FILENAME
        },
        onError: (message) => {
          toast.error(message);
          setIsTranslating(false);
        },
        onClose: () => {
          console.log("WebSocket closed.");
          setIsTranslating(false); // Ensure state is reset
        }
      };

      // 2. Check if we need to upload a file *before* starting the stream
      if (uploadedFile) {
        setTranslationStatus("Uploading file...");
        
        // This is the one HTTP request we make
        const { data } = await uploadForTranslation(uploadedFile);
        
        // Add file info to the payload
        jobPayload.type = "start_file_translation";
        jobPayload.gcs_path = data.gcs_path;
        jobPayload.content_type = data.content_type;

      } else {
        // Add text content to the payload
        jobPayload.type = "start_text_translation";
        jobPayload.content = insertText;
      }

      // 3. Start the stream and save the WebSocket object
      // The `startTranslationStream` function will now automatically
      // connect, open, and send this payload.
      ws.current = startTranslationStream(jobPayload, callbacks);

    } catch (error) {
      // This will catch errors from the *file upload* step
      toast.dismiss();
      console.error("Translation failed:", error);
      toast.error(error.response?.data?.detail || "Failed to start translation.");
      setIsTranslating(false);
    }
  };

  const customStyles2 = {

      menuPortal: (base) => ({ ...base, zIndex: 9999 }),
 
    control: (base, state) => ({
    ...base,
    backgroundColor: "#4A246880",   // 🔥 input box background,  // focus / normal border
    color: "white",
     }),
      placeholder: (base) => ({
    ...base,
    color: "white",        // 🔥 placeholder color
    opacity: 0.7,          // optional: slightly lighter
  }),
  option: (base,state) => ({
    ...base,
    backgroundColor: state.isFocused
    ? "#6A4262"   // 👉 hover color
    : "#321236",
    color:"white"
  }),
    input: (base) => ({
    ...base,
    color: "white",      // text while typing
    opacity: 0.7, 
  }),

  singleValue: (base) => ({
    ...base,
    color: "white", // 🔥 selected value text
    
}),
  }
const customStyles = {
  control: (base, state) => ({
    ...base,
    backgroundColor: "#4A246880",
    color: "white",
    borderColor: state.isFocused ? "#F75384" : base.borderColor,
    boxShadow: state.isFocused ? "0 0 0 1px #F75384" : base.boxShadow,
  }),

  placeholder: (base) => ({ ...base, color: "white", opacity: 0.8 }),

  // menuPortal must be positioned fixed when portalling to body
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
    position: "fixed",
    left: 0,
    right: 0,
     // adjust to match your input vertical offset (or compute)
    width: "100vw",
  }),

  // keep menu visible ordering (if not portalling, menu uses absolute)
  menu: (base) => ({
    ...base,
    zIndex: 9999,
    marginTop: 0,
    borderRadius: 0,
  }),

  menuList: (base) => ({
    ...base,
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)", // 4 columns
    gap: "8px",
    padding: "12px",
    backgroundColor: "#6A4262",
    border: "1px solid #F75384",
    maxHeight: 400,
    overflowY: "auto",
  }),

  option: (base, state) => ({
    ...base,
    padding: "10px",
    display: "flex",
    alignItems: "center",
    border: "2px solid #F75384",
    borderRadius: "6px",
    cursor: "pointer",
    background: state.data?.isFirst
    ? "linear-gradient(120deg, #F75384, #fa9a92)"
    : state.isSelected
    ? "#4b2544"
    : state.isFocused
    ? "#6A4262"
    : "#321236",
    color: "white",
    justifyContent: "flex-start", // so checkbox + label align left
  }),
};



    return(
        <>
          {/* 🚀 Hidden file input */}
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept={ALLOWED_FILE_TYPES.join(",")}
                style={{ display: "none" }}
            />
                   
                    
                         <div className="w-full my-2   bg-[#321236] dark:bg-slate-950 rounded-lg border border-[#F75384] dark:border-slate-800"> 
                            <div className=" px-5 xs:px-7 mt-2  min-w-full h-full lg:basis-3/4  border-b lg:border-b-0  border-slate-200 dark:border-slate-800  overflow-y-auto  dark:scrollbar-none scrollbar-thin">
                                <h3 className="font-bold text-2xl text-[#fa9a92] dark:text-white "><span className="text-[#F75384]">Omni</span>Translate</h3>     
                                <h2 className="text-xl mt-2 font-semibold text-white dark:text-white">Translate Text or Documents Into Multiple Languages</h2>
                                
                                {/* 🚀 UPDATED: Text Area Input */}
                                <div onClick={()=> { if (!uploadedFile) setActive(true); }} className={`mt-3  border-2 flex flex-col rounded-3xl p-4 h-1/2 ${active ? "border-[#fa9a92]" : "border-[#F75384]"} ${uploadedFile ? "bg-[#321236] dark:bg-slate-800" : ""}`} >
                                    <div className="basis-2/3 mb-2">
                                        <textarea
                                        value={insertText}
                                        placeholder="Insert Your Text here to Translate *"
                                        onChange={(e)=> {
                                            if (!uploadedFile) setInsertText(e.target.value);
                                        }}
                                        disabled={!!uploadedFile} // Disable if file is uploaded
                                        className="placeholder:text-gray-200 w-full p-2 h-full text-white rounded-lg border-none focus:outline-none focus:ring-0 resize-none bg-[#321236] dark:bg-slate-900 disabled:bg-[#6A4262] disabled:dark:bg-slate-800 disabled:cursor-not-allowed"
                                        />
                                    </div>
                                    <div className="basis-1/3 mx-4">
                                        <div className="flex flex-row justify-between items-center">
                                            {/* 🚀 UPDATED: File Upload Button */}
                                            <div 
                                                className={`flex flex-row items-center gap-1 cursor-pointer ${insertText ? "opacity-50 cursor-not-allowed" : "hover:opacity-80"}`}
                                                onClick={handleUploadClick}
                                                title={insertText ? "Clear text to upload a file" : "Upload a .pdf, .docx, or .xlsx file"}
                                            >
                                                <div className="p-2 border-2 rounded-lg border-[#F75384]"><Paperclip color="#fa9a92" /></div>
                                                <span className="text-gray-200">(.pdf, .docx, .xlsx)</span> 
                                            </div> 
                                            {/* 🚀 UPDATED: Clear Text Button */}
                                            <div 
                                                className={`p-2 border-2 rounded-lg border-red-300 ${insertText === "" ? "bg-gray-100 cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-red-50"}`}
                                                onClick={()=> {
                                                    if (insertText) setInsertText("");
                                                }}
                                                title="Clear text"
                                            >                    
                                                <Trash color="#ec0909" />
                                            </div> 
                                        </div>
                                    </div>
                                </div>          

                                {/* 🚀 ADDED: Display for uploaded file */}
                                {uploadedFile && (
                                    <div className="mt-4 p-3 bg-[#6A4262] dark:bg-slate-800 border border-[#F75384] dark:border-slate-700 rounded-lg flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <FileText className="text-blue-500" />
                                            <span className="font-medium text-gray-200 dark:text-slate-200">{uploadedFile.name}</span>
                                        </div>
                                        <div 
                                            className="p-2 rounded-lg cursor-pointer hover:bg-red-100"
                                            onClick={handleRemoveFile}
                                            title="Remove file"
                                        >
                                            <Trash color="#ec0909" size={20} />
                                        </div>
                                    </div>
                                )}

                                <div className="flex flex-col md:flex-row md:justify-between md:items-center my-1 mx-4">
                                    <span className="text-lg text-gray-200">{wordCount}/100000</span>
                                    {/* 🚀 UPDATED: Translate Button Logic */}
                                    <button 
                                        onClick={handleTranslate} 
                                        disabled={isTranslating}
                                        className="px-6 py-3 mt-4 md:mt-0 flex gap-2 justify-center items-center  rounded-full bg-gradient-to-r from-[#F75384] py-3 to-[#fa9a92] text-white disabled:bg-gray-400 disabled:cursor-wait"
                                    >
                                        {isTranslating ? (
                                            <>
                                                <Loader2 className="animate-spin" />
                                                Translating...
                                            </>
                                        ) : (
                                            "Translate"
                                        )}
                                    </button>
                                </div> 
                                {/* ⬇️ ADDED: Progress and Status Display ⬇️ */}
                                {isTranslating && (
            <div className="my-3 w-full px-4">
                <div className="flex justify-between mb-1">
                    <span className="text-sm font-medium text-gray-400 dark:text-slate-300">
                        {translationStatus} {/* This will now show "Batch 1/5..." */}
                    </span>
                    <span className="text-sm font-medium text-[#F75384] dark:text-blue-400">
                        {Math.round(translationProgress * 100)}%
                    </span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-2.5">
                    <div 
                        className="bg-gradient-to-r from-[#F75384] to-[#fa9a92] h-2.5 rounded-full transition-all duration-300 ease-in-out"
                        style={{ width: `${translationProgress * 100}%` }}
                    ></div>
                </div>
            </div>
        )}
                                {/* ⬆️ END OF ADDITION ⬆️ */}  

                                 
                                   { !isTranslating && downloadUrl && (
                                      <div className="mt-6 w-full px-4 flex justify-center">
                                        <a
                                          href={downloadUrl}
                                          download={downloadFilename}
                                          className="px-6 py-3 flex gap-2 justify-center items-center hover:bg-green-600 rounded-full bg-green-500 text-white transition-colors"
                                        >
                                          <Download size={20} />
                                          Download Translation
                                        </a>
                                      </div>
                                    )
                                  }
                                    {
                                      /* --- ⬆️ END OF BLOCK ⬆️ --- */
                                    }

                                {/* 🚀 ADDED: Output Format Selection [cite: 33] */}
                                <div className="py-1 xs:py-1 w-full h-full flex  lg:basis-3/4 border-b lg:border-b-0  border-slate-200 dark:border-slate-800">
                                     
                                     <div className="w-1/2">
                                    <Label className="mb-2">
                                        <span className="text-lg text-white">Select Output Format</span>
                                     
                                    </Label>
                                    <div className="flex flex-col sm:flex-row gap-4 mt-3">
                                        <div className="flex items-center">
                                            <input type="radio"
                                                id="format-pdf"
                                                name="outputFormat"
                                                value="pdf"
                                                checked={outputFormat === 'pdf'}
                                                onChange={(e) => setOutputFormat(e.target.value)}
                                             className="
      w-4 h-4 rounded-full border-2 border-gray-400 
      appearance-none cursor-pointer

      checked:border-[#F75384] 
      checked:bg-[#F75384]
    "
                                            />
                                            <Label htmlFor="format-pdf" className="ml-2 cursor-pointer"><span className="text-gray-300">PDF</span></Label>
                                        </div>
                                        <div className="flex items-center">
                                            <input type="radio"
                                                id="format-docx"
                                                name="outputFormat"
                                                value="docx"
                                                checked={outputFormat === 'docx'}
                                                onChange={(e) => setOutputFormat(e.target.value)}
                                                    className="
      w-4 h-4 rounded-full border-2 border-gray-400 
      appearance-none cursor-pointer

      checked:border-[#F75384] 
      checked:bg-[#F75384]
    "
                                            />
                                            <Label htmlFor="format-docx" className="ml-2"><span className="text-gray-300">DOCX (Word)</span></Label>
                                        </div>
                                        <div className="flex items-center">
                                            <input type="radio"
                                                id="format-xlsx"
                                                name="outputFormat"
                                                value="xlsx"
                                                checked={outputFormat === 'xlsx'}
                                                onChange={(e) => setOutputFormat(e.target.value)}
                                                  className="
      w-4 h-4 rounded-full border-2 border-gray-400 
      appearance-none cursor-pointer

      checked:border-[#F75384] 
      checked:bg-[#F75384]
    "
                                            />
                                            <Label htmlFor="format-xlsx" className="ml-2"><span className="text-gray-300">XLSX (Excel)</span></Label>
                                        </div>
                                    </div>
                                </div>
                                 
                                {/* <div className="py-5 grid grid-cols-2 gap-3  xs:py-7 w-full h-full lg:basis-3/4 border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-slate-800"> */}
                                    <div className="flex flex-col gap-1 w-1/2">
                                        <Label htmlFor="sourceLanguage" className="mb-1">
                                            <span className="text-lg text-white ">Source Language</span>
                                        </Label>
                                        <Select
                                            id="sourceLanguage"
                                             closeMenuOnSelect={true}
                                            components={animatedComponents}
                                            options={sourceOptions}
                                            value={sourceLanguage}
                                            onChange={setSourceLanguage}
                                            placeholder="Auto Detect"
                                            menuPortalTarget={document.body}
                                            styles={customStyles2}
                                            menuPlacement="top"
                                        />
                                    </div>
                                   </div>
                                    <div className="flex flex-col gap-3 mt-2">
                                        <Label htmlFor="selectlanguages" className="">
                                            <span className="text-lg text-white">Select Target Languages</span>
                                        </Label>

                             <Select
  isMulti
  closeMenuOnSelect={false}
  options={allOptions}
  value={valueWithSelectAll}
  onChange={handleChange}
  hideSelectedOptions={false}
  styles={customStyles}
   menuPlacement="top"
  menuPortalTarget={document.body}
  components={{
    ...animatedComponents,
    Option: CheckboxOption,
  }}
/>                     
                                         {/* <MultiSelect
                                            id="selectlanguages"
                                            
                                            options={options} // Uses the updated 'options' map
                                            value={selectedLanguages}
                                            onChange={handleChange}
                                            placeholder="Select Languages"
                                           labelledBy="Select"
                                            className="w-full rsmc"
                                        /> */}
                                    </div>
                                {/* </div> */}

                                {/* 🚀 UPDATED: Language Selection */}
                                
                                
                                {/* 🚀 UPDATED: Selected Languages Display */}
                                <div className="mt-2 pb-5 bg-[#321236] text-white dark:bg-slate-800 rounded-lg">
                                    <strong className="text-white">Selected Languages:</strong>{" "}
                                    {selectedLanguages.length > 0 
                                        ? selectedLanguages.map((lang) => lang.label).join(", ")
                                        : "None"
                                    }
                                </div>
                            </div>
                         </div>
                    
                
        </>
    )
}

export default BookTranslator;

