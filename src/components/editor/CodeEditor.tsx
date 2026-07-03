// ============================================================
// Monaco Editor 封装组件
// 提供 Python 语法高亮、Monokai 主题、200px 固定高度
// ============================================================

import { useCallback } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  language?: string;
  disabled?: boolean;
}

export default function CodeEditor({
  value,
  onChange,
  language = 'python',
  disabled = false,
}: CodeEditorProps) {
  const handleMount: OnMount = useCallback((_editor, monaco) => {
    // 定义 Monokai 主题
    monaco.editor.defineTheme('monokai-custom', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '88846F', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'F92672' },
        { token: 'string', foreground: 'E6DB74' },
        { token: 'number', foreground: 'AE81FF' },
        { token: 'type', foreground: '66D9EF' },
        { token: 'function', foreground: 'A6E22E' },
        { token: 'variable', foreground: 'F8F8F2' },
      ],
      colors: {
        'editor.background': '#1E1E2E',
        'editor.foreground': '#F8F8F2',
        'editor.lineHighlightBackground': '#2D2D44',
        'editor.selectionBackground': '#3A3A5C',
        'editorCursor.foreground': '#F8F8F2',
        'editorLineNumber.foreground': '#6272A4',
        'editorLineNumber.activeForeground': '#F8F8F2',
        'editorIndentGuide.background': '#2D2D44',
      },
    });
    monaco.editor.setTheme('monokai-custom');
  }, []);

  return (
    <div className="overflow-hidden rounded-lg border border-ctp-surface1">
      <Editor
        height="200px"
        language={language}
        value={value}
        onChange={(v) => onChange?.(v ?? '')}
        onMount={handleMount}
        options={{
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          lineNumbers: 'on',
          renderLineHighlight: 'line',
          readOnly: disabled,
          tabSize: 4,
          insertSpaces: true,
          wordWrap: 'on',
          automaticLayout: true,
          padding: { top: 8, bottom: 8 },
          scrollbar: {
            vertical: 'hidden',
            horizontal: 'auto',
          },
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          overviewRulerBorder: false,
        }}
      />
    </div>
  );
}
