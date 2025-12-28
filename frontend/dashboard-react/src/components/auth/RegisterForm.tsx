import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Zap, Mail, Lock, User, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { RegisterRequest } from '@/types';
import './AuthForms.scss';

/**
 * Formulaire d'inscription VoltGuard
 *
 * Validation stricte des mots de passe (règles RGPD/sécurité).
 * Indicateur visuel de la force du mot de passe.
 */

const RegisterForm: React.FC = () => {
  const navigate = useNavigate();
  const { register, isLoading, error, clearError } = useAuth();

  const [formData, setFormData] = useState<RegisterRequest>({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
  });

  const [confirmPassword, setConfirmPassword] = useState('');

  const [touched, setTouched] = useState({
    email: false,
    password: false,
    confirmPassword: false,
    firstName: false,
    lastName: false,
  });

  // Validation
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email);
  const isFirstNameValid = formData.firstName.length >= 2;
  const isLastNameValid = formData.lastName.length >= 2;

  // Password strength
  const passwordChecks = {
    length: formData.password.length >= 8,
    uppercase: /[A-Z]/.test(formData.password),
    lowercase: /[a-z]/.test(formData.password),
    number: /\d/.test(formData.password),
    special: /[@$!%*?&]/.test(formData.password),
  };

  const isPasswordValid = Object.values(passwordChecks).every(Boolean);
  const passwordsMatch = formData.password === confirmPassword;

  const isFormValid =
    isEmailValid &&
    isFirstNameValid &&
    isLastNameValid &&
    isPasswordValid &&
    passwordsMatch;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) clearError();
  };

  const handleBlur = (field: keyof typeof touched) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isFormValid) return;

    try {
      await register(formData);
      navigate('/dashboard');
    } catch {
      // L'erreur est gérée par le contexte
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card auth-card--register">
        {/* Header */}
        <div className="auth-header">
          <div className="auth-logo">
            <Zap className="logo-icon" />
            <span className="logo-text">VoltGuard</span>
          </div>
          <h1 className="auth-title">Créer un compte</h1>
          <p className="auth-subtitle">Rejoignez la plateforme de monitoring</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="auth-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="auth-form">
          {/* Name fields */}
          <div className="form-row">
            <div className={`form-group ${touched.firstName && !isFirstNameValid ? 'error' : ''}`}>
              <label htmlFor="firstName">
                <User size={18} />
                Prénom
              </label>
              <input
                type="text"
                id="firstName"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                onBlur={() => handleBlur('firstName')}
                placeholder="Jean"
                required
              />
            </div>

            <div className={`form-group ${touched.lastName && !isLastNameValid ? 'error' : ''}`}>
              <label htmlFor="lastName">
                <User size={18} />
                Nom
              </label>
              <input
                type="text"
                id="lastName"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                onBlur={() => handleBlur('lastName')}
                placeholder="Dupont"
                required
              />
            </div>
          </div>

          {/* Email */}
          <div className={`form-group ${touched.email && !isEmailValid ? 'error' : ''}`}>
            <label htmlFor="email">
              <Mail size={18} />
              Email
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              onBlur={() => handleBlur('email')}
              placeholder="jean.dupont@voltguard.io"
              autoComplete="email"
              required
            />
          </div>

          {/* Password */}
          <div className={`form-group ${touched.password && !isPasswordValid ? 'error' : ''}`}>
            <label htmlFor="password">
              <Lock size={18} />
              Mot de passe
            </label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              onBlur={() => handleBlur('password')}
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />

            {/* Password strength indicator */}
            <div className="password-strength">
              <PasswordCheck checked={passwordChecks.length} label="8 caractères minimum" />
              <PasswordCheck checked={passwordChecks.uppercase} label="Une majuscule" />
              <PasswordCheck checked={passwordChecks.lowercase} label="Une minuscule" />
              <PasswordCheck checked={passwordChecks.number} label="Un chiffre" />
              <PasswordCheck checked={passwordChecks.special} label="Un caractère spécial (@$!%*?&)" />
            </div>
          </div>

          {/* Confirm Password */}
          <div className={`form-group ${touched.confirmPassword && !passwordsMatch ? 'error' : ''}`}>
            <label htmlFor="confirmPassword">
              <Lock size={18} />
              Confirmer le mot de passe
            </label>
            <input
              type="password"
              id="confirmPassword"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onBlur={() => handleBlur('confirmPassword')}
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />
            {touched.confirmPassword && !passwordsMatch && (
              <span className="error-message">Les mots de passe ne correspondent pas</span>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="auth-submit"
            disabled={!isFormValid || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="animate-spin" size={18} />
                Création...
              </>
            ) : (
              <>
                <Zap size={18} />
                Créer mon compte
              </>
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="auth-footer">
          <p>
            Déjà un compte ?{' '}
            <Link to="/login">Se connecter</Link>
          </p>
        </div>
      </div>

      {/* Background decoration */}
      <div className="auth-background">
        <div className="grid-pattern" />
      </div>
    </div>
  );
};

// Sub-component for password checks
const PasswordCheck: React.FC<{ checked: boolean; label: string }> = ({ checked, label }) => (
  <div className={`password-check ${checked ? 'valid' : ''}`}>
    <CheckCircle size={14} />
    <span>{label}</span>
  </div>
);

export default RegisterForm;
