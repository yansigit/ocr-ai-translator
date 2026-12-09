import { AlertTriangle, CreditCard, User as UserIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useBilling } from '@/hooks/useBilling';
import { useUser } from '@/hooks/useUser';

export function AccountView() {
  const { profile, isLoading: profileLoading, refresh } = useUser();
  const { openCheckout, openPortal, openUpgrade, openPaymentUpdate, isLoading: billingLoading, status } = useBilling();
  const prevPlanRef = useRef(status?.planId);

  // Refetch user profile when plan changes (e.g. after checkout)
  useEffect(() => {
    if (status?.planId && prevPlanRef.current && status.planId !== prevPlanRef.current) {
      void refresh();
    }
    prevPlanRef.current = status?.planId;
  }, [status?.planId, refresh]);

  if (profileLoading) {
    return (
      <div className="animate-rise space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!profile) {
    return (
      <Card className="space-y-2">
        <CardTitle>Account</CardTitle>
        <p className="text-sm text-muted-foreground">Failed to load profile.</p>
      </Card>
    );
  }

  const usagePercent = profile.usage.dailyLimit > 0
    ? Math.min(100, Math.round((profile.usage.daily / profile.usage.dailyLimit) * 100))
    : 0;
  const monthlyPercent = profile.usage.monthlyLimit > 0
    ? Math.min(100, Math.round((profile.usage.monthly / profile.usage.monthlyLimit) * 100))
    : 0;

  const isPastDue = status?.subscriptionStatus === 'past_due';
  const isCanceling = status?.cancelAtPeriodEnd && status.subscriptionStatus === 'active';
  const cancelDate = status?.currentPeriodEnd
    ? new Date(status.currentPeriodEnd * 1000).toLocaleDateString()
    : null;

  return (
    <div className="animate-rise space-y-4">
      {/* Past due warning */}
      {isPastDue && (
        <Card className="border-destructive bg-destructive/5 space-y-1">
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-4 w-4" />
            <CardTitle className="text-sm text-destructive">Payment failed</CardTitle>
          </div>
          <CardDescription>
            Your last payment failed. Please update your payment method to keep your subscription active.
          </CardDescription>
          <Button variant="danger" disabled={billingLoading} onClick={() => void openPaymentUpdate()}>
            Update payment method
          </Button>
        </Card>
      )}

      {/* Canceling notice */}
      {isCanceling && cancelDate && (
        <Card className="border-warning/40 bg-warning/5 space-y-1">
          <div className="flex items-center gap-2 text-warning">
            <AlertTriangle className="h-4 w-4" />
            <CardTitle className="text-sm text-warning">Subscription ending</CardTitle>
          </div>
          <CardDescription>
            Your {profile.plan.name} plan will be canceled on {cancelDate}. You can reactivate from the billing portal.
          </CardDescription>
          <Button variant="secondary" disabled={billingLoading} onClick={() => void openPortal()}>
            Reactivate subscription
          </Button>
        </Card>
      )}

      {/* Profile */}
      <Card className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-foreground text-background">
            <UserIcon className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base">{profile.name || profile.email}</CardTitle>
            <CardDescription>{profile.email}</CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground">
            {profile.plan.name}
          </span>
          <span className="text-xs text-muted-foreground">
            Member since {new Date(profile.createdAt * 1000).toLocaleDateString()}
          </span>
        </div>
      </Card>

      {/* Usage */}
      <Card className="space-y-3">
        <CardTitle>Usage</CardTitle>
        <div className="space-y-2">
          <div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Daily</span>
              <span className="font-medium">{profile.usage.daily} / {profile.usage.dailyLimit}</span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-accent">
              <div
                className="h-full rounded-full bg-foreground transition-[width] duration-300"
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Monthly</span>
              <span className="font-medium">{profile.usage.monthly} / {profile.usage.monthlyLimit}</span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-accent">
              <div
                className="h-full rounded-full bg-foreground transition-[width] duration-300"
                style={{ width: `${monthlyPercent}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Billing */}
      <Card className="space-y-3">
        <CardTitle>Plan & Billing</CardTitle>
        <CardDescription>
          Current plan: <span className="font-medium text-foreground">{profile.plan.name}</span>
        </CardDescription>
        <div className="flex flex-wrap gap-2">
          {profile.plan.id === 'free' && (
            <>
              <Button disabled={billingLoading} onClick={() => void openCheckout('pro')}>
                <CreditCard className="h-4 w-4" />
                Upgrade to Pro — $9/mo
              </Button>
              <Button disabled={billingLoading} onClick={() => void openCheckout('enterprise')} variant="secondary">
                <CreditCard className="h-4 w-4" />
                Enterprise — $25/mo
              </Button>
            </>
          )}
          {profile.plan.id === 'pro' && (
            <>
              <Button disabled={billingLoading} onClick={() => void openUpgrade('enterprise')}>
                <CreditCard className="h-4 w-4" />
                Upgrade to Enterprise
              </Button>
              <Button disabled={billingLoading} onClick={() => void openPortal()} variant="secondary">
                <CreditCard className="h-4 w-4" />
                Manage subscription
              </Button>
            </>
          )}
          {profile.plan.id === 'enterprise' && (
            <Button disabled={billingLoading} onClick={() => void openPortal()} variant="secondary">
              <CreditCard className="h-4 w-4" />
              Manage subscription
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
