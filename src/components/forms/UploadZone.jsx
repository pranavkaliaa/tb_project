import React, { useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import { CloudUpload } from "lucide-react";

const ACCEPTED_TYPES = {
  image: { "image/*": [] },
  pdf: { "application/pdf": [] },
  video: { "video/*": [] },
 ppt: {
    "application/vnd.ms-powerpoint": [], // .ppt
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": [], // .pptx
  },
};

function UploadZone({ text, type = "image" ,onFilesSelected }) {
  const [files, setFiles] = useState([]);

 const { getRootProps, getInputProps } = useDropzone({
  accept: ACCEPTED_TYPES[type],
  onDrop: (acceptedFiles) => {
    const processedFiles = acceptedFiles.map((file) =>
      Object.assign(file, {
        preview: type === "image" ? URL.createObjectURL(file) : null,
      })
    );

    setFiles(processedFiles);

    // 🔥 SEND FILES TO PARENT
    if (onFilesSelected) {
      onFilesSelected(processedFiles);
    }
  },
});


  const thumbs =
    type === "image"
      ? files.map((file) => (
          <div
            key={file.name}
            className="inline-flex border border-slate-200 dark:border-slate-800 p-1 w-28 rounded-sm"
          >
            <img
              src={file.preview}
              className="block h-full w-auto"
              onLoad={() => URL.revokeObjectURL(file.preview)}
            />
          </div>
        ))
      : null;

  useEffect(() => {
    return () =>
      files.forEach((file) => {
        if (file.preview) URL.revokeObjectURL(file.preview);
      });
  }, [files]);

  return (
    <div className="flex flex-col gap-3">
      <div {...getRootProps()}>
        <input {...getInputProps()} />
        <div className="p-2 flex items-center gap-2 border border-blue-400 bg-blue-500 text-white rounded-lg hover:bg-blue-600 cursor-pointer">
          <CloudUpload />
          {text || "Choose file"}
        </div>
      </div>

      {thumbs && <div className="flex flex-wrap gap-2">{thumbs}</div>}

      {/* For non-image files */}
      {type !== "image" && files.length > 0 && (
        <ul className="text-sm text-slate-600 dark:text-slate-300">
          {files.map((file) => (
            <li key={file.name}>{file.name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default UploadZone;
