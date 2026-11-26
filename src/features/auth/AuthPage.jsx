
import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Leaf } from 'lucide-react';

import { useMe } from '../../store/useStore';
import SignIn from './SignIn';
import SignUp from './SignUp';

export default function AuthPage({ mode: initial }) {
  const me = useMe();
  const nav = useNavigate();
  const [mode, setMode] = useState(initial);

  if (me) {
    return <Navigate to={`/${me.role}`} replace />;
  }

  const pick = (newMode) => {
    setMode(newMode);
    nav(
      newMode === 'login' ? '/login' : '/register',
      { replace: true }
    );
  };

  return (
    <div className="auth">
      <motion.div
        className={`card authcard ${mode === 'register' ? 'wide' : ''}`}
        layout
        initial={{ opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
      >
        <div className="logo">
          <Leaf size={28} />
        </div>

        <h1>Waste2Worth</h1>
        <p className="mut">Reduce Waste. Create Value.</p>

        <div className="tabs2" role="tablist">
          {[
            ['login', 'Sign in'],
            ['register', 'Create account'],
          ].map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={mode === key}
              className={mode === key ? 'on' : ''}
              onClick={() => pick(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === 'login' ? (
          <SignIn goRegister={() => pick('register')} />
        ) : (
          <SignUp goLogin={() => pick('login')} />
        )}
      </motion.div>
    </div>
  );
}
