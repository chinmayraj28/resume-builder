import type { Metadata } from 'next';
import ResumeDashboard from '@/components/ResumeDashboard';

export const metadata: Metadata = {
  title: 'Resume Library — resume-builder',
};

export default function EditorPage() {
  return <ResumeDashboard />;
}
