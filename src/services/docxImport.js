import mammoth from "mammoth";

export const importDocx = async (file) => {
  const arrayBuffer = await file.arrayBuffer();

  const result = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      convertImage: (mammoth ).images.inline(
        async (element) => {
          const imageBuffer = await element.read("base64");

          return {
            src: `data:${element.contentType};base64,${imageBuffer}`,
          };
        }
      ),
    }
  );

  return result.value;
};