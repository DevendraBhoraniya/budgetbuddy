import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { CURRENCIES } from '@/constants';
import { useCurrency } from '@/contexts/CurrencyContext';
import { authService } from '@/services/auth.service';
import type { Currency } from '@/types';

export const Settings = () => {
  const { user, logout, refreshUser } = useAuth();
  const { currency, setCurrency } = useCurrency();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(currency);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setEmail(user.email);
      setSelectedCurrency(user.currency);
    }
  }, [user]);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setIsError(false);
    try {
      await authService.updateProfile(user.id, {
        fullName: fullName.trim(),
        email: email.trim(),
        currency: selectedCurrency,
      });
      await setCurrency(selectedCurrency);
      await refreshUser();
      setMessage('Settings saved successfully.');
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-h1 text-foreground">Settings</h1>
        <p className="text-body text-muted mt-1">Manage your account preferences</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="settings-full-name">Full Name</Label>
              <Input
                id="settings-full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="settings-email">Email</Label>
              <Input
                id="settings-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Preferred Currency</Label>
              <Select value={selectedCurrency} onValueChange={(v) => setSelectedCurrency(v as Currency)}>
                <SelectTrigger>
                  <SelectValue placeholder={selectedCurrency} />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.symbol} {c.label} ({c.value})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </form>
          {message && (
            <div
              className={
                isError
                  ? 'p-3 rounded-lg bg-error-light border border-error/20 text-error-foreground text-sm'
                  : 'p-3 rounded-lg bg-success-light border border-success/20 text-success-foreground text-sm'
              }
              role={isError ? 'alert' : 'status'}
            >
              {message}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-body text-muted">Role</span>
            <span className="text-body font-medium capitalize">{user.role}</span>
          </div>
          <Button variant="destructive" onClick={() => logout()} className="w-full">
            Logout
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};