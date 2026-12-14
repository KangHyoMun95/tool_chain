'use client';

import { useRef, useState } from 'react';
import { Alert, App, Button, InputNumber, Space, Table, Tag, Typography, Upload } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { InboxOutlined } from '@ant-design/icons';
import {
  createNameResolver, FISH_SHOOTING_COLUMNS, FISH_SHOOTING_GAMES, fishShootingColumnLabel,
  type FishShootingDataKey, type FishShootingParsed,
} from '@toolhackchain/shared';
import { FishShootingImportError, gameLabel, importFishShootingFile, useFishShootingCategories } from '@/lib/api/fish-shooting';

type PreviewRow = FishShootingParsed['preview'][number];
const KEYS = (Object.keys(FISH_SHOOTING_COLUMNS) as (keyof typeof FISH_SHOOTING_COLUMNS)[]).filter((k): k is FishShootingDataKey => k !== 'stt');

export function FishShootingImport() {
  const { message, modal } = App.useApp();
  const { data: categories, isError: categoriesFailed } = useFishShootingCategories();
  const gameNames = (categories ?? []).map((c) => c.name);
  const resolveGame = createNameResolver(FISH_SHOOTING_GAMES, (categories ?? []).map((c) => c.code));
  const [file, setFile] = useState<File | null>(null);
  const [headerRow, setHeaderRow] = useState(1);   // số dòng chứa header trong file (1 = dòng đầu); các dòng phía trên bị bỏ qua
  const readSeq = useRef(0);   // bỏ kết quả đọc cũ khi đổi file / dòng header liên tiếp
  const [serverIssues, setServerIssues] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<FishShootingParsed | null>(null);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);

  const fileIssues = parsed?.issues.filter((i) => i.row === null || parsed.preview.length === 0) ?? [];
  const blocked = !parsed || parsed.issues.length > 0 || parsed.rows.length === 0;

  async function readFile(file: File, header: number) {
    const seq = ++readSeq.current;
    setReading(true);
    setFileName(file.name);
    setFile(file);
    setServerIssues([]);
    setParsed(null);
    try {
      // Tải thư viện đọc bảng tính khi cần (không đưa vào bundle trang khác).
      const { readFishShootingFile } = await import('@toolhackchain/shared/fish-shooting-file');
      const result = readFishShootingFile(await file.arrayBuffer(), resolveGame, header);
      if (seq === readSeq.current) setParsed(result);
    } finally {
      if (seq === readSeq.current) setReading(false);
    }
  }

  function confirmImport() {
    if (!parsed || blocked || !file) return;
    const games = [...new Set(parsed.rows.map((r) => gameLabel(r.data.game)))];
    modal.confirm({
      title: `Thay thế lịch của ${games.length} game?`,
      content: `Import sẽ THAY THẾ lịch bắn cá đang hiệu lực của: ${games.join(', ')} bằng ${parsed.rows.length} dòng trong file ${fileName}. Game không có trong file giữ nguyên.`,
      okText: 'Import',
      cancelText: 'Hủy',
      onOk: async () => {
        setImporting(true);
        try {
          const res = await importFishShootingFile(file, headerRow);
          setServerIssues([]);
          message.success(`Đã import ${res.rows} dòng cho ${res.categories} game (thay thế ${res.replaced} dòng cũ).`);
        } catch (e) {
          if (e instanceof FishShootingImportError) {
            // Server đọc lại file và vẫn thấy lỗi: chưa ghi gì.
            setServerIssues(e.issues.map((i) => (i.row === null ? i.reason : `Dòng ${i.row}${i.column ? ` (${i.column})` : ''}: ${i.reason}`)));
            message.error('Server từ chối file: còn dòng lỗi, chưa ghi gì.');
          } else message.error('Import thất bại. Vui lòng thử lại.');
        } finally {
          setImporting(false);
        }
      },
    });
  }

  const columns: ColumnsType<PreviewRow> = [
    { title: 'Dòng', dataIndex: 'row', width: 70 },
    ...KEYS.map((k) => ({
      title: fishShootingColumnLabel(k),
      key: k,
      render: (_: unknown, r: PreviewRow) => {
        const bad = r.issues.find((i) => i.column === fishShootingColumnLabel(k));
        return bad ? <Typography.Text type="danger">{r.cells[k] || '(trống)'}</Typography.Text> : r.cells[k] || '—';
      },
    })),
    {
      title: 'Kết quả',
      key: 'status',
      width: 320,
      render: (_, r) => r.issues.length === 0
        ? <Tag color="green">Hợp lệ</Tag>
        : <Space direction="vertical" size={2}>{r.issues.map((i, n) => <Typography.Text key={n} type="danger">{i.column}: {i.reason}</Typography.Text>)}</Space>,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Alert
        type="warning"
        showIcon
        message="Import sẽ THAY THẾ lịch hiện tại của MỌI game có trong file."
        description={`Cột "Tên game" của mỗi dòng bắt buộc là một game của lobby BẮN CÁ (tên tiếng Việt, tiếng Anh hoặc mã; không phân biệt hoa / thường / dấu): ${gameNames.join(', ') || 'đang tải...'}. Game không có trong file giữ nguyên. Lịch cũ không bị xóa, chỉ được đánh dấu đã thay thế. Chỉ "Tên game" và "Thời gian dự đoán" bắt buộc có giá trị; các cột còn lại để trống sẽ hiển thị "—".`}
      />
      <Space>
        <span>Dòng chứa header trong file:</span>
        <InputNumber
          min={1}
          max={1000}
          precision={0}
          value={headerRow}
          disabled={reading || importing}
          onChange={(v) => {
            const next = typeof v === 'number' && v >= 1 ? Math.floor(v) : 1;
            setHeaderRow(next);
            if (file) void readFile(file, next);   // đọc lại file đã chọn với dòng header mới
          }}
        />
        <Typography.Text type="secondary">Mặc định 1. Các dòng phía trên dòng header bị bỏ qua.</Typography.Text>
      </Space>
      <Upload.Dragger
        accept=".xlsx,.xls,.csv"
        maxCount={1}
        showUploadList={false}
        beforeUpload={(file) => {
          void readFile(file, headerRow);
          return false;
        }}
        disabled={reading || !categories}
      >
        <p className="ant-upload-drag-icon"><InboxOutlined /></p>
        <p className="ant-upload-text">{reading ? 'Đang đọc file...' : (fileName ?? 'Chọn hoặc kéo thả file (xlsx, xls, csv)')}</p>
        <p className="ant-upload-hint">Dòng header (mặc định dòng 1) gồm: {Object.values(FISH_SHOOTING_COLUMNS).map((c) => c.title).join(' | ')}</p>
      </Upload.Dragger>

      {categoriesFailed && <Alert type="error" showIcon message="Không tải được danh sách game. Tải lại trang để thử lại." />}
      {serverIssues.map((t, n) => <Alert key={`s${n}`} type="error" showIcon message={t} />)}
      {fileIssues.map((i, n) => (
        <Alert key={n} type="error" showIcon message={i.row === null ? i.reason : `Dòng ${i.row}: ${i.reason}`} />
      ))}

      {parsed && parsed.preview.length > 0 && (
        <>
          <Space>
            <Tag color="green">{parsed.rows.length} dòng hợp lệ</Tag>
            <Tag color={parsed.issues.length ? 'red' : 'default'}>{parsed.issues.length} lỗi</Tag>
          </Space>
          {parsed.issues.length > 0 && <Alert type="error" showIcon message="File còn dòng lỗi: sửa file rồi chọn lại để có thể import." />}
          <Table<PreviewRow>
            rowKey="row"
            size="small"
            columns={columns}
            dataSource={parsed.preview}
            pagination={{ pageSize: 20, showSizeChanger: false }}
            onRow={(r) => ({ style: r.issues.length ? { background: 'rgba(255,77,79,0.10)' } : undefined })}
            scroll={{ x: 1300 }}
          />
        </>
      )}

      <Button type="primary" disabled={blocked} loading={importing} onClick={confirmImport}>
        Import
      </Button>
    </Space>
  );
}
