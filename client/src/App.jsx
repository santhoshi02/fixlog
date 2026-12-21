import { Link, Route, Routes } from 'react-router';
import IncidentDetailPage from './pages/IncidentDetailPage.jsx';
import IncidentFormPage from './pages/IncidentFormPage.jsx';
import IncidentListPage from './pages/IncidentListPage.jsx';

export default function App() {
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">FixLog</Link>
        <Link to="/incidents/new" className="button button-accent">Report incident</Link>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<IncidentListPage />} />
          <Route path="/incidents/new" element={<IncidentFormPage key="new" />} />
          <Route path="/incidents/:id" element={<IncidentDetailPage />} />
          <Route path="/incidents/:id/edit" element={<IncidentFormPage key="edit" />} />
          <Route
            path="*"
            element={<div className="empty"><h1>Page not found</h1><Link to="/">Back to incidents</Link></div>}
          />
        </Routes>
      </main>
    </>
  );
}
