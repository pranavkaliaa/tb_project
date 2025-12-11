import React, { useState ,useRef,useEffect,useCallback} from "react";
import Layout from "@/layout/superdashboard";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
// // import { Button } from "@/components";
import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import {
    Cog6ToothIcon,
    CreditCardIcon,
    PencilIcon,
    UserCircleIcon,
    BellAlertIcon
} from "@heroicons/react/24/outline";

import Settings from "./Settings";

import Overview from "./Overview";
// import Notification from "./Notification";
// import { getProfile, uploadProfilePicture } from "@/services/api";
// import Skeleton from "@mui/material/Skeleton";
// import Alert from '@mui/material/Alert';
// import Snackbar from "@mui/material/Snackbar";
// import Cropper from "react-easy-crop";
// import getCroppedImg from "../../../utilities/cropImage";

function ProfilePage() {
//       const [users, setUsers] = useState({}); // Initialize with an empty object
//     const [profilePicFile, setProfilePicFile] = useState(null);
//     const [profilePicPreview, setProfilePicPreview] = useState(null);
//     const fileInputRef = useRef(null);
//     const [errorMessage, setErrorMessage] = useState("");
//     const [newError, setNewError] = useState("");

//     const [updatedAlert, setUpdatedAlert] = useState(false);    
//     const [loading, setLoading] = useState(true);

//     const [profileUpdateAlert,setProfileUpdateAlert] = useState(null);

//   // for crop image
// const [cropOpen, setCropOpen] = useState(false);
// const [crop, setCrop] = useState({ x: 0, y: 0 });
// const [zoom, setZoom] = useState(1);
// const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

//   useEffect(() => {
//      const timer = setTimeout(() => {
//       setLoading(false);
//     }, 3000);

//     return () => clearTimeout(timer);
//   }, []);

//   useEffect(() => {
//         const getUsers = async () => {
//             try {
//                 const usersData = await getProfile();
//                 setUsers(usersData.data);
//                 // Set the initial profile picture from the server
//                 setProfilePicPreview(usersData.data.profile_picture_url);

//             } catch (err) {
//                 setNewError(err.message);
//             }
//         };
//         getUsers();
//     }, []);

//  const handlePencilClick = () => {
//     fileInputRef.current.click();
//   };

//  const handleFileChange = async(event) => {
  
//     const file = event.target.files[0];
//     if (file)  {
//             setProfilePicFile(file);
//             // Create a temporary local URL for immediate preview
//             setProfilePicPreview(URL.createObjectURL(file));
//               setCropOpen(true);
//         }
//   };
  
//   const handleCropSave = async () => {
//   try {
//     const croppedImageBlob = await getCroppedImg(profilePicPreview, croppedAreaPixels);
//     const croppedFile = new File([croppedImageBlob], profilePicFile.name, { type: "image/jpeg" });

//     // Set preview
//     setProfilePicPreview(URL.createObjectURL(croppedFile));
//     setCropOpen(false);

//     // Upload cropped file
//     const response = await uploadProfilePicture(croppedFile);
//     setUsers(prev => ({ ...prev, profile_picture_url: response.data.url }));
//     setUpdatedAlert(true);
//     setProfileUpdateAlert(response.data.message);

//   } catch (e) {
//     console.error("Crop failed:", e);
//   }
// };
    const [selectedIndex, setSelectedIndex] = useState(0);
    return (
        <Layout title="Profile">
            <Section className="py-10 px-3">
                <Container>
                    <div className="flex">
                        <div className="hidden md:block md:w-48 lg:w-72 shrink-0">
                            <div className="relative inline-flex shrink-0  w-full rounded-lg overflow-hidden outline-2 outline-offset-2 outline-slate-300 dark:outline-slate-700">
                                <img src="/images/avatar/a.jpg" alt="" />
                                <button className="inline-flex items-center justify-center rounded-full h-8 w-8 lg:h-11 lg:w-11 text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 absolute end-0 me-3 mt-3">
                                    <PencilIcon className="h-4" />
                                </button>
                            </div>
                        </div>
                        <div className="grow-1 w-full md:ms-6 lg:ms-8 ">
                            <h2 className="text-xl font-bold text-white dark:text-white mb-4 mt-2">
                                My Profile
                            </h2>
                            <div className="bg-[#321236] dark:bg-slate-950 rounded-lg border border-[#F75384] dark:border-slate-800 w-full">
                                <TabGroup
                                    selectedIndex={selectedIndex}
                                    onChange={setSelectedIndex}
                                >
                                    <TabList className="flex px-3 ">
                                        <Tab className="flex items-center mx-3 py-3 text-sm text-white dark:text-slate-200 font-medium ui-selected:text-[#F75384] ui-selected:dark:text-blue-600 -mb-[1px] border-b-2 border-b-transparent ui-selected:border-[#F75384] focus-visible:outline-hidden">
                                            <UserCircleIcon className="h-5 px-2 xs:px-0" />
                                            <span className="hidden xs:block ms-2">
                                                Overview
                                            </span>
                                        </Tab>
                                        {/* <Tab className="flex items-center mx-3 py-3 text-sm text-slate-600 dark:text-slate-200 font-medium ui-selected:text-blue-600 ui-selected:dark:text-blue-600 -mb-[1px] border-b-2 border-b-transparent ui-selected:border-blue-600 focus-visible:outline-hidden">
                                            <CreditCardIcon className="h-5 px-2 xs:px-0" />
                                            <span className="hidden xs:block ms-2">
                                                Billings
                                            </span>
                                        </Tab> */}
                                        <Tab className="flex items-center mx-3 py-3 text-sm text-white dark:text-slate-200 font-medium ui-selected:text-[#F75384] ui-selected:dark:text-blue-600 -mb-[1px] border-b-2 border-b-transparent ui-selected:border-[#F75384] focus-visible:outline-hidden">
                                            <Cog6ToothIcon className="h-5 px-2 xs:px-0" />
                                            <span className="hidden xs:block ms-2">
                                                Settings
                                            </span>
                                        </Tab>
                                    </TabList>
                                    <TabPanels>
                                        <TabPanel>
                                            <Overview setSelectedIndex={ setSelectedIndex } />
                                        </TabPanel>
                                        
                                        <TabPanel>
                                            <Settings />
                                        </TabPanel>
                                    </TabPanels>
                                </TabGroup>
                            </div>
                        </div>
                    </div>
                </Container>
            </Section>
        </Layout>
    );
}

export default ProfilePage;
