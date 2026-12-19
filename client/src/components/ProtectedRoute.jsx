import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="wb-main" style={{ textAlign: 'center', paddingTop: 90 }}>
        <div className="glass-panel panel-pad" style={{ maxWidth: 360, margin: '0 auto' }}>
          <p className="muted">Warming up Winter Buddy...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  return children;
}
