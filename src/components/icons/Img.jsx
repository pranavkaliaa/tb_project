import React from "react";
import classNames from "classnames";

function Img({ className, primaryColor, shadeColor }) {
     const compClass = classNames("w-6 h-6", className);

    return (
        <>
            <svg version="1.1" id="Layer_1"  className={compClass} xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 32.00 32.00" enable-background="new 0 0 32 32" xml:space="preserve" fill="#000000">
                <g id="SVGRepo_bgCarrier" stroke-width="0"></g>
                <g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round" stroke="#CCCCCC" stroke-width="0.064">
                    <polygon fill="none" stroke="#000000" stroke-width="0.608" stroke-miterlimit="10" points="7,28 7,4 19,4 25,10 25,28 "></polygon>
                    <polyline fill="none" stroke="#000000" stroke-width="0.608" stroke-miterlimit="10" points="19,4 19,10 25,10 "></polyline>
                    <polyline fill="none" stroke="#000000" stroke-width="0.608" stroke-miterlimit="10" points="22,21 19,18 17,20 14,17 10,21 "></polyline>
                    <circle cx="21.1" cy="15" r="1"></circle>
                </g>
                <g id="SVGRepo_iconCarrier">
                    <polygon fill="none" stroke="#000000" stroke-width="0.608" stroke-miterlimit="10" points="7,28 7,4 19,4 25,10 25,28 "></polygon>
                    <polyline fill="none" stroke="#000000" stroke-width="0.608" stroke-miterlimit="10" points="19,4 19,10 25,10 "></polyline>
                    <polyline fill="none" stroke="#000000" stroke-width="0.608" stroke-miterlimit="10" points="22,21 19,18 17,20 14,17 10,21 "></polyline>
                    <circle cx="21.1" cy="15" r="1"></circle>
                </g></svg>
        </>
    );
}

export default Img;