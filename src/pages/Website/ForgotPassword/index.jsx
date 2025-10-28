import React from "react";
import { Link } from "react-router";
import Layout from "@/layout/website";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { Label, Input, Button } from "@/components";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFacebookF, faGoogle } from "@fortawesome/free-brands-svg-icons";
import { useState } from "react";
// import forgotPasswordImg from "@/assets/forgot-password.jpg";
// import { forgetPassword } from "../../../services/api";

function LoginPageAlt() {
  const [email,setEmail] = useState("");
  const [checkEmail,setCheckEmail] = useState(false);
  const [message,setMessage] = useState("");

  const [loading,setLoading] = useState(false);

// const handleSubmit = async (e) =>{
//   e.preventDefault();
// if(email === ""){
// setCheckEmail(true);
// return;
// }
// setLoading(true);

// try{
  
// const resetPassword = await forgetPassword({email});
// console.log(resetPassword);
// setMessage(resetPassword.data.message);
// setLoading(false);

// }catch(err){
// console.log(err);
// }
// }


  return (
    <Layout title="Login">
      <Section className="min-h-screen   flex items-center py-12">
        {/* <Section className="h-screen flex items-center justify-center p-0 m-0"> */}

        <Container>

          <div className="max-w-md mx-auto bg-white dark:bg-black rounded-lg border  border-slate-200 dark:border-gray-800 w-full  border border-transparent hover:border-gray-700  hover:rounded-lg hover:border-solid   border-accent-active bg-accent-subtle p-8">
            {/* <img
              src={forgotPasswordImg}
              alt="Forgot Password Illustration"
              className="mb-8 block mx-auto"
              style={{ maxWidth: "150px" }}
            /> */}

            {/* SVG Illustration, centered */}
            <div className="mb-8 flex justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="100"
                height="100"
                viewBox="0 0 48 48"
                className="text-blue-500 dark:text-blue-300"
                fill="none"
              >
                <rect x="12" y="20" width="24" height="18" rx="4" fill="currentColor" fillOpacity="0.15" />
                <rect x="12" y="20" width="24" height="18" rx="4" stroke="currentColor" strokeWidth="2" />
                <circle cx="24" cy="30" r="3" fill="currentColor" />
                <path d="M17 20v-4a7 7 0 0 1 14 0v4" stroke="currentColor" strokeWidth="2" fill="none" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-center text-slate-700 dark:text-white mb-6">Forgot Password </h2>
            <form >
              <div className="mb-5">
                <Label htmlFor="email" className="block mb-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  Email address
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  className="w-full"
                  onChange={(e)=>setEmail(e.target.value)}
                />
                 {checkEmail && <p style={{color:"red",marginBottom:'4px'}}>Please provide valid email</p>}
              </div>
             
              {/* <div className="mb-3">
                <Label
                  htmlFor="password"
                  className="flex justify-between items-center mb-2 text-sm font-medium text-slate-600 dark:text-slate-300"
                >
                  <span>Password</span>
                  
            
                </Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  className="w-full"
                />
              </div> */}
              {message && <p style={{color:"green",marginBottom:'2px'}}>{message}</p>}
             <Button
        disabled={loading}
        className="mb-6 bg-sky-500 hover:bg-blue-700 text-white w-full py-2 px-4 rounded flex justify-center items-center"
      >
        {loading ? (
          <div className="flex space-x-2">
            <div className="h-3 w-3 bg-white rounded-full animate-bounce"></div>
            <div
              className="h-3 w-3 bg-white rounded-full animate-bounce"
              style={{ animationDelay: "0.1s" }}
            ></div>
            <div
              className="h-3 w-3 bg-white rounded-full animate-bounce"
              style={{ animationDelay: "0.2s" }}
            ></div>
          </div>
        ) : (
          "Send Email"
        )}
      </Button>
            </form>
            {/* <div className="text-center mb-4 text-sm text-slate-400 uppercase tracking-wide font-semibold">Or continue with</div> */}
            
            <p className="text-center text-sm mt-6 text-slate-500 dark:text-slate-400">
              {/* Don't have an account?{" "} */}
              <Link to="/login" className="text-sky-500 hover:text-blue-800 font-semibold">
                Back to Login
              </Link>
            </p>
          </div>
         
        </Container>
      </Section>
    </Layout>
  );
}

export default LoginPageAlt;
