
import { useEffect } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';

import { useStore, useMe } from '../../store/useStore';

import Topbar from 'Topbar';
import Sidebar from 'Sidebar';
import ImpactBanner from 'ImpactBanner';

export default function AppShell() {
  const me = useMe();

  const tick = useStore((s) => s.tick);
  const refreshBackend = useStore((s) => s.refreshBackend);

  const { pathname } = useLocation();

  // Update the application state every 2.5 seconds
  useEffect(() => {
    const timer = setInterval(tick, 2500);

    return () => clearInterval(timer);
  }, [tick]);

  // Refresh data from the backend every 5 seconds
  useEffect(() => {
    let active = true;
    let reported = false;

    const sync = async () => {
      try {
        await refreshBackend();

        // Reset error notification after a successful refresh
        reported = false;
      } catch (e) {
        // Show the error only once until the next successful refresh
        if (active && !reported) {
          toast.error(`Live updates unavailable: ${e.message}`);
        }

        reported = true;
      }
    };

    const timer = setInterval(sync, 5000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [refreshBackend]);

  // Redirect users who are not logged in
  if (!me) {
    return <Navigate to="/login" replace />;
  }

  // A signed-in user can only access their own role's area
  const userRole = pathname.split('/')[1];

  if (userRole !== me.role) {
    return <Navigate to={'/' + me.role} replace />;
  }

  // Main application layout
  return (
    <div className="shell">
      <Topbar />

      <div className="body">
        <Sidebar />

        <main>
          <ImpactBanner />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
