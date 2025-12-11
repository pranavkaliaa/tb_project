

import React, { useState, useEffect } from "react";
import classNames from "classnames";
import { NavLink, useLocation } from "react-router";
import {
    BellAlertIcon,
} from "@heroicons/react/24/outline";
import { useTheme } from "@/layout/provider";
import {

  Dashboard,
  Person,

} from "@/components/icons";

import templates from "../../../store/templates"; // Adjust path if needed

// Transform template data to menu submenu format
const templatesSubmenu = templates.map((t) => ({
  text: t.name,
  link: t.link,
  // icon: t.icon, // optionally add if your templates have icons
}));

const menuData = [
  {
    icon: <Dashboard />,
    text: "Dashboard",
    link: "/ab-master-control/dashboard",
  },
  {
    icon:  <Person /> ,
    text: "All Users",
    link: "/ab-master-control/users",
  },

  //  {
  //   icon: <Organisations />,
  //   text: "All Organisations",
  //   link: "/ab-master-control/organisation",
  // },

  // {
  //   icon: <BellAlertIcon className="h-5 text-sky-400" />,
  //   text: "Notifications",
  //   link: "/ab-master-control/notifications",
  // },

  
    // {
    //     icon: <Layers />,
    //     text: "Utility Tools",
    //     link: "/admin",
    //     sub: [
    //         {
    //             text:"Tasks",
    //             link:"/ab-master-control/Tasks"
    //         },
    //         {
    //             text:"Calender Scheduling",
    //             link:"/ab-master-control/calender"
    //         },
    //         {
    //             text:"Bookmarking",
    //             link:"/ab-master-control/calender"
    //         },
    //         {
    //             text:"Talent Hunt",
    //             link:"/ab-master-control/calender"
    //         },
    //     ]
    // }
  
   
];

function Menu() {
  const location = useLocation();

  // Optional: You can add logic to auto-open submenu of current path here if needed.

  return (
    
    <ul className="py-3 menu-base">
      {menuData.map((item, idx) =>
        item.heading ? (
          <h6
            key={idx}
            className="px-6 pt-5 pb-2 text-xs uppercase text-white dark:text-slate-200"
          >
            {item.heading}
          </h6>
        ) : (
          <MenuItem
            key={idx}
            icon={item.icon}
            text={item.text}
            link={item.link}
            sub={item.sub}
          />
        )
      )}
    </ul>
    
  );
}

function MenuItem({ icon, text, link, sub, dropdown }) {
  const [open, setOpen] = useState(false);

  // Toggle submenu open/close
  const toggleOpen = (e) => {
    e.preventDefault();
    setOpen((prev) => !prev);
  };

  const compClass = classNames("relative py-0.5 px-3 menu-item", {
    "has-sub": sub,
  });

  const linkClass = classNames(
    "rounded-md flex items-center gap-x-3 transition-all text-white dark:text-slate-300 menu-link",
    {
      "px-3 py-2 hover:bg-[#6A4262]  hover:dark:bg-blue-950 group-[.is-active]:text-blue-600 group-[.is-active]:bg-[#321236] group-[.is-active]:border-[#F75384] group-[.is-active]:dark:bg-blue-950/80":
        !dropdown,
      "px-3 py-1 hover:text-blue-600 group-[.is-active]/label1:text-blue-600 group-[.is-active]/label1:dark:text-blue-600":
        dropdown,
      "has-toggle": sub,
    }
  );

  return (
    <li className={compClass}>
      {sub ? (
        <>
          <a
            href={link || "#"}
            className={linkClass}
            onClick={toggleOpen}
            role="button"
            tabIndex={0}
            aria-expanded={open}
            aria-haspopup="true"
          >
            {icon && (
              <div className="h-6 w-6 shrink-0 grayscale-[50%] dark:grayscale-[25%] group-[.is-active]:grayscale-0">
                {icon}
              </div>
            )}
            <span
              className={`pe-2 text-sm font-medium ${
                dropdown ? "text-xs" : "text-sm"
              }`}
            >
              {text}
            </span>
            <span
              className={classNames(
                "ms-auto me-1 transition-transform",
                open ? "rotate-180" : ""
              )}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 512 512"
                className="h-2 group-[.is-active]:fill-white group-[.is-active]:rotate-180 fill-white dark:fill-slate-300"
              >
                <path d="M233.4 406.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 338.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z" />
              </svg>
            </span>
          </a>
          {open && (
            <ul className="ps-9 relative pt-3 pb-1 sub-menu block">
              {sub.map((item, idx) => (
                <MenuItem
                  key={idx}
                  icon={item.icon}
                  text={item.text}
                  link={item.link}
                  sub={item.sub}
                  dropdown={true}
                />
              ))}
            </ul>
          )}
        </>
      ) : (
        <NavLink
          end
          to={link}
          className={({ isActive }) =>
            `${linkClass} ${
              isActive
                ? "text-blue-600 group is-active"
                : "text-slate-500 dark:text-slate-300"
            } ${isActive && !dropdown ? "border-2 bg-[#321236] border-[#F75384] dark:bg-blue-950/80" : ""}`
          }
        >
          {icon && (
            <div className="h-6 w-6 shrink-0 grayscale-[50%] group-[.is-active]:grayscale-0">
              {icon}
            </div>
          )}
          <span
            className={`pe-2 font-medium ${dropdown ? "text-xs" : "text-sm"}`}
          >
            {text}
          </span>
        </NavLink>
      )}
    </li>
  );
}

export default Menu;

