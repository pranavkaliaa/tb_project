import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { useNavigate, useParams } from "react-router";
import data from "../../../../store/blogs";
import { useState } from "react";
import { Input, Label } from "../../../../components";
import { createDraftQuiz,sendBlogData } from "../../../../services/api";


function SingleBlog() {
  const navigate = useNavigate();
  let { id } = useParams();
  const [isForm, setIsForm] = useState(false);
  const blog = data.find(item => item.id === Number(id));
  const [quizName, setQuizName] = useState(null);
  const handleSingleQuiz = () => {
    setIsForm(true);
  }


  const handleQuiz = async (e) => {
    e.preventDefault();
    console.log(quizName);
    try {
      const res = await createDraftQuiz(quizName);
      if (res.status === 200) {
        navigate(`/app/templates/quiz-generator/${res?.data?.quizId}`, {
          state: {
            blog: blog.content   // your blog object/content
          }
        });
      }
    } catch (err) {
      console.log(err);
    }
  }

  const handleSendData = async () => {
    const payload = {
      title: blog.title,
      content: blog.content,
    }
    try{
      const res = await sendBlogData(payload);
      console.log(res); 
    }
    catch(err){
      console.log(err);
    } 
  }

  return (
    <Layout title="Quiz Generator">
      <Section className="py-10 ">
        <Container>
          <div className="bg-[#321236] rounded-lg border border-[#F75384] px-10 py-4">
            <div className="flex flex-col gap-3 items-center">
              <h1 className="text-white text-center font-bold text-2xl">{blog.title}</h1>
              <img src={blog.image} alt={blog.title} className="h-72 w-72" />
              <p className="text-white font-semibold text-lg">{blog.content}</p>

            <div className="flex flex-row gap-4 ">
              <button className="p-2 font-semibold text-white rounded-md bg-gradient-to-r from-[#F75384] to-[#fa9a92] " onClick={handleSingleQuiz}>Quiz Me</button>
              <button className="p-2 font-semibold text-white rounded-md bg-gradient-to-r from-[#F75384] to-[#fa9a92] " onClick={handleSendData}>Send Data</button>
              <button className="p-2 font-semibold text-white rounded-md bg-gradient-to-r from-[#F75384] to-[#fa9a92] " >Play Audio</button>
 
</div>
              {isForm &&
                <form className="flex flex-col items-center" onSubmit={handleQuiz}>
                  <div className="py-3 space-y-2 w-120 ">
                    <Label htmlFor="quizName" className="mb-2 text-white ">
                      <span className="text-base font-medium">Quiz Name </span>
                    </Label>
                    <Input
                      type="text"
                      placeholder="XYZ"
                      id="quizName"
                      value={quizName}
                      onChange={(e) => setQuizName(e.target.value)}
                      className=""
                      required
                    />
                  </div>
                  <button type="submit" className="bg-gradient-to-r from-[#F75384] to-[#fa9a92] p-2 text-white rounded-md self-center">Let's Generate Quiz</button>
                </form>
              }

            </div>
          </div>
        </Container>
      </Section>
    </Layout>
  )
}

export default SingleBlog;