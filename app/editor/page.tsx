import type { Metadata } from 'next';
import EditorPanel from '@/components/EditorPanel';

export const metadata: Metadata = {
  title: 'Editor — resume-builder',
};

export default function EditorPage() {
  return <EditorPanel />;
}
