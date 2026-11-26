
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Eye, EyeOff } from 'lucide-react'

import { useStore } from '../../store/useStore'
import { EMAIL } from '../../lib/auth'

import Button from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'

export default function SignIn({ goRegister }) {
  // Store and navigation
  const login = useStore(state => state.login)
  const navigate = useNavigate()

  // Form state
  const [em, setEm] = useState('')
  const [pw, setPw] = useState('')

  // UI state
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  // Login attempt tracking
  const [fails, setFails] = useState(0)
  const [lock, setLock] = useState(0)

  // Form submission
  const submit = async (e) => {
    e.preventDefault()

    // Check temporary account lock
    if (Date.now() < lock) {
      return setErr('Too many attempts. Try again in a few seconds.')
    }

    // Validate input
    if (!EMAIL.test(em.trim()) || !pw) {
      return setErr('Enter your email and password')
    }

    setBusy(true)
    setErr('')

    // Authenticate user
    const r = await login(em, pw)

    setBusy(false)

    // Successful login
    if (r.ok) {
      toast.success('Signed in')
      navigate('/' + r.role)
      return
    }

    // Failed login handling
    const n = fails + 1
    setFails(n)

    if (n >= 5) {
      setLock(Date.now() + 30000)
      setFails(0)
      setErr('Too many failed attempts. Wait 30 seconds.')
    } else {
      setErr(r.error)
    }
  }

  return (
    <form onSubmit={submit} noValidate>

      {/* Email field */}
      <Field label="Email">
        <input
          type="email"
          autoComplete="email"
          value={em}
          onChange={(e) => setEm(e.target.value)}
        />
      </Field>

      {/* Password field */}
      <Field label="Password" id="pw-in">
        <div className="pw">
          <input
            id="pw-in"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />

          <button
            type="button"
            className="eye"
            aria-label={show ? 'Hide password' : 'Show password'}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </Field>

      {/* Error message */}
      {err && (
        <p
          className="err"
          role="alert"
          style={{ textAlign: 'left' }}
        >
          {err}
        </p>
      )}

      {/* Submit button */}
      <Button type="submit" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>

      {/* Registration link */}
      <p>
        <small className="mut">
          New here?{' '}
          <button
            type="button"
            className="lnk"
            onClick={goRegister}
          >
            Create an account
          </button>
        </small>
      </p>

    </form>
  )
}
