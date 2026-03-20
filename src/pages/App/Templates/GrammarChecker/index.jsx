import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import React, { useState } from 'react';
import { FileText, Upload, Clipboard, Trash2, Copy, MoreVertical, ChevronDown, ChevronUp } from 'lucide-react';
import { Input } from "../../../../components";
import { DocumentEditorContainerComponent, Toolbar } from '@syncfusion/ej2-react-documenteditor';
DocumentEditorContainerComponent.Inject(Toolbar);
import "@/utilities/syncfusion-theme";
function GrammarChecker(){


    return(
      <Layout title="Translator">
                         <Section className="py-10">
                             <Container>
                              <DocumentEditorContainerComponent id="container" height={'590px'} serviceUrl="https://document.syncfusion.com/web-services/docx-editor/api/documenteditor/" enableToolbar={true}/>
    

                             </Container>
                             </Section>
                             </Layout>
    )
}

export default GrammarChecker;



