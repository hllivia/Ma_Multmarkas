import { db } from '../../config/banco.js';
import { ErroHttp } from '../../middlewares/erros.js';

export const LIMITE_ENDERECOS = 10;

function enderecoPublico(linha) {
  return {
    id: linha.id,
    cep: linha.cep,
    rua: linha.rua,
    numero: linha.numero,
    complemento: linha.complemento,
    bairro: linha.bairro,
    cidade: linha.cidade,
    uf: linha.uf,
    principal: linha.principal === 1,
  };
}

function emTransacao(acao) {
  db.exec('BEGIN');
  try {
    const resultado = acao();
    db.exec('COMMIT');
    return resultado;
  } catch (erro) {
    db.exec('ROLLBACK');
    throw erro;
  }
}

const desmarcarPrincipal = (usuarioId) =>
  db.prepare('UPDATE enderecos SET principal = 0 WHERE usuario_id = ?').run(usuarioId);

const contarEnderecos = (usuarioId) =>
  db.prepare('SELECT COUNT(*) AS total FROM enderecos WHERE usuario_id = ?').get(usuarioId).total;

function promoverMaisRecente(usuarioId) {
  db.prepare(`
    UPDATE enderecos SET principal = 1
    WHERE id = (SELECT id FROM enderecos WHERE usuario_id = ? ORDER BY id DESC LIMIT 1)
  `).run(usuarioId);
}

export function listarEnderecos(usuarioId) {
  return db
    .prepare('SELECT * FROM enderecos WHERE usuario_id = ? ORDER BY principal DESC, id DESC')
    .all(usuarioId)
    .map(enderecoPublico);
}

export function buscarEnderecoDoUsuario(usuarioId, enderecoId) {
  const linha = db
    .prepare('SELECT * FROM enderecos WHERE id = ? AND usuario_id = ?')
    .get(enderecoId, usuarioId);

  if (!linha) {
    throw new ErroHttp(404, 'ENDERECO_NAO_ENCONTRADO', 'Endereço não encontrado.');
  }
  return enderecoPublico(linha);
}

export function criarEndereco(usuarioId, dados) {
  return emTransacao(() => {
    const total = contarEnderecos(usuarioId);
    if (total >= LIMITE_ENDERECOS) {
      throw new ErroHttp(409, 'LIMITE_ENDERECOS', `Você pode cadastrar até ${LIMITE_ENDERECOS} endereços.`);
    }

    const principal = dados.principal || total === 0;
    if (principal) desmarcarPrincipal(usuarioId);

    const { lastInsertRowid } = db
      .prepare(`
        INSERT INTO enderecos (usuario_id, cep, rua, numero, complemento, bairro, cidade, uf, principal)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        usuarioId,
        dados.cep,
        dados.rua,
        dados.numero,
        dados.complemento,
        dados.bairro,
        dados.cidade,
        dados.uf,
        principal ? 1 : 0,
      );

    return buscarEnderecoDoUsuario(usuarioId, Number(lastInsertRowid));
  });
}

export function atualizarEndereco(usuarioId, enderecoId, dados) {
  return emTransacao(() => {
    const atual = buscarEnderecoDoUsuario(usuarioId, enderecoId);
    const principal = dados.principal || atual.principal;
    if (principal && !atual.principal) desmarcarPrincipal(usuarioId);

    db.prepare(`
      UPDATE enderecos
      SET cep = ?, rua = ?, numero = ?, complemento = ?, bairro = ?, cidade = ?, uf = ?, principal = ?
      WHERE id = ? AND usuario_id = ?
    `).run(
      dados.cep,
      dados.rua,
      dados.numero,
      dados.complemento,
      dados.bairro,
      dados.cidade,
      dados.uf,
      principal ? 1 : 0,
      enderecoId,
      usuarioId,
    );

    return buscarEnderecoDoUsuario(usuarioId, enderecoId);
  });
}

export function removerEndereco(usuarioId, enderecoId) {
  emTransacao(() => {
    const atual = buscarEnderecoDoUsuario(usuarioId, enderecoId);
    db.prepare('DELETE FROM enderecos WHERE id = ? AND usuario_id = ?').run(enderecoId, usuarioId);
    if (atual.principal) promoverMaisRecente(usuarioId);
  });
}
