import React, { useState,useEffect, useRef, } from "react";
import { useNavigate,useParams,useLocation  } from "react-router-dom";
import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { generateQuizContent, ingestFile, ingestText } from "../../../../services/api";
import {File} from  "../../../../components/icons";

import Signature from "../../../../components/forms/Signature";
import { PencilIcon } from "@heroicons/react/24/outline";
import { ButtonIcon } from "@/components";
import { X,CopyCheck,Copy } from 'lucide-react';

import {
 WhatsappShareButton,
  FacebookShareButton,
  TwitterShareButton,
  LinkedinShareButton,
  TelegramShareButton,
  EmailShareButton,
  WhatsappIcon,
  FacebookIcon,
  TwitterIcon,
  LinkedinIcon,
  TelegramIcon,
  EmailIcon,

} from "react-share";

import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";

import Alert from '@mui/material/Alert';
import Snackbar from "@mui/material/Snackbar";

import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import TabContext from '@mui/lab/TabContext';
import TabList from '@mui/lab/TabList';
import TabPanel from '@mui/lab/TabPanel';
import { Label, Input, Button, Select ,UploadZone} from "@/components";
// import { language } from "@/store";
import { getQuizById } from "@/services/api";
import {
  DialogActions,
  Tooltip
} from "@mui/material";


