import React from "react";
import { twMerge } from 'tailwind-merge'

function Logo({rootClassName, className, classNameDark, classNameWhite}) {
    return (
        <div className={twMerge('flex items-center', rootClassName)}>
            <img className={twMerge('h-10 dark:hidden', className, classNameDark)} src="/logoFull.webp" />
            <img className={twMerge('h-10 hidden dark:block', className, classNameWhite)} src="/logoFull.webp" />
        </div>
    );
}
 
export default Logo;
