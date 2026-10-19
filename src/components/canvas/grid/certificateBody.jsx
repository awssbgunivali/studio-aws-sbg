import { Calendar, Clock, MapPin } from 'lucide-react';
import { useBase64 } from '../../../hooks/useImage';
import { autoTitleSize } from '../../../utils/text';
import { CERTIFICATE_BADGES, fillCertificateText } from '../../../utils/certificates';
import { pad } from './gridBodies';
import { AWS_LOGO_URL } from '../../../data/theme';
import { mascotUrl } from '../../../lib/groupBrand';
import { HL, MONO, eyebrowStyle, panelStyle, titleStyle } from './gridStyle';


function Signature({ name, role, img, t, cell, u, reserve }) {
  const b64 = useBase64(img);
  if (!name?.trim()) return null;
  return (
    // data-clear: a grade some no bloco inteiro da assinatura (a linha não fica riscada pelas linhas da grade)
    <div data-clear className="min-w-0 flex flex-col items-center text-center" style={{ width: cell * 4.2 }}>
      {/* Espaço da imagem só quando alguma assinatura tem desenho (`reserve`): assim as linhas
          das duas assinaturas ficam na mesma altura */}
      {(b64 || reserve) && (
        <div className="flex items-end justify-center" style={{ height: cell * 0.8, width: '100%' }}>
          {b64 && <img src={b64} alt="" style={{ maxHeight: cell * 0.8, maxWidth: '80%', objectFit: 'contain' }} />}
        </div>
      )}
      <div style={{ width: '100%', height: 0, borderTop: `${HL} solid ${t.fg}`, opacity: 0.6, marginBottom: 10 }} />
      <p className="font-bold" style={{ fontSize: Math.round(u * 0.3), color: t.fg }}>{name}</p>
      {role?.trim() && <p style={{ fontSize: Math.round(u * 0.22), color: t.muted, marginTop: 2 }}>{role}</p>}
    </div>
  );
}

/**
 * Logo do certificado (mascote, AWS ou as duas), em um dos lugares prontos do layout (campo "Posição da logo"):
 *   footer  no rodapé, entre a assinatura e as informações do evento (padrão; com duas assinaturas não cabe ao lado,
 *           então fica logo acima delas)
 *   top     na linha do tipo, à esquerda dele, com uma linha fina separando
 * Como faz parte do conteúdo, nunca cai por cima do texto (um logo solto no slide caía em cima do "Certificamos que").
 * `scale` aumenta as imagens no rodapé, onde há mais espaço.
 */
function Badges({ badge, t, cell, sep, scale = 1 }) {
  const { aws, mascot } = CERTIFICATE_BADGES[badge] || CERTIFICATE_BADGES.none;
  const awsB64 = useBase64(aws ? AWS_LOGO_URL : '');
  const mascotB64 = useBase64(mascot ? mascotUrl() : '');
  if (!awsB64 && !mascotB64) return null;
  return (
    <>
      {mascotB64 && <img src={mascotB64} alt="" style={{ height: cell * 0.86 * scale, width: 'auto', objectFit: 'contain' }} />}
      {/* Logo da AWS em uma cor só: branca nos fundos escuros (como o elemento de logo) */}
      {awsB64 && <img src={awsB64} alt="" style={{ height: cell * 0.5 * scale, width: 'auto', objectFit: 'contain', filter: t.dark ? 'brightness(0) invert(1)' : 'none' }} />}
      {sep && <span aria-hidden="true" style={{ alignSelf: 'stretch', width: HL, margin: `${Math.round(cell * 0.22)}px 0`, background: t.line }} />}
    </>
  );
}

/**
 * Certificado (A4 deitado): tipo em destaque, nome da pessoa em mono grande, texto com os
 * campos preenchidos, data/carga horária/local em células e as assinaturas. O nome vem de
 * `slide.recipientName` (na geração de cada PDF) ou do nome de exemplo da prévia.
 */
