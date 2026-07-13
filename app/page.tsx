import type { Metadata } from 'next';
import LandingPage from '@/components/LandingPage';

export const metadata: Metadata = {
  title: 'resume-builder — live markdown resume previewer',
  description: 'Hot-reload markdown resume previewer with zoom controls, PDF export, and an HTTP API for AI-agent updates.',
};

export default function Home() {
  return <LandingPage />;
}
