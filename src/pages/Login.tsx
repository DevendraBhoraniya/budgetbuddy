import { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { useNavigation } from '@/contexts/NavigationContext';
import { Wallet } from '@/components/ui/icon';

export const Login = () => {
  const { login, signup } = useAuth();
  const { navigate } = useNavigation();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        if (!fullName.trim()) {
          setError('Full name is required');
          return;
        }
        await signup(email, password, fullName);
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
      <Card className="w-full max-w-md">
        <div className="mb-2 flex justify-center pt-6 text-primary">
          <Wallet className="h-6 w-6" />
        </div>
        <CardHeader className="flex flex-col space-y-1 text-center pb-2">
          <h1 className="text-h2 text-foreground">{mode === 'login' ? 'Sign in' : 'Create account'}</h1>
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
            {error && <p className="text-body-sm text-error-foreground" role="alert">{error}</p>}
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
            { href: '/cookies', label: 'Cookie & Storage Policy' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleLegalClick(e, item.href)}
              className="text-body-sm text-muted transition-fast hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
};