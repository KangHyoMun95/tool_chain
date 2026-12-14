import { FishShootingCategoryView } from '@/src/components/FishShootingCategoryView';

export default function FishShootingCategoryPage({ params }: { params: { categoryId: string } }) {
  return <FishShootingCategoryView categoryId={params.categoryId} />;
}
