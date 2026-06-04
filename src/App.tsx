import { Navigate, BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import ProjectsPage from '@/pages/Projects';
import WorkspacePage from '@/pages/Workspace';
import ExtractionPage from '@/pages/Extraction';

export default function App() {
  return (
    <Router>
      <div className="flex h-screen flex-col">
        <Navbar />
        <main className="flex-1 overflow-hidden">
          <Routes>
            <Route path="/" element={<Navigate to="/projects" replace />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/workspace/:id" element={<WorkspacePage />} />
            <Route path="/extraction/:id" element={<ExtractionPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
