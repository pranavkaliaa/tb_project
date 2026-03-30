import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { CirclePlus,Upload,StickyNote,Ellipsis } from 'lucide-react';
import { Label, Input } from "@/components";
import { Link, useNavigate } from "react-router";
import { importDocx } from "../../../../services/docxImport";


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

  
const handleUpload = async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const html  = await importDocx(file);
  console.log(html );

  navigate(`/app/templates/grammar-checker/doc`, {
    state: { html  },
  });
};

 
    return(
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
                      <Input id="search" placeholder="🔍 Search docs" className="min-w-sm"/>
                    </Label>
                                </div>      

<h6 className="text-xl font-bold text-gray-200">Recent Docs</h6>

<div className="flex flex-wrap gap-7 mt-4">
{data.map((d,index)=>
  <div className="min-w-sm p-4 bg-[#321236] dark:bg-slate-950 rounded-md border border-[#F75384]  " key={index}>
    <div className="space-y-8">
    <div className="space-y-3">
<div className="flex justify-between items-center">
    <StickyNote width={30} height={30} color="#F75384"/>
    <span><Ellipsis color="white"/></span>
    </div>
    <div>
    <p className="text-lg font-semibold text-white">{d.name}</p>
    </div>
    </div>
    <p className="text-md font-medium text-gray-300">Edited {d.created}</p>
    </div>
  </div>
)}
</div>
                                </div>  
                                        </Container>
                                        </Section>
                                        </Layout>
    )
}


export default Dashboard;