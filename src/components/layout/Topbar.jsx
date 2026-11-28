
import { useNavigate } from 'react-router-dom';
import { Leaf, LogOut } from 'lucide-react';

import { useStore, useMe } from '../../store/useStore';
import Notifications from './Notifications';

// Display names for user roles
const ROLE_LABEL = {
  customer: 'Customer',
  business: 'Food business',
  org: 'Organization',
};

export default function Topbar() {
  const me = useMe();

  const logout = useStore((s) => s.logout);

  const navigate = useNavigate();

  // Navigate to the user's profile
  const goToProfile = () => {
    navigate(`/${me.role}/profile`);
  };

  // Log out the user and redirect to login
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Display the appropriate role label
  const roleLabel =
    me.role === 'org'
      ? me.profile.type
      : ROLE_LABEL[me.role];

  // Get the first letter of the user's name
  const avatarLetter = me.name.trim()[0]?.toUpperCase();

  return (
    <header className="topbar">
      {/* Application logo and name */}
      <div className="brand">
        <Leaf size={24} />

        <div>
          Waste2Worth
          <small>Reduce Waste. Create Value.</small>
        </div>
      </div>

      {/* User profile button */}
      <button
        type="button"
        className="who whobtn"
        title="My profile"
        onClick={goToProfile}
        style={{ marginLeft: 'auto' }}
      >
        <span className="avatar" aria-hidden>
          {avatarLetter}
        </span>

        <div>
          <b>{me.name}</b>
          <small>{roleLabel}</small>
        </div>
      </button>

      {/* Notifications */}
      <Notifications />

      {/* Sign out button */}
      <button
        className="icon"
        title="Sign out"
        aria-label="Sign out"
        onClick={handleLogout}
      >
        <LogOut size={16} />
      </button>
    </header>
  );
}
