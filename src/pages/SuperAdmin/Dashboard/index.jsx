// import React from "react";
import Layout from "@/layout/superdashboard";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
// import { Button } from "@/components";
import InfoTiles from "./InfoTiles";
import NewUsers from "./NewUsers";

import { getSuperAdminDashboardStats } from "@/services/api";
import { useState, useEffect } from "react";


function SuperAdminDashboard() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const response = await getSuperAdminDashboardStats();
                setStats(response.data.user_stats);
            } catch (error) {
                console.error("Failed to fetch dashboard stats:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchStats();
    }, []);
    return (
        <Layout title="Admin Dashboard">
            <Section className="px-3 py-6">
                <Container>

                    <div className="mb-7 flex flex-wrap gap-3 justify-between items-center -mx-3">
                                                <div className="px-3">
                                                    <h2 className="text-xl font-bold text-white dark:text-white mb-2">
                                                        Overview
                                                    </h2>

                           <p className="text-sm text-white dark:text-slate-200">
                                                            Welcome back to Tedrick Bairn
                                                        </p>
                                                   </div>
                                                   <div className="px-3">
                             
                        </div>
                   </div>
                   <div className="flex flex-wrap -m-3">
                        <div className="w-full xs:w-1/2 lg:w-1/4 p-3">
                             <InfoTiles
                                title="New Users"
                                accent
                                data={{
                                    thisMonth: loading ? "..." : stats?.thisMonth ?? 0,
                                    lastMonth: loading ? "..." : stats?.lastMonth ?? 0,
                                    thisYear: loading ? "..." : stats?.thisYear ?? 0,
                                }}
                            />
                        </div>
                        {/* <div className="w-full xs:w-1/2 lg:w-1/4 p-3">
                            <InfoTiles
                                title="New Subscribers"
                                data={{
                                    thisMonth: "78",
                                    lastMonth: "124",
                                    thisYear: "759",
                                }}
                            />
                        </div> */}
                         </div>
                        
                        <div className="w-full  pt-3">
                            <NewUsers />
                       
                            
                    </div> 
                </Container>
            </Section>
        </Layout>
    );
}

export default SuperAdminDashboard;
