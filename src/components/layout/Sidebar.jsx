
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Recycle } from 'lucide-react';

import { useMe } from '../../store/useStore';
import { NAV } from '../../app/routes';

export default function Sidebar() {
  const me = useMe();

  const role = me.role;

  // Check whether the user is a compost facility
  const isCompostFacility =
    me.profile.type === 'Compost Facility';

  return (
    <nav className="side" aria-label="Main">
      {NAV[role].map(({ path, label, icon: Icon }) => {
        // Customize the feed navigation for compost facilities
        const text =
          isCompostFacility && path === 'feed'
            ? 'Available Collections'
            : label;

        // Use the recycle icon for available collections
        const NavIcon =
          isCompostFacility && path === 'feed'
            ? Recycle
            : Icon;

        return (
          <NavLink
            key={path}
            to={`/${role}/${path}`}
            className="nl"
          >
            {({ isActive }) => (
              <>
                {/* Animated background for the active link */}
                {isActive && (
                  <motion.span
                    layoutId="nav"
                    className="pill-bg"
                  />
                )}

                {/* Navigation icon */}
                <NavIcon size={18} />

                {/* Navigation label */}
                <b>{text}</b>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
