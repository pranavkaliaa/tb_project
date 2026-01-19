import { useParams, Link ,useNavigate} from "react-router-dom";
import React,{ useEffect, useState } from "react";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import QuizImage from "../../../../../src/assets/images/quizPageImage.png";
// import { getQuizById,submitQuiz,checkMyQuizAttempt ,getIngestedFiles  } from "@/services/api";
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { CountdownCircleTimer } from "react-countdown-circle-timer";
import { Pdf2,Ppt,Img,Video } from "../../../../components/icons";
import {Input} from "@/components";






function QuizPage() {
  const { id } = useParams();
  const navigate = useNavigate(); 
  const [quiz, setQuiz] = useState(null);
  const [userAnswers, setUserAnswers] = useState({});
  const [score, setScore] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checked, setChecked] = useState({});
  const [showResult, setShowResult] = useState(false);
  const [showAnimation, setShowAnimation] = useState(false); // corner popper
  const [isCheckingAttempt, setIsCheckingAttempt] = useState(true);
  const [key, setKey] = useState(0);
  const [startQuiz,setStartQuiz] = useState(false);
  const [timer,setTimer]=useState();
const [attemptId, setAttemptId] = useState();
const [ingestedFile,setIngestedFile] = useState({});

  // Fetch quiz data
  useEffect(() => {
    async function checkForAttemptAndLoadQuiz() {
      try {
        // First, check if the user has already taken this quiz
        const attemptResponse = await checkMyQuizAttempt(id);
        const previousAttemptId = attemptResponse.data?.attemptId;

        if (previousAttemptId) {
        navigate(`/app/templates/quiz/report/${previousAttemptId}`);
        return;
      }

        // If no previous attempt, proceed to load the quiz questions
        const ingestedFilesResponse = await getIngestedFiles(id);
        console.log(ingestedFilesResponse.data);
        if(ingestedFilesResponse.data && ingestedFilesResponse.data.viewType !== 'none') {
          setIngestedFile(ingestedFilesResponse.data);
        }      
        
        const response = await getQuizById(id);
        const quizData = response.data;
        console.log(quizData);
        setTimer(quizData.questionTimer); // default to 30 seconds if not provided
        const updatedQuestions = (quizData.questions || []).map((q, index) => {
          let options = q.options;
          if (q.type === "true_false") options = ["True", "False"];
          return { ...q, options, uniqueId: `${q.id}-${index}` };
        });
        setQuiz({ ...quizData, questions: updatedQuestions });

      } catch (error) {
        console.error("Error during quiz initialization:", error);
        // You could navigate to an error page or show an error message
      } finally {
        // Hide the initial loader once the check (and potential quiz load) is complete
        setIsCheckingAttempt(false);
      }
    }

    checkForAttemptAndLoadQuiz();
  }, [id, navigate]);

  // if (isCheckingAttempt) {
  //   return (
  //     <Section className="py-6">
  //       <Container>
  //         <p className="text-center p-10 dark:text-gray-300">Checking for previous attempts...</p>
  //       </Container>
  //     </Section>
  //   );
  // }
  const currentQuestion = quiz?.questions[currentIndex];
  const selectedAnswer = userAnswers[currentQuestion?.uniqueId];

  const handleOptionSelect = (qId, option, type) => {
    if (showResult) return;

    if (type === "checkboxes") {
      setChecked((prev) => {
        const prevChecked = prev[qId] || [];
        if (prevChecked.includes(option)) {
          return { ...prev, [qId]: prevChecked.filter((o) => o !== option) };
        } else {
          return { ...prev, [qId]: [...prevChecked, option] };
        }
      });
    } else {
      setUserAnswers((prev) => ({ ...prev, [qId]: option }));
    }
  };

  const handleCheckAnswer = () => {
    const q = currentQuestion;
    if (!q) return;

    if (q.type === "checkboxes") {
      setUserAnswers((prev) => ({ ...prev, [q.uniqueId]: checked[q.uniqueId] || [] }));
    }
    setShowResult(true);
  };

  const handleNext = () => {
    if (!showResult) return;
    setCurrentIndex((prev) => prev + 1);
    setShowResult(false);
    setPhase("answering");
     setKey((prev) => prev + 1)
  };

  // const handlePrev = () => {
  //   setCurrentIndex((prev) => Math.max(prev - 1, 0));
  //   setShowResult(false);
  // };

 const [phase, setPhase] = useState("answering");
 const renderTime = ({ remainingTime }) => {
    return (
      <div className="timer text-xl font-bold">
        {remainingTime}
      </div>
    );
  };

