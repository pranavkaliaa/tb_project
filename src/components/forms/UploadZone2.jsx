import React from "react";
import { useDropzone } from "react-dropzone";

function UploadZone2({ type = "pdf", onFilesSelected }) {
  const config = {
    pdf: {
      accept: { "application/pdf": [] },
      label: "Upload PDF Documents",
      subLabel: "Drag and drop your PDF files here, or click to browse",
      button: "Choose PDF Files",
      icon: "📄",
      bg: "bg-red-500 hover:bg-red-600",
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
  bg: "bg-orange-500 hover:bg-orange-600",
  iconBg: "bg-orange-100",
  iconColor: "text-orange-500",
},
    image: {
      accept: { "image/*": [] },
      label: "Upload Images",
      subLabel: "Drag and drop your images here, or click to browse",
      button: "Choose Images",
      icon: "📸",
      bg: "bg-blue-500 hover:bg-blue-600",
      iconBg: "bg-blue-100",
      iconColor: "text-blue-500",
    },
    video: {
      accept: { "video/*": [] },
      label: "Upload Videos",
      subLabel: "Drag and drop your videos here, or click to browse",
      button: "Choose Videos",
      icon: "🎬",
      bg: "bg-green-500 hover:bg-green-600",
      iconBg: "bg-green-100",
      iconColor: "text-green-500",
    },
    UploadLogo:{
       accept: { "image/*": [] },
      label: "Upload Logo",
      subLabel: "Drag and drop your images here, or click to browse",
      button: "Browse Image",
      bg: "bg-blue-500 hover:bg-blue-600",
      iconBg: "bg-blue-100",
      iconColor: "text-blue-500",
    }
  };

  const { getRootProps, getInputProps } = useDropzone({
    accept: config[type].accept,
    onDrop: (acceptedFiles) => {
      if (onFilesSelected) onFilesSelected(acceptedFiles, type);
    },
  });

  return (
   <div {...getRootProps({ className: "dropzone" })}>
  <input {...getInputProps()} />
  <div
    className={`flex flex-col items-center border-2 border-dashed rounded-xl text-center cursor-pointer
      ${type === "UploadLogo" ? null : "p-7"}`}
  >
    <div
      className={`${config[type].iconBg} ${
        type === "UploadLogo" ? null : "p-3"
      } rounded-full `}
    >
      <span
        className={`${config[type].iconColor} ${
          type === "UploadLogo" ? null : "text-2xl"
        }`}
      >
        {config[type].icon}
      </span>
    </div>

    {type === "UploadLogo" ? (
      <div
        className={`py-2 w-full h-full rounded-md text-xs  font-medium cursor-pointer ${config[type].bg} text-white dark:text-white`}
      >
        {config[type].button}
      </div>
    ) : (
      <>
        <p className="text-sm font-medium dark:text-white">
          {config[type].label}
        </p>
        <p className="text-xs text-slate-500 mb-3">{config[type].subLabel}</p>
        <div
          className={`inline-flex px-3 py-2 rounded-md  text-sm font-medium cursor-pointer ${config[type].bg} text-black dark:text-white`}
        >
          {config[type].button}
        </div>
      </>
    )}
  </div>
</div>
  );
}

export default UploadZone2;
