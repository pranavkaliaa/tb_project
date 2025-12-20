import React, { useState, useEffect } from "react";
import moment from "moment";
import { DataTable } from "@/components"; // Assuming this component works correctly
// import { getAllUsersForAdmin } from "@/services/api";
// import countryList from "../../../store/country";
import { createColumnHelper } from "@tanstack/react-table";
import { PencilIcon, TrashIcon } from "@heroicons/react/24/outline";
import { getAllUsersForAdmin } from "@/services/api";

// import { ButtonIcon } from "@/components";

// --- Column Definitions (with the fix) ---
const columnHelper = createColumnHelper();

const columns = [
    columnHelper.accessor("name", {
        header: "Info",
        cell: ({ row }) => (
            <div className="flex items-center">
                <span className="shrink-0 h-10 w-10">
                    <img
                        className="rounded-full"
                        src={row.original.avatar}
                        alt={row.original.name}
                    />
                </span>
                <div className="ms-3">
                    <span className="block text-gray-200 dark:text-slate-200 font-bold text-xs mb-1">
                        {row.original.name}
                    </span>
                    <span className="block text-gray-300 dark:text-slate-400 text-xs font-medium">
                        {row.original.email}
                    </span>
                </div>
            </div>
        ),
    }),
    // columnHelper.accessor("plan", {
    //     header: "Plan",
    //     cell: (info) => (
    //          <span
    //             className={`block w-max text-xs font-bold ${
    //                 "free" === "free"
    //                     ? "bg-gradient-to-r from-blue-600 to-pink-500 text-transparent bg-clip-text"
    //                     : "text-slate-600 dark:text-slate-200"
    //             }`}
    //         >
    //             {"free"}
    //         </span>
    //     )
    // }),
    // ✅ FIXED Country Column
    // columnHelper.accessor("country", {
    //     header: "Country",
    //     cell: (info) => {
    //         const country = info.getValue();
    //         return (
    //             <span className="block text-slate-500 dark:text-slate-400 text-xs font-boldn whitespace-nowrap">
    //                 {country}
    //             </span>
    //         );
    //     },
    // }),
    columnHelper.accessor("joined", {
        header: "Joined At",
        cell: (info) => {
            const date = moment(info.getValue()).format("ll");
            const time = moment(info.getValue()).format("LT");
            return (
                <>
                    <span className="block text-slate-600 dark:text-slate-200 text-xs font-bold whitespace-nowrap mb-1">
                        {date}
                    </span>
                    <span className="block text-slate-500 dark:text-slate-400 text-xs font-medium">
                        {time}
                    </span>
                </>
            );
        },
    }),
    columnHelper.accessor("status", {
        header: "Status",
        cell: (info) => (
            <span
                className={`inline-flex px-2 rounded-full text-[11px] font-bold capitalize ${
                    info.getValue() === "active"
                    ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-500"
                    : info.getValue() === "suspended"
                    ? "bg-rose-100 dark:bg-rose-950 text-rose-500"
                    : "text-slate-500 bg-slate-100 dark:bg-slate-900"
                }`}
            >
                {info.getValue()}
            </span>
        )
    }),
    // columnHelper.display({
    //     id: "tableAction",
    //     header: "",
    //     cell: (info) => (
    //         <ul className="flex justify-end gap-2">
    //             <li>
    //                 <button as="Link" to={`/ab-master-control/users/edit/${info.row.original.id}`} circle size="sm" className="bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-blue-600 hover:text-white hover:dark:bg-blue-600 hover:dark:text-white">
    //                     <PencilIcon className="h-3 w-3" />
    //                 </button>
    //             </li>
    //             <li>
    //                 <button circle size="sm" className="bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-rose-600 hover:text-white hover:dark:bg-rose-600 hover:dark:text-white">
    //                     <TrashIcon className="h-3 w-3" />
    //                 </button>
    //             </li>
    //         </ul>
    //     )
    // }),
];


// --- Component (with improvements) ---
function UsersTable() {
    const [userData, setUserData] = useState([]); // Renamed state variable
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchAllUsers = async () => {
            try {
                const response = await getAllUsersForAdmin();
                setUserData(response.data);
                console.log(response.data);
            } catch (err) {
                console.error("Failed to fetch all users:", err);
                setError("Could not load user data.");
            } finally {
                setIsLoading(false);
            }
        };
        fetchAllUsers();
    }, []); // Empty dependency array is correct for fetch-on-mount

    if (isLoading) {
        return <div>Loading...</div>;
    }

    if (error) {
        return <div style={{ color: "red" }}>Error: {error}</div>;
    }

    return (
        <DataTable columns={columns} tableData={userData} />
    );
}

export default UsersTable;