import Layout from '@/layout/app';
import Section from '@/layout/global/Section';
import Container from '@/layout/global/Container';
import { X,Pencil } from 'lucide-react';
import { useParams } from 'react-router';
import { useEffect,useState } from 'react';
import { getQuizById,editQuiz } from '../../../../services/api';
import DialogTitle from '@mui/material/DialogTitle';
import Dialog from '@mui/material/Dialog'
function EditQuiz (){
    const {id} = useParams();
 const [quiz, setQuiz] = useState(null);
const [isEditMode, setIsEditMode] = useState(false);
const [questions, setQuestions] = useState([]);
  const [openDialog, setOpenDialog] =  useState(false);

const [newQuestion, setNewQuestion] = useState({
  id: crypto.randomUUID(),
  type: "multiple_choice",
  question: "",
  options: ["", "", "", ""], // default 4 options
  correctAnswer: ""
});
const addNewQuestion = () => {
  setOpenDialog(true);
  // setQuestions([
  //   ...questions,
  //   {
  //     question: "",
  //     options: ["", "", "", ""],
  //     correctAnswer: ""
  //   }
  // ]);
};
const getQuiz = async ()=>{
try{
    const res = await getQuizById(id);
    console.log(res.data);
    setQuiz(res.data);
    setQuestions(res.data.questions || []);
}catch(err){
    console.log(err);
}
}
    useEffect(()=>{
      getQuiz();
    },[])

      const handleClose = () => {
     setOpen(false);
  };

  const handleEditQuiz = async (id)=>{
     console.log("Updated Questions:", questions);
     const payload = {
    questions: questions
  };
    try{ 
const res = await editQuiz(payload,id);
console.log(res.data)
    }
    catch(err){
      console.log(err);
    }
   

  }

    return(
         <Layout title="Edit Quiz">
                    <Section className="py-6">
                        <Container>
                            <div className="bg-white dark:bg-slate-900 p-8  rounded-lg shadow-lg">
                                <h1 className='text-xl font-bold mb-2'>Edit Quiz </h1>
<div className='flex flex-row justify-between items-center mb-2'>
<span className="text-base font-semibold">
  Note: Please select the checkbox corresponding to the correct option.
</span>

<button className='font-normal flex items-center gap-1 bg-sky-500 p-2  rounded-lg text-white' onClick={() => setIsEditMode(true)}>
 <Pencil color="#ffffff" className='w-6 h-4'/> Edit Quiz
</button>

{isEditMode && (
  <button
    onClick={addNewQuestion}
    className="mt-4 w-full border-2 border-dashed p-4 rounded-lg text-center text-sky-600"
  >
    + Add New Question
  </button>
)}
</div>

{questions?.map((question,qIndex)=>



<div className="relative max-w-full p-8 border border-gray-100 bg-gray-300 shadow-xl rounded-xl" key={qIndex}>
      <button onClick={() => {
    setQuestions(questions.filter((_, i) => i !== qIndex));
  }} className={`${!isEditMode ? "hidden" : "inline"} absolute right-4 top-4 hover:bg-red-300 px-3 py-1.5 bg-red-100`}>
        <X color="#f90606" />
      </button>

      <div className="mt-6 text-black sm:pr-8 w-full">
       <input value={question.question} disabled={!isEditMode}  onChange={(e) => {
  const value = e.target.value;

  setQuestions((prev) =>
    prev.map((q, index) =>
      index === qIndex
        ? { ...q, question: value }
        : q
    )
  );
}} className={`w-full p-2 mb-4 border rounded
    ${!isEditMode
      ? "bg-gray-200 cursor-not-allowed opacity-70"
      : "bg-white cursor-text"}
  `}/>
      </div>
      <div className="mt-6 text-black sm:pr-8 max-w-150">
        <div className='flex flex-col gap-2'>
        {question?.options?.map((option,index)=>
         <label
            key={index}
            className={`flex items-center gap-3 mb-2
      ${!isEditMode ? "cursor-not-allowed opacity-70" : "cursor-pointer"}
    `}
          >
       <input
  value={option}
  disabled={!isEditMode}
  onChange={(e) => {
    const value = e.target.value;

    setQuestions((prev) =>
      prev.map((q) =>
        q.id === question.id
          ? {
              ...q,
              options: q.options.map((opt, i) =>
                i === index ? value : opt
              )
            }
          : q
      )
    );
  }}
  className={`flex-1 p-2 rounded border ${
    !isEditMode ? "bg-gray-200" : "bg-white"
  }`}
/>

          <input
              type="checkbox"
              checked={option === question.correctAnswer}
              disabled={!isEditMode}
               onChange={() => {
    const updated = [...questions];
    updated[id].correctAnswer = option;
    setQuestions(updated);
  }}
               className={isEditMode ? "cursor-pointer" : "cursor-not-allowed"}
            />
            </label>
        )}
        </div>
       
      </div>
    </div>
    )}

                                </div>
                                {isEditMode && (
  <button
    className="mt-6 bg-green-600 text-white px-4 py-2 rounded"
    onClick={() =>handleEditQuiz(id)}
  >
    Save Changes
  </button>
)}

 <Dialog maxWidth="200px"  open={openDialog} onClose={() => setOpenDialog(false)}>
     
      <div className="relative w-4xl p-8 border border-gray-100 bg-gray-300 shadow-xl rounded-xl">
 <DialogTitle>Add a question</DialogTitle>
      <div className="mt-6  text-black sm:pr-8 w-full">
       <input
   className={`w-full p-2 mb-4 border rounded
  `}
   value={newQuestion.question}
  onChange={(e) =>
    setNewQuestion({ ...newQuestion, question: e.target.value })
  }/>
      </div>
      <div className="mt-6 text-black sm:pr-8 max-w-150">

        <div className="flex flex-col gap-2">
  {newQuestion.options.map((option, index) => (
    <label
      believe me key={index}
      className="flex items-center gap-3"
    >
      {/* Option input */}
      <input
        value={option}
        onChange={(e) => {
          const updated = [...newQuestion.options];
          updated[index] = e.target.value;
          setNewQuestion({
            ...newQuestion,
            options: updated
          });
        }}
        className="flex-1 p-2 rounded border bg-white"
        placeholder={`Option ${index + 1}`}
      />

      {/* Correct option */}
      <input
        type="checkbox"
        name="correct-option"
        checked={newQuestion.correctAnswer === option}
        onChange={() =>
          setNewQuestion({
            ...newQuestion,
            correctAnswer: option
          })
        }
      />
    </label>
  ))}
</div>

       
       
      </div>
    </div>
    <div className="flex justify-end gap-2 mt-4 mb-4 text-center">
  <button
    onClick={() => setOpenDialog(false)}
    className="px-4 py-2 border rounded"
  >
    Cancel
  </button>

<button
  onClick={() => {
    if (!newQuestion.question) return;
    if (!newQuestion.correctAnswer) return;

    setQuestions([...questions, newQuestion]);

    // reset modal
    setNewQuestion({
      question: "",
      options: ["", "", "", ""],
      correctAnswer: ""
    });

    setOpenDialog(false);
  }}
  className="px-4 py-2 bg-green-600 text-white rounded"
>
  Add Question
</button>
</div>
        </Dialog>

                                </Container>
                                </Section>
                                </Layout>
    )
}



export default EditQuiz;