import React,{useState} from "react";
import Layout from "@/layout/website";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { registerUser } from "../../../services/api";
import {useNavigate} from "react-router-dom";
import { Label, Input, Button } from "@/components";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFacebookF, faGoogle } from "@fortawesome/free-brands-svg-icons";

function CreateAccountPage() {
const [fullName,setFullName] = useState("");
const [email,setEmail] = useState("");
const [password,setPassword] = useState("");
const [conPassword,setConPasssword] = useState("");
const [message,setMessage] = useState();
    
    const handleSubmit = async(e)=>{
        e.preventDefault();
    if(password !== conPassword){
        alert("password does not match");
        return;
    }
       try{
        const response = await registerUser({fullName,email,password});
        setMessage(response.data.message);
        if(response.data.message){
            setTimeout(()=>navigate("/login"),1500)
        }
       }catch(err){
        alert("unable to create account");
       }
    }

    return (
        <Layout title="Create Account">
            <Section className="py-10 my-auto">
                <Container>
                    <div className="flex justify-center -mx-3">
                        <div className="w-full xs:w-4/5 sm:w-3/5 md:w-1/2 lg:w-2/5 xl:w-1/3 px-3">
                            <div className="bg-white dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 w-full p-6 pt-5">
                                <div className="mb-2">
                                    <h3 className="text-xl font-bold text-slate-700 dark:text-white mb-1">
                                        Create Account
                                    </h3>
                                    <p className="text-sm text-slate-500 dark:text-slate-400">
                                        With valid information
                                    </p>
                                </div>
                                <form onSubmit={handleSubmit}>
                                <div className="py-2">
                                    <Label
                                        htmlFor="full-name"
                                        className="mb-2"
                                    >
                                        Full Name
                                    </Label>
                                    <Input
                                        placeholder="Jhon Doe"
                                        id="full-name"
                                        value={fullName}
                                        onChange = {(e)=>setFullName(e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="py-2">
                                    <Label
                                        htmlFor="emial-address"
                                        className="mb-2"
                                    >
                                        Email Address
                                    </Label>
                                    <Input
                                        placeholder="example@email.com"
                                        id="emial-address"
                                        value={email}
                                        onChange = {(e)=>setEmail(e.target.value)}
                                    />
                                </div>
                                <div className="py-2">
                                    <Label
                                        htmlFor="password"
                                        className="mb-2 justify-between w-full items-center"
                                    >
                                        Password
                                    </Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        value={password}
                                        onChange = {(e)=>setPassword(e.target.value)}
                                    />
                                </div>
                                <div className="py-2">
                                    <Label
                                        htmlFor="repeat-password"
                                        className="mb-2 justify-between w-full items-center"
                                    >
                                        Confirm Password
                                    </Label>
                                    <Input
                                        id="repeat-password"
                                        type="password"
                                        value={conPassword}
                                        onChange = {(e)=>setConPasssword(e.target.value)}
                                    />
                                </div>
                                <div className="pt-3">
                                    <Button
                                    type="submit"
                                        block
                                        className="bg-blue-600 text-white hover:bg-blue-800"
                                    >
                                        Create Account
                                    </Button>
                                    
                                </div>
                                </form>
                                {/* <div className="mt-5 mb-4">
                                    <h6 className="text-slate-400 text-[11px] uppercase text-center font-bold tracking-wider">
                                        Sign Up With
                                    </h6>
                                </div>
                                <div className="flex flex-wrap -mx-3">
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

export default CreateAccountPage;
