import React, {useEffect, useLayoutEffect} from "react";
import classNames from "classnames";
import { NavLink, useLocation } from "react-router";
import slideUp from "@/utilities/slideUp";
import slideDown from "@/utilities/slideDown";
import getParents from "@/utilities/getParents";
import { useTheme } from "@/layout/provider";
import {
    Dashboard,
    Layers,
    Person,
    Settings,
    Promotion,
    Notes,
    Rocket,
    Message
} from "@/components/icons";

const menuData = [
    {
        icon: <Dashboard />,
        text: "Dashboard",
        link: "/app",
    },
    // {
    //     icon: <Layers />,
    //     text: "Template Manager",
    //     link: "/admin",
    //     sub: [
    //         {
    //             text:"Template List",
    //             link:"/admin/template-manager"
    //         },
    //         {
    //             text:"Template Edit",
    //             link:"/admin/template-manager/edit/01"
    //         },
    //     ]
    // },
    // {
    //     icon: <Ticket />,
    //     text: "Package Manage",
    //     link: "/admin",
    //     sub: [
    //         {
    //             text:"Package List",
    //             link:"/admin/package-manager"
    //         },
    //         {
    //             text:"Package Edit",
    //             link:"/admin/package-manager/edit/pid1"
    //         },
    //     ]
    // },
    
    // {
    //     icon: <Person />,
    //     text: "User Manage",
    //     link: "/admin",
    //     sub: [
    //         {
    //             text:"User List",
    //             link:"/admin/users"
    //         },
    //         {
    //             text:"User Edit",
    //             link:"/admin/users/edit/uid1"
    //         },
    //     ]
    // },
    {
        icon: <Notes />,
        text: "Chat with TB",
        link: "/app/templates/chatbot-s2",
    },
    // {
    //     icon: <Schedule />,
    //     text: "Support",
    //     link: "/admin/support",
    //     sub: [
    //         {
    //             text:"Support List",
    //             link:"/admin/support"
    //         },
    //         {
    //             text:"Support Details",
    //             link:"/admin/support/details/4514"
    //         },
    //     ]
    // },
    {
        icon: <Rocket />,
        text: "Translator",
        link: "/app/templates/translator",
    },
    //  {
    //     icon: <Person />,
    //     text: "Quiz Generator",
    //     link: "/app/templates/quiz-generator",
    // },
    {
        icon: <Person />,
        text: "Quiz",
        link: "/app",
        sub: [
            {
                text:"Dashboard",
                link:"/app/quiz-dashboard"
            },
            {
                text:"Generate a Quiz",
                link:"/app/templates/quiz-form"
            },
        ]
    },
     {
        icon: <Message />,
        text: "Quiz Me",
        link: "/app/templates/quiz-me",
    },
    {
        icon: <Settings />,
        text: "Grammar Checker",
        link: "/app/templates/grammar-checker/dashboard",
         sub: [
            {
                text:"Dashboard",
                link:"/app/templates/grammar-checker/dashboard"
            },
            {
                text:"Doc",
                link:"/app/templates/grammar-checker/:id"
            },
        ]
    },
   
    // {
    //     heading: "Back To"
    // },
    // {
    //     icon: <Grid />,
    //     text: "App",
    //     link: "/app",
    // },
    // {
    //     icon: <Internet />,
    //     text: "WebSite",
    //     link: "/",
    // },
];
function Menu() {
    const theme = useTheme();  
    const location = useLocation();

    let currentLink = function (selector) {
        let elm = document.querySelectorAll(selector);
        elm.forEach(function (item) {
            var activeRouterLink = item.classList.contains("is-active");
            if (activeRouterLink) {
                let parents = getParents(item, `.menu-base`, "menu-item");
                parents.forEach((parentElemets) => {
                    parentElemets.classList.add(
                        "is-active",
                        "current"
                    );
                    let subItem = parentElemets.querySelector(`.sub-menu`);
                    subItem !== null && (subItem.style.display = "block");
                });
            } else {
                item.parentElement.classList.remove(
                    "is-active",
                    "current"
                );
            }
        });
    };

    // dropdown toggle
    let dropdownToggle = function (elm) {
        let parent = elm.parentElement;
        let nextelm = elm.nextElementSibling;
        let speed =
            nextelm.children.length > 5
                ? 400 + nextelm.children.length * 10
                : 400;
        if (!parent.classList.contains("is-active")) {
            parent.classList.add( "is-active");
            slideDown(nextelm, speed);
        } else {
            parent.classList.remove( "is-active");
            slideUp(nextelm, speed);
        }
    };

    // dropdown close siblings
    let closeSiblings = function (elm) {
        let parent = elm.parentElement;
        let siblings = parent.parentElement.children;
        Array.from(siblings).forEach((item) => {
            if (item !== parent) {
                item.classList.remove( "is-active");
                if (item.classList.contains("has-sub")) {
                    let subitem = item.querySelectorAll(`.sub-menu`);
                    subitem.forEach((child) => {
                        child.parentElement.classList.remove(
                            "is-active"
                        );
                        slideUp(child, 400);
                    });
                }
            }
        });
    };

    let menuToggle = function (e) {
        e.preventDefault();
        let item = e.target.closest(`.has-toggle`);
        dropdownToggle(item);
        closeSiblings(item);
    };

    let routeChange = function(e){
        let selector = document.querySelectorAll(".menu-link")
        selector.forEach((item, index)=>{
            if(item.classList.contains('active')){
                closeSiblings(item);
                item.parentElement.classList.add("active");
            }else{
                item.parentElement.classList.remove("active");
                currentLink(`.menu-link`);
            }
        })
    }
    
    useLayoutEffect(() =>{
        routeChange();
    },[location.pathname])

    useEffect(() => {
        currentLink(`.menu-link`);
        // eslint-disable-next-line
    }, [null]);

    return (
        <>
            <ul className="py-3 menu-base">
                {menuData.map((item, index) => 
                    <React.Fragment key={index}>
                        {item.heading && <h6 className="px-6 pt-5 pb-2 text-xs uppercase text-slate-500 dark:text-slate-200">{item.heading}</h6> }    
                        {!item.heading && <MenuItem
                            icon={item.icon}
                            text={item.text}
                            link={item.link}
                            sub={item.sub}
                            onClick={menuToggle}
                        /> }
                    </React.Fragment>
                )}
            </ul>
        </>
    );
}

