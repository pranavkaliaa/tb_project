import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { useParams } from "react-router";
import data from "../../../../store/blogs";
import { useState } from "react";
import { Input , Label} from "../../../../components";
import { createDraftQuiz } from "../../../../services/api";
import { Dialog, Transition } from "@headlessui/react";
import { Fragment } from "react";
import QuizGenerator from "../QuizGenerator";

function SingleBlog(){
    let {id} = useParams();
    const [isForm,setIsForm] = useState(false);
    const blog = data.find(item => item.id === Number(id));
  const [quizName,setQuizName] = useState(null);
  const [isOpen,setIsOpen] = useState(false);
const handleSingleQuiz = ()=>{
    setIsForm(true);
}
const [quizId,setQuizId] = useState();

const handleQuiz = async(e)=>{
    e.preventDefault();
    console.log(quizName);
    try{
const res = await createDraftQuiz(quizName);
if(res.status === 200){
    console.log(res.data);
    setQuizId(res.data.quizId);
}
    }catch(err){
        console.log(err);
    }
    setIsOpen(true);
    
}

    return(
           <Layout title="Quiz Generator">
                        <Section className="py-10 ">
                            <Container>
        <div>
      <h1 className="text-white font-bold text-lg">{blog.title}</h1>
      <img src={blog.image} alt={blog.title} />
      <p className="text-white font-semibold text-base">{blog.content}</p>
    </div>

    <button className="p-4 rounded-full bg-sky-500 mt-10" onClick={handleSingleQuiz}>Quiz Me</button>
    {isForm && 
    <form onSubmit={handleQuiz}>
      <div className="py-3 space-y-2">
                                            <Label htmlFor="quizName" className="mb-2 text-white ">
                                                <span className="text-base font-medium">Quiz Name </span>
                                            </Label>
                                            <Input
                                                type="text"
                                                placeholder="XYZ"
                                                id="quizName"
                                                value={quizName}
                                                onChange={(e) => setQuizName(e.target.value)}
                                                
                                                required
                                            />
                                        </div>
                                        <button type="submit" className="rounded-full p-4 bg-sky-500">Let's Generate Quiz</button>
                                        </form>
    }

        <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={()=>setIsOpen}>
        
        {/* Backdrop */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50" />
        </Transition.Child>

        {/* Modal */}
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0 scale-95"
            enterTo="opacity-100 scale-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100 scale-100"
            leaveTo="opacity-0 scale-95"
          >
            <Dialog.Panel className="w-full max-w-4xl h-full mt-10 rounded-xl bg-white p-6 shadow-xl">
             <QuizGenerator blogContent={blog.content} quizId={quizId}/>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={()=>setIsOpen(false)}
                  className="rounded-md bg-gray-200 px-4 py-2 text-sm hover:bg-gray-300"
                >
                  Close
                </button>
              </div>
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition>

        </Container>
        </Section>
        </Layout>
    )
}

export default SingleBlog;