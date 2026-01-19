import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import Layout from "@/layout/app";
import { useParams,useNavigate} from "react-router-dom";
import React,{ useEffect, useState } from "react";
// import { getQuizById} from "@/services/api";

function Preview (){
    const { id } = useParams();
  const navigate = useNavigate(); 
  const [quiz, setQuiz] = useState([]);
  const [loading,setLoading] = useState(true);

  useEffect(() => {
      async function fetchQuiz() {
        try {
         
  
          // If no previous attempt, proceed to load the quiz questions
          const response = await getQuizById(id);
          const quizData = response.data.questions;
          console.log(quizData);
           setQuiz(quizData );
  
        } catch (error) {
          console.error("Error during quiz initialization:", error);
          // You could navigate to an error page or show an error message
        } finally {
          setLoading(false);
        
        }
      }
  
      fetchQuiz();
    }, [id, navigate]);


    const getOptionClass = (option,  correctAnswer, questionType) => {
        const isCorrect = Array.isArray(correctAnswer) ? correctAnswer.includes(option) : correctAnswer === option;
        if (isCorrect) return 'bg-green-100 dark:bg-green-900 border-green-500';
    };

    return(
  <Layout title="Quiz-form">
      <Section className="py-10 ">
        <Container>
          <div className="bg-white dark:bg-slate-900 p-8 rounded-lg shadow-lg">
            <div className="flex flex-row justify-between">
            <h3 className="text-2xl font-semibold mb-4 border-b pb-2 dark:text-gray-300">Quiz Preview</h3>
                <button 
                                onClick={() => navigate('/app/quiz-dashboard', { replace: true })} 
                                className="text-lg font-bold text-blue-500 hover:underline"
                            >
                                Back to Dashboard
                            </button>
</div>
             <div className="space-y-6">
                            {quiz.map((item, index) => (
                                <div key={index}>
                                    <p className="font-semibold mb-2 dark:text-gray-300">{index + 1}. {item.question}</p>
                                    <ul className="space-y-2 dark:text-gray-400">
                                        {item.options.map((opt, i) => (
                                            <li key={i} className={`p-3 rounded border ${getOptionClass(opt,  item.correctAnswer, item.type)}`}>
                                                {opt}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                
                            ))}
                         </div>
           {/* {
         quiz.map((item)=>
          <>
        <h1>{item.question}</h1>
        <h2>{item.options}</h2>
        <h3>{item.correctAnswer}</h3>
        </>)
           }  */}
           </div>
        </Container>
        </Section>
        </Layout>
        )
}


export default Preview;