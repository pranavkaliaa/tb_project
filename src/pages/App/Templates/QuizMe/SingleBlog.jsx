import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { useNavigate, useParams } from "react-router";
import data from "../../../../store/blogs";
import { useState,useRef,useEffect} from "react";
import { Input, Label } from "../../../../components";
import { createDraftQuiz,sendBlogData,playBlogAudio } from "../../../../services/api";


function SingleBlog() {
  const navigate = useNavigate();
  const audioRef = useRef(null);
  let { id } = useParams();
  const [isForm, setIsForm] = useState(false);
  const blog = data.find(item => item.id === Number(id));
  const [quizName, setQuizName] = useState(null);
  const [blogId,setBlogId] = useState("");
  const [audioUrl,setAudioUrl] = useState(null);
  const handleSingleQuiz = () => {
    setIsForm(true);
  }


  // 2. Automatically play when the audioUrl is finally set
  useEffect(() => {
    if (audioUrl && audioRef.current) {
      audioRef.current.load();
      audioRef.current.play().catch(e => console.log("Autoplay blocked, user must click play."));
    }
  }, [audioUrl]);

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
      setBlogId(res.data.id);
    }
    catch(err){
      console.log(err);
    } 
  }

  const openAudio = (audioUrl) => {
  // This opens the file in the current tab
  window.location.href = audioUrl;
};

  const handleAudio = async()=>{
    if(!blogId){
      alert("Please send your blog data first !!");
      return;
    }
   let isFinished = false;

  // Use a while loop to keep polling
  while (!isFinished) {
    try {
      const res = await playBlogAudio(blogId);
      const status = res.data.status;

      if (status === "completed") {
        console.log("Success! Audio is ready:", res.data);
        isFinished = true; // This breaks the loop
        setAudioUrl(res.data.assets[0].voices[0].audio_url);
        // res.data.assets[0].voices[0].audio_url && window.open(res.data.assets[0].voices[0].audio_url, "_blank"); 
      } else if (status === "processing") {
        console.log("Still processing... waiting 5 seconds.");
        
        // Wait for 5 seconds before the next loop iteration
        await new Promise(resolve => setTimeout(resolve, 5000));
      } else {
        // Handle "failed" or other unexpected statuses
        console.error("Polling stopped due to unexpected status:", status);
        isFinished = true; 
      }
    } catch (error) {
      console.error("API call failed:", error);
      isFinished = true; // Stop polling so you don't get stuck in an infinite error loop
    }
  }
  
  }

//   const handleAudioSuccess = (audioUrl) => {
//   const container = document.getElementById('audio-container');
//   const player = document.getElementById('blog-player');
//   const source = document.getElementById('audio-source');

//   // 1. Update the source URL
//   source.src = audioUrl;

//   // 2. Reload the player to recognize the new source
//   player.load();

//   // 3. Show the player container
//   container.style.display = 'block';

//   // 4. Start playing automatically
//   player.play();
// };

// // Example usage with your URL:
// const url = audioUrl; // Replace with your actual URL

// handleAudioSuccess(url);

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
              <button className="p-2 font-semibold text-white rounded-md bg-gradient-to-r from-[#F75384] to-[#fa9a92] " onClick={handleAudio}>Play Audio</button>
 
</div>

{audioUrl && (
        <div style={{ marginTop: '20px', padding: '10px', background: '#f9f9f9' ,width:`350px`}}>
          <h3>Audio Ready:</h3>
          <audio ref={audioRef} controls style={{ width: '100%' }}>
            <source src={audioUrl} type="audio/wav" />
            Your browser does not support the audio element.
          </audio>
        </div>
      )}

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