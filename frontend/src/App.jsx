import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import AppHeader from './components/layout/AppHeader';
import AnalyzerLayout from './components/layout/AnalyzerLayout';
import CodeEditor from './components/editor/CodeEditor';
import EditorToolbar from './components/editor/EditorToolbar';
import AnalysisResults from './components/analysis/AnalysisResults';
import HistoryDrawer from './components/history/HistoryDrawer';
import HistoryPage from './components/history/HistoryPage';
import UserDashboard from './components/dashboard/UserDashboard';
import SettingsPage from './components/settings/SettingsPage';
import LoginPage from './components/auth/LoginPage';
import RegisterPage from './components/auth/RegisterPage';
import ForgotPasswordPage from './components/auth/ForgotPasswordPage';
import ResetPasswordPage from './components/auth/ResetPasswordPage';
import ProtectedRoute, { SESSION_TAB_ACTIVE_KEY } from './components/auth/ProtectedRoute';
import PublicRoute from './components/auth/PublicRoute';
import ReplaceCodeConfirmModal from './components/common/ReplaceCodeConfirmModal';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { ShieldCheck } from 'lucide-react';
import useAnalyzer from './hooks/useAnalyzer';

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const formatFileSize = (bytes) => {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

function AnalyzerWorkspace() {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const location = useLocation();
  const { toast } = useToast();

  const fileInputRef = useRef(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const {
    code,
    setCode,
    filename,
    setFilename,
    result,
    status,
    errorMessage,
    backendReady,
    targetLine,
    runAnalysis,
    clearCode,
    loadExample,
    navigateToLine,
    loadHistoryItem,
    isStale,
  } = useAnalyzer();

  const isCodeEmpty = !code || code.trim().length === 0;

  // Load record when navigated from /history page
  useEffect(() => {
    if (location.state?.loadRecord && typeof loadHistoryItem === 'function') {
      loadHistoryItem(location.state.loadRecord);
      window.history.replaceState({}, document.title);
    }
  }, [location.state, loadHistoryItem]);

  // Read file as UTF-8 text and load into Monaco
  const readFileContent = (file) => {
    if (!file) return;

    setIsReadingFile(true);
    const reader = new FileReader();

    reader.onload = (e) => {
      setIsReadingFile(false);
      const text = e.target?.result;

      if (typeof text !== 'string') {
        toast.error('Failed to read file contents as text.');
        return;
      }

      if (text.trim() === '') {
        toast.error('The selected Python file is empty. Please select a file with Python code.');
        return;
      }

      setCode(text);
      setFilename(file.name);
      toast.success(`Uploaded "${file.name}" successfully.`);
    };

    reader.onerror = () => {
      setIsReadingFile(false);
      toast.error('Failed to read file. Please ensure the file is encoded in valid UTF-8 text.');
    };

    reader.readAsText(file, 'UTF-8');
  };

  // Validate selected/dropped file
  const validateAndProcessFile = (file) => {
    if (!file) return;

    const name = file.name || '';
    if (!name.toLowerCase().endsWith('.py')) {
      toast.error('Unsupported file format. Please select a Python file with a .py extension.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeStr = formatFileSize(file.size);
      toast.error(`File size (${sizeStr}) exceeds maximum 2 MB limit. Please select a smaller Python file.`);
      return;
    }

    if (file.size === 0) {
      toast.error('The selected file is empty. Please select a file that contains Python code.');
      return;
    }

    // Ask confirmation if editor already contains code
    if (code && code.trim().length > 0) {
      setPendingFile(file);
      setShowConfirmModal(true);
    } else {
      readFileContent(file);
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
    // Reset file input so selecting the same file again triggers onChange
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const lines = code ? code.split('\n').length : 0;
  const chars = code ? code.length : 0;

  return (
    <div className="min-h-screen flex flex-col bg-dark-950 text-slate-100 font-sans dark:selection:bg-emerald-500/30 dark:selection:text-emerald-200 selection:bg-teal-700 selection:text-white">
      {/* Hidden file input for system picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".py,text/x-python"
        onChange={handleFileInputChange}
        className="hidden"
        data-testid="file-upload-input"
      />

      {/* Header */}
      <AppHeader
        backendReady={backendReady}
        onOpenHistory={() => setIsHistoryOpen(true)}
      />

      {/* Main Workspace Layout */}
      <AnalyzerLayout
        editorSlot={
          <div className="flex flex-col space-y-3 h-full">
            <EditorToolbar
              onAnalyze={() => runAnalysis(code, filename)}
              onClear={clearCode}
              onLoadExample={loadExample}
              onUploadClick={() => fileInputRef.current?.click()}
              onOpenHistory={() => setIsHistoryOpen(true)}
              loading={status === 'loading'}
              isUploading={isReadingFile}
              isCodeEmpty={isCodeEmpty}
            />
            <div className="flex-1 flex flex-col min-h-0">
              <CodeEditor
                code={code}
                onChange={setCode}
                targetLine={targetLine}
                filename={filename}
                lineCount={lines}
                charCount={chars}
                onFileDropped={validateAndProcessFile}
              />
            </div>
          </div>
        }
        resultsSlot={
          <AnalysisResults
            result={result}
            status={status}
            errorMessage={errorMessage}
            onRetry={() => runAnalysis(code, filename)}
            onNavigate={navigateToLine}
            onAnalyze={() => runAnalysis(code, filename)}
            isStale={isStale}
            isCodeEmpty={isCodeEmpty}
          />
        }
      />

      {/* Confirmation Modal when replacing existing code */}
      <ReplaceCodeConfirmModal
        isOpen={showConfirmModal}
        fileName={pendingFile?.name}
        fileSize={formatFileSize(pendingFile?.size)}
        onConfirm={() => {
          if (pendingFile) {
            readFileContent(pendingFile);
            setPendingFile(null);
          }
          setShowConfirmModal(false);
        }}
        onClose={() => {
          setShowConfirmModal(false);
          setPendingFile(null);
        }}
      />

      {/* Footer */}
      <footer className="mt-auto border-t border-dark-800/80 bg-dark-900/60 py-3.5 px-4 text-center text-xs text-slate-400 font-mono">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Python Code Analyzer • v1.0</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-400/80">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>Static Analysis • No Code Execution</span>
          </span>
        </div>
      </footer>

      {/* History Slide-over Drawer */}
      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onLoadRecord={loadHistoryItem}
      />
    </div>
  );
}

function RootRedirect() {
  const location = useLocation();

  // Preserve passing analysis record to editor if navigated with loadRecord state
  if (location.state?.loadRecord) {
    return <Navigate to="/analyzer" state={location.state} replace />;
  }

  return <Navigate to="/dashboard" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicRoute>
            <ForgotPasswordPage />
          </PublicRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <PublicRoute>
            <ResetPasswordPage />
          </PublicRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <RootRedirect />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analyzer"
        element={
          <ProtectedRoute>
            <AnalyzerWorkspace />
          </ProtectedRoute>
        }
      />
      <Route path="/analyze" element={<Navigate to="/analyzer" replace />} />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <HistoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <UserDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </PreferencesProvider>
    </AuthProvider>
  );
}

export default App;
