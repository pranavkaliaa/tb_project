import React from "react";
import classNames from "classnames";
function SwitchComponent({ className, label, name, size, note, noteClass, checked }) {
    const compClass = classNames({
        ["relative"]: true,
        [`${className}`]: className,
    });
    const noteElmClass = classNames({
        ["text-xs text-slate-500 dark:text-slate-300"]: true,
        ["ps-14 pt-0.5"]: !size,
        ["ps-12 pt-1"]: size === "sm",
        [`${noteClass}`]: noteClass,
    });
    const btnClass = classNames({
        ["relative rounded-full focus-visible:outline-hidden bg-slate-200 dark:bg-slate-700 peer-checked:bg-blue-600 dark:peer-checked:bg-blue-600"]: true,
        ["after:content-[''] after:absolute after:top-1 after:start-1 after:bg-white dark:after:bg-slate-950 after:rounded-full after:transition-all"]: true,
        ["h-6 w-11 peer-checked:after:start-6 after:h-4 after:w-4 "]: !size,
        ["h-5 w-9 peer-checked:after:start-5 after:h-3 after:w-3 "]: size === "sm",
    });

    return (
        <div className={compClass}>
            <label className="inline-flex items-center cursor-pointer">
                <input type="checkbox" value="" className="sr-only peer" defaultChecked={checked && "checked"} name={name} />
                <div className={btnClass}></div>
                {label && (
                    <span className="inline-flex font-medium text-sm text-slate-600 dark:text-slate-200 ps-3 cursor-pointer">
                        {label}
                    </span>
                )}
            </label>
            {note && <div className={noteElmClass}>{note}</div>}
        </div>
    );
}

export default SwitchComponent;
