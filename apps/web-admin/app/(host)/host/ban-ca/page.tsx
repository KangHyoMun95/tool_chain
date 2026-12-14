'use client';

import { PageContainer } from '@ant-design/pro-components';
import { FishShootingList } from '@/components/host/ban-ca/fish-shooting-list';

export default function FishShootingListPage() {
  return (
    <PageContainer title="Bắn cá — Lịch dự đoán">
      <FishShootingList />
    </PageContainer>
  );
}
