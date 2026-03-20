// src/pages/QuizAnalytics.jsx

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Layout from '@/layout/app';
import Section from '@/layout/global/Section';
import Container from '@/layout/global/Container';
import { getQuizAnalytics } from '@/services/api' // Create this in your API service
import moment from "moment";
import { ButtonIcon } from "@/components";
import { DataTable } from "@/components";
import { createColumnHelper } from "@tanstack/react-table";
import { EyeIcon } from "@heroicons/react/24/outline";
import Profile from "../../../../assets/profile.png";

const columnHelper = createColumnHelper();

const columns = [
  // Participant Info
  columnHelper.accessor("takerName", {
    header: () => "Participant",
    cell: ({ row }) => {
      return (
        <div className="flex items-center">
          <span className="shrink-0 h-10 w-10">
            <img
              className="rounded-full object-cover"
              src={row.original.takerProfilePicture ?? Profile}
              alt={row.original.takerName}
            />
          </span>
          <div className="ms-3">
            <span className="block text-white dark:text-slate-200 font-bold text-xs mb-1">
              {row.original.takerName}
            </span>
            <span className="block text-white dark:text-slate-400 text-xs font-medium">
              {row.original.takerEmail}
            </span>
          </div>
        </div>
      );
    },
  }),

  // Submitted Date
  columnHelper.accessor("submittedAt", {
    header: () => "Date Submitted",
    cell: (info) => {
      const date = moment(info.getValue()).format("ll");
      const time = moment(info.getValue()).format("LT");
      return (
        <>
          <span className="block text-white dark:text-slate-200 text-xs font-bold whitespace-nowrap mb-1">
            {date}
          </span>
          <span className="block text-white dark:text-slate-400 text-xs font-medium">
            {time}
          </span>
        </>
      );
    },
  }),

  // Score
  columnHelper.accessor("score", {
    header: () => "Score",
    cell: ({ row }) => {
      return (
        <span className="font-bold text-white dark:text-slate-200">
          {row.original.score} / {row.original.totalQuestions}
        </span>
      );
    },
  }),

  // Attempted
  columnHelper.accessor("attempted", {
    header: () => "Attempted",
    cell: (info) => (
      <span className="text-green-400 font-bold">{info.getValue()}</span>
    ),
  }),

  // Not Attempted
  columnHelper.accessor("notAttempted", {
    header: () => "Not Attempted",
    cell: (info) => (
      <span className="text-red-400 font-bold">{info.getValue()}</span>
    ),
  }),

  // Report Link
  columnHelper.display({
    id: "report",
    header: () => "Reports",
    cell: (info) => {
      return (
       <ButtonIcon
                                as="Link"
                                to={`/app/templates/quiz/report/${info.row.original.attemptId}`}
                                circle
                                size="sm"
                                className=" text-white dark:text-slate-200 bg-gradient-to-r from-[#F75384] to-[#fa9a92]"
                            >
                                <EyeIcon className="h-3 w-3" />
                            </ButtonIcon>

      );
    },
  }),
];


function QuizAnalytics() {
    const { id } = useParams();
    const [analytics, setAnalytics] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    

    useEffect(() => {
        const fetchAnalytics = async () => {
            try {
                const response = await getQuizAnalytics(id);
                setAnalytics(response.data);
            } catch (err) {
                setError("Failed to load analytics. You may not have permission to view this page.");
                console.error(err);
            } finally {
                setLoading(false)
            }
        };
        fetchAnalytics();
    }, [id]);

    if (loading) return <Layout><p className="text-center text-white p-10 dark:text-gray-300">Loading analytics...</p></Layout>;
    if (error) return <Layout><p className="text-center p-10 text-red-500">{error}</p></Layout>;

    return (
        <Layout title="Quiz Analytics">
            <Section className="py-6">
                <Container>
                    <h2 className="text-3xl font-bold mb-6 text-white">Quiz Analytics</h2>
                    {analytics.length > 0 ? (
                          < DataTable  columns={columns} tableData={analytics} />
                    ) : (
                        <p className="text-center p-10 dark:text-gray-400 bg-white dark:bg-slate-800 rounded-lg">No one has taken this quiz yet.</p>
                    )}
                     <Link to="/app/quiz-dashboard" className="inline-block mt-6 px-4 py-2 rounded bg-gradient-to-r from-[#F75384] to-[#fa9a92] text-white hover:bg-blue-600">
                        Back to Dashboard
                    </Link>
                </Container>
            </Section>
        </Layout>
    );
}

export default QuizAnalytics;