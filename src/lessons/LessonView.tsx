'use client';

import { notFound } from 'next/navigation';

import { getLesson } from '@/lessons/registry';
import { getLessonComponent } from '@/lessons/components';

/**
 * Client-side resolver. The server route only passes a slug, because lesson
 * metadata carries a React component and an icon — neither is serializable
 * across the server/client boundary.
 */
export function LessonView({ slug }: { slug: string }) {
  const lesson = getLesson(slug);
  const Component = getLessonComponent(slug);

  if (!lesson || !Component) notFound();

  return <Component lesson={lesson} />;
}
