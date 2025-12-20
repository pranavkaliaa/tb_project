import React from "react";
import classNames from "classnames";

const Input = React.forwardRef(({
    defaultValue,
    id,
    placeholder,
    type,
    className,
    size,
    maxLength,
    max,
    min,
    disabled,
    onChange,
    start,
    end,
    required
}, ref) => {
    const compClass = classNames({
        "z-10 w-full rounded-md text-sm/[1.125rem] bg-[#4A246880] dark:bg-slate-950 text-white dark:text-slate-200 placeholder:text-slate-300 placeholder:opacity-60 placeholder:text-base placeholder:font-medium placeholder:dark:text-slate-500 border-slate-200 dark:border-slate-800 disabled:bg-[#6A4262] disabled:text-slate-400 focus:border-slate-200 focus:shadow-none focus:outline-hidden": true,
        ["py-3 text-sm"]: !size,
        ["rounded-s-none"]: start,
        ["rounded-e-none"]: end,
        [`${className}`]: className,
    });
  return (
    <div className="relative flex isolate w-full">
        {start && (
            <div className="rounded-s-md border border-e-0 px-3 inline-flex items-center text-sm text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                {start}
            </div>
        )}
        <input
            ref={ref}
            className={compClass}
            type={type ? type : "text"}
            placeholder={placeholder && placeholder}
            id={id && id}
            maxLength={maxLength && maxLength}
            max={max && max}
            min={min && min}
            defaultValue={defaultValue && defaultValue}
            disabled={disabled && "disabled"}
            onChange={onChange}
            required={required}
        />
        {end && (
            <div className="rounded-e-md border border-s-0 px-3  inline-flex items-center text-sm text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                {end}
            </div>
        )}
    </div>
  )
})

export default Input;