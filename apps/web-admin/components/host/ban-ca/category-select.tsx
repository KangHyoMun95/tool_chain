'use client';

import { Select } from 'antd';
import { useFishShootingCategories, type CategoryFilter } from '@/lib/api/fish-shooting';

// "Tất cả" = xem mọi category của lobby BẮN CÁ (không có lịch dùng chung). Danh sách lấy từ API, khóa theo category_id.
const ALL = '__all__';

export function CategorySelect({ value, onChange, style }: { value: CategoryFilter; onChange: (v: CategoryFilter) => void; style?: React.CSSProperties }) {
  const { data, isLoading } = useFishShootingCategories();
  return (
    <Select
      value={value ?? ALL}
      onChange={(v) => onChange(v === ALL ? null : v)}
      loading={isLoading}
      style={{ minWidth: 220, ...style }}
      options={[{ value: ALL, label: 'Tất cả' }, ...(data ?? []).map((c) => ({ value: c.id, label: c.name }))]}
    />
  );
}