function MenuItem({ className, icon, text, link, sub, dropdown, onClick, ...props }) {
    const compClass = classNames({
        ["relative py-0.5 menu-item"]: true,
        ["has-sub"]: sub,
        ["px-3 group"]: !dropdown,
        ["group/label1"]: dropdown,
        [`${className}`]: className,
    });
    const linkClass = classNames({
        "rounded-md flex items-center gap-x-3 transition-all text-white dark:text-slate-300 menu-link": true,
        [`px-3 py-2 hover:bg-[#6A4262] hover:dark:bg-blue-950 group-[.is-active]:text-white group-[.is-active]:bg-[#321236] group-[.is-active]:border-2 group-[.is-active]:border-[#F75384]  group-[.is-active]:dark:bg-blue-950/80`]: !dropdown,
        [`px-3 py-1 hover:text-[#F75384] group-[.is-active]/label1:text-[#F75384] group-[.is-active]/label1:dark:text-blue-600`]: dropdown,
        [`has-toggle`]: sub,
    });
    const dropdownClass = classNames({
        ["ps-9 hidden sub-menu"]: true
    });
    return (
        <li className={compClass}>
            {sub ? (
                <>
                    <a href={link} className={linkClass} onClick={onClick} >
                        {icon && (
                            <div className="h-6 w-6 shrink-0 grayscale-[50%] dark:grayscale-[25%] group-[.is-active]:grayscale-0">
                                {icon}
                            </div>
                        )}
                        <span className={`pe-2 text-sm font-medium ${dropdown ? "text-xs" : "text-sm" }`} >
                            {text}
                        </span>
                        <span className="ms-auto me-1">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" className="h-2 group-[.is-active]:fill-white group-[.is-active]:rotate-180 fill-white dark:fill-slate-300" >
                                <path d="M233.4 406.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 338.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z" />
                            </svg>
                        </span>
                    </a>
                    <div className={dropdownClass}>
                        <MenuSub sub={sub} />
                    </div>
                </>
            ) : (
                <NavLink
                    end caseSensitive
                    to={link}
                    className={({ isActive }) =>
                        `${linkClass} ${
                            isActive
                                ? "text-[#F75384] group is-active"
                                : "text-slate-500 dark:text-slate-300"
                        } ${isActive && !dropdown && ""}`
                    }
                >
                    {icon && (
                        <div className="h-6 w-6 shrink-0 grayscale-[50%] group-[.is-active]:grayscale-0">
                            {icon}
                        </div>
                    )}
                    <span
                        className={`pe-2 font-medium ${
                            dropdown ? "text-xs" : "text-sm"
                        }`}
                    >
                        {text}
                    </span>
                </NavLink>
            )}
        </li>
    );
}

function MenuSub({ className, sub }) {
    const compClass = classNames({
        ["relative pt-3 pb-1"]: true,
        [`${className}`]: className,
    });
    return (
        <ul className={compClass}>
            {sub.map((item, index) => (
                <MenuItem
                    text={item.text}
                    sub={item.sub}
                    link={item.link}
                    key={index}
                    dropdown={true}
                />
            ))}
        </ul>
    );
}

export default Menu;
