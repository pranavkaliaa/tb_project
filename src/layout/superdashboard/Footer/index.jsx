import React from "react";
import { Link } from "react-router";
function Footer() {
    return (
        <div className="isolate relative  py-4 px-6\ dark:border-slate-800 bg-[#321236] dark:bg-slate-950 mt-auto">
            <div className="flex items-center justify-between">
                <div className="flex pt-2 ">
                <p className="text-sm font-medium text-slate-600 dark:text-white">
                    &copy; 2025. </p> <span className="hidden md:block text-sm font-medium text-slate-600 dark:text-white">HandCrafted By</span>&nbsp;
                    <a
                        className="text-slate-600 text-sm font-medium dark:text-white hover:text-blue-600 hover:dark:text-blue-600 transition-all"
                        href="https://corpmarvel.com/"
                        target="_blank"
                    >
                        Corp Marvel Infotech
                    </a>
               
                </div>
                <ul className="-mx-3 flex flex-wrap">
                    <li>
                        <Link
                            className="px-3 text-sm font-medium text-slate-600 dark:text-slate-100 hover:text-blue-600 hover:dark:text-blue-600 transition-all"
                            to="#"
                        >
                            Terms
                        </Link>
                    </li>
                    <li>
                        <Link
                            className="px-3 text-sm font-medium text-slate-600 dark:text-slate-100 hover:text-blue-600 hover:dark:text-blue-600 transition-all"
                            to="#"
                        >
                            About
                        </Link>
                    </li>
                </ul>
            </div>
        </div>
    );
}

export default Footer;
