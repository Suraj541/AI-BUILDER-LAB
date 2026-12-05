import { Dashboard } from '@/components/Dashboard';
import { ProgressProvider } from '@/hooks/useProgress';

export default function HomePage() {
  return (
    <ProgressProvider>
      <Dashboard />
    </ProgressProvider>
  );
}
