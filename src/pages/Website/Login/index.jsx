import React ,{useContext, useState,useRef} from "react";
import Layout from "@/layout/website";
import { AuthContext } from '../../../context/AuthContext';
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import {useNavigate,useSearchParams,Link} from "react-router-dom";

import { Label, Input, Button } from "@/components";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFacebookF, faGoogle } from "@fortawesome/free-brands-svg-icons";

import { loginUser } from "@/services/api";

function LoginPage() {
     const { setAuthData } = useContext(AuthContext);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [email, setEmail] = useState("");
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
            const response = await loginUser({ email, password});
            const { token,role} = response.data;
            setAuthData(token,role);// Update global auth state
            setMessage("Login successful!");
            
            if (role === 'superadmin') {
        // Redirect to the superadmin page. Using window.location.href ensures a full page load.
        navigate('/ab-master-control/dashboard', { replace: true });
            }
            else {
        // For regular users, use the existing redirect logic.
        const redirectPath = searchParams.get('redirect');
        navigate(redirectPath || '/app/templates/chatbot-s2', { replace: true });
    }
     // Replace history to prevent resubmission on back
        } catch (error) {
            setMessage(error.response?.data?.detail || "Login failed. Please check your credentials.");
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
        <Layout title="Login">
            <Section className="py-10 my-auto">
                <Container>
                    <div className="flex justify-center -mx-3">
                        <div className="w-full xs:w-4/5 sm:w-3/5 md:w-1/2 lg:w-2/5 xl:w-1/3 px-3">
                            <div className="bg-white dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 w-full p-6 pt-5">
                                <div className="mb-2">
                                    <h3 className="text-xl font-bold text-slate-700 dark:text-white mb-1">
                                        Login
                                    </h3>
                                    <p className="text-sm text-slate-500 dark:text-slate-400">
                                        With valid credentials
                                    </p>
                                </div>
                                <form onSubmit={handleSubmit}>
                                    <div className="py-2">
                                        <Label htmlFor="email-address" className="mb-2">
                                            Email Address
                                        </Label>
                                        <Input
                                            type="email"
                                            placeholder="example@email.com"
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
                    <Label htmlFor="password" className="mb-2 justify-between w-full flex items-center">
                      <span>Password</span>
                      <Link to="/forgot-password" className="text-xs text-sky-500 hover:text-blue-700">
                        Forgot Password
                      </Link>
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
                      className=" pt-6 absolute inset-y-0 end-0 flex  items-center pe-3 text-slate-400 dark:text-slate-500 cursor-pointer hover:text-slate-600 dark:hover:text-slate-400 focus:outline-none"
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
                                            className="bg-sky-500 text-white hover:bg-blue-800"
                                            disabled={isLoading}
                                        >
                                            {isLoading ? "Logging in..." : "Account Login"}
                                        </Button>
                                    </div>
                                </form>
                                {/* <div className="mt-5 mb-4">
                                    <h6 className="text-slate-400 text-[11px] uppercase text-center font-bold tracking-wider">
                                        Login With
                                    </h6>
                                </div> */}
                                {/* <div className="flex flex-wrap -mx-3">
                                    <div className="w-1/2 px-3">
                                        <Button
                                            block
                                            className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-200 hover:bg-blue-100 hover:dark:bg-blue-950 hover:text-blue-600 hover:dark:text-blue-600 border border-slate-200 dark:border-slate-800 hover:dark:border-blue-950"
                                        >
                                            <FontAwesomeIcon icon={faGoogle} />
                                            <span>Google</span>
                                        </Button>
                                    </div>
                                    <div className="w-1/2 px-3">
                                        <Button
                                            block
                                            className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-200 hover:bg-blue-100 hover:dark:bg-blue-950 hover:text-blue-600 hover:dark:text-blue-600 border border-slate-200 dark:border-slate-800 hover:dark:border-blue-950"
                                        >
                                            <FontAwesomeIcon
                                                icon={faFacebookF}
                                            />
                                            <span>Facebook</span>
                                        </Button>
                                    </div>
                                </div> */}
                            </div>
                        </div>
                    </div>
                </Container>
            </Section>
        </Layout>
    );
}

export default LoginPage;
