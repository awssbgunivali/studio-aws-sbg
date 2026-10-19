import {
  Award, BarChart3, CalendarDays, Cloud, Code2, Columns2, Image, ListOrdered, Presentation, Quote, SquareSplitVertical, Flag, GraduationCap, Handshake, Hourglass, Layers, LayoutTemplate, Lightbulb,
  ListChecks, Megaphone, Newspaper, QrCode, Rocket, Shuffle, Sparkles, Trophy, User, Users,
} from 'lucide-react';

// Ícones referenciados por nome (kebab-case) nos arquivos de dados: modos, tipos de slide e
// templates. Mapa explícito em vez de `import * as Icons` — importar o pacote inteiro colocava
// ~1.500 ícones no bundle. Ao usar um ícone novo em src/data, adicione-o aqui.
const ICONS = {
  award: Award,
  'bar-chart-3': BarChart3,
  'calendar-days': CalendarDays,
  'code-2': Code2,
  'columns-2': Columns2,
  image: Image,
  'list-ordered': ListOrdered,
  presentation: Presentation,
  quote: Quote,
  'square-split-vertical': SquareSplitVertical,
  cloud: Cloud,
  flag: Flag,
  'graduation-cap': GraduationCap,
  handshake: Handshake,
  hourglass: Hourglass,
  layers: Layers,
  'layout-template': LayoutTemplate,
  lightbulb: Lightbulb,
  'list-checks': ListChecks,
  megaphone: Megaphone,
  newspaper: Newspaper,
  'qr-code': QrCode,
  rocket: Rocket,
  shuffle: Shuffle,
  sparkles: Sparkles,
  trophy: Trophy,
  user: User,
  users: Users,
};

export default function Icon({ name = '', className }) {
  const Cmp = ICONS[name] || LayoutTemplate;
  return <Cmp className={className} aria-hidden="true" />;
}
