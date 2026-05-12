import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { CirclePlus,Upload,StickyNote,Ellipsis,Trash2 } from 'lucide-react';
import { Label, Input } from "@/components";
import { Link, useNavigate } from "react-router";
import { importDocx } from "../../../../services/docxImport";
import { gcupload,docListing, delDoc} from "../../../../services/api";
import { v4 as uuidv4 } from 'uuid';
import { useEffect, useState } from "react";
import { Dialog,DialogActions,DialogContent,DialogContentText,DialogTitle, Snackbar, Alert} from "@mui/material";


const data = [{
  name:"Untitled 1",
  created:"49 minutes ago"
},
{
  name:"Untitled 1",
  created:"49 minutes ago"
}]


function Dashboard(){
  const navigate = useNavigate();
  const [docs,setDocs] = useState([]);
  const [search,setSearch] = useState("");
  const [openDelMOdal, setOpenDelModal] = useState(false);
  const [openSuccessAlert, setOpenSuccessAlert] = useState(false);
const [delId,setDelId] = useState("");
const [openNewDoc, setOpenNewDoc] = useState(false);
const [newDocName, setNewDocName] = useState("");
 const id = uuidv4();
  const handleClickOpen = (id) => {
    setOpenDelModal(true);
    setDelId(id);
  };

  const handleClose = () => {
    setOpenDelModal(false);
    setDelId("");
  };
 

  useEffect(()=>{
const getdoc = async()=>{
  try{
    const res = await docListing();
    console.log(res.data);
    setDocs(res?.data);
  }
  catch(err){
    console.log(err);
  }
};getdoc()
  },[])

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const html  = await importDocx(file);
    // console.log(html );
    console.log(id, file.name , html);
  
    const payload = {
    id,
    title: file.name,
    content: html
  }


try{
  const res = await gcupload(payload);
  console.log(res.data);
    navigate(`/app/templates/grammar-checker/doc/${res?.data?.id}`);
}catch(err){
  console.log(err, "error in api");
}


};

const handleOpenDoc = (doc)=>{
  const html = doc?.content;
 navigate(`/app/templates/grammar-checker/doc/${doc?.id}`
  );
}

const filteredDocs = docs.filter((doc)=>
 doc.title.toLowerCase().includes(search.toLowerCase())
);

const handledel = async()=>{
  console.log(delId);
  try{
    await delDoc(delId);
    setDelId("");
    setDocs((prevDocs)=> prevDocs.filter((doc)=> doc.id !== delId));
    setOpenSuccessAlert(true);
  }
    catch(err){
      console.log(err);
    }finally{
      setDelId("");
      setOpenDelModal(false);
    }
  }

  const handleDocClose = ()=>{
    setOpenNewDoc(false);
    setNewDocName("");
  }

  const handleCreateDoc = async()=>{
    if(!newDocName) return;
      
    const payload = {
    id,
    title: newDocName,
  }
    
      try{
  const res = await gcupload(payload);
  console.log(res.data);
    navigate(`/app/templates/grammar-checker/doc/${res?.data?.id}`);
}catch(err){
  console.log(err, "error in api");
}
  }
 
    return(
        <>
           <Layout title="Translator">
                                 <Section className="relative px-3 py-6 overflow-hidden">
                                     <Container>
                                      <div className="w-full h-full">
                                      <div className="flex flex-row justify-between my-6">
                                        <div className="flex flex-row gap-8">
                                            <h1 className="font-semibold text-white text-3xl">Docs</h1>
                                           <button onClick={()=>setOpenNewDoc(true)}
 className="px-4 py-2 bg-green-800 flex gap-2 text-white rounded-md"> <CirclePlus /> New doc</button>
                                           
                                        <label
                      htmlFor="file-upload"
                      className="inline-flex items-center rounded-md gap-1 border px-4 py-2 bg-white font-semibold  focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-500 hover:text-indigo-300"
                    >
                      <span className="flex gap-1 "><Upload />Upload a file</span> 
                      <input id="file-upload" name="file-upload" type="file" accept=".docx" className="sr-only"   onChange={handleUpload}/>
                    </label>
                    </div>
                    <Label htmlFor="search">
                      <Input id="search" placeholder="🔍 Search docs" value={search} onChange={(e)=>setSearch(e.target.value)} className="min-w-sm"/>
                    </Label>
                                </div>      

<h6 className="text-xl font-bold text-gray-200">Recent Docs</h6>

<div className="flex flex-wrap gap-7 mt-4">
{filteredDocs.map((doc)=>
  <div className="min-w-sm p-4 bg-[#321236] dark:bg-slate-950 rounded-md border border-[#F75384] hover:shadow-xl transition-all duration-300 hover:-translate-y-2" key={doc.created_at}>
    <div className="space-y-8">
    <div className="space-y-3">
<div className="flex justify-between items-center">
    <StickyNote width={30} height={30} color="#F75384"/>
    <button className="p-2 bg-red-200 rounded-md text-red-500" onClick={()=>handleClickOpen(doc?.id)}><Trash2 /></button>
    </div>
    <div>
    <button className="text-lg font-semibold text-white" onClick={()=>handleOpenDoc(doc)}>{doc.title.split(".")[0]}</button>
    </div>
    </div>
    <p className="text-md font-medium text-gray-300">Edited  {doc?.created_at?.split("T")[0]}</p>
    </div>
  </div>
)}
</div>
                                </div>  
                                        </Container>
                                        </Section>
                                        </Layout>

                                 <Dialog open={openDelMOdal} onClose={handleClose}>
        <DialogTitle className="text-lg font-semibold text-gray-900">
            Are you sure to delete this doc ?
            </DialogTitle>
        <DialogContent>
          <DialogContentText className="text-sm text-gray-600">
            Your current document will be permanently lost and cannot be
                recovered.
          </DialogContentText>
          
        </DialogContent>
        <DialogActions>
          <button className="px-4 py-2 bg-gray-200 rounded-md text-gray-700" onClick={handleClose}>Cancel</button>
          <button className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 transition" onClick={handledel}>Delete</button>
        </DialogActions>
      </Dialog>

        <Dialog open={openNewDoc} onClose={handleDocClose}>
        <DialogTitle className="text-lg font-semibold text-gray-900">
            </DialogTitle>
        <DialogContent>
          <DialogContentText className="text-sm text-gray-600 w-md">
            <Label htmlFor="docName" className="block text-sm font-medium text-gray-700">
              Document Name
            </Label>
            <input
              id="docName"
              placeholder="Enter document name"
              value={newDocName}
              onChange={(e) => setNewDocName(e.target.value)}
              className="mt-1 block w-full rounded-md  border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
            />
          </DialogContentText>
          
        </DialogContent>
        <DialogActions>
          <button className="px-4 py-2 bg-gray-200 rounded-md text-gray-700" onClick={handleDocClose}>Cancel</button>
          <button className="px-4 py-2 rounded-md bg-green-600 text-white hover:bg-green-700 transition" onClick={handleCreateDoc}>Create</button>
        </DialogActions>
      </Dialog>
      
<Snackbar open={openSuccessAlert} autoHideDuration={6000} onClose={() => setOpenSuccessAlert(false)}  anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
  <Alert
    onClose={() => setOpenSuccessAlert(false)}
    severity="success"
    variant="filled"
    sx={{ width: '100%' }}
  >
   Document deleted successfully
  </Alert>
</Snackbar>

      </>
    )
}


export default Dashboard;