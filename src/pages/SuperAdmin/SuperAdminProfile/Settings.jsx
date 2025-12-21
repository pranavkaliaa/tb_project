import React, { useState ,useEffect,useContext} from "react";

import {
    Input,
    Label,
    Select,
    Button,
} from "@/components";
import Alert from '@mui/material/Alert';
import Snackbar from "@mui/material/Snackbar";
import { country } from "@/store";
import {  updateUserProfile,changePassword} from "../../../services/api";
import { AuthContext } from "../../../context/AuthContext";




function Settings() {
   
     const {user,setUser} = useContext(AuthContext);
     const [Newerror,setNewError] = useState(null);
     const [errorMessage, setErrorMessage] = useState(null);
 const [updatedAlert,setUpdatedAlert] = useState(false);
    const [currentPassword,setCurrentPassword] = useState(null);
            const [newPassword,setNewPassword] = useState(null);
            const [confirmPassword,setConfirmPassword] = useState(null);
            const [checkPassword,setCheckPassword] = useState(false);
            const [newOldPasswordCheck,setNewOldPasswordCheck] = useState(false);
            const [updatedPasswordAlert,setUpdatedPasswordAlert] = useState(false);


            const [fullName,setFullName] = useState(user?.fullName);
  const [email,setEmail] = useState(user?.email);
   const [phoneNo,setPhoneNo] = useState();

 const [selectedCountry, setSelectedCountry] = useState();

  useEffect(()=>{
                    const countryMatched = country.find(
    (c)=> c.name === user?.country);
    setSelectedCountry(countryMatched ?? country[0])
                  },[]);
            
const handleSubmit = async(e) => {
    e.preventDefault();
   
     const dataToUpdate = {
      fullName: fullName,
      email: email,
      phoneNo: phoneNo,
      country: selectedCountry.name,
    };

       
    try {
      const res = await updateUserProfile(dataToUpdate);
      // Optionally, update your global user state with `updatedUser`

       const updatedUser = {
      ...user,
      ...res.data, // only overrides changed fields
    };

    setUser(updatedUser);
    localStorage.setItem("auth_user", JSON.stringify(updatedUser));
      setUpdatedAlert(true);
    
    } catch (error) {
      setErrorMessage(error.message);
    }

    
  }


const handlePassword = async(e)=>{
        e.preventDefault();
    if(newPassword !== confirmPassword){
        setCheckPassword(true);
        return;
    }

    if(currentPassword === newPassword){
        setNewOldPasswordCheck(true);
        return;
    }


        const passwordData = {
            old_password : currentPassword,
            new_password : confirmPassword,
        }
            try {
      const updatedPassword = await changePassword(passwordData);
      setUpdatedPasswordAlert(true);
        // setCurrentPassword('');
      setNewPassword('');
        setConfirmPassword('');
    } catch (error) {
      setErrorMessage(error.response?.data?.detail);
    } 
        
    }

    return (
        <>
            <div className="px-6 pt-4 pb-5">
                <form onSubmit={handleSubmit}>
                <div className="flex flex-wrap items-center -mx-3">
                    <div className="w-full sm:w-1/2 px-3">
                        <div className="py-2">
                            <Label htmlFor="fullName" className="mb-2">
                                <span className="text-white">Full Name</span>
                            </Label>
                            <Input 
                            placeholder={user?.fullName}
                             id="fullName" 
                             onChange={(e)=>setFullName(e.target.value)}/>
                        </div>
                    </div>
                    

                    <div className="w-full sm:w-1/2 px-3">
                        <div className="py-2">
                            <Label
                                htmlFor="useremail"
                                className="mb-2 w-full items-center justify-between"
                            >
                               <span className="text-white">Email</span>
                                
                               
                            </Label>
                            <Input
                                id="useremail"
                               value={email}
                               placeholder={user?.email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="w-full sm:w-1/2 px-3">
                        <div className="py-2">
                            <Label htmlFor="userphone" className="mb-2">
                                <span className="text-white">Phone No</span>
                            </Label>
                            <Input
                                 placeholder={user?.phoneNo || "N.A."}
                                 value={phoneNo}
                                onChange={(e) => setPhoneNo(e.target.value)}
                                id="userphone"
                            />
                        </div>
                    </div>
                    <div className="w-full sm:w-1/2 px-3">
                        <div className="py-2">
                            <Label htmlFor="usercountry" className="mb-2">
                                 <span className="text-white">Country</span>
                            </Label>
                            <Select
                                 selected={selectedCountry}
                                options={country}
                                onChange={(value) => {
                                    setSelectedCountry(value);
                                }}
                                id="usercountry"
                            />
                        </div>
                    </div>
                    
                        {updatedAlert && <Alert severity="success" className="w-full !important" onClose={() => setUpdatedAlert(false)}>
  Profile Updated Successfully !.
</Alert>}
                    
                    <div className="w-full px-3 py-2">
                        <Button className=" bg-gradient-to-r from-[#F75384]  to-[#fa9a92] text-white">
                            Update Profile
                        </Button>
                    </div>
                </div>
                </form>
            </div>
              <form onSubmit={handlePassword}>
            <div className="px-6 pt-4 pb-5 border-t border-slate-200 dark:border-slate-800">
                <div className="mt-2 mb-2">
                    <h2 className="text-xl font-bold text-white dark:text-white mb-2">
                        Reset Password
                    </h2>
                    <p className="text-sm text-white">
                        Password must be at least 8 character and contain
                        symbols.
                    </p>
                </div>
                <div className="flex flex-wrap items-center -mx-3">
                    <div className="w-full  lg:w-1/3 px-3">
                        <div className="py-2">
                            <Label htmlFor="currentPassword" className="mb-2">
                                <span className="text-white">Current Password</span>
                            </Label>
                            <Input
                                defaultValue=""
                                id="currentPassword"
                                type="password"
                                 value={currentPassword}
                                onChange={(e)=>setCurrentPassword(e.target.value)}
                                required
                            />
                        </div>
                    </div>
                    <div className="w-full sm:w-1/2 lg:w-1/3 px-3">
                        <div className="py-2">
                            <Label htmlFor="newPassword" className="mb-2">
                                 <span className="text-white">New Password</span>
                            </Label>
                            <Input
                                defaultValue=""
                                id="newPassword"
                                type="password"
                                  value={newPassword}
                               onChange={(e)=>setNewPassword(e.target.value)}
                               minLength={8}
                                required
                            />
                        </div>
                    </div>
                    <div className="w-full sm:w-1/2 lg:w-1/3 px-3">
                        <div className="py-2">
                            <Label htmlFor="confirmPassword" className="mb-2">
                                <span className="text-white">Confirm Password</span>
                            </Label>
                            <Input
                                defaultValue=""
                                id="confirmPassword"
                                type="password"
                                   value={confirmPassword}
                              onChange={(e)=>setConfirmPassword(e.target.value)}
                              required
                            />
                        </div>
                    </div>
                    <div className="w-full px-3 pb-2 pt-4">
                        <Button className="bg-gradient-to-r from-[#F75384]  to-[#fa9a92] text-white ">
                            Update Password
                        </Button>
                    </div>
                </div>
            </div>
            </form>
             {checkPassword && (<Snackbar
    open={true}
    autoHideDuration={3000} // auto-close after 3 seconds
    onClose={() => setCheckPassword(false)}
    anchorOrigin={{ vertical: "middle", horizontal: "center" }}
  >
    <Alert
      onClose={() => setCheckPassword(false)}
      severity="error"
      sx={{ width: "100%" }}
    >
      Password is not same!
    </Alert>
  </Snackbar>)}
{updatedPasswordAlert && (
  <Snackbar
    open={true}
    autoHideDuration={3000}
    onClose={() => setUpdatedPasswordAlert(false)}
    anchorOrigin={{ vertical: "middle", horizontal: "center" }}
  >
    <Alert
      onClose={() => setUpdatedPasswordAlert(false)}
      severity="success"
      sx={{ width: "100%" }}
    >
      Password Updated Successfully!
    </Alert>
  </Snackbar>
)}

{newOldPasswordCheck && (
  <Snackbar
    open={true}
    autoHideDuration={3000}
    onClose={() => setNewOldPasswordCheck(false)}
    anchorOrigin={{ vertical: "middle", horizontal: "center" }}
  >
    <Alert
      onClose={() => setNewOldPasswordCheck(false)}
      severity="warning"
      sx={{ width: "100%" }}
    >
      Please Enter New Password.
    </Alert>
  </Snackbar>
)}
{errorMessage && (
  <Snackbar
    open={true}
    autoHideDuration={3000}
    onClose={() => setErrorMessage("")}
    anchorOrigin={{ vertical: "middle", horizontal: "center" }}
  >
    <Alert
      onClose={() => setErrorMessage("")}
      severity="error"
      sx={{ width: "100%" }}
    >
      {errorMessage}
    </Alert>
  </Snackbar>
)}
            
        </>
    );
}

export default Settings;
