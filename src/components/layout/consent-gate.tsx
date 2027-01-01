import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigation } from '@/contexts/NavigationContext';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/forms/form-error';
import { LEGAL_POLICY_VERSION } from '@/config/legal';
import { LogoMark } from '@/components/brand/logo';

export const ConsentGate = () => {
  const { acceptTerms, logout } = useAuth();
  const { navigate } = useNavigation();
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const legalLink = (href: string, label: string) => (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        navigate(href);
      }}
      className="text-link underline-offset-4 hover:underline"
    >
      {label}
    </a>
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms || !ageConfirmed || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await acceptTerms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your acceptance. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md">
        <div className="mb-2 flex justify-center pt-6 text-primary">
          <LogoMark className="h-8 w-8" />
        </div>
        <CardHeader className="flex flex-col space-y-1 pb-2 text-center">
          <h1 className="text-h2 text-foreground">Before you continue</h1>
          <CardDescription>
            Please accept the current Terms and Privacy Policy (version {LEGAL_POLICY_VERSION}) to use BudgetBuddy.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-start gap-2">
              <input
                id="consent-terms"
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
              <label htmlFor="consent-terms" className="text-body-sm text-muted">
                I agree to the {legalLink('/terms', 'Terms of Service')} and {legalLink('/privacy', 'Privacy Policy')}.
              </label>
            </div>
            <div className="flex items-start gap-2">
              <input
                id="consent-age"
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
              <label htmlFor="consent-age" className="text-body-sm text-muted">
                I am 18 or older.
              </label>
            </div>
            {error && <FormError>{error}</FormError>}
            <Button type="submit" className="w-full" disabled={!acceptedTerms || !ageConfirmed || submitting}>
              {submitting ? 'Saving…' : 'Continue'}
            </Button>
            {!acceptedTerms || !ageConfirmed ? (
              <p className="text-center text-caption text-muted">Tick both boxes above to enable Continue.</p>
            ) : null}
          </form>
          <p className="text-center text-body-sm text-muted">
            <button
              type="button"
              onClick={() => void logout(true)}
              className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Sign out instead
            </button>
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
