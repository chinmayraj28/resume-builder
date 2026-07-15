import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDataStore } from '@/lib/store';
import ResumeEditor from '@/components/ResumeEditor';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const resume = await getDataStore().getResume(id);
  return { title: resume ? `${resume.name} — resume-builder` : 'Editor — resume-builder' };
}

export default async function ResumeEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const resume = await getDataStore().getResume(id);
  if (!resume) notFound();

  return <ResumeEditor resumeId={resume.id} resumeName={resume.name} />;
}
