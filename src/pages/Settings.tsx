import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useLogout } from '@/hooks/useLogout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { FormError } from '@/components/forms/form-error';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CURRENCIES } from '@/constants';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { authService } from '@/services/auth.service';
import { StatusBanner } from '@/components/data-display/status-banner';
import { avatarUrl } from '@/utils/user';
import type { Currency } from '@/types';

export const Settings = () => {
  const { user, refreshUser } = useAuth();
  const { currency, setCurrency } = useCurrency();
  const { navigate } = useNavigation();
  const { requestLogout, logoutDialog } = useLogout();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(currency);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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
      setMessage('Settings saved');
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage('');
    setPasswordError(false);
    if (newPassword !== confirmPassword) {
      setPasswordError(true);
      setPasswordMessage('New passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError(true);
      setPasswordMessage('New password must be at least 8 characters');
      return;
    }
    setPasswordSaving(true);
    try {
      await authService.changePassword(user.id, user.email, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage('Password changed');
    } catch (err) {
      setPasswordError(true);
      setPasswordMessage(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE' || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await authService.deleteAccount();
      setDeleteOpen(false);
      navigate('/login');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete your account. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const handleAvatarChange = async (file: File | undefined) => {
    if (!file) return;
    setMessage('');
    setIsError(false);
    try {
      await authService.updateAvatar(user.id, file);
      await refreshUser();
      setMessage('Profile photo updated');
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : 'Failed to update profile photo.');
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
          <div className="flex items-center gap-4">
            {avatarUrl(user) ? (
              <img src={avatarUrl(user) ?? undefined} alt="" className="h-12 w-12 rounded-full object-cover" width="48" height="48" loading="lazy" />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-h3 text-on-primary-light">
                {user.fullName.charAt(0).toUpperCase() || '?'}
              </div>
            )}
            <div className="w-full max-w-xs space-y-1.5">
              <Label
                htmlFor="avatar-upload"
                className="flex min-h-11 w-fit cursor-pointer items-center rounded-md border border-border bg-background px-3 py-2 text-body-sm font-medium transition-fast hover:bg-surface-hover focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-surface"
              >
                Choose profile photo
              </Label>
              <Input
                id="avatar-upload"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  void handleAvatarChange(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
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
              <Label htmlFor="preferred-currency">Preferred Currency</Label>
              <Select value={selectedCurrency} onValueChange={(v) => setSelectedCurrency(v as Currency)}>
                <SelectTrigger id="preferred-currency" aria-label="Preferred Currency">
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
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </form>
          {message && <StatusBanner variant={isError ? 'error' : 'success'}>{message}</StatusBanner>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current password</Label>
              <Input id="current-password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required autoComplete="new-password" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input id="confirm-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required autoComplete="new-password" />
            </div>
            <Button type="submit" disabled={passwordSaving} className="w-full">
              {passwordSaving ? 'Saving…' : 'Change password'}
            </Button>
          </form>
          {passwordMessage && <StatusBanner variant={passwordError ? 'error' : 'success'}>{passwordMessage}</StatusBanner>}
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
          <Button
            variant="destructive"
            onClick={() => void requestLogout()}
            className="w-full"
          >
            Logout
          </Button>
          <Button
            variant="outline"
            onClick={() => { setDeleteOpen(true); setDeleteConfirmText(''); setDeleteError(''); }}
            className="w-full border-error text-error-foreground hover:bg-error-light"
          >
            Delete account and all data
          </Button>
        </CardContent>
      </Card>

      <Dialog open={deleteOpen} onOpenChange={(open) => { if (!deleting) setDeleteOpen(open); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete account and all data</DialogTitle>
            <DialogDescription>
              This permanently deletes your account and all your transactions, categories, budgets, savings goals and
              bill reminders on the server, and clears the app data stored on this device. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-body-sm text-muted">
              Deleted data can remain in encrypted backups for up to 48 hours before those backups are replaced.
              If you can no longer sign in, use the contact details in the Privacy Policy to ask us to delete your
              account manually.
            </p>
            {deleteError && <FormError>{deleteError}</FormError>}
            <div className="space-y-1.5">
              <Label htmlFor="delete-confirm">Type DELETE to confirm</Label>
              <Input
                id="delete-confirm"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                autoComplete="off"
                disabled={deleting}
              />
            </div>
            {deleteConfirmText !== 'DELETE' && !deleting && (
              <p className="text-caption text-muted">The delete button stays disabled until you type DELETE above.</p>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleDeleteAccount()}
              disabled={deleteConfirmText !== 'DELETE' || deleting}
            >
              {deleting ? 'Deleting…' : 'Delete my account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>Legal &amp; privacy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {[
            { href: '/backup', label: 'Download my data (JSON backup)' },
            { href: '/privacy', label: 'Privacy Policy' },
            { href: '/terms', label: 'Terms of Service' },
            { href: '/cookies', label: 'Cookie & Storage Policy' },
            { href: '/licenses', label: 'Third-Party Licenses' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                navigate(item.href);
              }}
              className="flex min-h-11 items-center rounded-sm text-body text-link underline-offset-4 hover:underline"
            >
              {item.label}
            </a>
          ))}
        </CardContent>
      </Card>

      {logoutDialog}
    </div>
  );
};