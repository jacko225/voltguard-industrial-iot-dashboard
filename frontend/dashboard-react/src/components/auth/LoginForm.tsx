import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Zap, Mail, Lock, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { LoginRequest } from '@/types';
import './AuthForms.scss';

/**
 * Formulaire de connexion VoltGuard
 *
 * Design industriel avec validation en temps réel.
 * Affiche les erreurs de manière claire (comme un voyant défaut).
 */

const LoginForm: React.FC = () => {
  const navigate = useNavigate();
  const { login, isLoading, error, clearError } = useAuth();

  const [formData, setFormData] = useState<LoginRequest>({
    email: '',
    password: '',
  });

  const [touched, setTouched] = useState({
    email: false,
    password: false,
  });

  // Validation simple
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email);
  const isPasswordValid = formData.password.length >= 8;
  const isFormValid = isEmailValid && isPasswordValid;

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
      await login(formData);
      navigate('/dashboard');
    } catch {
      // L'erreur est gérée par le contexte
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        {/* Header */}
        <div className="auth-header">
          <div className="auth-logo">
            <Zap className="logo-icon" />
            <span className="logo-text">VoltGuard</span>
          </div>
          <h1 className="auth-title">Connexion</h1>
          <p className="auth-subtitle">Accédez à votre tableau de contrôle</p>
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
              placeholder="operateur@voltguard.io"
              autoComplete="email"
              required
            />
            {touched.email && !isEmailValid && (
              <span className="error-message">Email invalide</span>
            )}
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
              autoComplete="current-password"
              required
            />
            {touched.password && !isPasswordValid && (
              <span className="error-message">Minimum 8 caractères</span>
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
                Connexion...
              </>
            ) : (
              <>
                <Zap size={18} />
                Se connecter
              </>
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="auth-footer">
          <p>
            Pas encore de compte ?{' '}
            <Link to="/register">Créer un compte</Link>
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

export default LoginForm;
