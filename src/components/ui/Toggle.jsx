import React from "react"

function Toggle({
  pressed = false,
  onPressedChange,
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type="button"
      data-state={pressed ? "on" : "off"}
      onClick={() => onPressedChange && onPressedChange(!pressed)}
      className={`
        inline-flex items-center justify-center gap-2
        rounded-md text-sm font-medium
        h-9 px-2 min-w-9
        transition-all
        ${pressed ? "bg-pink-500 text-white" : "bg-transparent text-gray-700"}
        hover:bg-gray-200
        disabled:opacity-50 disabled:pointer-events-none
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  )
}

export default Toggle