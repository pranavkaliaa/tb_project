import React from 'react'
import { useState,useEffect,useContext} from 'react';
import { getProfile,logoutUser  } from "@/services/api";
import { Menu, MenuButton, MenuItems, Transition } from "@headlessui/react";
import { NavLink} from "react-router";
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../../context/AuthContext';
import {
    CubeIcon,
    PowerIcon,
    WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";



function ProfileDropdown() {
     const [users,setUsers] = useState(' ');
    const [Newerror,setNewError] = useState(null);
    const navigate = useNavigate();
    const { setIsAuthenticated } = useContext(AuthContext);

    const handleLogout = async () => {
    await logoutUser();
    setIsAuthenticated(false); // Update global state
    navigate('/', { replace: true }); // Replace history
    };
    
    useEffect(()=>{
         const getUsers = async () => {
          try {
            const usersData = await getProfile(); // Call the imported function
            setUsers(usersData.data);
            // console.log(users);
          } catch (err) {
            setNewError(err.message); 
        }
    }
        getUsers();
    },[]);
    
    
  return (
    <Menu>
        <MenuButton className="inline-flex h-8 w-8 rounded-full overflow-hidden outline-2 outline-offset-2 outline-slate-300 dark:outline-slate-700">
            <img src={users.profile_picture_url} alt="" />
        </MenuButton>
        <Transition
            enter="transition duration-100 ease-out"
            enterFrom="transform scale-95 opacity-0"
            enterTo="transform scale-100 opacity-100"
            leave="transition duration-75 ease-out"
            leaveFrom="transform scale-100 opacity-100"
            leaveTo="transform scale-95 opacity-0"
        >
            <MenuItems modal={false} className="absolute end-0 top-10 w-48 bg-[#6A4262] dark:bg-slate-950 shadow-xs border border-slate-200 dark:border-slate-800 rounded-lg">
                <div className="p-4 flex items-center">
                    <div className="inline-flex shrink-0 h-10 w-10 rounded-full overflow-hidden outline-2 outline-offset-2 outline-slate-300 dark:outline-slate-700">
                        <img
                           src={users.profile_picture_url}
                            alt=""
                        />
                    </div>
                    <div className="ms-4">
                        <h6 className="text-xs font-bold text-white dark:text-white -mt-0.5">
                            {users.fullName}
                        </h6>
                        {/* <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-blue-500 bg-blue-100 dark:bg-blue-950">
                            Balance $18.89
                        </span> */}
                    </div>
                </div>
                <ul className="py-2 border-t border-slate-200 dark:border-slate-800">
                    {/* <li>
                        <NavLink
                            to="/app"
                            className="flex text-xs px-4 py-2 font-bold text-slate-500 dark:text-slate-200 hover:text-blue-600 hover:dark:text-blue-600 transition-all"
                        >
                            <CubeIcon className="w-4 me-2" />
                            <span>Go to App</span>
                        </NavLink>
                    </li> */}
                    <li>
                        <NavLink
                            to="/ab-master-control/profile"
                            className="flex text-xs px-4 py-2 font-bold text-white dark:text-slate-200 hover:text-[#F75384] hover:dark:text-blue-600 transition-all"
                        >
                            <WrenchScrewdriverIcon className="w-4 me-2" />
                            <span>Settings</span>
                        </NavLink>
                    </li>
                    <li>
                        
                          
                           <button onClick={handleLogout}  className="flex text-xs px-4 py-2 font-bold text-white dark:text-slate-200 hover:text-[#F75384] hover:dark:text-blue-600 transition-all">  <PowerIcon className="w-4 me-2" /><span>Logout</span></button> 
                        
                    </li>
                </ul>
            </MenuItems>
        </Transition>
    </Menu>
  )
}

export default ProfileDropdown