export function CertificateBody({ slide, t, cell, u, hl, onHl, accent }) {
  const p = pad(cell);
  const name = (slide.recipientName ?? slide.previewName ?? '').trim() || 'Nome do Participante';
  const nameSize = autoTitleSize(name, Math.round(u * 1.05));
  const text = fillCertificateText(slide.content, slide, name);
  const chips = [
    slide.date?.trim() && { icon: Calendar, text: slide.date },
    slide.hours?.trim() && { icon: Clock, text: slide.hours },
    slide.location?.trim() && { icon: MapPin, text: slide.location },
  ].filter(Boolean);
  const iconColor = t.colored ? t.fg : accent;
  const hasSigners = Boolean(slide.signer1Name?.trim() || slide.signer2Name?.trim());
  const hasBadge = Boolean(CERTIFICATE_BADGES[slide.badge]?.aws || CERTIFICATE_BADGES[slide.badge]?.mascot);
  const badgeTop = hasBadge && slide.badgePosition === 'top';
  const badgeFooter = hasBadge && !badgeTop;
  // Duas assinaturas ocupam a largura toda até as informações: a logo do rodapé sobe para cima delas
  const twoSigners = Boolean(slide.signer1Name?.trim() && slide.signer2Name?.trim());
  const footerRows = Math.max(chips.length, 1);
  const anyImg = Boolean((slide.signer1Name?.trim() && slide.signer1Img) || (slide.signer2Name?.trim() && slide.signer2Img));

  return (
    <div>
      {(badgeTop || slide.kicker?.trim()) && (
        <div data-snap className="flex items-center" style={{ minHeight: badgeTop ? cell : undefined, gap: Math.round(cell * 0.3), padding: `0 ${p}px ${badgeTop ? 0 : Math.round(cell * 0.1)}px` }}>
          {badgeTop && <Badges badge={slide.badge} t={t} cell={cell} sep={Boolean(slide.kicker?.trim())} />}
          {slide.kicker?.trim() && <span style={eyebrowStyle(iconColor, u * 1.2)}>{slide.kicker}</span>}
        </div>
      )}
      <div data-snap style={{ padding: `0 ${p}px` }}>
        <p style={{ fontSize: Math.round(u * 0.34), color: t.muted }}>Certificamos que</p>
        <h1 style={{ ...titleStyle(t, nameSize, cell), marginTop: 6 }}>{name}</h1>
      </div>
      {text && (
        <div data-snap style={{ padding: `${Math.round(cell * 0.15)}px ${p}px` }}>
          <p style={{ fontSize: Math.round(u * 0.38), lineHeight: 1.5, color: t.fg, maxWidth: cell * 13 }}>{text}</p>
        </div>
      )}
      {/* Rodapé: assinaturas à esquerda e, à direita (longe dos blocos decorativos do canto),
          data, carga horária e local — cada um numa linha inteira da grade (1 célula de altura,
          ícone numa célula quadrada), no mesmo padrão dos outros elementos do kit. Assinaturas e datas são
          blocos separados (data-snap): a grade some só atrás de cada um e continua no espaço entre eles. */}
      {(chips.length > 0 || hasSigners || badgeFooter) && (
        <div data-snap className="flex items-end justify-between gap-10">
          <div className={`flex-1 min-w-0 flex ${twoSigners ? 'flex-col items-start' : 'items-end'}`}>
            {/* Duas assinaturas: a logo fica acima delas, numa linha da grade */}
            {badgeFooter && twoSigners && (
              <div data-snap className="flex items-center" style={{ height: cell, gap: Math.round(cell * 0.3), paddingLeft: p }}>
                <Badges badge={slide.badge} t={t} cell={cell} />
              </div>
            )}
            {hasSigners && (
              <div data-snap className={`flex items-end gap-8 ${twoSigners ? 'max-w-full' : 'shrink-0'}`} style={{ paddingLeft: p, paddingBottom: Math.round(cell * 0.2) }}>
                <Signature name={slide.signer1Name} role={slide.signer1Role} img={slide.signer1Img} t={t} cell={cell} u={u} reserve={anyImg} />
                <Signature name={slide.signer2Name} role={slide.signer2Role} img={slide.signer2Img} t={t} cell={cell} u={u} reserve={anyImg} />
              </div>
            )}
            {/* Uma assinatura (ou nenhuma): a logo fica no meio do espaço entre ela e as informações do evento */}
            {badgeFooter && !twoSigners && (
              <div data-snap className="flex-1 min-w-0 flex items-center justify-center" style={{ height: footerRows * cell, gap: Math.round(cell * 0.4) }}>
                <Badges badge={slide.badge} t={t} cell={cell} scale={1.6} />
              </div>
            )}
          </div>
          {chips.length > 0 && (
            <div data-snap data-snap-w className="shrink-0" style={{ ...panelStyle(t) }}>
              {chips.map(({ icon: Icon, text: v }, i) => (
                <div key={i} className="flex items-stretch" style={{ height: cell, boxShadow: i ? `inset 0 ${HL} 0 ${t.line}` : 'none' }}>
                  <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: i === 0 ? hl : 'transparent', color: i === 0 ? onHl : iconColor, boxShadow: i === 0 ? 'none' : `inset -1px 0 0 ${t.line}` }}>
                    <Icon style={{ width: cell * 0.34, height: cell * 0.34 }} />
                  </span>
                  <span className="self-center whitespace-nowrap" style={{ padding: `0 ${p}px`, fontFamily: MONO, fontSize: Math.round(u * 0.28), color: t.fg }}>{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