const onComplete = () => {
    if (phase === "answering") {
      // auto-check when answering time runs out
      handleCheckAnswer();
      setPhase("review");
      setKey(prev => prev + 1); // restart for 5s
      return { shouldRepeat: false };
    } else if (phase === "review") {
      // after review phase auto-move to next question
      if (currentIndex < quiz.questions.length - 1) {
        handleNext();
      } else {
        handleSubmit();
      }
      return { shouldRepeat: false };
    }
  };

  // Submit quiz and show corner popper
  const handleSubmit = async () => {
    setIsSubmitting(true);
    const submissionPayload = {
      answers: quiz.questions.map(q => ({
        uniqueId: q.uniqueId,
        userAnswer: userAnswers[q.uniqueId] || null
      }))
    };

    try {
      const response = await submitQuiz(id, submissionPayload);
      setScore(response.data.score); // Set score from backend response
      setSubmitted(true);
      setShowAnimation(true);
      setAttemptId(response.data.attemptId);
      
      // // OPTIONAL: Navigate to a detailed report page after a delay
      // setTimeout(() => {
      //   navigate(`/app/templates/quiz/report/${response.data.attemptId}`);
      // }, 5000); // Navigate after 5 seconds to allow animation to play

    } catch (error) {
      console.error("Failed to submit quiz:", error);
      alert("There was an error submitting your quiz. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManualCheck = () => {
  handleCheckAnswer();
   setPhase("review"); // switch to review
    setKey((prev) => prev + 1); // reset 5s timer
};

  // Hide popper after 2 seconds
  useEffect(() => {
    if (submitted && showAnimation) {
      const timer = setTimeout(() => setShowAnimation(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [submitted, showAnimation]);

  if (!quiz) return <p>Loading...</p>;

  
  return (
    <Section className="py-6">
      <Container>
        <div
          className="fixed inset-0 flex items-center justify-center bg-cover bg-center bg-white/50 bg-blend-overlay z-50"
          style={{ backgroundImage: `url(${QuizImage})` }}
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.6)] w-full max-w-3xl p-6 relative ">
           {!startQuiz &&  (
            <div className="flex flex-col items-center py-4  h-screen overflow-y-auto p-2">
            <h1 className="text-2xl font-extrabold dark:text-white">Basic Quiz Instructions</h1>
            <ol  className="mt-2 list-decimal list-inside space-y-3 dark:text-gray-300">
              <li><b>Read Each Question Carefully</b> – Make sure you understand the question before answering.</li>
              <li><b>Answer Within Time Limit</b> – Each question (or the whole quiz) may have a set timer.</li>
              <li><b>No Backtracking (Optional)</b> – Once you move to the next question, you may not be able to return.</li>
              <li><b>One Attempt Only</b> – You can attempt the quiz only once unless specified otherwise.</li>
              <li><b>Scoring System</b>
              <ul className=" list-inside ml-16">
                <li>Correct answer = +1 point</li>
                <li>Wrong/Skipped answer = 0</li>
                </ul>
                 </li>
               <li><b> Auto-Submit</b> – The quiz will auto-submit when the timer ends.</li>
<li><b>Do Not Refresh or Close the Page</b> – Refreshing may cause loss of progress.</li>
<li><b>Check Internet Connection</b> – Ensure stable internet to avoid disconnection.</li>
<li><b>Click "Submit" at the End</b> – Once all questions are done, submit to save your answers.</li>
<li><b>Results & Feedback</b> – Results may be shown instantly or after evaluation.</li>     
            </ol>
          <div className="flex items-center">
  <DotLottieReact
    src="https://lottie.host/7ce09896-1a90-46f2-a0f4-de70b91f5716/wQ11qldacg.lottie"
    loop
    autoplay
     style={{ width: "180px", height: "120px" }}
  />
  <p className="text-lg font-semibold text-red-600 ml:0 sm:-ml-8">
   No Cheating – Play Fair, Test Your Knowledge Honestly! ✅
  </p>
</div>

<div className="flex flex-row gap-8 items-center">
 
    {ingestedFile.viewType && (
      <>
        {ingestedFile.viewType === "pdf" &&  <a target="_blank" rel="noopener noreferrer" href={ingestedFile.viewUrl}><Pdf2 className="w-20 h-20"/><span className="text-black text-lg">View Source</span></a>}
        {ingestedFile.viewType === "microsoft" &&  <a target="_blank" rel="noopener noreferrer" href={ingestedFile.viewUrl}><Ppt className="w-16 h-16"/><span className="text-black text-lg">View Source</span></a>}
        {ingestedFile.viewType === "video" &&  <a target="_blank" rel="noopener noreferrer" href={ingestedFile.viewUrl}><Video className="w-20 h-20"/><span className="text-black text-lg">View Source</span></a>}
        {ingestedFile.viewType === "img" &&  <a target="_blank" rel="noopener noreferrer" href={ingestedFile.viewUrl}><Img className="w-20 h-20"/><span className="text-black text-lg">View Source</span></a>}
      </>
    )}
  


            <button onClick={()=> setStartQuiz(true)} className="relative block group ">
      <span className="absolute inset-0 border-2 border-white dark:border-blue-500 rounded-lg"></span>
      <div className="transition bg-blue-500 border-2 border-white rounded-lg group-hover:-translate-x-2 group-hover:-translate-y-2">
        <div className="p-2 ">
          <p className="text-lg  text-white">Start Quiz</p>
        </div>
      </div>
    </button>
    </div>
            </div>
           )}
            {!submitted&&startQuiz ? (
              <>
                {/* Header */}
                <div className="flex justify-between items-center border-b pb-3 mb-4 dark:text-gray-300">
                  <h1 className="text-xl font-bold">  Question {currentIndex + 1} of {quiz.questions.length}</h1>
                  
                   <div className="timer-wrapper">
        <CountdownCircleTimer
          isPlaying
           key={key}     
           duration={phase === "answering" ? timer : 5}
           size={40} // 👈 default is 120px, reduce this for smaller timer
  strokeWidth={6}
          colors={["#004777", "#F7B801", "#A30000", "#A30000"]}
          colorsTime={[10, 6, 3, 0]}
          onComplete={onComplete}
    >
          {renderTime}
        </CountdownCircleTimer>
      </div>
     
                </div>

                {/* Question */}
                <h4 className="font-bold text-xl text-slate-700 mb-4 dark:text-gray-300">
                  {currentQuestion.question}
                </h4>

                {/* Options */}
                <ul className="space-y-3 dark:text-gray-300">
                  {currentQuestion.options.map((opt) => {
                    let optionClass = "bg-gray-100 dark:bg-slate-800";

                    if (showResult) {
                      if (currentQuestion.type === "checkboxes") {
                        const userSelected = (userAnswers[currentQuestion.uniqueId] || []).includes(opt);
                        const isCorrect = (Array.isArray(currentQuestion.correctAnswer)
                          ? currentQuestion.correctAnswer
                          : []
                        ).includes(opt);

                        if (userSelected && isCorrect) optionClass = "bg-green-500 text-white";
                        else if (userSelected && !isCorrect) optionClass = "bg-red-500 text-white";
                        else if (isCorrect) optionClass = "bg-green-500 text-white";
                      } else {
                        if (opt === selectedAnswer && opt === currentQuestion.correctAnswer) {
                          optionClass = "bg-green-500 text-white";
                        } else if (opt === selectedAnswer && opt !== currentQuestion.correctAnswer) {
                          optionClass = "bg-red-500 text-white";
                        } else if (opt === currentQuestion.correctAnswer) {
                          optionClass = "bg-green-500 text-white";
                        }
                      }
                    } else {
                      if (currentQuestion.type === "checkboxes") {
                        if ((checked[currentQuestion.uniqueId] || []).includes(opt)) {
                          optionClass = "bg-blue-500 text-white";
                        }
                      } else {
                        if (selectedAnswer === opt) {
                          optionClass = "bg-blue-500 text-white";
                        }
                      }
                    }

                    return (
                     <li
  key={opt}
  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition ${optionClass}`}
  onClick={() => handleOptionSelect(currentQuestion.uniqueId, opt, currentQuestion.type)}
>
  {currentQuestion.type === "checkboxes" ? (
    <input
      type="checkbox"
      checked={(checked[currentQuestion.uniqueId] || []).includes(opt)}
      onChange={() => handleOptionSelect(currentQuestion.uniqueId, opt, currentQuestion.type)}
      disabled={showResult}
      onClick={(e) => e.stopPropagation()} // prevents double firing
    />
  ) : (
    <input
      type="radio"
      name={currentQuestion.uniqueId}
      checked={selectedAnswer === opt}
      onChange={() => handleOptionSelect(currentQuestion.uniqueId, opt, currentQuestion.type)}
      disabled={showResult}
      onClick={(e) => e.stopPropagation()}
    />
  )}
  <span>{opt}</span>
</li>
                    );
                  })}
                </ul>

                {/* Footer */}
                <div className="flex justify-between mt-6 border-t pt-3">
                  {/* <button
                    onClick={handlePrev}
                    disabled={currentIndex === 0}
                    className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400 disabled:opacity-50"
                  >
                    Previous
                  </button> */}

                  {currentIndex < quiz.questions.length - 1 ? (
                    showResult ? (
                      <button
                        onClick={handleNext}
                        className="px-4 py-2 rounded bg-green-500 text-white hover:bg-green-600"
                      >
                        Next
                      </button>
                    ) : (
                      <button
                        onClick={handleManualCheck}
                        className="px-4 py-2 rounded bg-yellow-500 text-white hover:bg-yellow-600"
                      >
                        Check Answer
                      </button>
                    )
                  ) : showResult ? (
                    <button
    onClick={handleSubmit}
    disabled={isSubmitting}
    className="px-4 py-2 rounded bg-blue-500 text-white hover:bg-blue-600 disabled:bg-blue-300"
  >
    {isSubmitting ? 'Submitting...' : 'Submit'}
  </button>
                  ) : (
                    <button
                      onClick={handleManualCheck}
                      className="px-4 py-2 rounded bg-yellow-500 text-white hover:bg-yellow-600"
                    >
                      Check Answer
                    </button>
                  )}
                </div>
              </>
            ) : (startQuiz &&
              <>
                {/* Score Page */}
                <div className="flex flex-col items-center justify-center py-12">
                  <h2 className="text-3xl font-bold mb-4 dark:text-white">🎉 Quiz Completed!</h2>
                  <p className="text-xl font-semibold dark:text-gray-200">
                    Your Score: {score} / {quiz.questions.length}
                  </p>

                     <button onClick={() =>   navigate(`/app/templates/quiz/report/${attemptId}`)} className="relative block group mt-4">
      <span className="absolute inset-0 border-2 border-white dark:border-blue-500 rounded-lg"></span>
      <div className="transition bg-blue-500 border-2 border-white rounded-lg group-hover:-translate-x-2 group-hover:-translate-y-2">
        <div className="p-2 ">
          <p className="text-lg  text-white">Report</p>
        </div>
      </div></button>
                </div>

                {/* Full-page corner popper */}
               {showAnimation && (
  <div className="fixed inset-0 z-50 flex items-center justify-center">
    <div className="absolute top-4 right-4">
    <DotLottieReact
      src="https://lottie.host/a16dc424-f72a-4ec6-8b00-7069cbfe91e8/xQvTEZubjK.lottie"
      loop={false}
      autoplay
      style={{ width: '100vw', height: '100vh' }}
    />
  </div>
  </div>
)}
              </>
            )}
          </div>
        </div>
      </Container>
    </Section>
  );
}

export default QuizPage;
