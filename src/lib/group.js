// Grupo em uso no Estúdio. Cada pessoa pode ter cargo em vários grupos (líder de um, core de outro...) e escolhe
// em qual trabalhar; tudo que o app lê ou grava (projetos, tarefas, links, posts...) pertence a esse grupo.
// O AuthProvider guarda a escolha aqui, para as funções de lib/ não precisarem receber o grupo a cada chamada.
let current = null;

export function setCurrentGroup(group) {
  current = group || null;
}

export const currentGroup = () => current;

/** id do grupo em uso; falha alto se ainda não houver (um bug, não um estado normal) */
export function gid() {
  if (!current?.id) throw new Error('Nenhum grupo selecionado.');
  return current.id;
}
