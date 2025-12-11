import React from "react";
import classNames from "classnames";
import { Link } from "react-router";
import Logo from "@/layout/global/Logo";
import Menu from "./Menu";
import SimpleBar from "simplebar-react";
import "simplebar-react/dist/simplebar.min.css";
import { useTheme } from "@/layout/provider";

function Sidebar({ mobile, visibility, setVisibility, className }) {
    const theme = useTheme();
    const compClass = classNames({
        "fixed 2xl:translate-x-0 start-0 top-0  dark:border-slate-800 bg-[#321236] dark:bg-slate-950 z-[1020] w-64 min-h-screen shrink-0": true,
        "-translate-x-full": !visibility && theme.direction === "ltr",
        "translate-x-full": !visibility && theme.direction === "rtl",
        "transition-transform": mobile,
        [`${className}`]: className,
    });
    return (
        <>
            <div className={compClass}>
                <div className="flex px-6 py-4  ">
                    <Link to="/ab-master-control/dashboard" className="inline-flex h-8">
                        <Logo />
                    </Link>
                </div>
                <SimpleBar className="h-[calc(100vh-theme(space.14))] grow-0 ">
                    <Menu />
                    {/* <div className=" p-6 sm:p-8 absolute  pl-2 w-full">
                                                        <Link to="/app/packages" className="flex justify-between p-4 w-full rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-200 hover:dark:border-blue-950 transition-all">
                                                            <div className="">
                                                                <span className="text-[11px] font-medium text-blue-500 bg-gradient-to-r from-blue-100 dark:from-blue-950 to-pink-100 dark:to-pink-950 px-2 py-1 rounded-sm">
                                                                    Upgrade
                                                                </span>
                                                                <h3 className="mt-2 font-bold text-sm text-slate-600 dark:text-slate-100">Organization Mode</h3>
                                                            </div> */}
                                                            {/* <div className="text-end">
                                                                <del className="font-medium text-xs text-slate-400 dark:text-slate-300">$24.88</del>
                                                                <div className="font-bold text-lg bg-gradient-to-r from-blue-600 to-pink-500 text-transparent bg-clip-text ">
                                                                    $19.88
                                                                </div>
                                                            </div> */}
                                                        {/* </Link>
                                                    </div> */}
                </SimpleBar>
            </div>
            {visibility && (
                <div
                    // onClick={()=>{
                    //     setVisibility(false)
                    // } }

                    onClick={() => setVisibility(false)}
          role="button"
          tabIndex={0}
          aria-label="Close sidebar overlay"
          onKeyDown={(e) => {
            if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setVisibility(false);
            }
          }}
                    className="fixed inset-0 bg-slate-950/50 z-[1019]"
                ></div>
            )}
        </>
    );
}

export default Sidebar;
