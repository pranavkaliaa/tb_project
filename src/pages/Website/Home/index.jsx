import React, {useRef, useEffect} from "react";
import Layout from "@/layout/website";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { Link } from "react-router";


import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider';
import { register } from 'swiper/element/bundle';

function IntroPage() {
    
    return (
        <Layout title="Intro">
            <Section className="py-6 bg-gradient-to-br from-white dark:from-slate-950 to-blue-100 dark:to-blue-950 overflow-hidden">
                <Container>
                    <div className="max-w-xl mx-auto">
                        <img src="/Home-page.jpg"></img>
                        </div>
                            </Container>  
                            </Section>         
            
        </Layout>
    );
}

export default IntroPage;
