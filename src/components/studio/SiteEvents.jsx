import { useEffect, useState } from 'react';
import { CalendarDays, Check, Loader2, MapPin, Mic, ListChecks } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { eventDate, eventHasTime, eventSpeakers, fetchSiteEvents, isPastEvent } from '../../lib/siteEvents';
import { Dialog } from '../ui/Dialog';

const WHAT_FILLS = {
  event: 'capa (título, texto, data e local), um slide por palestrante e a agenda',
  presentation: 'nome do evento e data na capa (e o seu tema, se você estiver entre os palestrantes)',
  waiting: 'nome, data, horário e local da tela de espera',
  certificate: 'nome do evento, data e local do certificado',
  meetup: 'título, data, horário e local do banner, e os apoiadores vinculados ao evento',
};

function fmt(iso) {
  const d = eventDate(iso);
  const day = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  return eventHasTime(iso) ? `${day} · ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : day;
}

// "Evento do site": lista os eventos cadastrados no painel do site e preenche os slides do
// formato atual com os dados deles (sem digitar tudo de novo).
export default function SiteEvents({ open, onClose }) {
  const { mode, applySiteEvent, globalSettings } = useAppState();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setEvents(null);
    setError('');
    fetchSiteEvents().then(setEvents).catch((e) => { setEvents([]); setError(e.message); });
  }, [open]);

  const upcoming = (events ?? []).filter((e) => !isPastEvent(e.date)).reverse();
  const past = (events ?? []).filter((e) => isPastEvent(e.date));
  const linkedId = globalSettings.linkedEvent?.id;

  const Row = ({ ev }) => {
    const speakers = eventSpeakers(ev);
    return (
      <li className="flex items-start gap-3 py-3">
        <span className="w-9 h-9 rounded-lg bg-ui-2 text-ui-accent flex items-center justify-center flex-shrink-0"><CalendarDays className="w-4 h-4" /></span>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold leading-snug">{ev.title}</p>
          <p className="mt-0.5 text-[11px] text-ui-muted flex flex-wrap gap-x-3 gap-y-0.5">
            <span>{fmt(ev.date)}</span>
            {ev.location && <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" />{ev.location}</span>}
            {speakers.length > 0 && <span className="inline-flex items-center gap-1"><Mic className="w-3 h-3" />{speakers.map((s) => s.name).join(', ')}</span>}
            {ev.agenda?.trim() && <span className="inline-flex items-center gap-1"><ListChecks className="w-3 h-3" />agenda</span>}
          </p>
        </div>
        <button type="button" className={`ui-btn ui-btn-sm flex-shrink-0 ${linkedId === ev.id ? '' : 'ui-btn-primary'}`} onClick={() => { applySiteEvent(ev); onClose(); }}>
          {linkedId === ev.id ? <><Check className="w-3.5 h-3.5" /> Aplicar de novo</> : 'Usar'}
        </button>
      </li>
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Usar um evento do site"
      description={`Os dados cadastrados no painel do site preenchem: ${WHAT_FILLS[mode] || 'os slides'}. O resto continua como está (Ctrl+Z desfaz).`}
      width="max-w-2xl"
      labelledBy="site-events-title"
    >
      <div className="px-5 pb-5">
        {events === null && <div className="py-10 flex justify-center text-ui-muted"><Loader2 className="w-5 h-5 animate-spin" aria-label="Carregando" /></div>}
        {error && <p className="py-6 text-sm text-ui-danger" role="alert">Não foi possível carregar os eventos: {error}</p>}
        {events && !error && events.length === 0 && (
          <p className="py-10 text-center text-sm text-ui-muted">Nenhum evento cadastrado. Crie um no painel do site (Dashboard → Novo evento).</p>
        )}
        {upcoming.length > 0 && (
          <section>
            <h3 className="ui-label !mb-0">Próximos</h3>
            <ul className="divide-y divide-ui-line">{upcoming.map((ev) => <Row key={ev.id} ev={ev} />)}</ul>
          </section>
        )}
        {past.length > 0 && (
          <section className={upcoming.length ? 'mt-4' : ''}>
            <h3 className="ui-label !mb-0">Anteriores</h3>
            <ul className="divide-y divide-ui-line">{past.map((ev) => <Row key={ev.id} ev={ev} />)}</ul>
          </section>
        )}
        <p className="ui-hint !mt-4">Dica: no painel do site, cada evento agora tem horário, palestrantes (nome, cargo, tema, LinkedIn) e programação. Quanto mais completo, mais o estúdio preenche sozinho.</p>
      </div>
    </Dialog>
  );
}
