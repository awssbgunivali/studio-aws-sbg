// Título de seção dos painéis do Studio, no estilo do kit: mono, com o ícone na cor de destaque ao lado.
export default function SectionTitle({ icon: IconCmp, children, as: Tag = 'h3' }) {
  return (
    <Tag className="font-[family-name:var(--font-ui-mono)] text-[13px] font-medium tracking-[0.02em] flex items-center gap-2 min-w-0">
      {IconCmp && <IconCmp className="w-4 h-4 text-ui-accent flex-shrink-0" aria-hidden="true" />}
      <span className="truncate">{children}</span>
    </Tag>
  );
}
