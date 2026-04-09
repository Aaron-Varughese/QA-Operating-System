/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { ErrorBoundary } from './ErrorBoundary';
import { loginWithGoogle, logout } from './firebase';
import { Bug } from 'lucide-react';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { BugTracker } from './pages/BugTracker';
import { VerbalIntake } from './pages/VerbalIntake';
import { Traceability } from './pages/Traceability';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isAuthReady } = useAuth();
  
  if (!isAuthReady) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }
  
  if (!user) {
    return <Navigate to="/login" />;
  }
  
  return <>{children}</>;
};

const Login = () => {
  const { user, isAuthReady } = useAuth();
  
  if (!isAuthReady) return null;
  if (user) return <Navigate to="/" />;
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 font-sans">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-8 text-center">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 bg-indigo-500 rounded-2xl flex items-center justify-center shadow-md">
            <Bug className="w-10 h-10 text-white" />
          </div>
        </div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight leading-none mb-2">QA OS</h1>
        <p className="text-xs text-slate-400 uppercase tracking-widest font-medium mb-8">Command Center</p>
        <button 
          onClick={loginWithGoogle}
          className="w-full bg-slate-900 text-white font-medium py-3 px-4 rounded-xl hover:bg-slate-800 transition-colors shadow-sm"
        >
          Sign in with Google
        </button>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }>
              <Route index element={<Dashboard />} />
              <Route path="bugs" element={<BugTracker />} />
              <Route path="verbal" element={<VerbalIntake />} />
              <Route path="traceability" element={<Traceability />} />
            </Route>
          </Routes>
        </Router>
      </AuthProvider>
    </ErrorBoundary>
  );
}
