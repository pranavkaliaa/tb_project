import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import React, { useState } from 'react';
import { FileText, Upload, Clipboard, Trash2, Copy, MoreVertical, ChevronDown, ChevronUp } from 'lucide-react';
import { Input } from "../../../../components";
import GrammarCheckerSideBar from "./GrammarCheckerSideBar";

import { useLocation } from "react-router";
import Editor from "../../../../components/TipTap/Editor";



function GrammarChecker(){
const location = useLocation();
const html = location.state?.html  || ""


console.log(html);

    return(
      <Layout title="Translator">
      <Section className="relative pt-2 overflow-x-hidden">
       <div className="flex w-full overflow-hidden items-start"> 
         <div className="flex-1  h-[calc(100vh-120px)] overflow-auto">
        <Editor html={html}/>
            </div>
   
      <GrammarCheckerSideBar/>
        
                    
</div>
    
                   </Section>            
                             </Layout>
    )
}

export default GrammarChecker;



