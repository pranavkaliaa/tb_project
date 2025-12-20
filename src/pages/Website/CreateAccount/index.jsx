import React ,{useContext, useState,useRef} from "react";
import Layout from "@/layout/website";
import { AuthContext } from '../../../context/AuthContext';
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import {useNavigate,useSearchParams,Link} from "react-router-dom";

import { Label, Input, Button } from "@/components";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFacebookF, faGoogle } from "@fortawesome/free-brands-svg-icons";

import { registerUser } from "@/services/api";

function CreateAccountPage() {
    const { setAuthData } = useContext(AuthContext);
        const navigate = useNavigate();
        const [searchParams] = useSearchParams();
        const [email, setEmail] = useState("");
        const [fullName, setFullName] = useState("");
        const [password, setPassword] = useState("");
        const [message, setMessage] = useState("");
        const [isLoading, setIsLoading] = useState(false);
        const [checkEmail,setCheckEmail] = useState(false);
        const [checkPassword,setCheckPassword] = useState(false);
        const [passwordValidate,setPasswordValidate] = useState("");
    const { setToken } = useContext(AuthContext);
        const [showPassword, setShowPassword] = useState(false);
    
        const handleSubmit = async (e) => {
            e.preventDefault();
            setMessage("");
            
            
            
    
           if(email === ""){
                      setCheckEmail(true);
                      return;
                }
                if(password === ""){
                    setCheckPassword(true);
                    return;
                }
    setIsLoading(true);
            try {
                const response = await registerUser({ fullName,email, password});
                const { token,role} = response.data;
                setAuthData(token);// Update global auth state
                setMessage("Register successful!");
                
                // For regular users, use the existing redirect logic.
            // const redirectPath = searchParams.get('redirect');
            navigate('/');
         // Replace history to prevent resubmission on back
            } catch (error) {
                setMessage(error.response?.data?.detail || "Register failed. Please check your credentials.");
            } finally {
                // Reset CAPTCHA after submission attempt
                
               
                setIsLoading(false);
            }
    
         
        };
    
        const handleChange = (e) => {
            setPassword(e.target.value);
            if(password.length < 8){
                setPasswordValidate("Password must have 8 characters long");
            }else{
                setPasswordValidate(" ");
            }
    
        }

    return (
       <div className="h-screen w-screen flex flex-row">
        <div className="w-1/3 h-full bg-gradient-to-r from-[#F75384] flex flex-col p-6  gap-24 items-center   to-[#fa9a92]">
        <img src="logoFull.webp" width="260px" height="60px"/>

        <div className="w-full relative text-center">
            <img src="book1.webp" className="w-60 h-80 z-50 relative inline-block "/>
             <img src="book2.webp" className="w-40 absolute h-60 z-30  inline-block right-15 top-11"/>
              <img src="book3.webp" width="260px" height="40px"className="w-30 absolute z-10  inline-block right-3 top-21"/>
        </div>
        <div className="w-full p-4">
            <span className="font-bold text-4xl text-white ">Your Personal Library, Anywhere & Anytime</span>
        </div>
        </div>
        <div className="flex-1 bg-[#321236] flex justify-center items-center px-8">
            <div className=" w-full max-w-[320px] sm:max-w-[350px] lg:max-w-[400px] ">
                <h1 className="text-3xl font-bold text-white">Create an account</h1>
                 <p className="text-sm text-white mt-2">
                                        Already have an account? <a href="/" className="text-[#F75384]">Log in</a>
                                    </p>
                <form onSubmit={handleSubmit}>

                    <div className="py-3 space-y-2">
                                        <Label htmlFor="fullname" className="mb-2 text-white ">
                                            <span className="text-base font-medium">Full name</span>
                                        </Label>
                                        <Input
                                            type="text"
                                            placeholder="john"
                                            id="fullname"
                                            value={fullName}
                                            onChange={(e) => setFullName(e.target.value)}
                                            required
                                        />
                                    </div>

                                    <div className="py-3 space-y-2">
                                        <Label htmlFor="email-address" className="mb-2 text-white ">
                                            <span className="text-base font-medium">Email</span>
                                        </Label>
                                        <Input
                                            type="email"
                                            placeholder="✉️  Email"
                                            id="email-address"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            
                                            required
                                        />
                                    </div>
                                    {checkEmail &&
                                    <p style={{color:"red"}}>Please enter valid email</p>}

                                    {/* Password field with toggle icon inside input */}
                  <div className="py-2 relative">
                    <Label htmlFor="password" className="mb-2 ">
                        <span className="text-base font-medium text-white">Password</span>
                      
                    </Label>
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="pr-10 "
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className=" pt-7 absolute inset-y-0 end-0 flex  items-center pe-3 text-slate-400 dark:text-slate-500 cursor-pointer hover:text-slate-600 dark:hover:text-slate-400 focus:outline-none"
                      tabIndex={-1}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        // Eye-off icon (closed eye)
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5 lh-2"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13.875 18.825A10.05 10.05 0 0112 19
                               c-5 0-9-4-9-4s1.74-2.958 5.121-4.786M3 3l18 18"
                          />
                        </svg>
                      ) : (
                        // Eye icon (open eye)
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7
                              -1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                      )}
                    </button>
                  </div>
                  {passwordValidate && <p style={{color:"orange"}}>{passwordValidate}</p>}
                                    {checkPassword && 
                                    <p style={{color:"red"}}>Please enter valid password</p>}

                  {message && message == "Login successful!"?<p className="text-sm text-green-600 dark:text-green-400 mt-2">{message}</p>:<p className="text-sm text-red-600 dark:text-red-400 mt-2">{message}</p>}
                                    
                                    <div className="pt-3">
                                        <Button
                                            type="submit"
                                            block
                                            className="bg-gradient-to-r from-[#F75384] text-white py-3 to-[#fa9a92] text-lg font-semibold rounded-xl"
                                            disabled={isLoading}
                                        >
                                            {isLoading ? "Submitting..." : "Submit"}
                                        </Button>
                                    </div>
                                </form>
            </div>
        </div>
       </div>
    );
}

export default CreateAccountPage;
