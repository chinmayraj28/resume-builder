import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getResume, initDB } from '@/lib/db';
import ResumeEditor from '@/components/ResumeEditor';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const resume = getResume(id);
  return { title: resume ? `${resume.name} — resume-builder` : 'Editor — resume-builder' };
}

export default async function ResumeEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  initDB();
  const resume = getResume(id);
  if (!resume) notFound();

  return <ResumeEditor resumeId={resume.id} resumeName={resume.name} />;
}
