import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import React, { useState } from 'react';
import { FileText, Upload, Clipboard, Trash2, Copy, MoreVertical, ChevronDown, ChevronUp } from 'lucide-react';
import { Input } from "../../../../components";
import GrammarCheckerSideBar from "./GrammarCheckerSideBar";
import { TiptapEditor } from "../../../../components/TipTap/TiptapEditor";
import { useLocation } from "react-router";

function GrammarChecker(){
const location = useLocation();
const html = location.state?.html || ""

    return(
      <Layout title="Translator">
      <Section className="relative pt-2 overflow-hidden">
       <div className="flex  "> 
       
       <div className="flex-1 bg-white ">
       <TiptapEditor content={html}/>
        </div>   
       <GrammarCheckerSideBar/>             
</div>
    
                   </Section>            
                             </Layout>
    )
}

export default GrammarChecker;



