import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import WorkspacePreferences from "./WorkspacePreferences.jsx";
import App from "./App.jsx";
import { AuthProvider } from "./AuthContext.jsx";
import { UnsavedChangesProvider } from "./UnsavedChangesContext.jsx";
import "./styles.css";
import "./dailyOperations.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <WorkspacePreferences>
          <UnsavedChangesProvider>
            <App />
          </UnsavedChangesProvider>
        </WorkspacePreferences>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
