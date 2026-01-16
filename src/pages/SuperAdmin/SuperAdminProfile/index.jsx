import React, { useState ,useRef,useEffect,useContext} from "react";
import Layout from "@/layout/superdashboard";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import {
    Cog6ToothIcon,
    
    PencilIcon,
   
} from "@heroicons/react/24/outline";

import Settings from "./Settings";

import Skeleton from "@mui/material/Skeleton";
import Alert from '@mui/material/Alert';
import Snackbar from "@mui/material/Snackbar";
import Cropper from "react-easy-crop";
import getCroppedImg from "../../../utilities/cropImage";
import { Button } from "../../../components";
import { AuthContext } from "../../../context/AuthContext";
import { uploadProfilePicture } from "@/services/api";

function ProfilePage() {
    const [selectedIndex, setSelectedIndex] = useState(0);
const {user} = useContext(AuthContext);
    const [users, setUsers] = useState({}); // Initialize with an empty object
    const [profilePicFile, setProfilePicFile] = useState(null);
    const [profilePicPreview, setProfilePicPreview] = useState(user?.profile_picture_url);
    const fileInputRef = useRef(null);
    const [errorMessage, setErrorMessage] = useState("");
    const [newError, setNewError] = useState("");

    const [updatedAlert, setUpdatedAlert] = useState(false);    
    const [loading, setLoading] = useState(true);

    const [profileUpdateAlert,setProfileUpdateAlert] = useState(null);

  // for crop image
const [cropOpen, setCropOpen] = useState(false);
const [crop, setCrop] = useState({ x: 0, y: 0 });
const [zoom, setZoom] = useState(1);
const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

  // useEffect(() => {
  //    const timer = setTimeout(() => {
  //     setLoading(false);
  //   }, 3000);

  //   return () => clearTimeout(timer);
  // }, []);

  // useEffect(() => {
  //       const getUsers = async () => {
  //           try {
  //               const usersData = await getProfile();
  //               setUsers(usersData.data);
  //               // Set the initial profile picture from the server
  //               setProfilePicPreview(usersData.data.profile_picture_url);

  //           } catch (err) {
  //               setNewError(err.message);
  //           }
  //       };
  //       getUsers();
  //   }, []);

 const handlePencilClick = () => {
    fileInputRef.current.click();
  };

 const handleFileChange = async(event) => {
  
    const file = event.target.files[0];
    if (file)  {
            setProfilePicFile(file);
            // Create a temporary local URL for immediate preview
            setProfilePicPreview(URL.createObjectURL(file));
              setCropOpen(true);
        }
  };
  
  const handleCropSave = async () => {
  try {
    const croppedImageBlob = await getCroppedImg(profilePicPreview, croppedAreaPixels);
    const croppedFile = new File([croppedImageBlob], profilePicFile.name, { type: "image/jpeg" });

    // Set preview
    setProfilePicPreview(URL.createObjectURL(croppedFile));
    setCropOpen(false);

    // Upload cropped file
    const response = await uploadProfilePicture(croppedFile);
    setUsers(prev => ({ ...prev, profile_picture_url: response.data.url }));
    setUpdatedAlert(true);
    setProfileUpdateAlert(response.data.message);

  } catch (e) {
    console.error("Crop failed:", e);
  }
};

    return (
        <Layout title="Profile">
            <Section className="py-10 px-3">
                <Container>
                    <div className=" flex flex-col gap-4 md:flex-row">
                        <div className="self-center md:self-start w-[250px] h-[250px]  md:w-72 shrink-0">
                            <div className="relative inline-flex shrink-0  w-full rounded-lg overflow-hidden outline-2 outline-offset-2 outline-slate-300 dark:outline-slate-700">
                              
                              {loading && (
        <Skeleton
          variant="rectangular"
          width="100%"
          height="100%"
          animation="wave"
        />
      )}

      {profilePicPreview && (
        <img
          src={profilePicPreview}
          alt="Profile"
          onLoad={() => setLoading(false)}
          style={{ display: loading ? "none" : "block" }}
        />
      )}

      <button
        onClick={handlePencilClick}
        className="inline-flex items-center justify-center rounded-full h-8 w-8 lg:h-11 lg:w-11 text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 absolute end-0 me-3 mt-3"
      >
        <PencilIcon className="h-4" />
      </button>
    </div>
                            {/* Add the hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }} // Make it invisible
        accept="image/png, image/jpeg, image/gif" // Optional: specify accepted file types
      />
                
      {profileUpdateAlert && (
        <Snackbar
          open={updatedAlert}
          autoHideDuration={3000}
          onClose={() =>  setUpdatedAlert(false)}
          anchorOrigin={{ vertical: "middle", horizontal: "center" }}
        >
          <Alert
            onClose={() =>  setUpdatedAlert(false)}
            severity="success"
            sx={{ width: "100%" }}
          >
           {profileUpdateAlert}
          </Alert>
        </Snackbar>
      )}
      {cropOpen && (
  <div className="fixed inset-0 backdrop-blur-sm flex items-center justify-center z-50">
    <div className="bg-white p-4 rounded-lg">
      <div className="relative w-[300px] h-[300px]">
        <Cropper
          image={profilePicPreview}
          crop={crop}
          zoom={zoom}
          aspect={1} // square
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(croppedArea, croppedAreaPixels) => {
            setCroppedAreaPixels(croppedAreaPixels);
          }}
        />
      </div>
      <div className="flex justify-center mt-4">
        <Button
          className="px-3 py-1 bg-blue-600 text-white rounded"
          onClick={handleCropSave}>Save</Button>
           
      </div>
    </div>
  </div>
)}
                              
                                
                            </div>
                       
                        <div className="grow-1 md:flex-1 w-full md:ms-6 lg:ms-8 ">
                            <h2 className="text-xl font-bold text-white dark:text-white mb-4 ">
                                My Profile
                            </h2>
                            <div className="bg-[#321236] dark:bg-slate-950 rounded-lg border border-[#F75384] dark:border-slate-800 w-full">
                                <TabGroup
                                    selectedIndex={selectedIndex}
                                    onChange={setSelectedIndex}
                                >
                                    <TabList className="flex px-3 ">
                                        {/* <Tab className="flex items-center mx-3 py-3 text-sm text-white dark:text-slate-200 font-medium ui-selected:text-[#F75384] ui-selected:dark:text-blue-600 -mb-[1px] border-b-2 border-b-transparent ui-selected:border-[#F75384] focus-visible:outline-hidden">
                                            <UserCircleIcon className="h-5 px-2 xs:px-0" />
                                            <span className="hidden xs:block ms-2">
                                                Overview
                                            </span>
                                        </Tab> */}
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
                                            <Settings setSelectedIndex={ setSelectedIndex }/>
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
