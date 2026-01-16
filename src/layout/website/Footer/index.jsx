import React from "react";
import { Link } from "react-router";
import Container from "@/layout/global/Container";
function Footer() {
    return (
        <>
        
            <div className="isolate relative py-4 dark:border-slate-800 bg-[#321236] dark:bg-slate-950">
                <Container>
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-gray-200 dark:text-slate-200">
                            &copy; 2026. Crafted By&nbsp;
                            <a
                                className="text-gray-200 dark:text-white hover:text-blue-600 hover:dark:text-blue-600 transition-all"
                                
                            >
                                Geo Fly Zone Pvt.Ltd.
                            </a>
                        </p>
                        {/* <ul className="-mx-3 flex flex-wrap">
                            <li>
                                <Link
                                    className="px-3 text-sm font-medium text-slate-600 dark:text-slate-200 hover:text-blue-600 hover:dark:text-blue-600 transition-all"
                                    to="#"
                                >
                                    Terms
                                </Link>
                            </li>
                            <li>
                                <Link
                                    className="px-3 text-sm font-medium text-slate-600 dark:text-slate-200 hover:text-blue-600 hover:dark:text-blue-600 transition-all"
                                    to="#"
                                >
                                    Faq
                                </Link>
                            </li>
                        </ul> */}
                    </div>
                </Container>
            </div>
        </>
    );
}

export default Footer;
