import { useState } from "react";

export default function FloatingMenu({ position }) {
  if (!position) return null;

  return (
   <div
      style={{
        position: "absolute",
        top: position.top,
        left: position.left,
      }}
      className="z-50"
    >
      <div className="bg-gray-200 rounded-full p-1 shadow">
        ⋮
      </div>
    </div>
  );
}