import React from "react";
import Router from "./router";
import { AuthProvider } from "./context/AuthContext";
import './index.css';

function App() {
    return<AuthProvider>
        <Router />
        </AuthProvider>;
}

export default App;
