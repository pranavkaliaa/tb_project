

import { Label, Input, Button } from "@/components";


import { forgetPassword } from "../../../services/api";
import { useState } from "react";

function LoginPageAlt() {
   const [email,setEmail] = useState("");
  const [checkEmail,setCheckEmail] = useState(false);
  const [message,setMessage] = useState("");

  const [loading,setLoading] = useState(false);

const handleSubmit = async (e) =>{
  e.preventDefault();
if(email === ""){
setCheckEmail(true);
return;
}
setLoading(true);

try{
  
const resetPassword = await forgetPassword({email});
console.log(resetPassword);
setMessage(resetPassword.data.message);
setLoading(false);

}catch(err){
console.log(err);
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
                    <h2 className="text-3xl font-bold text-white">Forgot Password</h2>
                    
                    <form onSubmit={handleSubmit}>
    
                        <div className="py-3 space-y-2">
                                            <Label htmlFor="email" className="mb-2 text-white ">
                                                <span className="text-base font-medium">Please enter your Email</span>
                                            </Label>
                                            <Input
                                                type="email"
                                                placeholder="example@gmail.com"
                                                id="email"
                                                onChange={(e)=>setEmail(e.target.value)}
                                            />
                                        </div>
                                          {checkEmail && <p style={{color:"red",marginBottom:'4px'}}>Please provide valid email</p>}
    
                                        
                                           {message && <p style={{color:"green",marginBottom:'2px'}}>{message}</p>}
                       
                        
                      
                                        
                                        <div className="pt-3">
                                            <Button
                                                type="submit"
                                                block
                                                 
        disabled={loading}
                                                className="bg-gradient-to-r from-[#F75384] text-white py-3 to-[#fa9a92] text-lg font-semibold rounded-xl"
                                                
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
                                        </div>
                                    </form>
                                     <p className=" px-2 mt-3 text-slate-500 dark:text-slate-400">
              {/* Don't have an account?{" "} */}
              <a href="/" className="text-[#F75384] underline decoration-solid">
                Back to Login
              </a>
            </p>
                </div>
            </div>
           </div>
  );
}

export default LoginPageAlt;