function QuizGenerator(){

  const navigate = useNavigate();
    const location = useLocation();
  const blog = location.state?.blog;
  const { quizId } = useParams();
const [userAnswers, setUserAnswers] = useState([]);
const [quizData,setQuizData] = useState(null);
const [isGenerate,setIsGenerate] = useState(false);
// const [quizId, setQuizId] = useState(null);
const [signatureData, setSignatureData] = useState(null);
const [signatureSubmit,setSignatureSubmit] = useState(false);
const [uploadFiles,setUploadFiles] = useState(false);
const [nameOnCertificate,setNameoOnCertificate] = useState(null);
const [designation,SetDesignation] = useState(null);
const handleSaveSignature = (dataUrl) => {
    setSignatureData(dataUrl);
    setSignatureSubmit(true);
         setUploadFiles(true);
  console.log('signatureDataUrl',dataUrl);
  };

  const [validateUploadLogo,setValidateUploadLogo] = useState(false);

const [fileName,setFileName] = useState(null);


      const [value, setValue] = React.useState('1');

      const [count,setCount] = useState(10);

      const [timer,setTimer] = useState(10);

const quizUrl = `${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizId}`;

const [openDialog, setOpenDialog] = useState(false);

  const handleOpen = () => setOpenDialog(true);
  const handleCloseShare = () => setOpenDialog(false);

//   useEffect(() => {
//   // Push a dummy state when the page loads
//   window.history.pushState(null, "", window.location.href);

//   const blockBackButton = () => {
//     // Every time back is pressed, push state again → user stays on this page
//     window.history.pushState(null, "", window.location.href);
//   };



//   window.addEventListener("popstate", blockBackButton);

//   // Fetch profile (your logic)
//   const fetchProfile = async () => {
//     try {
//       const response = await getProfile();
//       const user = response.data;
//       if (user && user.occupation === "Teacher") {
//         setVisibleCertificate(true);
//       }
//     } catch (error) {}
//   };
//   fetchProfile();

//   // Cleanup on unmount
//   return () => {
//     window.removeEventListener("popstate", blockBackButton);
//   };
// }, []);

   const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(quizUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };



// const quizData = [
//   {
//     question: "What is React?",
//     options: ["Library", "Framework", "Language", "Tool"]
//   },
//   {
//     question: "Which hook is used for state?",
//     options: ["useState", "useEffect", "useRef", "useMemo"]
//   }
// ];

const certificateOptions = [
  {name:'Yes', value:'Yes'},
  {name:'No', value:'No'}
]
 const [selectedCertificate,setSelectedCertificate] = useState(certificateOptions[1]);

const language = [
  {name:'English',value:'English'},
  {name:'Hindi',value:'Hindi'},
  {name:'Assamese',value:'Assamese'},
   {name:'Bengali',value:'Bengali'},
   {name:'Dogri',value:'Bodo'},
   {name:'Bodo',value:'Dogri'},
  {name:'Gujarati',value:'Gujarati'},
  {name:'Kannada',value:'Kannada'},
  {name:'Kashmiri',value:'Kashmiri'},
  {name:'Konkani',value:'Konkani'},
  {name:'Maithili',value:'Maithili'},
  {name:'Malayalam',value:'Malayalam'},
  {name:'Marathi',value:'Marathi'},
  {name:'Meitei',value:'Meitei'},
  {name:'Nepali',value:'Nepali'},
  {name:'Odia',value:'Odia'},
  {name:'Punjabi',value:'Punjabi'},
  {name:'Sanskrit',value:'Sanskrit'},
  {name:'Santali',value:'Santali'},
  {name:'Sindhi',value:'Sindhi'},
  {name:'Tamil',value:'Tamil'},
  {name:'Telugu',value:'Telugu'},
]

       const questionTypeOptions = [
    { name: 'Multiple Choice (MCQ)', value: 'Multiple Choice (MCQ)' },
    {name: 'True/False' , value: 'True/False'},
    { name: 'CheckBox', value: 'Checkboxes' },
  ];

  const [selectedQuestionAnswer,setSelectedQuestionAnswer] = useState(questionTypeOptions[0]);

  const ToneOptions = [
    { name: 'Professional', value: 'Professional' },
    {name: 'Casual' , value: 'Casual'},
     {name: 'Academic' , value: 'Academic'},
      {name: 'Friendly' , value: 'Friendly'},
       {name: 'Conversational' , value: 'Conversational'},
  ];
  const [selectedTone,setSelectedTone] = useState(ToneOptions[0]);

   const DifficultyOptions = [
    { name: 'Beginner', value: 'Beginner' },
    {name: 'Intermediate' , value: 'Intermediate'},
    {name: 'Advanced' , value: 'Advanced'},
     {name: 'Expert' , value: 'Expert'},
   ];

    const [selectedLanguage, setSelectedLanguage] = useState(language[0]);

   const [selectedDifficulty,setSelectedDifficulty] = useState(DifficultyOptions[1]);

   const [passingPercent,setPassingPercent] = useState(70);


  const handleChange = (event, newValue) => {
    setValue(newValue);
};

const [textInputValue,setTextInputValue] = useState(blog ?? "");
// highlight: State for the main quiz document (PDF, PPT, etc.)
const [selectedFiles,setSelectedFiles] = useState(null);
const [selectedLogoFile,setSelectedLogoFile]= useState(null);
// highlight: A separate, dedicated state for the certificate logo
const [logoFile, setLogoFile] = useState(null);
const [previewUrl, setPreviewUrl] = useState(null);


    const [open, setOpen] = useState(false);

const [loading,setLoading] = useState(false);



    // take files from user
       const handleFilesSelected = (files) => {
       setUploadFiles(true);
    // This function correctly receives files from UploadZone
    console.log( files);
    setSelectedFiles(files);
    // Clear text input when a file is selected
    setTextInputValue(null);
};

// highlight: This handler now uses the dedicated 'setLogoFile' state setter
const handleLogo = (files) => {
     if (files && files.length > 0) {
        console.log("Logo selected:", files[0]);
        setLogoFile(files[0]);
        setUploadFiles(true);
        setSelectedLogoFile(files);
        setValidateUploadLogo(true);
    }
};

  const handlePreview = () => {
    if (selectedFiles && selectedFiles[0]) {
      const url = URL.createObjectURL(selectedFiles[0]);
      setPreviewUrl(url);
       setOpen(true);
    }
    if (selectedLogoFile && selectedLogoFile[0]) {
      const url = URL.createObjectURL(selectedLogoFile[0]);
      setPreviewUrl(url);
       setOpen(true);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setPreviewUrl(null);
  };

        const handleGenerateQuiz = async () => {
       

          if( selectedCertificate.name === "Yes"){
            if(nameOnCertificate === null){
              alert("write name on certificate")
            return;
            }
            if(designation === null){
              alert("write designation")
            return;
            }

            if(validateUploadLogo === false){
              alert("Upload your logo");
              return;
            }

          }
        try {
            let ingestResponse;
            console.log(textInputValue);
            if (value === '1') { // Text tab is active
                if (!textInputValue?.trim()) {
                    alert("Please enter text to generate a quiz.");
                    return;
                }
                 setLoading(true);
                ingestResponse = await ingestText(textInputValue.trim());
            } else { // File tabs are active
                if (!selectedFiles || selectedFiles.length === 0) {
                    alert("Please upload a file to generate a quiz.");
                    return;
                }
               setLoading(true);
                ingestResponse = await ingestFile(selectedFiles[0],quizId);
            }
              
            const contentId = ingestResponse.data.content_id;
            console.log("✅ Content ingested with ID:", contentId);

            const payload = {
                content_id: contentId,
                question_types: [selectedQuestionAnswer?.value],
                questions: parseInt(count),
                language: selectedLanguage?.name,
                tone: selectedTone?.value,
                difficulty: selectedDifficulty?.value,
                questionTimer:parseInt(timer),
                passingPercentage: parseInt(passingPercent),
                certificateName: nameOnCertificate,
                designation : designation,
                certificateOptions: selectedCertificate?.value
            };
            console.log("payload",payload);
            console.log(quizId)
            const quizResponse =  await generateQuizContent(quizId, payload, signatureData, logoFile);
               
            console.log("✅ Quiz Response:", quizResponse.data);
            const id = quizResponse.data.quizId;
            console.log(id);


            setLoading(false);
            setIsGenerate(true);
            //  setQuizId(id);
            //  console.log(quizId);

        } catch (error) {
            console.error("❌ Error:", error);
            alert("Failed to generate quiz. Please try again.");
            setLoading(false);
        }

         const response = await getQuizById(quizId);
      setQuizData(response.data.quizName);
    };

const hasBlog = !!blog;


      return (
            <Layout title="Quiz Generator">
                <Section className="py-10">
                    <Container>
           
                        <div className="flex flex-row items-center mt-4">
                           <div className="flex  flex-wrap grow-1 w-full bg-[#321236] dark:bg-slate-950 rounded-lg border border-[#F75384] dark:border-slate-800">
                            <div className=" p-5 xs:p-7 w-full h-135 lg:basis-3/4 lg:w-1/2   overflow-y-auto  dark:scrollbar-none scrollbar-thin">
                                <h3 className="font-bold text-2xl text-white dark:text-white ">AI Quiz Generator</h3>
                                <div className="flex items-center space-x-3 mt-3 mb-1">
  <div className="bg-blue-100 p-2 rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" className="lucide lucide-cloud-upload text-blue-500 w-5 h-5">
      <path d="M12 13v8"></path>
      <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"></path>
      <path d="m8 17 4-4 4 4"></path>
    </svg></div>
  <h2 className="text-xl font-semibold text-gray-200 dark:text-white">Content Upload</h2>
</div>
                                   <Box sx={{ width: '100%', typography: 'body1' }}>
      <TabContext value={value}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider'}}>
          <TabList onChange={handleChange} aria-label="content upload tabs"  variant="scrollable"
  scrollButtons="auto"
  allowScrollButtonsMobile
  sx={{
    "& .MuiTab-root": {
      color: "white", // default text color
    },
    "& .Mui-selected": {
      color: "#F75384", // selected tab text color
    },
    "& .MuiTabs-indicator": {
      backgroundColor: "#F75384", // indicator color
    },
  }}>
            <Tab label="text" value="1" sx={{ color: "white",}}/>
            {!hasBlog &&  <Tab label="Document" value="2" sx={{ color: "white",}}/>}
            {!hasBlog &&   <Tab label="PPT" value="3" sx={{ color: "white",}}/>}
           {!hasBlog &&  <Tab label="Image" value="4" sx={{ color: "white",}}/>}
           {!hasBlog &&   <Tab label="Video" value="5" sx={{ color: "white",}} />}
           
          </TabList>
        </Box>
        <TabPanel value="1"><div className=" flex flex-col gap-4 w-full"><Label><svg
      xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className="lucide lucide-file-text text-gray-300 w-4 h-4 mr-2">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path>
      <path d="M14 2v4a2 2 0 0 0 2 2h4"></path>
      <path d="M10 9H8"></path>
      <path d="M16 13H8"></path>
      <path d="M16 17H8"></path>
    </svg><span className="text-gray-300">Direct Text Input</span></Label><textarea
    className="h-37 bg-[#321236] border-2 text-white rounded-md border-[#F75384] placeholder:text-gray-400"
    placeholder="Paste your content here... (articles, notes, study materials, etc.)" value={textInputValue}  onChange={(e) => setTextInputValue(e.target.value)}></textarea>
  <div className="flex justify-between items-center mt-2">
    <p className="text-sm text-gray-300">Content will be automatically processed when you finish typing</p>
  </div>
</div></TabPanel>
        <TabPanel value="2"><div
  className="py-2">
<UploadZone type="pdf" onFilesSelected={handleFilesSelected}/>
</div></TabPanel>
 <TabPanel value="3"><div
  className="py-2">
<UploadZone type="ppt" onFilesSelected={handleFilesSelected}/>
</div></TabPanel>
        <TabPanel value="4"><div
  className="py-2">
  <UploadZone type="image" onFilesSelected={handleFilesSelected}/>
</div></TabPanel>
         <TabPanel value="5"><div
  className="py-2">
  <UploadZone type="video" onFilesSelected={handleFilesSelected}/>
</div></TabPanel>
      </TabContext>
    </Box>
{uploadFiles && (<Snackbar
    open={true}
    autoHideDuration={3000} // auto-close after 3 seconds
    anchorOrigin={{ vertical: "middle", horizontal: "center" }}
    onClose={() => setUploadFiles(false)}
  >
    <Alert

      severity="success"
      sx={{ width: "100%" }}
    >
    {signatureSubmit && uploadFiles ? ( "Your Signature Uploaded Successfully!" ) : uploadFiles ? ( "Your document uploaded successfully.") : null}
    </Alert>
  </Snackbar>)}

   <div>
      {/* File display */}
      {selectedFiles && (
        <div
          onClick={handlePreview} // 👈 click to preview
          className="flex items-center w-2xs justify-between border border-indigo-600 dark:bg-black rounded-md px-3 py-2 bg-gray-50 mt-1 mb-4 cursor-pointer"
        >
          <div className="flex items-center gap-3 ">
            <File className="h-6 w-6 text-indigo-600" />
            <span className="text-sm font-medium dark:text-white">{selectedFiles[0].name}</span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation(); // prevent preview opening on delete
              setSelectedFiles(null);
              setPreviewUrl(null);
            }}
            className="text-red-500 hover:text-red-700"
          >
           <X />
          </button>
        </div>
      )}

      {/* PDF Preview */}
     <Dialog open={open} onClose={handleClose} fullWidth maxWidth="lg">
        <DialogTitle className="flex justify-between items-center  dark:bg-slate-700">
          <h3 className="text-xl font-semibold dark:text-gray-200">Preview</h3>
           <button
            onClick={handleClose}
            className="text-red-500 hover:text-red-700"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </DialogTitle>

        <DialogContent dividers className="p-0 dark:bg-slate-800">
          {previewUrl && (
            <iframe
              src={previewUrl}
              title="PDF Preview"
              className="w-full h-[80vh] border-none"
            ></iframe>
          )}
        </DialogContent>
      </Dialog>
    </div>
    <div className="p-6 pt-1">
  <div className="flex items-center space-x-3 mb-6">
    <div className="bg-indigo-100 p-2 rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        strokeLinejoin="round" className="lucide lucide-settings text-indigo-500 w-5 h-5">
        <path
          d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z">
        </path>
        <circle cx="12" cy="12" r="3"></circle>
      </svg></div>



    <h2 className="text-xl font-semibold text-white dark:text-white">Quiz Parameters</h2>
  </div>
  <div className="space-y-6">

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

         <div><Label htmlFor="questionType" className="pb-2 text-white">
             Question Type
            </Label>
            <Select
              options={questionTypeOptions}
              selected={selectedQuestionAnswer}
              id="questionType"
              onChange={(val) => setSelectedQuestionAnswer(val)}
              /></div>

      <div><Label className="pb-2 text-white"
        htmlFor="question-count">Questions</Label><Input type="number"
          id="question-count" min="1" max="50"  defaultValue={10}
          value={count}
  onChange={(e) => setCount(Number(e.target.value))}/>
          </div>

      <div><Label htmlFor="language" className="pb-2 border-none text-white">
             Language
            </Label>
            <Select
             selected={selectedLanguage}
             options={language}
             onChange={(value) => {
             setSelectedLanguage(value)}}
              /></div>
     <div><Label htmlFor="Tone" className="pb-2 border-none text-white">
            Tone
            </Label>
            <Select
              options={ToneOptions}
              selected={selectedTone}
              id="Tone"
              onChange={(val) => setSelectedTone(val)}
              /></div>
        <div><Label htmlFor="difficulty" className="pb-2 border-none text-white">
           Difficulty
            </Label>
            <Select
              options={DifficultyOptions}
              selected={selectedDifficulty}
              id="difficulty"
              onChange={(val) => setSelectedDifficulty(val)}
              /></div>

               <div><Label className="pb-2 text-white"
        htmlFor="question-count">Time Per Question (seconds)</Label><Input type="number"
          id="question-count" min="1"   defaultValue={10}
          value={timer}
  onChange={(e) => setTimer(Number(e.target.value))}/>
          </div>

          
           <div><Label htmlFor="certificate" className="pb-2 border-none text-white">
           Certificate
            </Label>
            <Select
              options={certificateOptions}
              selected={selectedCertificate}
              id="certificate"
              onChange={(val) => setSelectedCertificate(val)}
              /></div> 

              {selectedCertificate.value === "Yes" && (
  <> 
    <div>
      <Label className="pb-2 text-white" htmlFor="passing-percent">
        Passing Percentage(%)
      </Label>
      <Input
        type="number"
        id="passing-percent"
        min="1"
        max="50"
        value={passingPercent}
        onChange={(e) => setPassingPercent(e.target.value)}
      />
    </div>

    <div>
      <Label className="pb-2 text-white text-white" htmlFor="upload-logo">
        Upload Logo
      </Label>
      <UploadZone id="uploadLogo" type="UploadLogo" onFilesSelected={handleLogo} />

       {selectedLogoFile?.length > 0 && (
        <div
          onClick={handlePreview}
          className="flex items-center w-full mt-2 justify-between border border-indigo-600 dark:bg-black rounded-md px-3 py-2 bg-gray-50 mt-1 mb-4 cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <File className="h-6 w-6 text-indigo-600" />
            <span className="text-sm font-medium dark:text-white">
              {selectedLogoFile[0].name}
            </span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setSelectedLogoFile(null);
              setPreviewUrl(null);
            }}
            className="text-red-500 hover:text-red-700"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>
      )}

    </div>

    

      {/* File display */}
     
      

 <div><Label htmlFor="NameOnCertificate" className="pb-2 border-none text-white">
           Name on Certificate
            </Label>
            <Input id="NameOnCertificate" onChange={(e)=>setNameoOnCertificate(e.target.value)} required/></div> 

            <div><Label htmlFor="Designation" className="pb-2 border-none text-white">
           Designation
            </Label>
            <Input id="Designation" onChange={(e)=>SetDesignation(e.target.value)} required/></div> 
        
    <div className={`${signatureSubmit ? "hidden":"block"} col-span-2`}> 
        <Signature className="w-full bg-white" onSaveSignature={handleSaveSignature} />
      </div>

      {signatureSubmit && {handleSaveSignature} &&  <div className="flex flex-row items-center justify-center pt-7 text-lg gap-2"><ButtonIcon
                                onClick={()=>setSignatureSubmit(false)}
                                circle
                                size="sm"
                                className="bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-blue-600 hover:text-white hover:dark:bg-blue-600 hover:dark:text-white" >
                                <PencilIcon className="h-3 w-3" />
                            </ButtonIcon><h1 className="text-lg font-semibold text-gray-600">Edit Your Signature</h1></div>}
  </>
)}

    </div>
  </div>
  <div className="mt-8">
    <button  disabled={loading || isGenerate}  className={`inline-flex justify-center items-center font-medium transition-all text-sm px-5 py-2 gap-3 w-full rounded-md bg-gradient-to-r from-[#F75384] to-[#fa9a92] text-white   ${!loading && !isGenerate ? "bg-blue-600 hover:bg-blue-800" : "bg-gray-400 cursor-not-allowed"}`} onClick={handleGenerateQuiz}>Generate Quiz</button>
     </div>
