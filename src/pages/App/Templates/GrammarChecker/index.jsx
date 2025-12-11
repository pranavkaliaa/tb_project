import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import React, { useState } from 'react';
import { FileText, Upload, Clipboard, Trash2, Copy, MoreVertical, ChevronDown, ChevronUp } from 'lucide-react';
import { Input } from "../../../../components";


function GrammarChecker(){
  const [wordCount, setWordCount] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);


    return(
      <Layout title="Translator">
                         <Section className="py-10">
                             <Container>
                                   <div className="container w-full rounded-xl overflow-auto flex relative  bg-white min-h-[calc(100vh-theme(space.52))] max-h-[calc(100vh-theme(space.52))] max-xl:max-h-[calc(100vh-theme(space.40)-theme(space.2))] max-xl:min-h-[calc(100vh-theme(space.40)-theme(space.2))]">
<img src="/comingsoon.png" className="w-full h-full absolute "/>

      {/* Left Sidebar 
      <div className="w-12 bg-gray-50 border-r border-gray-200 flex flex-col items-center py-4 gap-4">
        <button className="p-2 hover:bg-gray-200 rounded">
          <FileText className="w-5 h-5 text-gray-700" />
        </button>
        <button className="p-2 hover:bg-gray-200 rounded">
          <div className="w-5 h-5 text-gray-700 text-xl">+</div>
        </button>
      </div>

      {/* Main Editor Area 
      <div className="flex-1 flex flex-col">
        {/* Top Bar 
        <div className="border-b border-gray-200 px-6 py-3 flex items-center gap-4">
          <span className="text-gray-400">Untitled Document</span>
          
          <select className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 outline-none hover:bg-gray-50 w-35">
            <option>English (UK)</option>
            <option>English (US)</option>
            <option>Spanish</option>
          </select>

          <button className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 flex items-center gap-2 hover:bg-gray-50">
            <div className="w-5 h-5 rounded-full border-2 border-gray-400 flex items-center justify-center">
              <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
            </div>
            Enter writing task
            <ChevronDown className="w-4 h-4" />
          </button>

          <button 
            className="hover:bg-gray-100 rounded-lg border p-2 ml-5"
            onClick={() => setIsDrawerOpen(!isDrawerOpen)}
          >
            <div className="flex flex-end">
              {isDrawerOpen ? (
                <>
                  <ChevronDown className="w-5 h-5 text-gray-600 -mr-3 rotate-90" />
                  <ChevronDown className="w-5 h-5 text-gray-600 rotate-90" />
                 
                </>
              ) : (
                <>
                  <ChevronDown className="w-5 h-5 -mr-3 text-gray-600 -rotate-90" />
                  <ChevronDown className="w-5 h-5 text-gray-600 -rotate-90" />
                   Open Assistant
                </>
              )}
            </div>
          </button>
        </div>

        {/* Content Area 
        <div className="flex-1 flex">
          {/* Editor 
          <div className="flex-1 p-8">
            <div className="max-w-3xl mx-auto">
              <p className="text-gray-400 text-lg mb-6">Add text or upload doc</p>
              
              <div className="flex gap-4">
                <button className="px-6 py-3 border-2 border-green-600 text-green-600 rounded-full flex items-center gap-2 hover:bg-green-50 font-medium">
                  <Clipboard className="w-5 h-5" />
                  Paste text
                </button>
                
                <button className="px-6 py-3 border-2 border-green-600 text-green-600 rounded-full flex items-center gap-2 hover:bg-green-50 font-medium">
                  <Upload className="w-5 h-5" />
                  Upload document
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Toolbar 
        <div className="border-t border-gray-200 px-6 py-1 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button className="p-2 hover:bg-gray-100 rounded flex items-center gap-1">
              <span className="font-bold text-gray-700">TT</span>
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-gray-600" onClick={() => setIsExpanded(!isExpanded)} />
              ) : (
                <ChevronUp className="w-4 h-4 text-gray-600" onClick={() => setIsExpanded(!isExpanded)} />
              )}
            </button>
          </div>

          <div className="flex items-center gap-4">
            <button className="px-3 py-1 text-gray-500 flex items-center gap-2 hover:bg-gray-100 rounded">
              {wordCount} words
              <ChevronDown className="w-4 h-4" />
            </button>
            
            <button className="p-2 hover:bg-gray-100 rounded">
              <Trash2 className="w-5 h-5 text-gray-600" />
            </button>
            
            <button className="p-2 hover:bg-gray-100 rounded">
              <Copy className="w-5 h-5 text-gray-600" />
            </button>
            
            <button className="p-2 hover:bg-gray-100 rounded">
              <MoreVertical className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Right Sidebar 
      {isDrawerOpen && 
      <div className="w-96 bg-white border-l border-gray-200 flex flex-col">
        {/* Header
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gray-900 rounded-full flex items-center justify-center text-white font-semibold">
              0
            </div>
            <span className="font-medium text-gray-700">All</span>
          </div>
          <ChevronDown className="w-5 h-5 text-gray-600" />
        </div>

        {/* Empty State 
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <div className="mb-6">
            <svg className="w-24 h-24 text-gray-300 mx-auto" viewBox="0 0 100 100" fill="none">
              <ellipse cx="30" cy="35" rx="12" ry="15" stroke="currentColor" strokeWidth="2.5" fill="none"/>
              <ellipse cx="70" cy="35" rx="12" ry="15" stroke="currentColor" strokeWidth="2.5" fill="none"/>
              <path d="M18 35 Q18 55 30 55" stroke="currentColor" strokeWidth="2.5" fill="none"/>
              <path d="M82 35 Q82 55 70 55" stroke="currentColor" strokeWidth="2.5" fill="none"/>
              <circle cx="30" cy="30" r="6" stroke="currentColor" strokeWidth="2.5" fill="none"/>
              <circle cx="70" cy="30" r="6" stroke="currentColor" strokeWidth="2.5" fill="none"/>
            </svg>
          </div>
          
          <h3 className="text-xl font-medium text-gray-700 mb-2">
            Nothing to check yet!
          </h3>
          
          <p className="text-gray-500">
            Get started by adding text to the editor
          </p>
        </div>

        {/* Footer 
        {/* <div className="px-6 py-4 border-t border-gray-200 text-gray-500 text-sm">
          Waiting for words...
          <
        </div> 
        <Input  className="mb-4 mx-2" placeholder="Ask Ai"/>
      </div>
}
*/}
    
</div>
                             </Container>
                             </Section>
                             </Layout>
    )
}

export default GrammarChecker;



