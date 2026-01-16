import React, { useEffect, useState } from "react";
import { useParams } from "react-router";
import Layout from "@/layout/superdashboard";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
// import {
//     Breadcrumbs,
//     Button,
//     Label,
//     Input,
//     Select,
//     Card,
// } from "@/components";
// import { users, country, language } from "@/store";
import { Card, Label ,Input,Select,Button} from "../../../../components";


import language from "@/store/language";
import country from "@/store/country";
import {getAllUsersForAdmin,updateUserByAdmin,resetUserPasswordByAdmin} from "@/services/api.js"


import { ArrowLeftIcon } from "@heroicons/react/24/outline";

const userStatus = [
    { name: "active" },
    { name: "banned" },
];









function UserEdit() {
  const { userId } = useParams();
const [users,setUsers] =  useState([]);
const [loading,setLoading] = useState(true);
    const singleUser = users.filter((user) => user.id === userId);
    console.log(singleUser);



 const [selectedStatus, setSelectedStatus] = useState(
        singleUser[0]?.status === "banned" ? userStatus[1] : userStatus[0]
    );
const [fullName,setFullName] = useState(singleUser[0]?.name);
const [email,setEmail] = useState(singleUser[0]?.email);
const [phoneNo,setPhoneNo] = useState(singleUser[0]?.phoneNo);

const [password,setPassword] = useState("");
const [confirmPassword,setConfirmPassword] = useState("");  

useEffect(() => {
        const fetchAllUsers = async () => {
            try {
               
                const response = await getAllUsersForAdmin();
              setUsers(response.data);
              
            } catch (error) {
                console.error("Failed to fetch all users:", error);
            }
            finally{
                setLoading(false);
            }
        };
        fetchAllUsers();
    }, []);

  const handleProfileChange = async (e) => {
    e.preventDefault(); 
    try{
const res = await updateUserByAdmin(userId, { name: fullName, email: email, phoneNo: phoneNo , status: selectedStatus.name });
console.log("User updated successfully:", res.data);
    }catch(err){
        console.error("Error updating user:", err);
    }
 
}

const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
        alert("Passwords do not match!");
        return;
    }
    try {
        const res = await resetUserPasswordByAdmin(userId,password);
        console.log("Password reset successfully:",  res.data);
    }   catch (err) {
        console.error("Error resetting password:", err);
    }
}

    // const statusIndex = userStatus.findIndex((object) => {
    //     return object.name.toLowerCase() === user.status.toLowerCase();
    // });

    // const countryIndex = country.findIndex((object) => {
    //     return object.code.toLowerCase() === user.country.toLowerCase();
    // });
    // const languageIndex = language.findIndex((object) => {
    //     return object.code.toLowerCase() === user.language.toLowerCase();
    // });

    // const planIndex = userPlan.findIndex((object) => {
    //     return object.name.toLowerCase() === user.plan.toLowerCase();
    // });

    // const roleIndex = userPlan.findIndex((object) => {
    //     return object.name.toLowerCase() === user.plan.toLowerCase();
    // });

   
    //     language[languageIndex]
    // );
    // const [selectedCountry, setSelectedCountry] = useState(
    //     country[countryIndex]
    // );
    // const [selectedPlan, setSelectedPlan] = useState(userPlan[0]);

    // const [selectedRole,setSelectedRole] = useState(role[0]);

    return (
        <Layout title={`Update - ${loading ? "": `${singleUser[0].name}`}`}>
            <Section className="px-3 py-6">
                <Container>
                  
                    <div className="mb-7 flex justify-between items-center -mx-3">
                        
                        <div className="px-3">
                            <h2 className="text-xl font-bold text-gray-200 dark:text-white mb-2">
                                Edit User Info
                            </h2>
                            {/* <Breadcrumbs
                                items={[
                                    {
                                        text: "User List",
                                        link: "/ab-master-control/users",
                                    },
                                    { text: loading ? "": `${singleUser[0].name}` },
                                ]}
                            /> */}
                        </div>
                        <div className="px-3">
                            <Button
                                as="Link"
                                to="/ab-master-control/users"
                                className="bg-gradient-to-r from-[#F75384] text-white  to-[#fa9a92]"
                            >
                                <ArrowLeftIcon className="h-5 -mx-2 sm:mx-0 sm:h-4" />
                                <span className="hidden sm:block">Back</span>
                            </Button>
                        </div>
                    </div>
                       
                       {loading ? <p>Loading ....</p> :
                    <Card>
                        <>
                        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                            <h2 className="text-xl font-bold text-gray-100 dark:text-white">
                                <span className="text-base text-gray-200 font-normal">
                                    Edit -{" "}
                                </span>{" "}
                                {singleUser[0].name}
                            </h2>
                        </div>
                        <div className="px-6 pt-5 pb-6 border-b border-slate-200 dark:border-slate-800">
                            <form onSubmit={handleProfileChange}>
                            <div className="flex flex-wrap items-center -mx-3 -my-2">
                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="userid"
                                            className="mb-2"
                                        >
                                            User ID
                                        </Label>
                                        <Input
                                            disabled
                                            defaultValue={singleUser[0].id}
                                            
                                            id="userid"
                                        />
                                    </div>
                                </div>
                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="username"
                                            className="mb-2"
                                        >
                                            Full Name
                                        </Label>
                                        <Input
                                            defaultValue={singleUser[0].name}
                                            onChange={(e) => setFullName(e.target.value)}
                                            id="username"
                                        />
                                    </div>
                                </div>
                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="useremail"
                                            className="mb-2"
                                        >
                                            Email
                                        </Label>
                                        <Input
                                            defaultValue={singleUser[0].email}
                                            id="useremail"
                                            onChange={(e) => setEmail(e.target.value)}
                                        />
                                    </div>
                                </div>
                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="userphone"
                                            className="mb-2"
                                        >
                                            Phone
                                        </Label>
                                        <Input
                                            defaultValue={ singleUser[0]?.phoneNo || "N.A." }
                                            id="userphone"
                                            onChange={(e) => setPhoneNo(e.target.value)}
                                        />
                                    </div>
                                </div>
                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    {/* <div className="py-2">
                                        <Label
                                            htmlFor="usercountry"
                                            className="mb-2"
                                        >
                                            Counrty
                                        </Label>
                                        <Select
                                            options={country}
                                            selected={selectedCountry}
                                            onChange={(value) => {
                                                setSelectedCountry(value);
                                            }}
                                            id="usercountry"
                                        />
                                    </div> */}
                                </div>

                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    {/* <div className="py-2">
                                        <Label
                                            htmlFor="userlanguage"
                                            className="mb-2"
                                        >
                                            Language
                                        </Label>
                                        <Select
                                            options={language}
                                            selected={selectedLanguage}
                                            onChange={(value) => {
                                                setSelectedLanguage(value);
                                            }}
                                            id="userlanguage"
                                        />
                                    </div> */}
                                </div>
                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="userstatus"
                                            className="mb-2"
                                        >
                                            User Status
                                        </Label>
                                        <Select
                                            options={userStatus}
                                            selected={selectedStatus}
                                            onChange={(value) => {
                                                setSelectedStatus(value);
                                            }}
                                            id="userstatus"
                                        />
                                    </div>
                                </div>
                                <div className="w-full px-3 pb-2 pt-4">
                                    <Button type="submit" onClick={handleProfileChange} className="bg-gradient-to-r from-[#F75384] text-white  to-[#fa9a92]">
                                        Update Profile
                                    </Button>
                                </div>
                                {/* <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="userplan"
                                            className="mb-2"
                                        >
                                            Plan
                                        </Label>
                                        <Select
                                            options={userPlan}
                                            selected={selectedPlan}
                                            onChange={(value) => {
                                                setSelectedPlan(value);
                                            }}
                                            id="userplan"
                                        />
                                    </div>
                                </div> */}

                                {/* <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="rolePlan"
                                            className="mb-2"
                                        >
                                            Role
                                        </Label>
                                        <Select
                                            options={role}
                                            selected={selectedRole}
                                            onChange={(value) => {
                                                setSelectedRole(value);
                                            }}
                                            id="rolePlan"
                                        />
                                    </div>
                                </div> */}
                               
                            </div>
                             </form>
                        </div>
                        <div className="px-6 pt-4 pb-5">
                            <form onSubmit={handlePasswordChange}>
                            <div className="w-full xl:w-2/3 mb-2">
                                <h2 className="text-xl font-bold text-gray-200 dark:text-white mb-2">
                                    Reset Password
                                </h2>
                                <p className="text-sm text-gray-300 dark:text-slate-400">
                                    Password must be at least 8 character and
                                    contain symbols.
                                </p>
                                <p className="text-xs font-bold text-gray-400 dark:text-slate-400">
                                    Leave it empty if you don't want to change
                                    the user's password!
                                </p>
                            </div>
                           
                            <div className="flex flex-wrap items-center -mx-3">
                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="newPassword"
                                            className="mb-2"
                                        >
                                            New Password
                                        </Label>
                                        <Input
                                            defaultValue=""
                                            id="newPassword"
                                            
                                            onChange={(e) => setPassword(e.target.value)}
                                        />
                                    </div>
                                </div>
                                <div className="w-full lg:w-1/2 xl:w-2/5 px-3">
                                    <div className="py-2">
                                        <Label
                                            htmlFor="confirmPassword"
                                            className="mb-2"
                                        >
                                            Confirm Password
                                        </Label>
                                        <Input
                                            defaultValue=""
                                            id="confirmPassword"
                                            
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                        />
                                    </div>
                                </div>
                                 <div className="w-full px-3 pb-2 pt-4">
                            <Button type="submit" onClick={handlePasswordChange} className="bg-gradient-to-r from-[#F75384] text-white  to-[#fa9a92]">
                                        Update Password</Button> 
                                        </div>    
                            </div>
                            </form>
                        </div>
                        </>
                    </Card>
}
                </Container>
            </Section>
        </Layout>
    );
}

export default UserEdit;
