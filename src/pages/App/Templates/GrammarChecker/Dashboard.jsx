import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { CirclePlus,Upload,StickyNote,Ellipsis } from 'lucide-react';
import { Label, Input } from "@/components";
import { Link, useNavigate } from "react-router";
import { importDocx } from "../../../../services/docxImport";
import { gcupload,docListing, delDoc} from "../../../../services/api";
import { v4 as uuidv4 } from 'uuid';
import { useEffect, useState } from "react";
import { Dialog,DialogActions,DialogContent,DialogContentText,DialogTitle} from "@mui/material";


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
  const [open, setOpen] = useState(false);
const [delId,setDelId] = useState("");
 const id = uuidv4();
  const handleClickOpen = (id) => {
    setOpen(true);
    setDelId(id);
  };

  const handleClose = () => {
    setOpen(false);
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
     setOpen(false);
  }
    catch(err){
      console.log(err);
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
                                           <Link
  to="/app/templates/grammar-checker/doc"
 className="px-4 py-2 bg-green-800 flex gap-2 text-white rounded-md"> <CirclePlus /> New doc</Link>
                                           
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
    <button onClick={()=>handleClickOpen(doc?.id)}>Delete</button>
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
                                      
                                         <Dialog
        open={open}
        onClose={handleClose}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
        role="alertdialog"
      >
        <DialogTitle id="alert-dialog-title">
          {"Use Google's location service?"}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            Let Google help apps determine location. This means sending anonymous
            location data to Google, even when no apps are running.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <button onClick={handleClose}>
            Disagree
          </button>
          <button onClick={handledel}>Agree</button>
        </DialogActions>
      </Dialog></>
    )
}


export default Dashboard;