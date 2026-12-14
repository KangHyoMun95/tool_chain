'use client';

import { useEffect, useState } from 'react';
import { Alert, Button, Space, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';
import { UploadOutlined } from '@ant-design/icons';
import { fetchFishShootingSchedule, formatPercent, formatText, gameLabel, type CategoryFilter, type FishShootingItem } from '@/lib/api/fish-shooting';
import { CategorySelect } from './category-select';

const columns: ColumnsType<FishShootingItem> = [
  { title: 'STT', key: 'stt', width: 70, render: (_v, _r, i) => i + 1 },   // số thứ tự của bảng (không lưu)
  { title: 'Tên game', key: 'game', width: 160, ellipsis: true, render: (_, r) => gameLabel(r.category_name) },
  { title: 'Thời gian dự đoán', dataIndex: 'time_predict', width: 160, sorter: (a, b) => a.time_predict.localeCompare(b.time_predict), defaultSortOrder: 'ascend' },
  { title: 'Phân tích dữ liệu', dataIndex: 'analysis_percent', width: 150, render: formatPercent, sorter: (a, b) => (a.analysis_percent ?? -1) - (b.analysis_percent ?? -1) },
  { title: 'Biến động game', dataIndex: 'fluctuations', render: (v: string | null) => formatText(v) },
  { title: 'Chu kỳ nổ ước tính', dataIndex: 'circle_est_text', render: (v: string | null) => formatText(v) },
  { title: 'Mức đạn gợi ý', dataIndex: 'bullet_level_text', render: (v: string | null) => formatText(v) },
  { title: 'Độ tập trung cá', dataIndex: 'focus_level_text', render: (v: string | null) => formatText(v) },
  { title: 'Đề xuất bắn cá Boss', dataIndex: 'focus_boss_percent', width: 170, render: formatPercent, sorter: (a, b) => (a.focus_boss_percent ?? -1) - (b.focus_boss_percent ?? -1) },
];

export function FishShootingList() {
  const [category, setCategory] = useState<CategoryFilter>(null);
  const [rows, setRows] = useState<FishShootingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    fetchFishShootingSchedule(category)
      .then((r) => { if (alive) setRows(r); })
      .catch(() => { if (alive) { setRows([]); setFailed(true); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => {
      alive = false;
    };
  }, [category]);

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {failed && <Alert type="error" showIcon message="Không tải được lịch bắn cá. Vui lòng thử lại." />}
      <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
        <Space>
          <span>Game:</span>
          <CategorySelect value={category} onChange={setCategory} />
        </Space>
        <Link href="/host/ban-ca/import">
          <Button type="primary" icon={<UploadOutlined />}>Import lịch</Button>
        </Link>
      </Space>
      <Table<FishShootingItem> rowKey="fish_shooting_id" columns={columns} dataSource={rows} loading={loading} pagination={{ pageSize: 20, showSizeChanger: false }} scroll={{ x: 1100 }} />
    </Space>
  );
}
