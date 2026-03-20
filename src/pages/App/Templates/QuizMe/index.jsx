import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import data from "../../../../store/blogs";
import { useNavigate } from "react-router";

function QuizMe(){
const navigate = useNavigate();

  const handleSingleFile = (id)=>{
navigate(`/app/templates/quiz-me/${id}`)
  }

        
    return(
        <Layout title="Quiz Generator">
                <Section className="py-10 ">
                    <Container>
   <div className="rounded-full mx-4 bg-gradient-to-r from-[#F75384] to-[#fa9a92] text-center py-4">
    <h1 className="text-white font-bold text-3xl">Blogs</h1>
   </div>

<div className="w-full flex gap-7 space-y-3 flex-wrap mt-10">
{data.map((blog) => {
  const { id, title,image } = blog;
  return (
     <div className="w-[400px] rounded-md p-4 shadow-md bg-black text-gray-100" key={id} onClick={()=>handleSingleFile(id)}>
      <img
        src={image}
        alt=""
        className="object-cover object-center w-full rounded-t-md h-70 w-100 bg-gray-500"
      />
      <div className="flex flex-col justify-between p-6 space-y-8">
        <div className="space-y-2">
          <h2 className="text-3xl font-semibold tracking-wide">{title}</h2>
        </div>
      </div>
    </div>
  );
})}
</div>
                        </Container>
                        </Section>
                        </Layout>
      )
    
}

export default QuizMe;