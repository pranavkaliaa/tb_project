import React, { useState } from "react";
import { SignatureMaker } from "@docuseal/signature-maker-react";
import { Label } from "@/components";

// Define the dimensions as constants so they are easy to reference
const SIGNATURE_WIDTH = 500;
const SIGNATURE_HEIGHT = 200;

export default function Signature({ onSaveSignature }) {
  const [signatureData, setSignatureData] = useState(null);

  const handleSaveAndSubmit = (dataObj) => {
    if (!dataObj || !dataObj.base64) return;

    const validDataUrl = `data:image/png;base64,${dataObj.base64}`;
    setSignatureData(validDataUrl);
    
    if (onSaveSignature) {
      // Send an object containing the signature AND its dimensions
      const signaturePayload = {
        base64: validDataUrl,
        width: SIGNATURE_WIDTH,
        height: SIGNATURE_HEIGHT,
      };
      onSaveSignature(signaturePayload);
    }
  };
  
  const handleClear = () => {
    setSignatureData(null);
    if (onSaveSignature) {
      // You should probably re-enable this to clear the state in the parent component
      onSaveSignature(null); 
    }
  };

  return (
    <div style={{ width: `${SIGNATURE_WIDTH}px`, margin: "auto" }}>
      <Label htmlFor="questionType" className="pb-2 border-none text-white">
        Signature For Certificate
      </Label>

      <SignatureMaker
        onSave={handleSaveAndSubmit}
        onClear={handleClear}
        styles={{
          border: "1px solid #ccc",
          borderRadius: "8px",
          width: "100%",
          height: `${SIGNATURE_HEIGHT}px`, // Use the constant here
          // backgroundColor: "red" // Removed for clarity
        }}
        showClear={true}
        showSave={true}
        showDownload={false}
      />
    </div>
  );
}