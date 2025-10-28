
import { Dialog, DialogTitle, DialogContent, IconButton, DialogActions } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import React, { useState } from "react";
import { Button, Label,Input } from "@/components";
import { FcGoogle } from "react-icons/fc";
import { CiLink } from "react-icons/ci";
import { FaRegClipboard } from "react-icons/fa";
import { FaGoogleDrive } from "react-icons/fa";
import { MdUploadFile } from "react-icons/md";



function DiscoverDialog({ open, onClose }) {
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
        <Dialog open={open} onClose={onClose} PaperProps={{
            sx: {
                borderRadius: 8, // theme spacing unit (4 = 32px by default)
            },
        }} fullWidth={fullWidth} maxWidth={maxWidth}>
            {/* Header */}
            <DialogTitle className="flex justify-between items-center w-full border border-bottom  text-black">
                <span className="text-2xl font-bold">Discover sources</span>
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
                <div className="flex flex-col justify-center items-center gap-4 overflow-auto">

                    <div className="flex items-center justify-center h-12 w-12 bg-blue-200 rounded-full mt-6"><span className="">&#128269;</span></div>
                    <p className="text-black font-medium text-lg ">What are you interested in?</p>


                    <input className="flex  w-full max-w-4xl mx-auto min-h-50 border  bg-white dark:bg-black  border-red-800  dark:border-red-200 rounded-lg" placeholder="Describe something that you'd like to learn about or click 'I'm feeling curious' to explore a new topic.">
                        {/* <p className="text-black font-medium px-4 mt-4"></p> */}
                    </input>



                    <div className="py-2  flex flex-col mx-auto">
                        <Label htmlFor="radio:" className="mb-2 ">
                           <p className="text-lg">Find sources from :</p>
                        </Label>
                         <label className="flex flex items-center gap-2">
    <input type="radio" name="Web" value="Web" />
    &nbsp;Web
  </label><br />
   <label className="flex flex items-center gap-2">
    <input type="radio" name="Google Drive" value="Google Drive" />
   Goggle Drive
  </label><br />
                    </div>
                    </div>


                    

                


            </DialogContent>

            {/* Footer */}

        </Dialog>
    );
}

export default DiscoverDialog;



