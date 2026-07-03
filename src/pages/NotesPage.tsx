// ============================================================
// 笔记页面
// 三栏布局：章节目录 | 笔记内容 | 浮动目录
// ============================================================

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  ChevronRight,
  Copy,
  Download,
  FileText,
  Loader2,
  BookOpen,
  AlertTriangle,
  Code,
  Lightbulb,
  List,
  Check,
  GitBranch,
} from 'lucide-react';
import { Transformer } from 'markmap-lib';
import { Markmap } from 'markmap-view';
import { useUserStore } from '@/stores/userStore';
import { usePlanStore } from '@/stores/planStore';
import { tauriNote } from '@/lib/tauri';
import type { Note, Chapter } from '@/types';

// ============================================================
// 解析笔记中的章节
// ============================================================

interface NoteSections {
  coreConcepts: string;
  codeExamples: string;
  commonMistakes: string;
  other: string[];
}

/**
 * 将 markdown 内容按标题拆分为三个已知章节 + 其他章节
 */
function parseNoteSections(markdown: string): NoteSections {
  const sections: { heading: string; content: string }[] = [];
  const lines = markdown.split('\n');
  let currentHeading = '';
  let currentLines: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)/);
    if (headingMatch) {
      if (currentHeading) {
        sections.push({ heading: currentHeading, content: currentLines.join('\n').trim() });
      }
      currentHeading = headingMatch[1].trim();
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }
  if (currentHeading) {
    sections.push({ heading: currentHeading, content: currentLines.join('\n').trim() });
  }

  const result: NoteSections = {
    coreConcepts: '',
    codeExamples: '',
    commonMistakes: '',
    other: [],
  };

  for (const sec of sections) {
    const h = sec.heading;
    if (h.includes('核心概念') || h.includes('Core Concept')) {
      result.coreConcepts = sec.content;
    } else if (h.includes('代码示例') || h.includes('Code Example')) {
      result.codeExamples = sec.content;
    } else if (h.includes('易错点') || h.includes('Common Mist')) {
      result.commonMistakes = sec.content;
    } else {
      result.other.push(`## ${sec.heading}\n\n${sec.content}`);
    }
  }

  return result;
}

/**
 * 从 markdown 中提取所有标题（用于目录）
 */
