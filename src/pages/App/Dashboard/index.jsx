import React from "react";
import { useState,useEffect } from "react";
import { Link } from "react-router";
import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { Breadcrumbs, Button, Card } from "@/components";
import { ColorPalette, Document, Message } from "@/components/icons";
import RecentDocument from "./RecentDocument";
import UsageOverviewChart from "./UsageOverviewChart";
import TemplatesList from "./TemplatesList";
import {getProfile,countGeneratedImages,getChats,countTranslations } from "../../../services/api";

function Home() {
    const [user,setUser] = useState(' ');
    const [error,setError] = useState(null);
    const [loading,setLoading] = useState(false);
    const [imageCount,setImageCount] = useState(0);
    const [chatCount,setChatCount]  = useState(0);
    const [translationCount, setTranslationCount] = useState(0);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                // Fetch all data in parallel for better performance
                const [userData,imagesData, chatsData ,translationsData
                ] = await Promise.all([
                    getProfile(),
                    countGeneratedImages(),
                    getChats(),
                    countTranslations()
                ]);
                setUser(userData.data);
                setImageCount(imagesData.data.image_count);
                setChatCount(chatsData.data.length);
                setTranslationCount(translationsData.data.translation_count);
            } catch (err) {
                setError(err.message);
                console.error("Failed to fetch dashboard data:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchDashboardData();
    }, []);

    return (
        <Layout title="User Dashboard">
            <Section className="py-10 px-3">
                <Container>
                    <div className="mb-7 flex justify-between items-center -mx-3">
                        <div className="px-3">
                            <h2 className="text-xl font-bold text-white dark:text-white mb-2">
                                Overview
                            </h2>
                            {/* <Breadcrumbs
                                items={[
                                    { text: "Home", link: "/" },
                                    { text: "Kapil Chhabra" },
                                ]}
                            /> */}
                        </div>
                        {/* <div className="px-3">
                            <Button
                                as="Link"
                                to="#"
                                className="bg-gradient-to-r from-[#F75384] text-lg to-[#fa9a92] text-white hover:bg-blue-800"
                            >
                                Create New
                            </Button>
                        </div> */}
                    </div>
                    <div className="flex flex-wrap w-full justify-center  -m-3">
                        <div className="w-100 h-60 p-3">
                            <div className="bg-slate-800 rounded-md border border-slate-800 p-5 h-full">
                                <div className="flex flex-col isolate justify-center items-center relative h-full">
                                    {/* <div className=" absolute end-0 top-0"></div> */}
                                    <div className="mb-auto ">
                                        <h6 className="font-bold text-3xl  w-max bg-gradient-to-r from-blue-300 to-pink-500 text-transparent bg-clip-text">
                                            Welcome to Tedrik Bairn
                                        </h6>
                                        <div className="font-bold text-3xl text-center  text-white mt-4">
                                            {user.fullName}
                                        </div>
                                    </div>
                                    {/* <div className="flex gap-x-6 mt-4">
                                        <div className="">
                                            <div className="text-xs text-slate-300 mt-1">
                                                Words Available
                                            </div>
                                            <div className="text-base font-bold text-slate-100 mt-1">
                                                48,610
                                            </div>
                                        </div>
                                        <div className="">
                                            <div className="text-xs text-slate-300 mt-1">
                                                Image Credit
                                            </div>
                                            <div className="text-base font-bold text-slate-100 mt-1">
                                                1987
                                            </div>
                                        </div>
                                    </div> */}
                                </div>
                            </div>
                        </div>
                        <div className="w-100 p-3">
                            <div className="bg-[#321236] dark:bg-slate-950 rounded-md border border-[#F75384] dark:border-slate-800 p-5 h-full">
                                <div className="flex flex-col items-center isolate relative">
                                    <div className=" absolute end-0 top-0"></div>
                                    <div className="h-16 opacity-40 -mb-8 mr-20 relative -z-10">
                                        <Document />
                                    </div>
                                    <div className="mt-2  ms-1">
                                        <p className="flex items-baseline gap-x-2 -ms-0.5">
                                            <span className="text-4xl font-bold tracking-tight text-[#F75384]">
                                                {translationCount}
                                            </span>
                                            <span className="text-sm font-semibold leading-6 tracking-wide text-white dark:text-slate-400">
                                                Total
                                            </span>
                                        </p>
                                        <h6 className="text-md font-bold text-white dark:text-white mb-1">
                                            Translations Done
                                        </h6>
                                        <Link
                                            to="/app/templates/translator"
                                            className="font-medium text-sm text-[#F75384]"
                                        >
                                            Translate a Document
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="w-100 h-60 p-3">
                            <div className="bg-[#321236] dark:bg-slate-950 rounded-md border border-[#F75384] dark:border-slate-800 p-5 h-full">
                                <div className="flex flex-col items-center isolate relative">
                                    <div className=" absolute end-0 top-0"></div>
                                    <div className="h-16 opacity-40 -mb-8 mr-20 relative -z-10">
                                        <ColorPalette />
                                    </div>
                                    <div className="mt-2 ms-1">
                                        <p className="flex items-baseline gap-x-2 -ms-0.5">
                                            <span className="text-4xl font-bold tracking-tight text-[#F75384]">
                                                {imageCount}
                                            </span>
                                            <span className="text-sm font-semibold leading-6 tracking-wide text-white dark:text-slate-400">
                                                Total
                                            </span>
                                        </p>
                                        <h6 className="text-md font-bold text-white dark:text-white mb-1">
                                            Image Created
                                        </h6>
                                        <Link
                                            to="#"
                                            className="font-medium text-sm text-[#F75384]"
                                        >
                                            Create Image
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="w-100 p-3">
                            <div className="bg-[#321236]  dark:bg-slate-950 rounded-md border border-[#F75384] dark:border-slate-800 p-5 h-full">
                                <div className="flex flex-col items-center isolate relative">
                                   
                                    <div className="h-16 opacity-40 -mb-8 mr-10 relative -z-10">
                                        <Message />
                                    </div>
                                    <div className="mt-2 ms-1">
                                        <p className="flex items-baseline gap-x-2 -ms-0.5">
                                            <span className="text-4xl font-bold tracking-tight text-[#F75384]">
                                                {chatCount}
                                            </span>
                                            <span className="text-sm font-semibold leading-6 tracking-wide text-white dark:text-slate-400">
                                                Total
                                            </span>
                                        </p>
                                        <h6 className="text-md font-bold text-white dark:text-white mb-1">
                                            Chat Session
                                        </h6>
                                        <Link
                                            to="/app/templates/chatbot-s2"
                                            className="font-medium text-sm text-[#F75384]"
                                        >
                                            Chat Now
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {/* <div className="w-full lg:w-2/5 p-3">
                            <Card className="h-full">
                                <div className="flex flex-col isolate relative">
                                    <div className="p-5 pb-2">
                                        <h6 className="text-md font-bold text-white dark:text-white mb-1">
                                            Usage Overview
                                        </h6>
                                        <span className="block text-white dark:text-slate-400 text-[11px] font-medium">
                                            By Words per day
                                        </span>
                                    </div>
                                    <div className="h-48 w-full px-5 pb-1">
                                        <UsageOverviewChart />
                                    </div>
                                </div>
                            </Card>
                        </div> */}
                        {/* <div className="w-full lg:w-3/5 p-3">
                            <RecentDocument />
                        </div> */}
                    </div>
                    
                </Container>
            </Section>
        </Layout>
    );
}

export default Home;
