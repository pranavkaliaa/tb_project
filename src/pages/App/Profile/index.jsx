import React, { useState } from "react";
import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import {
    Cog6ToothIcon,
    CreditCardIcon,
    PencilIcon,
    UserCircleIcon,
} from "@heroicons/react/24/outline";

import Settings from "./Settings";
// import Billings from "./Billings";
import Overview from "./Overview";

function ProfilePage() {
    const [selectedIndex, setSelectedIndex] = useState(0);
    return (
        <Layout title="Profile">
            <Section className="py-10 px-3">
                <Container>
                    <div className="flex">
                        <div className="hidden md:block md:w-48 lg:w-72 shrink-0">
                            <div className="relative inline-flex shrink-0  w-full rounded-lg overflow-hidden outline-2 outline-offset-2 outline-slate-300 dark:outline-slate-700">
                                <img src="/images/avatar/a.jpg" alt="" />
                                <button className="inline-flex items-center justify-center rounded-full h-8 w-8 lg:h-11 lg:w-11 text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 absolute end-0 me-3 mt-3">
                                    <PencilIcon className="h-4" />
                                </button>
                            </div>
                        </div>
                        <div className="grow-1 w-full md:ms-6 lg:ms-8 ">
                            <h2 className="text-xl font-bold text-slate-700 dark:text-white mb-4 mt-2">
                                My Profile
                            </h2>
                            <div className="bg-white dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 w-full">
                                <TabGroup
                                    selectedIndex={selectedIndex}
                                    onChange={setSelectedIndex}
                                >
                                    <TabList className="flex px-3 border-b border-slate-200 dark:border-slate-800">
                                        <Tab className="flex items-center mx-3 py-3 text-sm text-slate-600 dark:text-slate-200 font-medium ui-selected:text-blue-600 ui-selected:dark:text-blue-600 -mb-[1px] border-b-2 border-b-transparent ui-selected:border-blue-600 focus-visible:outline-hidden">
                                            <UserCircleIcon className="h-5 px-2 xs:px-0" />
                                            <span className="hidden xs:block ms-2">
                                                Overview
                                            </span>
                                        </Tab>
                                        {/* <Tab className="flex items-center mx-3 py-3 text-sm text-slate-600 dark:text-slate-200 font-medium ui-selected:text-blue-600 ui-selected:dark:text-blue-600 -mb-[1px] border-b-2 border-b-transparent ui-selected:border-blue-600 focus-visible:outline-hidden">
                                            <CreditCardIcon className="h-5 px-2 xs:px-0" />
                                            <span className="hidden xs:block ms-2">
                                                Billings
                                            </span>
                                        </Tab> */}
                                        <Tab className="flex items-center mx-3 py-3 text-sm text-slate-600 dark:text-slate-200 font-medium ui-selected:text-blue-600 ui-selected:dark:text-blue-600 -mb-[1px] border-b-2 border-b-transparent ui-selected:border-blue-600 focus-visible:outline-hidden">
                                            <Cog6ToothIcon className="h-5 px-2 xs:px-0" />
                                            <span className="hidden xs:block ms-2">
                                                Settings
                                            </span>
                                        </Tab>
                                    </TabList>
                                    <TabPanels>
                                        <TabPanel>
                                            <Overview setSelectedIndex={ setSelectedIndex } />
                                        </TabPanel>
                                        
                                        <TabPanel>
                                            <Settings />
                                        </TabPanel>
                                    </TabPanels>
                                </TabGroup>
                            </div>
                        </div>
                    </div>
                </Container>
            </Section>
        </Layout>
    );
}

export default ProfilePage;
