import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Send, Trash2, X } from 'lucide-react';
import { Dialog, useConfirm } from '../ui/Dialog';
import { useToast } from '../Toast';
import { relativeTime } from '../../utils/projectTitle';
import {
  CATEGORIES, EMPTY_TASK, KINDS, MAX_IMAGE_MB, PRIORITIES, STATUS, addComment, checkImage, deleteComment, deleteImage, deleteTask, dueState, listComments, listImages,
  nextMoves, saveTask, setTaskStatus, subscribeTasks, uploadImage,
} from '../../lib/tasks';

const FIELDS = ['title', 'description', 'kind', 'category', 'priority', 'due_date', 'assignee_id', 'folder_id'];
const DUE_TEXT = { late: 'Prazo vencido', today: 'Vence hoje', soon: 'Vence em breve' };
const norm = (v) => (v === undefined || v === '' ? null : v);
const sameFields = (a, b) => FIELDS.every((k) => norm(a?.[k]) === norm(b?.[k]));

/** Foto (ou iniciais) de alguém da equipe */
export function Avatar({ person, size = 'w-6 h-6' }) {
  const initials = (person?.name || '?').split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span className={`inline-flex items-center justify-center overflow-hidden flex-shrink-0 rounded-full text-[10px] font-semibold bg-ui-accent text-ui-accent-ink ${size}`} title={person?.name}>
      {person?.avatarUrl ? <img src={person.avatarUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : initials}
    </span>
  );
}

/**
 * Tarefa aberta: campos à esquerda (título, descrição, imagens e comentários) e, à direita, a situação com os botões
 * de mudar (a aprovação é do líder), tipo, categoria, responsável e projeto. Tarefa nova (`task` sem id): as imagens
 * escolhidas esperam e sobem junto ao criar; os comentários aparecem depois de criada.
 */
