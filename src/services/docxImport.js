import mammoth from "mammoth";

export const importDocx = async (file) => {
  const arrayBuffer = await file.arrayBuffer();

  const result = await mammoth.convertToHtml({ arrayBuffer },
    {
      styleMap: [
        "highlight => span.highlight"
      ]
    });

  return result.value; // HTML with formatting
};