function extractHeadings(markdown: string): { level: number; text: string; id: string }[] {
  const headings: { level: number; text: string; id: string }[] = [];
  const lines = markdown.split('\n');
  for (const line of lines) {
    const m = line.match(/^(#{1,3})\s+(.+)/);
    if (m) {
      const text = m[2].trim();
      const id = text
        .replace(/[^\w\u4e00-\u9fff]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase();
      headings.push({ level: m[1].length, text, id });
    }
  }
  return headings;
}

/**
 * 将文本渲染为预格式化的 Markdown 风格块
 */
function MarkdownBlock({ content }: { content: string }) {
  if (!content) return null;

  // 简单识别代码块和内联代码
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2">
      {parts.map((part, i) => {
        if (part.startsWith('```')) {
          const codeContent = part.replace(/```\w*\n?/, '').replace(/```$/, '');
          return (
            <pre
              key={i}
              className="overflow-x-auto rounded-lg border border-ctp-surface0 bg-ctp-base p-3 text-sm text-ctp-text"
            >
              <code>{codeContent}</code>
            </pre>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap text-sm leading-relaxed text-ctp-text">
            {part}
          </p>
        );
      })}
    </div>
  );
}

// ============================================================
// 章节目录项
// ============================================================

interface ChapterNode {
  chapter: Chapter;
  note: Note | null;
}

// ============================================================
// 主组件
// ============================================================

export default function NotesPage() {
  const { activeUser } = useUserStore();
  const { activePlan, chapters, fetchPlans } = usePlanStore();
  const contentRef = useRef<HTMLDivElement>(null);

  const [isLoadingPlans, setIsLoadingPlans] = useState(true);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [notesMap, setNotesMap] = useState<Record<string, Note[]>>({});
  const [copySuccess, setCopySuccess] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [viewMode, setViewMode] = useState<'markdown' | 'mindmap'>('markdown');
  const mindmapRef = useRef<HTMLDivElement>(null);
  const markmapInstanceRef = useRef<Markmap | null>(null);

  // ========================
  // 首次加载
  // ========================
  useEffect(() => {
    const load = async () => {
      if (!activeUser) {
        setIsLoadingPlans(false);
        return;
      }
      setIsLoadingPlans(true);
      try {
        await fetchPlans(activeUser.id);
      } catch {
        // 静默处理
      } finally {
        setIsLoadingPlans(false);
      }
    };
    load();
  }, [activeUser, fetchPlans]);

  // ========================
  // 构建章节树（含笔记状态）
  // ========================
  const chapterNodes = useMemo<ChapterNode[]>(() => {
    return chapters.map((ch) => ({
      chapter: ch,
      note: notesMap[ch.id]?.[0] ?? null,
    }));
  }, [chapters, notesMap]);

  // ========================
  // 选中章节后加载笔记
  // ========================
  const handleSelectChapter = useCallback(
    async (chapterId: string) => {
      if (selectedChapterId === chapterId) return;
      setSelectedChapterId(chapterId);

      // 如果已经加载过则跳过
      if (notesMap[chapterId]) return;

      setIsLoadingNotes(true);
      try {
        const notes = await tauriNote.getNotes(chapterId);
        setNotesMap((prev) => ({ ...prev, [chapterId]: notes }));
      } catch {
        setNotesMap((prev) => ({ ...prev, [chapterId]: [] }));
      } finally {
        setIsLoadingNotes(false);
      }
    },
    [selectedChapterId, notesMap],
  );

  // ========================
  // 当前选中的笔记
  // ========================
  const selectedNote = useMemo<Note | null>(() => {
    if (!selectedChapterId) return null;
    return notesMap[selectedChapterId]?.[0] ?? null;
  }, [selectedChapterId, notesMap]);

  // 解析笔记章节
  const noteSections = useMemo<NoteSections | null>(() => {
    if (!selectedNote) return null;
    return parseNoteSections(selectedNote.markdownContent);
  }, [selectedNote]);

  // 提取标题用于目录
  const headings = useMemo(() => {
    if (!selectedNote) return [];
    return extractHeadings(selectedNote.markdownContent);
  }, [selectedNote]);

  // 获取选中的章节对象
  const selectedChapter = useMemo(() => {
    if (!selectedChapterId) return null;
    return chapters.find((c) => c.id === selectedChapterId) ?? null;
  }, [selectedChapterId, chapters]);

  // ========================
  // 工具栏操作
  // ========================

  /** 复制全部笔记内容 */
  const handleCopyAll = useCallback(async () => {
    if (!selectedNote) return;
    try {
      await navigator.clipboard.writeText(selectedNote.markdownContent);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      // 静默处理
    }
  }, [selectedNote]);

  /** 导出 .md 文件 */
  const handleExport = useCallback(async () => {
    if (!selectedNote) return;
    try {
      const result = await tauriNote.exportNote(selectedNote.id);
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 2000);
      // result 为导出路径，若在 Tauri 中可用，可考虑后续提示
      console.log('笔记已导出至:', result);
    } catch {
      // 静默处理
    }
  }, [selectedNote]);

  /** 滚动到指定标题 */
  const scrollToHeading = useCallback((id: string) => {
    const el = document.getElementById(`heading-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // ========================
  // markmap 思维导图
  // ========================
  useEffect(() => {
    if (viewMode !== 'mindmap' || !selectedNote || !mindmapRef.current) return;

    // 销毁旧实例
    if (markmapInstanceRef.current) {
      markmapInstanceRef.current.destroy();
      markmapInstanceRef.current = null;
    }

    const timer = setTimeout(() => {
      if (!mindmapRef.current) return;
      try {
        const transformer = new Transformer();
        const { root } = transformer.transform(selectedNote.markdownContent);
        markmapInstanceRef.current = Markmap.create(mindmapRef.current, {}, root);
      } catch (err) {
        console.error('思维导图渲染失败:', err);
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      if (markmapInstanceRef.current) {
        markmapInstanceRef.current.destroy();
        markmapInstanceRef.current = null;
      }
    };
  }, [viewMode, selectedNote]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      if (markmapInstanceRef.current) {
        markmapInstanceRef.current.destroy();
        markmapInstanceRef.current = null;
      }
    };
  }, []);

  // ========================
  // 加载状态
  // ========================
  if (isLoadingPlans) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex items-center gap-2 text-ctp-subtext0">
          <Loader2 size={20} className="animate-spin" />
          <span>加载中...</span>
        </div>
      </div>
    );
  }

  // ========================
  // 无活跃用户
  // ========================
  if (!activeUser) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
        <FileText className="h-12 w-12 text-ctp-overlay0" />
        <p className="text-ctp-subtext0">请先创建学习档案</p>
      </div>
    );
  }

  // ========================
  // 无学习计划
  // ========================
  if (!activePlan) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
        <BookOpen className="h-12 w-12 text-ctp-overlay0" />
        <p className="text-ctp-subtext0">暂无学习计划，请先完成需求澄清</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* ====== 主体区域（三栏） ====== */}
      <div className="flex flex-1 overflow-hidden">
        {/* ====== 左侧：章节目录（240px） ====== */}
        <aside className="w-[240px] shrink-0 overflow-y-auto border-r border-ctp-surface1 bg-ctp-mantle">
          <div className="p-3">
            <h3 className="mb-2 flex items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-ctp-overlay1">
              <List size={14} />
              笔记目录
            </h3>

            {chapterNodes.length === 0 ? (
              <div className="px-2 py-4 text-center text-xs text-ctp-overlay0">
                暂无章节
              </div>
            ) : (
              <div className="space-y-0.5">
                {chapterNodes.map((node) => {
                  const isSelected = node.chapter.id === selectedChapterId;
                  const hasNote = node.note !== null;

                  return (
                    <button
                      key={node.chapter.id}
                      onClick={() => handleSelectChapter(node.chapter.id)}
                      disabled={!hasNote}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? 'bg-ctp-surface0/70 text-ctp-blue'
                          : hasNote
                            ? 'text-ctp-subtext1 hover:bg-ctp-surface0 hover:text-ctp-text'
                            : 'cursor-default text-ctp-overlay0'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <ChevronRight
                          size={14}
                          className={`mt-0.5 shrink-0 transition-transform ${
                            isSelected ? 'rotate-90 text-ctp-blue' : 'text-ctp-overlay0'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{node.chapter.title}</div>
                          <div className="mt-0.5 text-[11px] text-ctp-overlay0">
                            {hasNote && node.note?.createdAt
                              ? new Date(node.note.createdAt).toLocaleDateString('zh-CN', {
                                  year: 'numeric',
                                  month: '2-digit',
                                  day: '2-digit',
                                })
                              : node.chapter.status === 'completed'
                                ? '已学完'
                                : node.chapter.status === 'in_progress'
                                  ? '学习中'
                                  : '未学习'}
                          </div>
                        </div>
                        {hasNote && (
                          <FileText size={12} className="mt-1 shrink-0 text-ctp-green" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* ====== 中间：笔记内容（flex） ====== */}
        <main ref={contentRef} className="flex-1 overflow-y-auto">
          {isLoadingNotes ? (
            <div className="flex h-full items-center justify-center">
              <div className="flex items-center gap-2 text-ctp-subtext0">
                <Loader2 size={20} className="animate-spin" />
                <span>加载笔记...</span>
              </div>
            </div>
          ) : selectedNote && viewMode === 'mindmap' ? (
            <div className="flex h-full flex-col">
              <div className="p-4 pb-0">
                <h1 className="text-xl font-bold text-ctp-text">
                  {selectedChapter?.title ?? '笔记'} — 思维导图
                </h1>
              </div>
              <div className="flex-1 p-4">
                <div
                  ref={mindmapRef}
                  className="h-full w-full rounded-lg border border-ctp-surface0 bg-ctp-base"
                  style={{ minHeight: '400px' }}
                />
              </div>
            </div>
          ) : selectedNote && noteSections ? (
            <div className="mx-auto max-w-3xl p-6">
              {/* 笔记标题 */}
              <div className="mb-6">
                <h1 className="text-xl font-bold text-ctp-text">
                  {selectedChapter?.title ?? '笔记'}
                </h1>
                <p className="mt-1 text-xs text-ctp-overlay0">
                  创建于{' '}
                  {new Date(selectedNote.createdAt).toLocaleDateString('zh-CN', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>

              <div className="space-y-8">
                {/* 核心概念 */}
                <section id="heading-核心概念">
                  <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-ctp-blue">
                    <Lightbulb size={18} />
                    🔵 核心概念
                  </h2>
                  <div className="rounded-lg border border-ctp-surface0 bg-ctp-mantle p-4">
                    {noteSections.coreConcepts ? (
                      <MarkdownBlock content={noteSections.coreConcepts} />
                    ) : (
                      <p className="text-sm italic text-ctp-overlay0">暂无内容</p>
                    )}
                  </div>
                </section>

                {/* 代码示例 */}
                <section id="heading-代码示例">
                  <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-ctp-green">
                    <Code size={18} />
                    🟢 代码示例
                  </h2>
                  <div className="rounded-lg border border-ctp-surface0 bg-ctp-mantle p-4">
                    {noteSections.codeExamples ? (
                      <MarkdownBlock content={noteSections.codeExamples} />
                    ) : (
                      <p className="text-sm italic text-ctp-overlay0">暂无内容</p>
                    )}
                  </div>
                </section>

                {/* 易错点 */}
                <section id="heading-易错点">
                  <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-ctp-yellow">
                    <AlertTriangle size={18} />
                    🟡 易错点
                  </h2>
                  <div className="rounded-lg border border-ctp-surface0 bg-ctp-mantle p-4">
                    {noteSections.commonMistakes ? (
                      <MarkdownBlock content={noteSections.commonMistakes} />
                    ) : (
                      <p className="text-sm italic text-ctp-overlay0">暂无内容</p>
                    )}
                  </div>
                </section>

                {/* 其他章节 */}
                {noteSections.other.length > 0 && (
                  <div className="space-y-6">
                    {noteSections.other.map((content, i) => {
                      const headingMatch = content.match(/^##\s+(.+)/);
                      const headingText = headingMatch?.[1] ?? `其他 ${i + 1}`;
                      const headingId = headingText
                        .replace(/[^\w\u4e00-\u9fff]+/g, '-')
                        .replace(/^-|-$/g, '')
                        .toLowerCase();
                      const body = content.replace(/^##\s+.+\n\n/, '');
                      return (
                        <section key={i} id={`heading-${headingId}`}>
                          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-ctp-mauve">
                            <FileText size={18} />
                            {headingText}
                          </h2>
                          <div className="rounded-lg border border-ctp-surface0 bg-ctp-mantle p-4">
                            {body ? (
                              <MarkdownBlock content={body} />
                            ) : (
                              <p className="text-sm italic text-ctp-overlay0">暂无内容</p>
                            )}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : selectedChapterId && !selectedNote ? (
            // 已选章节但无笔记
            <div className="flex h-full flex-col items-center justify-center gap-3">
              <FileText size={32} className="text-ctp-overlay0" />
              <p className="text-sm text-ctp-subtext0">该章节暂无笔记</p>
            </div>
          ) : (
            // 未选择任何章节
            <div className="flex h-full flex-col items-center justify-center gap-3">
              <BookOpen size={32} className="text-ctp-overlay0" />
              <p className="text-sm text-ctp-subtext0">请从左侧选择一个章节查看笔记</p>
            </div>
          )}
        </main>

        {/* ====== 右侧：浮动目录（200px） ====== */}
        {selectedNote && headings.length > 0 && (
          <aside className="w-[200px] shrink-0 border-l border-ctp-surface1 bg-ctp-mantle">
            <div className="sticky top-0 p-3">
              <h3 className="mb-2 flex items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-ctp-overlay1">
                <List size={14} />
                目录
              </h3>
              <nav className="space-y-0.5">
                {headings.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => scrollToHeading(h.id)}
                    className={`block w-full rounded px-2 py-1 text-left text-xs transition-colors hover:bg-ctp-surface0 hover:text-ctp-text ${
                      h.level === 1
                        ? 'font-medium text-ctp-subtext1'
                        : h.level === 2
                          ? 'pl-4 text-ctp-subtext0'
                          : 'pl-6 text-ctp-overlay0'
                    }`}
                  >
                    {h.text}
                  </button>
                ))}
              </nav>
            </div>
          </aside>
        )}
      </div>

      {/* ====== 底部工具栏 ====== */}
      {selectedNote && (
        <div className="flex items-center justify-between gap-2 border-t border-ctp-surface1 bg-ctp-mantle px-4 py-2.5">
          {/* 左侧：视图切换 */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setViewMode('markdown')}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'markdown'
                  ? 'border-ctp-blue bg-ctp-blue/10 text-ctp-blue'
                  : 'border-ctp-surface2 text-ctp-subtext0 hover:bg-ctp-surface0 hover:text-ctp-text'
              }`}
            >
              <FileText size={14} />
              Markdown
            </button>
            <button
              onClick={() => setViewMode('mindmap')}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'mindmap'
                  ? 'border-ctp-blue bg-ctp-blue/10 text-ctp-blue'
                  : 'border-ctp-surface2 text-ctp-subtext0 hover:bg-ctp-surface0 hover:text-ctp-text'
              }`}
            >
              <GitBranch size={14} />
              思维导图
            </button>
          </div>

          {/* 右侧：操作按钮 */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyAll}
              className="flex items-center gap-1.5 rounded-lg border border-ctp-surface2 px-3 py-1.5 text-xs font-medium text-ctp-subtext0 transition-colors hover:bg-ctp-surface0 hover:text-ctp-text"
            >
              {copySuccess ? (
                <Check size={14} className="text-ctp-green" />
              ) : (
                <Copy size={14} />
              )}
              {copySuccess ? '已复制' : '复制全部'}
            </button>
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 rounded-lg border border-ctp-surface2 px-3 py-1.5 text-xs font-medium text-ctp-subtext0 transition-colors hover:bg-ctp-surface0 hover:text-ctp-text"
            >
              {exportSuccess ? (
                <Check size={14} className="text-ctp-green" />
              ) : (
                <Download size={14} />
              )}
              {exportSuccess ? '已导出' : '导出 .md'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
