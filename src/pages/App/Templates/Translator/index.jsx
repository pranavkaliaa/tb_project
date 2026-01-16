import { Tab, TabGroup, TabList, TabPanel, TabPanels } from '@headlessui/react'
import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import BookTranslator from './BookTranslator';
import RealTimeTrans from './RealTimeTrans';

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

function Translator(){
    return(
         <Layout title="Translator">
                                 <Section className=" py-4">
                                     <Container>
                                        
        

      <div className="max-w-full">
       

        <TabGroup defaultIndex={0}>
             <div className='w-full p-2 rounded-lg bg-[#321236] mb-4 '>
          <TabList className="flex space-x-1 rounded-xl bg-[#6A4262] p-1">
        <Tab   className={({ selected }) =>
                classNames(
                  'w-full rounded-lg py-2.5 md:text-lg md:font-medium leading-5',
                
                  selected
                    ? 'bg-gradient-to-r from-[#F75384] text-white py-3 to-[#fa9a92] text-blue-700 shadow'
                    : 'text-blue-50 hover:bg-white/[0.12] hover:text-white'
                )
              }>Real Time Translation</Tab>
        <Tab className={({ selected }) =>
                classNames(
                  'w-full rounded-lg py-2.5 md:text-lg md:font-medium leading-5',
                  
                  selected
                    ? 'bg-gradient-to-r from-[#F75384] text-white py-3 to-[#fa9a92] text-blue-700 shadow'
                    : 'text-blue-50 hover:bg-white/[0.12] hover:text-white'
                )
              }>Omni Translator</Tab>
      </TabList>
      </div>
         <div className="container px-6 min-w-full overflow-auto flex-1  rounded-lg bg-[#321236] min-h-[calc(95vh-theme(space.52))] max-h-[calc(95vh-theme(space.52))] max-xl:max-h-[calc(100vh-theme(space.40)-theme(space.2))] max-xl:min-h-[calc(100vh-theme(space.40)-theme(space.2))]">
      <TabPanels>
        <TabPanel><RealTimeTrans/></TabPanel>
        <TabPanel><BookTranslator/></TabPanel>
      </TabPanels>
      </div>
      </TabGroup>
      </div>
      
      
      </Container>
      </Section>
      </Layout>
    )
}

export default Translator;