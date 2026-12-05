'use client';

import { App } from 'antd';
import { CopyOutlined } from '@ant-design/icons';

const STYLE = `
.copyable-phone{cursor:pointer;display:inline-flex;align-items:center;gap:6px;max-width:100%}
.copyable-phone .copyable-phone-icon{display:none;opacity:0;transition:opacity .15s}
@media (hover:hover) and (min-width:768px){
  .copyable-phone .copyable-phone-icon{display:inline-flex}
  .copyable-phone:hover .copyable-phone-icon{opacity:.8}
}
`;

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function CopyablePhone({ value }: { value?: string | null }) {
  const { message } = App.useApp();
  if (!value) return <>—</>;

  const copy = async () => {
    if (await writeClipboard(value)) message.success('Đã sao chép số điện thoại');
    else message.error('Không sao chép được');
  };

  return (
    <>
      <style>{STYLE}</style>
      <span className="copyable-phone" onClick={copy} title="Nhấn để sao chép">
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</span>
        <CopyOutlined className="copyable-phone-icon" />
      </span>
    </>
  );
}
