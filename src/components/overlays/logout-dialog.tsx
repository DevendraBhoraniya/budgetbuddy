import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface LogoutDialogProps {
  open: boolean;
  pendingCount: number;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onStayLoggedIn: () => void;
  onDiscard: () => void;
}

export const LogoutDialog = ({ open, pendingCount, busy, onOpenChange, onStayLoggedIn, onDiscard }: LogoutDialogProps) => {
  const plural = pendingCount === 1 ? '' : 's';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Unsynced changes</DialogTitle>
          <DialogDescription>
            You have {pendingCount} unsynced change{plural}. Logging out will discard {pendingCount === 1 ? 'it' : 'them'}.
            Sync first from the sync indicator in the header if you want to keep them.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onStayLoggedIn} disabled={busy}>
            Stay logged in
          </Button>
          <Button variant="destructive" onClick={onDiscard} disabled={busy}>
            {busy ? 'Logging out…' : `Log out and discard ${pendingCount} unsynced change${plural}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