</div>
                                </div>

                                <div className=" p-5 lg:basis-1/4  xs:p-7 w-full lg:w-1/2  ">
  <div className="flex items-center justify-center mb-6">
    <div className="flex items-center space-x-3">
      <div className="bg-emerald-100 p-2 rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          strokeLinejoin="round" className="lucide lucide-clipboard-list text-emerald-500 w-5 h-5">
          <rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect>
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
          <path d="M12 11h4"></path>
          <path d="M12 16h4"></path>
          <path d="M8 11h.01"></path>
          <path d="M8 16h.01"></path>
        </svg></div>
      <h2 className=" text-xl font-semibold text-white dark:text-white">{  quizData || "Generated Quiz"}</h2>
    </div>
  </div>
      {loading ? (<div className="flex flex-col mt-4 items-center justify-center"><div class="border-gray-300 h-15 w-15  animate-spin   rounded-full border-8 border-t-[#F75384]" />
       <p className="text-[#F75384] mt-2 text-xl  font-semibold mb-2">Quiz Generating .....</p> </div>)
       : isGenerate ? (
          <div className="text-center pt-8 ">
           <p className="text-white dark:text-white font-semibold  text-lg mb-2"> ✅ Your quiz is Generated</p>
          </div>
       )
       :(

  <div className="text-center py-12">

    <div className="bg-slate-100 p-4 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center"><svg
        xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        className="lucide lucide-clipboard-list text-slate-400 w-8 h-8">
        <rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect>
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
        <path d="M12 11h4"></path>
        <path d="M12 16h4"></path>
        <path d="M8 11h.01"></path>
        <path d="M8 16h.01"></path>
      </svg></div>
    <p className="text-gray-200 text-sm mb-2">No quiz generated yet</p>
    <p className="text-xs text-gray-300">Upload content and click "Generate Quiz" to start</p>
  </div>
)}

  <div className="text-center py-4">

