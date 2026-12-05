import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { LESSON_IDS, getLesson } from '@/lessons/registry';
import { ProgressProvider } from '@/hooks/useProgress';
import { LessonView } from '@/lessons/LessonView';

interface LessonPageProps {
  // Next.js 15: dynamic route params arrive as a Promise.
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return LESSON_IDS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) return { title: 'Module not found · AI Builder Lab' };
  return {
    title: `${lesson.order}. ${lesson.title} · AI Builder Lab`,
    description: lesson.goal,
  };
}

export default async function LessonPage({ params }: LessonPageProps) {
  const { slug } = await params;

  if (!getLesson(slug)) notFound();

  return (
    <ProgressProvider>
      <LessonView slug={slug} />
    </ProgressProvider>
  );
}
