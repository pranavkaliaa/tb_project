import React, { useState, useEffect } from "react";
import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { Add } from "../../../components/svgs";
import { Link } from "react-router-dom";
import { getUserQuizzes, deleteQuiz, exportQuiz,participatedQuiz,getQuizById } from "../../../services/api";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import { Excel, Pdf } from "../../../components/icons";
import Box from '@mui/material/Box';
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import Slide from '@mui/material/Slide';
import { DialogActions,Tooltip } from "@mui/material";
import { ButtonIcon, Card } from "@/components";
import { EyeIcon } from "@heroicons/react/24/outline";
import {
  WhatsappShareButton, FacebookShareButton, TwitterShareButton,
  LinkedinShareButton, TelegramShareButton, EmailShareButton,
  WhatsappIcon, FacebookIcon, TwitterIcon, LinkedinIcon, TelegramIcon, EmailIcon,
} from "react-share";
import {
  useReactTable, getCoreRowModel, getFilteredRowModel,
  getPaginationRowModel, flexRender, createColumnHelper,
} from "@tanstack/react-table";
import { Input, Select } from "@/components";
import Pagination from "../../../components/Datacard/Pagination";
import PageStatus from "../../../components/Datacard/PageStatus";
import { Pencil,Copy,CopyCheck} from 'lucide-react';
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import { useNavigate  } from "react-router";

const columnHelper = createColumnHelper();

const Transition = React.forwardRef(function Transition(props, ref) {
  return <Slide direction="up" ref={ref} {...props} />;
});

