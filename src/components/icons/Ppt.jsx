import React from "react";
import classNames from "classnames";

function Ppt({ className}) {
    const compClass = classNames("w-6 h-6", className);
   
   
    return (
        <>
           <svg viewBox="0 0 15.00 15.00" fill="none"  className={compClass} xmlns="http://www.w3.org/2000/svg" stroke="#000000" stroke-width="0.28500000000000003">
           <g id="SVGRepo_bgCarrier" stroke-width="0"></g>
           <g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g>
           <g id="SVGRepo_iconCarrier"> <path d="M3 8H3.5C3.77614 8 4 7.77614 4 7.5C4 7.22386 3.77614 7 3.5 7H3V8Z" fill="#000000"></path> 
           <path d="M7 8H7.5C7.77614 8 8 7.77614 8 7.5C8 7.22386 7.77614 7 7.5 7H7V8Z" fill="#000000"></path> 
           <path fill-rule="evenodd" clip-rule="evenodd" d="M1 1.5C1 0.671573 1.67157 0 2.5 0H10.7071L14 3.29289V13.5C14 14.3284 13.3284 15 12.5 15H2.5C1.67157 15 1 14.3284 1 13.5V1.5ZM2 6H3.5C4.32843 6 5 6.67157 5 7.5C5 8.32843 4.32843 9 3.5 9H3V11H2V6ZM6 6H7.5C8.32843 6 9 6.67157 9 7.5C9 8.32843 8.32843 9 7.5 9H7V11H6V6ZM11 11H12V7H13V6H10V7H11V11Z" fill="#000000"></path>
            </g></svg>
        </>
    );
}

export default Ppt;