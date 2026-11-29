import { useEffect, useState } from 'react';
import type { AuthState } from '@/lib/types';
import { DEFAULT_AUTH_STATE, STORAGE_KEYS } from '@/utils/constants';
import { getAuthState, setAuthState as writeAuthState } from '@/utils/storage';
import { apiClient, ApiError } from '@/utils/api-client';

export function useAuth() {
  const [authState, setAuthState] = useState<AuthState>(DEFAULT_AUTH_STATE);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getAuthState()
      .then(setAuthState)
      .finally(() => setIsLoading(false));

    const handleChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === 'local' && changes[STORAGE_KEYS.auth]?.newValue) {
        setAuthState(changes[STORAGE_KEYS.auth].newValue as AuthState);
      }
    };

    chrome.storage.onChanged.addListener(handleChange);
    return () => chrome.storage.onChanged.removeListener(handleChange);
  }, []);

  const login = async (email: string, password: string) => {
    setError(null);
    setIsLoading(true);
    try {
      const state = await apiClient.auth.login(email, password);
      setAuthState(state);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Login failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email: string, password: string, name?: string) => {
    setError(null);
    setIsLoading(true);
    try {
      const state = await apiClient.auth.register(email, password, name);
      setAuthState(state);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Registration failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const resendVerification = async () => {
    setError(null);
    try {
      await apiClient.auth.resendVerification();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Failed to resend verification email';
      setError(message);
      throw err;
    }
  };

  const checkVerificationStatus = async (): Promise<boolean> => {
    try {
      const verified = await apiClient.auth.checkVerificationStatus();
      if (verified && authState.user && !authState.user.emailVerified) {
        await writeAuthState({
          ...authState,
          user: { ...authState.user, emailVerified: true },
        });
      }
      return verified;
    } catch {
      return false;
    }
  };

  const logout = async () => {
    await apiClient.auth.logout();
    setAuthState(DEFAULT_AUTH_STATE);
  };

  return { authState, isLoading, error, login, register, resendVerification, checkVerificationStatus, logout };
}
