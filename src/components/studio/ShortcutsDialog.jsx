import { Dialog } from '../ui/Dialog';
import { MOD } from '../../utils/platform';

const GROUPS = [
  ['Edição', [[[MOD, 'Z'], 'Desfazer'], [[MOD, 'Shift', 'Z'], 'Refazer'], [[MOD, 'D'], 'Duplicar slide'], [['Delete'], 'Excluir slide'], [[MOD, 'S'], 'Salvar na nuvem']]],
  ['Ícone ou imagem selecionado', [[['←', '↑', '↓', '→'], 'Mover meia célula'], [['Shift', '←', '↑', '↓', '→'], 'Mover uma célula'], [[MOD, 'D'], 'Duplicar'], [['Delete'], 'Excluir'], [['Esc'], 'Soltar (as setas voltam aos slides)']]],
  ['Navegação', [[['←'], 'Slide anterior'], [['→'], 'Próximo slide'], [['Home'], 'Primeiro slide'], [['End'], 'Último slide']]],
  ['Visualização', [[['+'], 'Aumentar zoom'], [['−'], 'Diminuir zoom'], [['0'], 'Ajustar à tela'], [['F'], 'Tela cheia'], [['P'], 'Pré-visualizar post'], [['F5'], 'Apresentar (apresentação)']]],
  ['Modo Apresentar', [[['→', 'Espaço'], 'Avançar'], [['←'], 'Voltar'], [['N'], 'Notas do apresentador'], [['B'], 'Tela preta'], [['Esc'], 'Sair']]],
];

export default function ShortcutsDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} title="Atalhos de teclado" description="Funcionam quando o cursor não está num campo de texto." labelledBy="shortcuts-title">
      <div className="px-5 pb-5 grid gap-5">
        {GROUPS.map(([title, rows]) => (
          <section key={title}>
            <h3 className="ui-label">{title}</h3>
            <dl className="divide-y divide-ui-line">
              {rows.map(([keys, label]) => (
                <div key={label} className="flex items-center justify-between py-2 text-[13px]">
                  <dt>{label}</dt>
                  <dd className="flex gap-1">{keys.map((k) => <kbd key={k} className="ui-kbd">{k}</kbd>)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