<div className="flex flex-wrap gap-3 justify-center">
  {/* Start Quiz Button */}
 <Button
  disabled={!isGenerate || !quizId}  // completely disables click
  className={`font-medium transition-all text-sm px-5 py-2 rounded-md 
    ${
      isGenerate
        ? "border-2 border-[#fa9a92] text-sm font-bold rounded bg-white text-[#F75384] hover:bg-gradient-to-r from-[#F75384] to-[#fa9a92] hover:text-white"
        : "bg-gray-400 cursor-not-allowed"
    }
  `}
  onClick={() => {
    if (!isGenerate || !quizId) return; // safeguard
    navigate(`/app/templates/preview-quiz/${quizId}?preview=true`, {
      replace: true,
    });
  }}
>
  Preview Quiz
</Button>

  {/* Single Share Button */}
  {isGenerate && quizId && (
      <div>
      <Button
        className="bg-gradient-to-r from-[#F75384] to-[#fa9a92] text-white px-4 py-2 rounded-md"
        onClick={handleOpen}
      >
        Share Quiz
      </Button>

    <Dialog open={openDialog} onClose={handleCloseShare} fullWidth maxWidth="xs">
        <DialogTitle className="flex justify-between items-center bg-[#321236] border border-[#F75384] border-b-0 dark:bg-black"><h1 className="text-lg text-white font-semibold text-gray-300">Share Your Quiz</h1>
         <button
            onClick={handleCloseShare}
            className="text-red-500 hover:text-red-700"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </DialogTitle>
        <DialogContent className="dark:bg-black bg-[#321236] border border-[#F75384] border-t-0 border-b-0" dividers>
         <Box display="flex" justifyContent="space-around" flexWrap="wrap" gap={2}>
            <WhatsappShareButton url={quizUrl} title="Check out this quiz!">
              <WhatsappIcon size={40} round />
            </WhatsappShareButton>

            <FacebookShareButton url={quizUrl} quote="Check out this quiz!">
              <FacebookIcon size={40} round />
            </FacebookShareButton>

            <TwitterShareButton url={quizUrl} title="Check out this quiz!">
              <TwitterIcon size={40} round />
            </TwitterShareButton>

            <LinkedinShareButton url={quizUrl}>
              <LinkedinIcon size={40} round />
            </LinkedinShareButton>

            <TelegramShareButton url={quizUrl} title="Check out this quiz!">
              <TelegramIcon size={40} round />
            </TelegramShareButton>

            <EmailShareButton url={quizUrl} subject="AI Quiz" body="Check this quiz: ">
              <EmailIcon size={40} round />
            </EmailShareButton>
          </Box>


        </DialogContent>
        <DialogActions className="dark:bg-black bg-[#321236] border border-[#F75384] border-t-0">
          <div className="flex items-center  p-2 rounded-lg w-full max-w-lg">
      <input
        type="text"
        value={quizUrl}
        readOnly
        className="flex-1 text-black dark:text-white dark:bg-black px-3 py-2 rounded-md focus:outline-none"
      />
       <Tooltip title={copied ? "Copied!" : "Copy link"} arrow>
      <button
        onClick={handleCopy}
        className={`ml-2 rounded-md text-white font-medium transition`}>
                        {copied ? <CopyCheck /> : <Copy />}
      </button>
      </Tooltip>
    </div>
        </DialogActions>
      </Dialog>
     </div>
  )}



  </div>


</div>



                                </div>
                        </div>
                        </div>
                        
                         </Container>
                         </Section>
                         </Layout>
      )
}

export default QuizGenerator;