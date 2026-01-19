import React, { useState,useEffect } from "react";
import { Tabs, Tab, Box, LinearProgress } from "@mui/material";
import Layout from "@/layout/app";
import { useNavigate } from "react-router-dom";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { Label, Input, Button, Select ,Textarea} from "@/components";
import QuizStart from "../../../../assets/images/illustration/QuizStart.png";
import { createDraftQuiz} from "../../../../services/api";

  function QuizForm() {

  const navigate = useNavigate();

  // form states

  const [quizName,setQuizName] = useState(null);
 const [isCreating,setIsCreating] = useState(false);

 
 
 

      

 
  const handleSendData = async (e) => {
    e.preventDefault();
    setIsCreating(true);
    try {

      const response = await createDraftQuiz(quizName);
      const { quizId } = response.data;
      console.log("Draft quiz created with ID:", quizId);
        // navigate(`/app/templates/quiz-generator/${quizId}`, { replace: true });
    } catch (error) {
      console.error("Failed to create draft quiz:", error);
      alert("Could not start the quiz creation process. Please try again.");
      setIsCreating(false);
    }
  };


  return (
    <Layout title="Quiz-form">
      <Section className="py-10 ">
        <Container>
          <div className="flex flex-row w-full items-center justify-center  sm:w-auto">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.6)] w-full max-w-3xl p-6 relative">
              <div className="py-4">

                {/* Step 3 */}
                  <Box sx={{ mt: 3 }}>
                    <form onSubmit={handleSendData}>
                    <div className="flex justify-center">
                      <div className="py-2 ">
                        <Label
                          htmlFor="quizName"
                          className="pb-2 sm:w-full border-none  text-lg font-extrabold"
                        >
                          Quiz Name
                        </Label>

                        <Input
                          type="text"
                          id="quizName"
                          className="w-xs sm:w-sm text-xl rounded-md text-center bg-white dark:bg-slate-950 border px-3 py-2 text-sm/[1.125rem] text-slate-600 dark:text-slate-200 border-slate-200 dark:border-slate-800 focus:border-blue-500 focus:ring-blue-500 focus:outline-none"
                          value={quizName}
                          onChange={(e) => setQuizName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="flex  justify-center">
                      <img src={QuizStart} alt="Quiz Start" className="w-64 h-auto " />
                    </div>
                    <div className="flex  justify-center mt-2">
                      <Button
                        className="bg-blue-500 text-white items-center hover:bg-blue-600"
                        type="submit"
                        disabled={isCreating}
                        sx={{ mt: 3 }}
                      >
                        {isCreating ? "Preparing Quiz..." : "Let's Generate Quiz"}
                      </Button>
                    </div>
                    </form>
                  </Box>
              
              </div>
            </div>
          </div>
        </Container>
      </Section>
    </Layout>
  );
}

export default QuizForm;
