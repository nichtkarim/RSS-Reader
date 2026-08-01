import { ArticleBrowser } from "@/components/features/articles/article-browser";

export default async function FolderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ArticleBrowser filter="all" folderId={id} />;
}
