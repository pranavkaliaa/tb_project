import React from "react";
import { Link } from "react-router";
import Container from "@/layout/global/Container";
function Footer() {
    return (
        <>
        
            <div className="isolate relative py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                <Container>
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-200">
                            &copy; 2025. Crafted By&nbsp;
                            <a
                                className="text-slate-700 dark:text-white hover:text-blue-600 hover:dark:text-blue-600 transition-all"
                                
                            >
                                Corp Marvel Infotech
                            </a>
                        </p>
                        <ul className="-mx-3 flex flex-wrap">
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
                        </ul>
                    </div>
                </Container>
            </div>
        </>
    );
}

export default Footer;
