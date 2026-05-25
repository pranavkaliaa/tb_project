import React, {useEffect,useContext} from "react";
import { BrowserRouter, Routes, Route,Navigate } from "react-router";
import { AuthContext } from "../context/AuthContext";
import ThemeProvider from "@/layout/provider";
import WebsiteIntro from "@/pages/Website/Home";
import NotFoundPage from "@/pages/Website/NotFound";
// import LoginPage from "@/pages/Website/Login";
import CreateAccountPage from "@/pages/Website/CreateAccount";
import TwoStepPage from "@/pages/Website/TwoStep";

import ImageGenLandingPage from "@/pages/Website/Landing/ImageGenerator";
import CodeGenPage from "@/pages/Website/Landing/CodeGenerator";
import TextGenPage from "@/pages/Website/Landing/TextGenerator";
import PricingPage from "@/pages/Website/Pricing";
import AboutPage from "@/pages/Website/About";
import ContactPage from "@/pages/Website/Contact";
import TermsPage from "@/pages/Website/Terms";
import LoginPageAlt from "@/pages/Website/ForgotPassword";
import ResetPassword from "@/pages/Website/ResetPassword";
import Documentation from "../pages/Website/Documentation";

//app
import AppDashboard from "@/pages/App/Dashboard";

import ProfilePage from "@/pages/App/Profile";

import ChatBotS2 from "@/pages/App/Templates/ChatbotS2";

import Translator from "@/pages/App/Templates/Translator";
import GrammarChecker from "../pages/App/Templates/GrammarChecker";
import GrammarCheckerDashboard from "../pages/App/Templates/GrammarChecker/Dashboard";
import QuizMe from "../pages/App/Templates/QuizMe";
import QuizDashboard from "../pages/App/Dashboard/QuizDashboard";
import QuizGenerator from "../pages/App/Templates/QuizGenerator";
import QuizPage from "../pages/App/Templates/QuizGenerator/QuizPage";
import QuizForm from "../pages/App/Templates/QuizGenerator/QuizForm";
import QuizAnalytics from "../pages/App/Templates/QuizGenerator/QuizAnalytics";
import QuizReport from "../pages/App/Templates/QuizGenerator/QuizReport";
import PreviewQuiz from "../pages/App/Templates/QuizGenerator/PreviewQuiz";
import EditQuiz from "../pages/App/Templates/QuizGenerator/EditQuiz";

// SuperAdmin
import SuperAdminDashboard from "@/pages/SuperAdmin/Dashboard";
import UserList from "@/pages/SuperAdmin/Users";
import SuperAdminProfilePage from "@/pages/SuperAdmin/SuperAdminProfile";
import UserEdit from "@/pages/SuperAdmin/Users/Edit";



import { useLocation } from "react-router";
import SingleBlog from "../pages/App/Templates/QuizMe/SingleBlog";
import GrammarCheckerSideBar from "../pages/App/Templates/GrammarChecker/GrammarCheckerSideBar";


const ScrollToTop = (props) => {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);

  return <>{props.children}</>
};

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated,loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) {
    return <div>Loading...</div>; // or spinner
  }

  if (!isAuthenticated) {
    // const redirectPath = `${location.pathname}${location.search || ""}`;
    return <Navigate to={`/*`} replace />;
  }
 

  return children;
};

function Router() {
    return (
        <BrowserRouter
            future={{
                v7_relativeSplatPath: true,
                v7_startTransition: true,
            }}
        >
            <ScrollToTop>
                <Routes>
                    <Route element={<ThemeProvider />}>
                            <Route index element={<WebsiteIntro />} />
                            <Route path="landing-text-image" element={<ImageGenLandingPage />} />
                            <Route path="landing-text-code" element={<CodeGenPage />} />
                            <Route path="landing-prompt-text" element={<TextGenPage />} />
                            <Route path="pricing" element={<PricingPage />} />
                            <Route path="about" element={<AboutPage />} />
                            <Route path="contact" element={<ContactPage />} />
                            <Route path="terms" element={<TermsPage />} />
                            {/* <Route path="login" element={<LoginPage />} /> */}
                            <Route path="two-step" element={<TwoStepPage />} />
                            <Route path="create-account" element={<CreateAccountPage />} />
                            <Route path="forgot-password" element={<LoginPageAlt/>}/>
                             <Route path="reset-password" element={<ResetPassword />} />
                             <Route path="doc" element={<Documentation/>}/>
                            <Route path="*" element={<NotFoundPage />} />

                     
                        
                        <Route path="app">
                            <Route index element={<ProtectedRoute><AppDashboard /></ProtectedRoute>} />
                            {/* <Route path="documents">
                                <Route index element={<DocumentsPage />} />
                                <Route
                                    path="edit/:documentId"
                                    element={<DocumentsEdit />}
                                />
                            </Route> */}
                            <Route path="profile" element={<ProfilePage />} />
                            <Route path="quiz-dashboard" element={<QuizDashboard/>} />
                            {/* <Route path="packages" element={<PackagesPage />} />
                            <Route path="faq" element={<FaqPage />} /> */}
                            <Route path="templates">
                                <Route path="chatbot-s2" element={<ProtectedRoute><ChatBotS2 /></ProtectedRoute>} ></Route>
                                <Route path="translator" element={<ProtectedRoute><Translator/></ProtectedRoute>}></Route>
                                <Route path="grammar-checker">
                                    
                                 <Route path="dashboard" element={<ProtectedRoute><GrammarCheckerDashboard/></ProtectedRoute>}></Route>
                                 <Route path="doc/:id" element={<ProtectedRoute><GrammarChecker/></ProtectedRoute>}></Route>
                                 
                                </Route>
                               
                                <Route path="quiz-generator" element={<ProtectedRoute><QuizGenerator/></ProtectedRoute>}></Route>
                                  <Route path="quiz-generator/:quizId" element={<ProtectedRoute><QuizGenerator /></ProtectedRoute>}></Route>
                                 <Route path="quiz/:id" element={<QuizPage />} />
                                 <Route path="quiz/:id/edit" element={<EditQuiz/>}/>
                                <Route path="quiz-form" element={<ProtectedRoute><QuizForm/></ProtectedRoute>}></Route>
                                <Route path="/app/templates/quiz/:id/analytics" element={<ProtectedRoute><QuizAnalytics /></ProtectedRoute>} />
                                <Route path="/app/templates/quiz/report/:attemptId" element={<ProtectedRoute><QuizReport /></ProtectedRoute>} />
                                 <Route path="preview-quiz/:id" element={<ProtectedRoute><PreviewQuiz /></ProtectedRoute>} />
                                 <Route path="quiz-me" element={<ProtectedRoute><QuizMe/></ProtectedRoute>}/>
                                 <Route path="quiz-me/:id" element={<ProtectedRoute><SingleBlog/></ProtectedRoute>} />
                            </Route>
                        </Route>
                        
                          <Route path="ab-master-control">
                            <Route path="dashboard" element={<ProtectedRoute><SuperAdminDashboard/></ProtectedRoute>} />
                            <Route path="users">
                                <Route index element={<ProtectedRoute><UserList/></ProtectedRoute>} />
                                  <Route path="edit/:userId" element={<ProtectedRoute><UserEdit /></ProtectedRoute>} />
                            </Route>
                            
                       
                          <Route path="profile" element={<ProtectedRoute><SuperAdminProfilePage/></ProtectedRoute>} />
                     
                        
                    </Route>

                    </Route>
                </Routes>
            </ScrollToTop>
        </BrowserRouter>
    );
}

export default Router;
