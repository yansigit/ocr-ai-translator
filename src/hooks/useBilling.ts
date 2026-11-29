import { useState, useEffect, useCallback, useRef } from 'react';
import { apiClient } from '@/utils/api-client';
import type { BillingStatus } from '@shared/types';

const POLL_INTERVAL = 5_000;
const POLL_TIMEOUT = 5 * 60_000; // stop after 5 minutes

export function useBilling() {
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const initialPlanRef = useRef<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const s = await apiClient.billing.getStatus();
      setStatus(s);
      return s;
    } catch {
      // Billing status is best-effort; don't block the UI
      return null;
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setCheckoutPending(false);
  }, []);

  // Start polling when checkout is pending
  useEffect(() => {
    if (!checkoutPending) return;

    pollTimerRef.current = setInterval(() => {
      void fetchStatus();
    }, POLL_INTERVAL);

    // Auto-stop after timeout
    timeoutRef.current = setTimeout(stopPolling, POLL_TIMEOUT);

    return stopPolling;
  }, [checkoutPending, fetchStatus, stopPolling]);

  // Detect plan change while polling
  useEffect(() => {
    if (!checkoutPending || !status || !initialPlanRef.current) return;
    if (status.planId !== initialPlanRef.current) {
      stopPolling();
    }
  }, [checkoutPending, status, stopPolling]);

  // Clean up on unmount
  useEffect(() => stopPolling, [stopPolling]);

  const openCheckout = async (planId: string) => {
    setIsLoading(true);
    try {
      const { url } = await apiClient.billing.createCheckout(planId);
      initialPlanRef.current = status?.planId ?? 'free';
      await chrome.tabs.create({ url });
      setCheckoutPending(true);
    } finally {
      setIsLoading(false);
    }
  };

  const openPortal = async () => {
    setIsLoading(true);
    try {
      const { url } = await apiClient.billing.createPortal();
      initialPlanRef.current = status?.planId ?? 'free';
      await chrome.tabs.create({ url });
      setCheckoutPending(true);
    } finally {
      setIsLoading(false);
    }
  };

  const openUpgrade = async (planId: string) => {
    setIsLoading(true);
    try {
      const { url } = await apiClient.billing.createPortal('upgrade', planId);
      initialPlanRef.current = status?.planId ?? 'free';
      await chrome.tabs.create({ url });
      setCheckoutPending(true);
    } finally {
      setIsLoading(false);
    }
  };

  const openPaymentUpdate = async () => {
    setIsLoading(true);
    try {
      const { url } = await apiClient.billing.createPortal('payment_update');
      await chrome.tabs.create({ url });
    } finally {
      setIsLoading(false);
    }
  };

  return { openCheckout, openPortal, openUpgrade, openPaymentUpdate, isLoading, status, checkoutPending, refetchStatus: fetchStatus };
}
