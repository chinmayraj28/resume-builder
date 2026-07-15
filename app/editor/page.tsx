import type { Metadata } from 'next';
import ResumeDashboard from '@/components/ResumeDashboard';
import SignOutButton from '@/components/SignOutButton';
import { APP_MODE } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Resume Library — resume-builder',
};

export default function EditorPage() {
  // Sign-out only in hosted mode; solo self-host has no auth.
  return <ResumeDashboard authSlot={APP_MODE === 'hosted' ? <SignOutButton /> : null} />;
}
