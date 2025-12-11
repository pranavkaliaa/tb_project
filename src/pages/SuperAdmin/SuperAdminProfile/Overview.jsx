import { PencilIcon } from "@heroicons/react/24/solid";
// import React from "react";
import { Button } from "@/components";

// import { useState,useEffect } from "react";
// import { getProfile } from "../../../services/api";

function Overview({ setSelectedIndex }) {
//       const [users,setUsers] = useState(' ');
//         const [Newerror,setNewError] = useState(null);
        
//         useEffect(()=>{
//              const getUsers = async () => {
//               try {
//                 const usersData = await getProfile(); // Call the imported function
//                 setUsers(usersData.data);
//                 // console.log(users);
//               } catch (err) {
//                 setNewError(err.message); 
//             }
//         }
//             getUsers();
//         },[]);
        
    return (
       
       <div className="p-6">
            <div className="flex flex-wrap">
                <div className="md:hidden w-36 xs:w-28 sm:w-40 shrink-0 mb-3">
                    <div className="relative inline-flex shrink-0  w-full rounded-lg overflow-hidden outline-2 outline-offset-2 outline-slate-300 dark:outline-slate-700">
                        <img src="/images/avatar/a.jpg" alt="" />
                        <button className="inline-flex items-center justify-center rounded-full h-8 w-8 lg:h-11 lg:w-11 text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-950 absolute end-0 me-3 mt-3">
                            <PencilIcon className="h-4" />
                        </button>
                    </div>
                </div>
                <div className="w-full xs:w-[calc(100%-theme(space.36))] sm:w-[calc(100%-theme(space.48))] md:w-full xs:ms-6 sm:ms-8 md:ms-0">
                    <div className="flex flex-wrap justify-between items-center mb-2 gap-x-3 gap-y-2">
                        <h2 className="text-lg font-bold text-white dark:text-white">
                            Personal Info
                        </h2>
                        <Button
                            onClick={(e) => {
                                e.preventDefault();
                                setSelectedIndex(2);
                            }}
                            size="sm"
                            className=" bg-gradient-to-r from-[#F75384]  to-[#fa9a92] text-white"
                        >
                            <PencilIcon className="h-3 w-3" />
                            <span>
                                Edit{" "}
                                <span className="hidden sm:inline-block">
                                    profile
                                </span>
                            </span>
                        </Button>
                    </div>
                    <div className="flex flex-wrap -mx-3">
                        <div className="w-1/2 md:w-1/3 px-3">
                            <div className="py-2">
                                <h6 className="text-sm font-bold text-white dark:text-slate-200">
                                    Name
                                </h6>
                                <p className="text-xs text-white dark:text-slate-400">
                                    Kapil Chhabra
                                </p>
                            </div>
                        </div>
                        <div className="w-1/2 md:w-1/3 px-3">
                            <div className="py-2">
                                <h6 className="text-sm font-bold text-white dark:text-slate-200">
                                    Email
                                </h6>
                                <p className="text-xs text-white dark:text-slate-400">
                                    info@corpmarvel.com
                                </p>
                            </div>
                        </div>
                        <div className="w-1/2 md:w-1/3 px-3">
                            <div className="py-2">
                                <h6 className="text-sm font-bold text-white dark:text-slate-200">
                                    Phone No
                                </h6>
                                <p className="text-xs text-white dark:text-slate-400">
                                    09090909983
                                </p>
                            </div>
                        </div>
                        <div className="w-1/2 md:w-1/3 px-3">
                            <div className="py-2">
                                <h6 className="text-sm font-bold text-white dark:text-slate-200">
                                    Counrty
                                </h6>
                                <p className="text-xs text-white dark:text-slate-400">
                                    India
                                </p>
                            </div>
                        </div>
                        <div className="w-1/2 md:w-1/3 px-3">
                            <div className="py-2">
                                <h6 className="text-sm font-bold text-white dark:text-slate-200">
                                    Language
                                </h6>
                                <p className="text-xs text-white dark:text-slate-400">English</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
           
      
            
        </div>
    );
}

export default Overview;
