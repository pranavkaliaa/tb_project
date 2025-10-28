
import { Dialog, DialogTitle, DialogContent, IconButton, DialogActions } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import React,{useState} from "react";
import { Button } from "@/components";
import { FcGoogle } from "react-icons/fc";
import { CiLink } from "react-icons/ci";
import { FaRegClipboard } from "react-icons/fa";
import { FaGoogleDrive } from "react-icons/fa";
import { MdUploadFile } from "react-icons/md";
import { FaYoutube } from "react-icons/fa";
import { TbCards } from "react-icons/tb";
import { CgWebsite } from "react-icons/cg";


function AddDialog({ open, onClose }) {
  const [fullWidth, setFullWidth] = React.useState(true);
  const [maxWidth, setMaxWidth] = React.useState('lg');

 const handleMaxWidthChange = (event) => {
    setMaxWidth(
      // @ts-expect-error autofill of arbitrary value is not handled.
      event.target.value,
    );
  };

  const handleFullWidthChange = (event) => {
    setFullWidth(event.target.checked);
  };


    const [files, setFiles] = useState([]);

  const handleFileUpload = (uploadedFiles) => {
    setFiles(uploadedFiles);
    console.log(uploadedFiles);
  };


  return (
    <Dialog open={open} onClose={onClose}  PaperProps={{
    sx: {
      borderRadius: 8, // theme spacing unit (4 = 32px by default)
    },
  }}    fullWidth={fullWidth} maxWidth={maxWidth}>
      {/* Header */}
      <DialogTitle className="flex justify-between items-center w-full   text-black">
      <img className="ml-4" src="/logo.png"></img>
        <IconButton
          onClick={onClose}
          color="inherit"
          className="group hover:!bg-gray-800/60"
        >
          <CloseIcon className="text-red-500 group-hover:text-white" fontSize="medium" />
        </IconButton>
      </DialogTitle>

      {/* Content */}
      <DialogContent>
        <div className="flex flex-col gap-4 overflow-auto  h-full scrollbar-thin scrollbar-thumb-blue-500 scrollbar-track-gray-200">
        <div className="flex justify-between items-center -my-4">
            <span className="text-2xl font-bold">Add Sources</span>
             <Button className="m-4 p-2 bg-blue-200 border hover:bg-blue-400  rounded-full">&#128269; &nbsp; Discover sources</Button>
        </div>

        <div>
            <p>(Examples: marketing plans, course reading, research notes, meeting transcripts, sales documents, etc.)</p>
        </div>

        <div className="flex flex-col justify-evenly items-center w-full max-w-4xl mx-auto min-h-68 border border-dashed bg-white dark:bg-black  border-neutral-700 dark:border-neutral-800 rounded-lg">
      <div className="flex items-center justify-center h-15 w-15 bg-blue-200 rounded-full"><span className=""><svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <path opacity="0.5" d="M3 15C3 17.8284 3 19.2426 3.87868 20.1213C4.75736 21 6.17157 21 9 21H15C17.8284 21 19.2426 21 20.1213 20.1213C21 19.2426 21 17.8284 21 15" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path> <path d="M12 16V3M12 3L16 7.375M12 3L8 7.375" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path> </g></svg></span></div>
      <p className="text-black font-bold -mt-8">Upload Sources</p>
      <p className="-mt-6">Drag and drop or <span className="text-blue-400">choose file</span> to upload</p>
      <p className=" text-gray-600 text-sm">Supported file types: PDF, .txt, Markdown, Audio (e.g. mp3)</p>
    </div>

<div className="flex flex-row gap-2 w-full">
    <div className="relative  w-1/3 p-4 border border-neutral-400  shadow-xl rounded-xl">

        <span className=" absolute left-4 ">
      <Button
                                            block
                                          
                                            className=""
                                        >
                                           <FcGoogle size={26} />
                                            <span className="ml-1">WorkSpace</span>
                                        </Button>
        </span>
       <div className="mt-8 sm:pr-8">
        <Button className="m-4   bg-gray-200 text-blue-400 border hover:bg-blue-100 w-1/2 rounded-full"><FaGoogleDrive size={20}/>Drive</Button>
       </div>
    </div>

    <div className="relative  w-1/3 p-4 border border-neutral-400  shadow-xl rounded-xl">

        <span className=" absolute left-4 ">
      <Button
                                            block
                                          
                                            className=""
                                        >
                                           <CiLink size={32}/>
                                            <span className="ml-1">Link</span>
                                        </Button>
        </span>
       <div className="mt-8 sm:pr-8 flex flex-row ">
         <Button className="m-4   bg-gray-200 text-blue-400 border hover:bg-blue-100 w-1/2 rounded-full"><CgWebsite  size={20}/>Website</Button>
          <Button className="m-4   bg-gray-200 text-blue-400 border hover:bg-blue-100 w-1/2 rounded-full"><FaYoutube  size={20}/>Youtube</Button>
       </div>
    </div>

    <div className="relative  w-1/3 p-4 border border-neutral-400  shadow-xl rounded-xl">

        <span className=" absolute left-4 ">
      <Button
                                            block
                                          
                                            className=""
                                        >
                                           <FaRegClipboard size={26} />
                                            <span className="ml-1">Paste Text</span>
                                        </Button>
        </span>
       <div className="mt-8 sm:pr-8">
        <Button className="m-4 p-2 bg-gray-200 text-blue-400 border hover:bg-blue-100 w-1/2 rounded-full"><TbCards size={18}/>Copied Text</Button>
       </div>
    </div>

    
    
    </div>

    <div className="flex flex-row gap-2 items-center w-full mt-2">
      <MdUploadFile size={30}/>
      <span>Source Limit</span>
      <div className="w-5/6 h-4 bg-gray-200 rounded-lg"></div>
      <span>0/50</span>
    </div>

    </div>
        
        
      </DialogContent>

      {/* Footer */}
     
    </Dialog>
  );
}

export default AddDialog;
