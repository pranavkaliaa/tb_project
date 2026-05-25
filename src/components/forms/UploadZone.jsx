import React from "react";
import { useDropzone } from "react-dropzone";

function UploadZone({ type = "pdf", onFilesSelected }) {
  const config = {
    pdf: {
      accept: { "application/pdf": [] },
      label: "Upload PDF Documents",
      subLabel: "Drag and drop your PDF files here, or click to browse",
      button: "Choose PDF Files",
      icon: "📄",
      bg: "bg-red-400 hover:bg-red-500",
      iconBg: "bg-red-100",
      iconColor: "text-red-500",
    },
   ppt: {
  accept: { 
    "application/vnd.ms-powerpoint": [], // .ppt
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": [] // .pptx
  },
  label: "Upload PPT Documents",
  subLabel: "Drag and drop your PPT files here, or click to browse",
  button: "Choose PPT Files",
  icon: "📑",
  bg: "bg-orange-400 hover:bg-orange-500",
  iconBg: "bg-orange-100",
  iconColor: "text-orange-500",
},
    image: {
      accept: { "image/*": [] },
      label: "Upload Images",
      subLabel: "Drag and drop your images here, or click to browse",
      button: "Choose Images",
      icon: "📸",
      bg: "bg-blue-400 hover:bg-blue-500",
      iconBg: "bg-blue-100",
      iconColor: "text-blue-500",
    },
    video: {
      accept: { "video/*": [] },
      label: "Upload Videos",
      subLabel: "Drag and drop your videos here, or click to browse",
      button: "Choose Videos",
      icon: "🎬",
      bg: "bg-green-400 hover:bg-green-500",
      iconBg: "bg-green-100",
      iconColor: "text-green-500",
    },
  };

  const { getRootProps, getInputProps } = useDropzone({
    // accept: config[type].accept,
    onDrop: (acceptedFiles) => {
      if (onFilesSelected) onFilesSelected(acceptedFiles, type);
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <div {...getRootProps({ className: "dropzone" })}>
        <input {...getInputProps()} />
        <div className="flex flex-col items-center border-2 border-dashed rounded-xl p-7 text-center cursor-pointer">
          <div className={`${config[type].iconBg} p-3 rounded-full mb-3`}>
            <span className={`${config[type].iconColor} text-2xl`}>
              {config[type].icon}
            </span>
          </div>
          <p className="text-sm text-white font-medium dark:text-white">{config[type].label}</p>
          <p className="text-xs text-gray-300  mb-3">{config[type].subLabel}</p>
          <div
            className={`inline-flex px-3 py-2 rounded-md text-sm font-medium cursor-pointer ${config[type].bg} text-white dark:text-white`}
          >
            {config[type].button}
          </div>
        </div>
      </div>
    </div>
  );
}

export default UploadZone;
