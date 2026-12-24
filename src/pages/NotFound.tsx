import { Button } from '@/components/ui/button';
import { Home } from '@/components/ui/icon';
import { useNavigation } from '@/contexts/NavigationContext';

export const NotFound = () => {
  const { navigate } = useNavigation();
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4">
      <h1 className="text-display text-primary/60">404</h1>
      <p className="text-h1 text-muted mt-4 mb-8">Page not found</p>
      <p className="text-body text-muted mb-8 max-w-sm text-center">The page you're looking for doesn't exist or has been moved.</p>
      <Button onClick={() => navigate('/dashboard')}>
        <Home className="h-4 w-4" /> Go Home
      </Button>
    </div>
  );
};
