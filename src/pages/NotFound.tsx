import { Button } from '@/components/ui/button';
import { LayoutDashboard as Home } from '@/components/ui/icon';
import { useNavigation } from '@/contexts/NavigationContext';

export const NotFound = () => {
  const { navigate } = useNavigation();
  return (
    <div className="min-h-full flex flex-col items-center justify-center bg-background px-4">
      <h1 className="text-7xl font-bold tracking-tight text-primary/60">404</h1>
      <p className="text-h1 text-muted mt-4 mb-8">Page not found</p>
      <p className="text-body text-muted mb-8 max-w-sm text-center">The page you're looking for doesn't exist or has been moved.</p>
      <Button onClick={() => navigate('/dashboard')}>
        <Home className="h-4 w-4 mr-2" /> Go Home
      </Button>
    </div>
  );
};