function QuizDashboard() {
  const navigate = useNavigate ();
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [globalFilter, setGlobalFilter] = useState("");
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [quizParticipated,setQuizParticipated] = useState({});

  // --- CORRECTED STATE MANAGEMENT FOR DIALOGS ---
  const [quizForDownload, setQuizForDownload] = useState(null);
  const [quizForShare, setQuizForShare] = useState(null);

  // --- CORRECTED HANDLERS ---
  const openDownloadDialog = (quiz) => setQuizForDownload(quiz);
  const closeDownloadDialog = () => setQuizForDownload(null);
  const openShareDialog = (quiz) => setQuizForShare(quiz);
  const closeShareDialog = () => setQuizForShare(null);

  useEffect(() => {
    const fetchQuizzes = async () => {
      try {
        const response = await getUserQuizzes();
        setQuizzes(response.data);
        const participation = await participatedQuiz();
       
        setQuizParticipated(participation.data);
      } catch (error) {

      } finally {
        setLoading(false);
      }
    };
    fetchQuizzes();
  }, []);

  const handleSingleQuiz = async(quizId)=>{
    navigate(`/app/templates/quiz/${quizId}/edit`);
        console.log(quizId);
        try{
          const res = await getQuizById(quizId);
          console.log(res.data);
        }
        catch(err){
          console.log(err);
        }
  }

  const handleDownload = async (format) => {
    if (!quizForDownload) return;
    setLoading(true);
    try {
      const { id, quizName } = quizForDownload;
      const fileName = quizName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      await exportQuiz(id, format, fileName);
      closeDownloadDialog();
    } catch (err) {
      setError(`Failed to download ${format}. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteQuiz = async (quizIdToDelete) => {
    if (window.confirm("Are you sure you want to delete this quiz? This action cannot be undone.")) {
      try {
        await deleteQuiz(quizIdToDelete);
        setQuizzes((currentQuizzes) =>
          currentQuizzes.filter((quiz) => quiz.id !== quizIdToDelete)
        );
      } catch (error) {
       
        alert("Could not delete the quiz. Please try again.");
      }
    }
  };

    const [value, setValue] = React.useState(0);
  const handleChange = (event, newValue) => {
    setValue(newValue);
  };


  const columns = [
    columnHelper.accessor("subject", {
      header: () => "subject",
      cell: ({ row }) => {
        const quiz = row.original;
        return (
          <div className="flex flex-col justify-between h-full ">
            <div>
               {quiz.isNew === true && <div className="w-fit text-[11px] font-medium text-white bg-gradient-to-r from-blue-600 to-pink-500 px-2 py-0.5 rounded-sm">
                                           New
                                        </div> 
                                        } 
              <div className="flex items-center justify-between mb-2">
                <h1 className="font-bold text-base text-xl text-gray-200 dark:text-slate-200 truncate">
                  {quiz.quizName}
                </h1>
                <div className="flex items-center gap-x-2">
                  <button onClick={()=>handleSingleQuiz(quiz.id)}><Pencil className="h-5 w-5 text-white"/></button>
                  <button onClick={() => openDownloadDialog(quiz)}>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" className="h-6 w-6 ">
                      <path fill="#fcf5f5" d="M352 96C352 78.3 337.7 64 320 64C302.3 64 288 78.3 288 96L288 306.7L246.6 265.3C234.1 252.8 213.8 252.8 201.3 265.3C188.8 277.8 188.8 298.1 201.3 310.6L297.3 406.6C309.8 419.1 330.1 419.1 342.6 406.6L438.6 310.6C451.1 298.1 451.1 277.8 438.6 265.3C426.1 252.8 405.8 252.8 393.3 265.3L352 306.7L352 96zM160 384C124.7 384 96 412.7 96 448L96 480C96 515.3 124.7 544 160 544L480 544C515.3 544 544 515.3 544 480L544 448C544 412.7 515.3 384 480 384L433.1 384L376.5 440.6C345.3 471.8 294.6 471.8 263.4 440.6L206.9 384L160 384zM464 440C477.3 440 488 450.7 488 464C488 477.3 477.3 488 464 488C450.7 488 440 477.3 440 464C440 450.7 450.7 440 464 440z" />
                    </svg>
                  </button>
                  <button onClick={() => handleDeleteQuiz(quiz.id)} className="h-6 w-6 flex items-center justify-center rounded hover:bg-rose-100 dark:hover:bg-rose-900 transition">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" className="h-4 w-4">
                      <path fill="#ee5353" d="M136.7 5.9L128 32 32 32C14.3 32 0 46.3 0 64S14.3 96 32 96l384 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-96 0-8.7-26.1C306.9-7.2 294.7-16 280.9-16L167.1-16c-13.8 0-26 8.8-30.4 21.9zM416 144L32 144 53.1 467.1C54.7 492.4 75.7 512 101 512L347 512c25.3 0 46.3-19.6 47.9-44.9L416 144z" />
                    </svg>
                  </button>
                </div>
              </div>
              <h5 className="font-medium text-lg mb-4 dark:text-gray-300">{quiz.subject}</h5>
              <p className="text-xs font-medium text-gray-300 dark:text-slate-400 mb-4">
                Created on: {new Date(quiz.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="mt-auto flex gap-2">
              <button className="bg-gradient-to-r from-[#F75384] to-[#fa9a92] text-sm w-30 font-bold text-white px-4 py-2 rounded-md" onClick={() => openShareDialog(quiz)}>
                Share Quiz
              </button>
              <Link to={`/app/templates/quiz/${quiz.id}/analytics`} className="flex-1 text-center  px-3 py-2 border-2 border-[#fa9a92] text-sm font-bold rounded bg-white text-[#F75384] hover:bg-gradient-to-r from-[#F75384] to-[#fa9a92] hover:text-white transition">
                Analytics
              </Link>
            </div>
          </div>
        );
      },
    }),
  ];

  const table = useReactTable({
    data: quizzes,
    columns,
    state: { globalFilter },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onGlobalFilterChange: setGlobalFilter,
    initialState: { pagination: { pageSize: 8 } },
     globalFilterFn: (row, columnId, filterValue) => {
    // assuming your subject column has accessor 'subject'
    const value = row.getValue('subject')
    return value.toLowerCase().includes(filterValue.toLowerCase())
  }
  });

  const pageSizeOptions = [{ name: 8 }, { name: 12 }, { name: 20 }, { name: 40 }];
  const [selectedPageSize, setSelectedPageSize] = useState(pageSizeOptions[0]);

  return (
    <Layout title="QuizDashboard">
      <Section className="relative px-3 py-6 overflow-hidden">
        {/* Lottie Background and other JSX */}
        <div className="absolute inset-0 -z-10 w-full h-full">
          <DotLottieReact src="https://lottie.host/84a0e921-cc4d-47fa-bea5-a924e4279d45/V8t8DdV936.lottie" loop autoplay style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
        <Container>
        
          <div className="mb-7 flex justify-between items-center -mx-3">
            <div className="px-3 flex flex-col sm:flex-row justify-between w-full">
              <h2 className="text-2xl font-bold text-gray-200 dark:text-white mb-2">Quiz Dashboard</h2>
              <Link to="/app/templates/quiz-form" className="flex flex-row bg-white sm:w-1/6 w-1/2   items-center p-2 rounded-full bg-gradient-to-r from-[#F75384] to-[#fa9a92] hover:bg-gray-100 dark:bg-slate-800 transform transition-transform duration-200 hover:scale-105 ">
                <Add className="h-4 w-4 text-blue-500" />
                <span className="ml-2 font-bold text-gray-200 ">Create New Quiz</span>
              </Link>
            </div>
          </div>

             <Box sx={{ width: "100%" }}>
    <Tabs
  value={value}
  onChange={handleChange}
  sx={{
    fontWeight: "extrabold",
    color: "primary.main",
    display: "flex",
    justifyContent: "center", // center align tabs container
    
  }}
   variant="scrollable"
  scrollButtons="auto"
  allowScrollButtonsMobile
>
        <Tab label={<h1 className="font-bold text-lg text-white  dark:text-gray-200 ">Quiz Created</h1>}/>
        <Tab label={<h1 className="font-bold text-lg text-white dark:text-gray-200 ">Quiz Participated</h1>} />
      </Tabs>
      <Box sx={{ p: 3 }}>
        {value === 0 && <div> {loading ? (
            <div className="text-center py-10"><p>Loading your quizzes...</p></div>
          ) : quizzes.length > 0 ? (
            <>
              <div className="pb-6 flex gap-3 items-center justify-between">
                <div className="w-full xs:w-64">
                  <Input value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} placeholder="Search by subject" />
                </div>
                <div className="flex items-center gap-x-3">
                  <div className="text-gray-200 dark:text-slate-300 text-sm hidden xs:block">Show</div>
                  <div className="w-16 xs:w-20">
                    <Select selected={selectedPageSize} options={pageSizeOptions} onChange={(value) => { table.setPageSize(Number(value.name)); setSelectedPageSize(value); }} />
                  </div>
                </div>
              </div>
              <div className="grid gap-5 xl:grid-cols-4 lg:grid-cols-3 sm:grid-cols-2 xs:grid-cols-1">
                {table.getRowModel().rows.map((row) => (
                  <div key={row.id} className="bg-[#321236] rounded-md border border-[#F75384] dark:bg-slate-950 p-5 rounded-lg  dark:border-slate-800  transition-all duration-300 hover:transform hover:scale-105 group flex flex-col justify-between">
                    {row.getVisibleCells().map((cell) => (
                      <React.Fragment key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </React.Fragment>
                    ))}
                  </div>
                ))}
              </div>
              <div className="pt-6 flex sm:items-center justify-between flex-col sm:flex-row gap-4">
                <Pagination table={table} />
                <PageStatus table={table} />
              </div>
            </>
          ) : (
             // No quizzes case
            <div className="flex flex-wrap -mt-28 lg:mt-0 items-center justify-center">
              <div className="w-full sm:w-4/5 md:w-3/5 lg:w-2/5 px-6">
                 <DotLottieReact
                   src="https://lottie.host/a2d032e4-b091-400a-b98b-342b63858ee1/kEXP5i3SCZ.lottie"
                   loop
                   autoplay
                   style={{ width: "100%", height: "450px" }}
                 />
               </div>
               <div className="w-full sm:w-4/5 -mt-16 lg:mt-0 md:w-3/5 lg:w-2/5 px-6 lg:text-start text-center">
                 <h3 className="lg:text-3xl 2xl:text-5xl leading-snug font-bold mb-4 text-gray-200 dark:text-white">
                   Ready to Build?
                 </h3>
                 <p className="text-lg text-gray-300 dark:text-slate-200 mb-5">
                   There are no quizzes to show right now. Your next great quiz is
                   just one click away.
                 </p>
                 <div className="flex flex-col items-center">
                   <Link
                     to="/app/templates/quiz-form"
                     className="flex flex-row bg-white  items-center w-3/6 p-2 rounded-full hover:bg-gray-100 dark:bg-slate-300 transform transition-transform duration-200 hover:scale-105 xs:hidden"
                   >
                     <Add className="h-4 w-4 text-blue-500" />
                     <span className="ml-2 font-bold text-blue-500">
                       Create New Quiz
                     </span>
                   </Link>
                 </div>
               </div>
             </div>
          )}</div>}
        {value === 1 && <div> <Card className="h-full">
                    <div className="flex flex-col isolate relative">
                        <div className="p-5 flex justify-between items-center gap-x-4">
                            <h6 className="text-md font-bold text-slate-700 dark:text-white">
                                Recent Quizzes
                            </h6>
                        </div>
                        <div className="overflow-x-auto scrollbar-thin scrollbar-track-slate-200 dark:scrollbar-track-slate-800 scrollbar-thumb-slate-600">
                            <table className="table-auto w-full text-sm border-t border-slate-200 dark:border-slate-800 border-collapse">
                                <thead className="text-slate-600 dark:text-slate-200">
                                    <tr>
                                        <th className="text-start px-5 py-2">
                                            Quizzes
                                        </th>
                                         <th className="text-start px-5 py-2">Subject </th>
                                         <th className="text-start px-5 py-2">Score </th>
                                        <th className="text-start px-5 py-2">Created By</th>
                                       
                                        <th className="text-start px-5 py-2">Created</th>
                                         <th className=" end-0 bg-white dark:bg-slate-950">Report/Certificate</th>
                                    </tr>
                                </thead>
                             <tbody>
                              {quizParticipated.map((quiz)=>
                              
              <tr key={quiz.attempId}>
                <td className="px-5 py-3 border-t border-slate-200 dark:border-slate-800">
                 <span className="block text-slate-600 dark:text-slate-200 text-xs font-bold  whitespace-nowrap">
                                                          {quiz.quizName}
                                                        </span>
                </td>
        
                      <td className="px-5 py-3 border-t border-slate-200 dark:border-slate-800">
                                                        <span className="block text-slate-600 dark:text-slate-200 text-xs font-bold  whitespace-nowrap">
                                                      {quiz.subject}
                                                        </span>
                                                       
                                                    </td>
        
                <td className="px-5 py-3 border-t border-slate-200 dark:border-slate-800  bg-white dark:bg-slate-950">  
                  <span className="block text-slate-600 dark:text-slate-200 text-xs font-bold  whitespace-nowrap">
                                                     {quiz.score}/{quiz.totalQuestions}
                                                        </span>
                                                       
                </td>
               <td className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">  
                  <span className="block text-slate-600 dark:text-slate-200 text-xs font-bold  whitespace-nowrap">
                                                     {quiz.createdBy}
                                                        </span>                                  
                </td>
                <td className="px-5 py-3 border-t border-slate-200 dark:border-slate-800  bg-white dark:bg-slate-950">  
                  <span className="block text-slate-600 dark:text-slate-200 text-xs font-bold  whitespace-nowrap">
                                                     {quiz.submittedAt.split("T")[0].replace(/-/g, "/")}
                                                        </span>
                </td>
                 <td className="px-5 py-3 border-t border-slate-200 dark:border-slate-800   bg-white dark:bg-slate-950">
                           <ul className="flex justify-center gap-2">
                             <li>
                               <ButtonIcon
                                 as="Link"
                                 to={`/app/templates/quiz/report/${quiz.attemptId}`}
                                 circle
                                 size="sm"
                                 className="bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-blue-600 hover:text-white hover:dark:bg-blue-600 hover:dark:text-white"
                               >
                                 <EyeIcon className="h-3 w-3" />
                               </ButtonIcon>
                             </li>
                             {/* <li>
                               <ButtonIcon
                                 circle
                                 size="sm"
                                 className="bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-green-600 hover:text-white hover:dark:bg-rose-600 hover:dark:text-white"
                               >
                                 <ArrowDownTrayIcon className="h-3 w-3" />
                               </ButtonIcon>
                             </li> */}
                           </ul>
                           </td>
              </tr>
              )}
              </tbody>
              </table>
          </div>
          </div>
          </Card>
          </div>
        }
          </Box>
    </Box>

         
        </Container>
      </Section>

      {/* --- SINGLE DOWNLOAD DIALOG (MOVED OUTSIDE THE LOOP) --- */}
      <Dialog open={!!quizForDownload} onClose={closeDownloadDialog} slots={{ transition: Transition }} keepMounted>
        <DialogTitle>
          <h1 className="text-xl font-semibold">Download "{quizForDownload?.quizName}"</h1>
        </DialogTitle>
        <DialogContent>
          <button className="h-14 w-14" onClick={() => handleDownload('pdf')} disabled={loading}>
            {loading ? '...' : <Pdf />}
          </button>
          <button className="h-14 w-14" onClick={() => handleDownload('excel')} disabled={loading}>
            {loading ? '...' : <Excel />}
          </button>
        </DialogContent>
      </Dialog>

      {/* --- SINGLE SHARE DIALOG (MOVED OUTSIDE THE LOOP) --- */}
      {quizForShare && (
        <Dialog open={!!quizForShare} onClose={closeShareDialog} fullWidth maxWidth="xs">
          <DialogTitle className="flex justify-between items-center bg-[#321236] border border-[#F75384] border-b-0 dark:bg-black">
            <h1 className="text-lg text-white font-semibold dark:text-gray-300">Share "{quizForShare.quizName}"</h1>
            <button onClick={closeShareDialog} className="text-red-500 hover:text-red-700">
              <i className="fa-solid fa-xmark text-lg"></i>
            </button>
          </DialogTitle>
          <DialogContent className="dark:bg-black bg-[#321236] border border-[#F75384] border-t-0 border-b-0" dividers>
            <Box display="flex" justifyContent="space-around" flexWrap="wrap" gap={2}>
              <WhatsappShareButton url={`${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizForShare.id}`} title="Check out this quiz!"><WhatsappIcon size={40} round /></WhatsappShareButton>
              <FacebookShareButton url={`${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizForShare.id}`} quote="Check out this quiz!"><FacebookIcon size={40} round /></FacebookShareButton>
              <TwitterShareButton url={`${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizForShare.id}`} title="Check out this quiz!"><TwitterIcon size={40} round /></TwitterShareButton>
              <LinkedinShareButton url={`${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizForShare.id}`}><LinkedinIcon size={40} round /></LinkedinShareButton>
              <TelegramShareButton url={`${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizForShare.id}`} title="Check out this quiz!"><TelegramIcon size={40} round /></TelegramShareButton>
              <EmailShareButton url={`${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizForShare.id}`} subject="AI Quiz" body="Check this quiz: "><EmailIcon size={40} round /></EmailShareButton>
            </Box>
          </DialogContent>
          <DialogActions className="dark:bg-black bg-[#321236] border border-[#F75384] border-t-0">
            <div className="flex items-center p-2 rounded-lg w-full max-w-lg">
              <input type="text" value={`${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizForShare.id}`} readOnly className="flex-1 text-white bg-[#F75384]/40 dark:text-white dark:bg-black px-3 py-2 rounded-md focus:outline-none" />
            <Tooltip title={copied ? "Copied!" : "Copy link"} arrow>
              <button onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${import.meta.env.VITE_ALLOWED_ORIGINS}/app/templates/quiz/${quizForShare.id}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch (err) {
                
                }
              }} className={`ml-2 rounded-md text-white font-medium transition ${copied ? "" : ""}`}>
                {copied ? <CopyCheck /> : <Copy />}
              </button>
              </Tooltip>
            </div>
          </DialogActions>
        </Dialog>
      )}
    </Layout>
  );
}

export default QuizDashboard;