export default function TaskDialog({ open, task, team, folders, me, onClose, onSaved, onDeleted }) {
  const confirm = useConfirm();
  const { showToast } = useToast();
  const fileRef = useRef(null);
  const isNew = !task?.id;
  const isLeader = me?.role === 'leader';
  const [draft, setDraft] = useState(EMPTY_TASK);
  const [images, setImages] = useState([]); // salvas: { id, path, url, ... }; pendentes (tarefa nova): { pending, file, url }
  const [comments, setComments] = useState(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState('');
  const blobUrls = useRef([]);

  const people = new Map(team.map((p) => [p.id, p]));
  const who = (id) => (id === me?.id ? { ...people.get(id), name: 'Você' } : people.get(id));

  useEffect(() => {
    if (!open) return undefined;
    setDraft({ ...EMPTY_TASK, ...task });
    setComment('');
    setImages([]);
    setComments(isNew ? [] : null);
    if (isNew) return undefined;
    let alive = true;
    listImages(task.id).then((list) => alive && setImages(list)).catch(() => {});
    listComments(task.id).then((list) => alive && setComments(list)).catch(() => alive && setComments([]));
    // Tempo real: comentários e imagens de outras pessoas aparecem sem recarregar (os próprios já entram na hora)
    const stop = subscribeTasks((table, { eventType, new: row, old }) => {
      if (!alive) return;
      if (table === 'studio_task_comments') {
        if (eventType === 'INSERT' && row.task_id === task.id) setComments((c) => (c?.some((x) => x.id === row.id) ? c : [...(c ?? []), row]));
        if (eventType === 'DELETE') setComments((c) => c?.filter((x) => x.id !== old.id) ?? c);
      }
      if (table === 'studio_task_files') {
        if (eventType === 'INSERT' && row.task_id === task.id) listImages(task.id).then((list) => alive && setImages(list)).catch(() => {});
        if (eventType === 'DELETE') setImages((list) => list.filter((x) => x.pending || x.id !== old.id));
      }
    });
    return () => { alive = false; stop(); };
    // Recarrega só ao abrir outra tarefa (salvar devolve a mesma, com updated_at novo)
  }, [open, task?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Libera as prévias locais das imagens que ainda não subiram (ao fechar ou trocar de tarefa)
  useEffect(() => () => { blobUrls.current.forEach((u) => URL.revokeObjectURL(u)); blobUrls.current = []; }, [open, task?.id]);

  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const dirty = isNew ? Boolean(draft.title.trim() || draft.description.trim() || images.length) : !sameFields(draft, task);

  async function close() {
    if (dirty && !(await confirm({ title: 'Descartar as alterações?', description: 'O que você mudou nesta tarefa ainda não foi salvo.', confirmLabel: 'Descartar', danger: true }))) return;
    onClose();
  }

  async function save() {
    if (!draft.title.trim()) { showToast('Dê um título para a tarefa.', 'error'); return; }
    setBusy('save');
    try {
      const row = await saveTask({ ...draft, id: task?.id });
      if (isNew) {
        const pending = images.filter((i) => i.pending);
        let failed = 0;
        for (const img of pending) {
          try { await uploadImage(row.id, img.file); } catch { failed += 1; }
        }
        if (failed) showToast(`${failed} ${failed === 1 ? 'imagem não subiu' : 'imagens não subiram'}. Abra a tarefa e tente de novo.`, 'error');
        onSaved({ ...row, comment_count: 0, image_count: pending.length - failed });
        showToast('Tarefa criada.');
      } else {
        onSaved(row);
        showToast('Tarefa salva.');
      }
    } catch (e) {
      showToast(`Não foi possível salvar: ${e.message}`, 'error');
    }
    setBusy('');
  }

  async function move(status) {
    if (dirty && !(await confirm({ title: 'Salvar antes?', description: 'Há alterações não salvas nos campos. Mudar a situação agora não as salva.', confirmLabel: 'Mudar mesmo assim' }))) return;
    setBusy(status);
    try {
      // "Pedir ajustes": o que estiver escrito no comentário vai junto, para o responsável saber o que mudar
      if (task.status === 'review' && status === 'doing' && comment.trim()) await sendComment();
      const row = await setTaskStatus(task.id, status);
      onSaved(row);
      showToast(`Tarefa em "${STATUS[status].label}".`);
    } catch (e) {
      showToast(`Não foi possível mudar: ${e.message}`, 'error');
    }
    setBusy('');
  }

  async function remove() {
    const ok = await confirm({ title: `Excluir "${task.title}"?`, description: 'A tarefa, os comentários e as imagens são apagados. Essa ação não pode ser desfeita.', confirmLabel: 'Excluir', danger: true });
    if (!ok) return;
    setBusy('delete');
    try {
      await deleteTask(task.id);
      onDeleted(task.id);
      showToast('Tarefa excluída.');
    } catch (e) {
      showToast(`Não foi possível excluir: ${e.message}`, 'error');
    }
    setBusy('');
  }

  async function addFiles(files) {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    for (const file of list) {
      const problem = checkImage(file);
      if (problem) { showToast(problem, 'error'); continue; }
      if (isNew) {
        const url = URL.createObjectURL(file);
        blobUrls.current.push(url);
        setImages((prev) => [...prev, { id: crypto.randomUUID(), pending: true, file, name: file.name, url }]);
        continue;
      }
      setBusy('upload');
      try {
        const img = await uploadImage(task.id, file);
        setImages((prev) => [...prev, img]);
        onSaved({ ...task, image_count: (task.image_count ?? 0) + 1 }, { local: true });
      } catch (e) {
        showToast(`Não foi possível enviar "${file.name}": ${e.message}`, 'error');
      }
      setBusy('');
    }
  }

  async function removeImage(img) {
    if (img.pending) { setImages((prev) => prev.filter((i) => i.id !== img.id)); return; }
    if (!(await confirm({ title: 'Remover a imagem?', confirmLabel: 'Remover', danger: true }))) return;
    try {
      await deleteImage(img);
      setImages((prev) => prev.filter((i) => i.id !== img.id));
      onSaved({ ...task, image_count: Math.max(0, (task.image_count ?? 1) - 1) }, { local: true });
    } catch (e) {
      showToast(`Não foi possível remover: ${e.message}`, 'error');
    }
  }

  async function sendComment(e) {
    e?.preventDefault();
    if (!comment.trim()) return;
    setBusy((b) => b || 'comment');
    try {
      const row = await addComment(task.id, comment);
      setComments((c) => [...(c ?? []), row]);
      setComment('');
      onSaved({ ...task, comment_count: (task.comment_count ?? 0) + 1 }, { local: true });
    } catch (err) {
      showToast(`Não foi possível comentar: ${err.message}`, 'error');
    }
    setBusy((b) => (b === 'comment' ? '' : b));
  }

  async function removeComment(c) {
    if (!(await confirm({ title: 'Apagar o comentário?', confirmLabel: 'Apagar', danger: true }))) return;
    try {
      await deleteComment(c.id);
      setComments((list) => list.filter((x) => x.id !== c.id));
      onSaved({ ...task, comment_count: Math.max(0, (task.comment_count ?? 1) - 1) }, { local: true });
    } catch (err) {
      showToast(`Não foi possível apagar: ${err.message}`, 'error');
    }
  }

  const status = isNew ? 'todo' : task.status;
  const moves = isNew ? [] : nextMoves(status, isLeader);
  const creator = !isNew && who(task.created_by);
  const approver = !isNew && task.approved_by && who(task.approved_by);
  const canDelete = !isNew && (task.created_by === me?.id || isLeader);

  return (
    <Dialog
      open={open}
      onClose={close}
      title={isNew ? 'Nova tarefa' : 'Tarefa'}
      labelledBy="task-dialog-title"
      width="max-w-4xl"
      footer={
        <>
          {canDelete && <button type="button" className="ui-btn ui-btn-danger mr-auto" onClick={remove} disabled={Boolean(busy)}><Trash2 className="w-4 h-4" /> Excluir</button>}
          <button type="button" className="ui-btn ui-btn-ghost" onClick={close}>{dirty ? 'Cancelar' : 'Fechar'}</button>
          <button type="button" className="ui-btn ui-btn-primary" onClick={save} disabled={Boolean(busy) || !dirty || !draft.title.trim()}>
            {busy === 'save' && <Loader2 className="w-4 h-4 animate-spin" />} {isNew ? 'Criar tarefa' : 'Salvar'}
          </button>
        </>
      }
    >
      <div
        className="grid md:grid-cols-[1fr_15rem] gap-5 px-5 pb-5"
        onPaste={(e) => { if (e.clipboardData?.files?.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
      >
        {/* ---------------- conteúdo */}
        <div className="min-w-0 flex flex-col gap-4">
          <label className="block">
            <span className="ui-label">Título</span>
            <input className="ui-input" value={draft.title} maxLength={140} autoFocus={isNew} placeholder="Ex.: Arte do Meetup de outubro" onChange={set('title')} />
          </label>
          <label className="block">
            <span className="ui-label">Descrição</span>
            <textarea className="ui-input !min-h-[7rem]" rows={5} value={draft.description} maxLength={5000} placeholder="O que precisa ser feito, links, detalhes…" onChange={set('description')} />
          </label>

          <section aria-label="Imagens">
            <div className="flex items-center justify-between gap-2">
              <span className="ui-label !mb-0">Imagens{images.length ? ` · ${images.length}` : ''}</span>
              <button type="button" className="ui-btn ui-btn-sm" onClick={() => fileRef.current?.click()} disabled={busy === 'upload'}>
                {busy === 'upload' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />} Adicionar
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </div>
            {images.length === 0 ? (
              <p className="mt-1.5 text-[12px] text-ui-faint">PNG, JPG, WebP ou GIF até {MAX_IMAGE_MB} MB. Dá para colar um print aqui (Ctrl+V).</p>
            ) : (
              <ul className="mt-2 grid grid-cols-3 sm:grid-cols-4 gap-2">
                {images.map((img) => (
                  <li key={img.id} className="relative group aspect-square rounded-lg overflow-hidden border border-ui-line bg-ui-0">
                    <a href={img.url || undefined} target="_blank" rel="noreferrer" className="block w-full h-full" aria-label={`Abrir ${img.name || 'imagem'} em outra aba`} title={img.name}>
                      {img.url ? <img src={img.url} alt="" className="w-full h-full object-cover" /> : <span className="text-[11px] text-ui-faint">sem prévia</span>}
                    </a>
                    {img.pending && <span className="absolute left-1 bottom-1 px-1.5 rounded bg-ui-1/90 text-[10px] text-ui-muted">sobe ao criar</span>}
                    <button type="button" className="absolute right-1 top-1 ui-icon-btn ui-icon-btn-sm bg-ui-1/90 opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onClick={() => removeImage(img)} aria-label="Remover imagem">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Comentários" className="border-t border-ui-line pt-4">
            <span className="ui-label">Comentários{comments?.length ? ` · ${comments.length}` : ''}</span>
            {isNew ? (
              <p className="text-[12px] text-ui-faint">Os comentários ficam disponíveis depois de criar a tarefa.</p>
            ) : (
              <>
                {comments === null && <p className="text-[12px] text-ui-faint">Carregando…</p>}
                {comments?.length === 0 && <p className="text-[12px] text-ui-faint">Nenhum comentário ainda.</p>}
                <ul className="flex flex-col gap-3">
                  {(comments ?? []).map((c) => {
                    const author = who(c.author_id);
                    return (
                      <li key={c.id} className="flex gap-2.5 group">
                        <Avatar person={author} />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] text-ui-muted">
                            <span className="font-semibold text-ui-text">{author?.name || 'Alguém da equipe'}</span> · {relativeTime(c.created_at)}
                            {(c.author_id === me?.id || isLeader) && (
                              <button type="button" className="ml-2 text-ui-faint hover:text-ui-danger opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onClick={() => removeComment(c)}>apagar</button>
                            )}
                          </p>
                          <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">{c.body}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <form onSubmit={sendComment} className="mt-3 flex gap-2 items-end">
                  <label className="flex-1">
                    <span className="sr-only">Escrever um comentário</span>
                    <textarea
                      className="ui-input !min-h-[2.5rem]"
                      rows={2}
                      maxLength={4000}
                      value={comment}
                      placeholder="Escreva um comentário (Ctrl+Enter envia)"
                      onChange={(e) => setComment(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) sendComment(e); }}
                    />
                  </label>
                  <button type="submit" className="ui-btn" disabled={!comment.trim() || busy === 'comment'} aria-label="Enviar comentário">
                    {busy === 'comment' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </form>
              </>
            )}
          </section>
        </div>

        {/* ---------------- lateral */}
        <aside className="flex flex-col gap-4 md:border-l md:border-ui-line md:pl-5">
          <div>
            <span className="ui-label">Situação</span>
            <p className="flex items-center gap-2 text-[13px] font-semibold">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS[status]?.accent }} aria-hidden="true" />
              {STATUS[status]?.label}
            </p>
            {moves.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5">
                {moves.map(([status, text], i) => (
                  <button key={status} type="button" className={`ui-btn ui-btn-sm justify-start ${i === 0 ? 'ui-btn-primary' : ''}`} onClick={() => move(status)} disabled={Boolean(busy)}>
                    {busy === status && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {text}
                  </button>
                ))}
              </div>
            )}
            {!isNew && task.status === 'review' && (
              <p className="mt-1.5 text-[11px] leading-snug text-ui-faint">
                {isLeader ? 'Ao pedir ajustes, o que estiver escrito no comentário vai junto.' : 'Aguardando o líder aprovar.'}
              </p>
            )}
            {approver && <p className="mt-1.5 text-[11px] text-ui-success">Aprovada por {approver.name} · {relativeTime(task.approved_at)}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="ui-label">Prioridade</span>
              <select className="ui-input" value={draft.priority} onChange={set('priority')}>
                {Object.entries(PRIORITIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="ui-label">Prazo</span>
              <input type="date" className="ui-input !px-2" value={draft.due_date ?? ''} onChange={set('due_date')} />
            </label>
          </div>
          {dueState({ ...draft, status }) && (
            <p className="-mt-2 text-[11px] font-semibold" style={{ color: dueState({ ...draft, status }) === 'late' ? PRIORITIES.high.accent : STATUS.review.accent }}>{DUE_TEXT[dueState({ ...draft, status })]}</p>
          )}
          <label className="block">
            <span className="ui-label">Tipo</span>
            <select className="ui-input" value={draft.kind} onChange={set('kind')}>
              {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="ui-label">Categoria</span>
            <select className="ui-input" value={draft.category} onChange={set('category')}>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="ui-label">Responsável</span>
            <select className="ui-input" value={draft.assignee_id ?? ''} onChange={set('assignee_id')}>
              <option value="">Ninguém ainda</option>
              {team.map((p) => <option key={p.id} value={p.id}>{p.id === me?.id ? `${p.name} (você)` : p.name}{p.role === 'leader' ? ' · líder' : ''}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="ui-label">Projeto</span>
            <select className="ui-input" value={draft.folder_id ?? ''} onChange={set('folder_id')}>
              <option value="">Sem projeto</option>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>

          {creator && (
            <p className="text-[11px] leading-snug text-ui-faint">
              Criada por {creator.name || 'alguém da equipe'} · {relativeTime(task.created_at)}<br />Atualizada {relativeTime(task.updated_at)}
            </p>
          )}
        </aside>
      </div>
    </Dialog>
  );
}
