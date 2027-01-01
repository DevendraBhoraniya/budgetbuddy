import { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { FormError } from '@/components/forms/form-error';
import { useAuth } from '@/hooks/useAuth';
import { useNavigation } from '@/contexts/NavigationContext';
import { Wallet } from '@/components/ui/icon';
import { LogoMark } from '@/components/brand/logo';

export const Login = () => {
  const { login, signup } = useAuth();
  const { navigate } = useNavigation();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    if (mode === 'signup') {
      if (!fullName.trim()) {
        setError('Enter your full name so we can greet you in the app');
        return;
      }
      if (!acceptedTerms || !ageConfirmed) {
        setError('Confirm you are 18 or older and agree to the Terms and Privacy Policy.');
        return;
      }
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup(email, password, fullName, { acceptedTerms, ageConfirmed });
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLegalClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    navigate(href);
  };

  return (
    <div className="flex w-full flex-col items-center justify-center gap-6 py-8 sm:py-12">
      <a href="#login-heading" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 z-50 rounded-lg bg-primary-deep px-4 py-2 text-primary-foreground">
        Skip to main content
      </a>
      <Card className="w-full max-w-md">
        <div className="mb-2 flex justify-center pt-6 text-primary">
          <LogoMark className="h-8 w-8" />
        </div>
        <CardHeader className="flex flex-col space-y-1 text-center pb-2">
          <h1 id="login-heading" className="text-h2 text-foreground">{mode === 'login' ? 'Sign in' : 'Create account'}</h1>
          <CardDescription>Manage your income and expenses with BudgetBuddy</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="Full name"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {mode === 'signup' && (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2">
                  <input
                    id="signup-terms"
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  />
                  <label htmlFor="signup-terms" className="text-body-sm text-muted">
                    I agree to the{' '}
                    <a href="/terms" onClick={(e) => handleLegalClick(e, '/terms')} className="text-link underline-offset-4 hover:underline">Terms of Service</a>{' '}
                    and{' '}
                    <a href="/privacy" onClick={(e) => handleLegalClick(e, '/privacy')} className="text-link underline-offset-4 hover:underline">Privacy Policy</a>.
                  </label>
                </div>
                <div className="flex items-start gap-2">
                  <input
                    id="signup-age"
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => setAgeConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  />
                  <label htmlFor="signup-age" className="text-body-sm text-muted">
                    I am 18 or older.
                  </label>
                </div>
              </div>
            )}
            {error && <FormError>{error}</FormError>}
            <Button type="submit" className="w-full" size="default" disabled={submitting}>
              {submitting ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
          <CardFooter className="flex flex-col gap-2">
            <p className="text-body-sm text-muted text-center">
              {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
              <button
                onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}
                className="text-link underline-offset-4 hover:underline ml-1 rounded-sm"
              >
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          </CardFooter>
        </CardContent>
      </Card>
      <footer>
        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2" aria-label="Legal">
          {[
            { href: '/privacy', label: 'Privacy Policy' },
            { href: '/terms', label: 'Terms' },
            { href: '/cookies', label: 'Storage & cookies' },
            { href: '/licenses', label: 'Licenses' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleLegalClick(e, item.href)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center text-body-sm text-muted transition-fast hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
};