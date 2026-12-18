import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../services/api';
import { useAuthStore } from '../store/authStore';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>
          ) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  role?: 'TENANT' | 'OWNER';
  redirectTo?: string;
  onError?: (msg: string) => void;
}

export default function GoogleSignInButton({
  role,
  redirectTo = '/dashboard',
  onError,
}: GoogleSignInButtonProps) {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const buttonContainerRef = useRef<HTMLDivElement>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [gisReady, setGisReady] = useState(false);
  const [configNotice, setConfigNotice] = useState<string | null>(null);
  const navigate = useNavigate();
  const { setToken, setUser, setAuthenticated } = useAuthStore();

  useEffect(() => {
    if (!clientId) {
      return;
    }

    let cancelled = false;

    const initializeGis = () => {
      if (cancelled || !window.google?.accounts?.id || !buttonContainerRef.current) {
        return;
      }
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response.credential) {
              onError?.('Google Sign-In was cancelled or did not return a credential.');
              return;
            }
            setIsAuthenticating(true);
            onError?.('');
            try {
              const authRes = await apiClient.post('/auth/google', {
                idToken: response.credential,
                role: role || 'TENANT',
              });
              const { accessToken, refreshToken } = authRes.data.data;
              setToken(accessToken);
              localStorage.setItem('refreshToken', refreshToken);

              const profileResponse = await apiClient.get('/auth/me');
              setUser(profileResponse.data.data);
              setAuthenticated(true);
              navigate(redirectTo, { replace: true });
            } catch (err: any) {
              onError?.(getApiErrorMessage(err, 'Google authentication failed. Please try again.'));
            } finally {
              setIsAuthenticating(false);
            }
          },
        });
        buttonContainerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(buttonContainerRef.current, {
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: 360,
        });
        setGisReady(true);
      } catch (err) {
        console.error('Failed to initialize Google Identity Services:', err);
      }
    };

    if (window.google?.accounts?.id) {
      initializeGis();
      return () => {
        cancelled = true;
      };
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', initializeGis);
      return () => {
        cancelled = true;
        existingScript.removeEventListener('load', initializeGis);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initializeGis;
    script.onerror = () => {
      if (!cancelled) {
        onError?.('Unable to load Google Sign-In script. Please check your network or ad-blocker.');
      }
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [clientId, role, redirectTo, navigate, setToken, setUser, setAuthenticated, onError]);

  if (!clientId) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() =>
            setConfigNotice(
              'Google Sign-In requires VITE_GOOGLE_CLIENT_ID (frontend) and GOOGLE_CLIENT_ID (backend) to be configured in environment variables.'
            )
          }
          className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-semibold transition-all flex items-center justify-center gap-2.5"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>
        {configNotice && (
          <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5">
            {configNotice}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {isAuthenticating && (
        <div className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          <span>Completing Google Sign-In...</span>
        </div>
      )}
      <div
        ref={buttonContainerRef}
        className={`flex justify-center min-h-[42px] ${isAuthenticating ? 'hidden' : ''}`}
      />
      {!gisReady && !isAuthenticating && (
        <div className="text-center text-xs text-slate-500">Loading Google Sign-In...</div>
      )}
    </div>
  );
}
