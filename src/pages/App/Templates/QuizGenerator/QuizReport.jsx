// src/pages/QuizReport.jsx

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Layout from '@/layout/app';
import Section from '@/layout/global/Section';
import Container from '@/layout/global/Container';
// import { getQuizAttemptReport,downloadCertificate } from '@/services/api';  // Create this in your API service

import PieChart from '@/components/ui/PieChart';


function QuizReport() {
    const { attemptId } = useParams();
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isDownloadingCert, setIsDownloadingCert] = useState(false);

    useEffect(() => {
        const fetchReport = async () => {
            try {
                const response = await getQuizAttemptReport(attemptId);
                setReport(response.data);
    
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchReport();
    }, [attemptId]);

   const handleCertificateDownload = async () => {
        setIsDownloadingCert(true);
        try {
            const blob = await downloadCertificate(attemptId);
            console.log(attemptId);
            const url = window.URL.createObjectURL(new Blob([blob]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Certificate_${report.takerName}.pdf`); // Assuming you have takerName
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
        } catch (err) {
            console.error("Failed to download certificate", err);
            // You can show an error message to the user here
            alert("Could not download certificate. You may not have a passing score.");
        } finally {
            setIsDownloadingCert(false);
        }
    };

    
const getChartData = (report) => {
  if (!report) return [];
  return [
    { label: 'Score', value: report.score },
    { label: 'Remaining', value: report.totalQuestions - report.score },
  ];
};

 const chartData = getChartData(report);
  
    // const passingPercentage = 70;
    // const userPercentage = (`${report.score} / ${report.totalQuestions}`) * 100;
    // const didPass = userPercentage >= passingPercentage;

    if (loading) return <Layout><p className="text-center p-10">Loading your report...</p></Layout>;
    if (!report) return <Layout><p className="text-center p-10">Could not find the report.</p></Layout>;

    const getOptionClass = (option, userAnswer, correctAnswer, questionType) => {
        const isCorrect = Array.isArray(correctAnswer) ? correctAnswer.includes(option) : correctAnswer === option;
        const isSelected = Array.isArray(userAnswer) ? userAnswer.includes(option) : userAnswer === option;

        if (isCorrect) return 'bg-green-100 dark:bg-green-900 border-green-500';
        if (isSelected && !isCorrect) return 'bg-red-100 dark:bg-red-900 border-red-500';
        return 'bg-slate-100 dark:bg-slate-800';
    };

    return (
        <Layout title="Quiz Report">
            <Section className="py-6">
                <Container>
                    <div className="bg-white dark:bg-slate-900 p-8 rounded-lg shadow-lg">
                        <div className='flex flex-row justify-between '>
                        <h2 className="text-3xl font-bold mb-2 dark:text-gray-300">Quiz Report</h2>
                  {report.certificateOptions === "Yes"  &&    <div className="flex items-center gap-4">
                                <button
                                        onClick={handleCertificateDownload}
                                        disabled={isDownloadingCert}
                                        className="px-4 py-2 mb-3 rounded-lg bg-yellow-500 text-white font-semibold hover:bg-yellow-600 disabled:bg-yellow-300"
                                    >
                                        {isDownloadingCert ? 'Generating...' : 'Get Certificate'}
                                    </button>   
                            </div>
  } </div>

    
                        <div className="text-center bg-blue-50 dark:bg-blue-900/50 p-6 rounded-lg mb-8">
                            <p className="text-lg dark:text-gray-300">Your Score</p>
                            <p className="text-5xl font-bold text-blue-600 dark:text-blue-400">{report.score} / {report.totalQuestions}</p>
                        </div>

                        
  <div className='w-full text-center flex flex-row items-center justify-center'>
                                <div className="flex flex-col items-center w-full sm:w-4/5 md:w-3/5 lg:w-2/5 px-20">
      <h1 className='text-lg font-semibold dark:text-gray-300'>Pie Chart </h1>
      {chartData.length > 0 ?  <PieChart data={chartData} />  : <p>Loading...</p>}
    </div>
</div>

                        <h3 className="text-2xl font-semibold mb-4 border-b pb-2 dark:text-gray-300">Your Answers</h3>
                        <div className="space-y-6">
                            {report.answers.map((ans, index) => (
                                <div key={index}>
                                    <p className="font-semibold mb-2 dark:text-gray-300">{index + 1}. {ans.question}</p>
                                    <ul className="space-y-2 dark:text-gray-400">
                                        {ans.options.map((opt, i) => (
                                            <li key={i} className={`p-3 rounded border ${getOptionClass(opt, ans.userAnswer, ans.correctAnswer, ans.type)}`}>
                                                {opt}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                        <Link to="/app/quiz-dashboard" className="inline-block mt-8 px-6 py-3 rounded-lg bg-blue-500 dark:bg-blue-600  text-white dark:text-gray-300 font-semibold hover:bg-blue-700">
                            Back to Dashboard
                        </Link>
                    </div>
                </Container>
            </Section>
        </Layout>
    );
}

export default QuizReport;