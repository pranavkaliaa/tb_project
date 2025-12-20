import { Label, Input, Button } from "@/components";
import { useState } from "react";
import { Resetpassword } from "../../../services/api";

function ResetPassword() {
  const [newPassword,setNewPassword] = useState("");
  const [confirmPassword,setConfirmPassword] = useState("");
  const [checkPassword,setCheckPassword] = useState(false);
  const [checkConfirmPass,setCheckConfirmPass] = useState(false);
  const[message,setMessage] = useState("");
const handleSubmit = async (e) =>{
  e.preventDefault();
if(newPassword === ""){
setCheckPassword(true);
return;
}

if(newPassword !== confirmPassword){
  setCheckConfirmPass(true);
  return;
}

try{
  const queryParams = new URLSearchParams(window.location.search);
  const resetToken = queryParams.get('token');
  const resetPassword = await Resetpassword({new_password:confirmPassword,token:resetToken});
  setMessage(resetPassword.data.message);
  if (resetPassword.data.message === "Your password has been reset successfully."){
    setTimeout(() => {
      window.location.href = '/'; // Redirect to login page
    }, 2000); // 2 seconds delay
  }
  

}catch(err){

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
                    <h1 className="text-3xl font-bold text-white">Create your new Password</h1>
                     
                    <form onSubmit={handleSubmit}>
    
                        <div className="py-3 space-y-2">
                                            <Label htmlFor="newPassword" className="mb-2 text-white">
                  <span className="text-base font-medium">New Password</span>
                </Label>
                <Input
                  id="newPassword"
                  type="password"
                  className="w-full"
                  onChange={(e)=>setNewPassword(e.target.value)}
                />
                 {checkPassword && <p style={{color:"red"}}>Field can't empty</p>}
                                        </div>
    
                                        <div className="py-3 space-y-2">
                                             <Label htmlFor="conNewPassword" className="mb-2 text-white">
                 <span className="text-base font-medium">Confirm New Password</span>
                </Label>
                <Input
                  id="conNewPassword"
                  type="password"
                  className="w-full"
                  onChange={(e)=>setConfirmPassword(e.target.value)}
                />
                 {checkConfirmPass && <p style={{color:"red"}}>Password does not match</p>}
                 {message && <p style={{color:"green"}}>{message}</p>}
                                        </div>
                                        
    
                                        
                                        <div className="pt-3">
                                            <Button
                                                type="submit"
                                                block
                                                className="bg-gradient-to-r from-[#F75384] text-white py-3 to-[#fa9a92] text-lg font-semibold rounded-xl"
                                            >
                                               Reset Password
                                            </Button>
                                        </div>
                                    </form>
                </div>
            </div>
           </div>
  );
}

export default ResetPassword;