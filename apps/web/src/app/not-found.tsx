import Link from 'next/link';
import { Button } from '../components/ui/button';
import { ShieldAlert } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-center font-sans">
      <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-4 shadow-sm">
        <ShieldAlert className="w-6 h-6" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight">404 - Page Not Found</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mt-2 mb-6">
        The requested resource, verification dossier, or role portal route does not exist.
      </p>
      <Link href="/dashboard">
        <Button className="bg-slate-900 hover:bg-black text-white dark:bg-white dark:text-slate-950 text-xs px-4 h-9 rounded-lg">
          Return to Dashboard
        </Button>
      </Link>
    </div>
  );
}
