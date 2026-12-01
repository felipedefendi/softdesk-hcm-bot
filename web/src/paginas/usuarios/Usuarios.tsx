import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Link2, Plus, ShieldCheck, ShieldOff, UserX, UserCheck, Pencil } from "lucide-react";
import { Cartao } from "../../components/Cartao";
import { DrawerLateral } from "../../components/DrawerLateral";
import { Esqueleto } from "../../components/Esqueleto";
import { ErroCarregamento } from "../../components/ErroCarregamento";
import { useUsuarios } from "../../hooks/useUsuarios";
import { useAtendentes } from "../../hooks/useAtendentes";
import { useAuth } from "../../auth/AuthContext";
import { souAdmin } from "../../lib/permissoes";
import { nomeDoVinculo, rotuloDaAcaoDeVinculo } from "../../lib/vinculoAtendente";
import type { NovoUsuarioEntrada, VinculoAtendenteEntrada } from "../../api/tipos";
import { FormularioUsuario } from "./FormularioUsuario";
import { FormularioEmail } from "./FormularioEmail";
import { FormularioVinculoAtendente } from "./FormularioVinculoAtendente";
import paginaStyles from "./Usuarios.module.css";

type Drawer =
  | { tipo: "fechado" }
  | { tipo: "novo" }
  | { tipo: "editarEmail"; id: string; nome: string; email: string }
  | { tipo: "editarAtendente"; id: string; nome: string; codigoAtendente: number | null };

export function Usuarios() {
  const { eu } = useAuth();
  const { usuarios, erro, recarregar, criar, mudarPapel, mudarEmail, mudarAtendente, desativar, reativar } = useUsuarios();
  const { atendentes, recarregar: recarregarAtendentes } = useAtendentes();
  const [drawer, setDrawer] = useState<Drawer>({ tipo: "fechado" });

  // Guarda de UI - o servidor ja recusa qualquer coisa aqui pra quem nao e
  // admin, isto so evita que a tela fique presa "carregando" pra sempre.
  if (!souAdmin(eu)) return <Navigate to="/" replace />;

  async function aoCriar(entrada: NovoUsuarioEntrada) {
    await criar(entrada);
    // A conta pode ter criado um atendente novo no rodizio.
    await recarregarAtendentes();
    setDrawer({ tipo: "fechado" });
  }

  // mudarPapel/desativar/reativar podem bater em erro do servidor (ultimo admin,
  // auto-desativacao, usuario nao encontrado) - sem isto o clique falharia calado.
  async function comAlertaDeErro(acao: () => Promise<unknown>) {
    try {
      await acao();
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    }
  }

  async function aoEditarEmail(email: string) {
    if (drawer.tipo !== "editarEmail") return;
    await mudarEmail(drawer.id, email);
    setDrawer({ tipo: "fechado" });
  }

  async function aoEditarAtendente(entrada: VinculoAtendenteEntrada) {
    if (drawer.tipo !== "editarAtendente") return;
    await mudarAtendente(drawer.id, entrada);
    await recarregarAtendentes();
    setDrawer({ tipo: "fechado" });
  }

  return (
    <div className={paginaStyles.pagina}>
      <Cartao>
        <div className={paginaStyles.cabecalho}>
          <h2 className={paginaStyles.titulo}>Usuários</h2>
          <button type="button" onClick={() => setDrawer({ tipo: "novo" })}>
            <Plus size={16} strokeWidth={2} /> Nova conta
          </button>
        </div>

        {usuarios === null && erro && <ErroCarregamento mensagem={erro} onTentarNovamente={recarregar} />}
        {usuarios === null && !erro && <Esqueleto linhas={3} />}

        {usuarios !== null && (
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Usuário SeniorX</th>
                <th>Papel</th>
                <th>Atendente</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td data-rotulo="Nome">{u.nome}</td>
                  {/* So o usuario; o dominio (@tenant) e igual pra todos, entao fica no title pra conferir. */}
                  <td data-rotulo="Usuário SeniorX" title={u.email}>{u.email.split("@")[0]}</td>
                  <td data-rotulo="Papel">{u.papel === "admin" ? "Administrador" : "Comum"}</td>
                  <td data-rotulo="Atendente">{nomeDoVinculo(atendentes, u.codigoAtendente)}</td>
                  <td data-rotulo="Status">
                    <span className={u.ativo ? paginaStyles.badgeAtivo : paginaStyles.badgeInativo}>
                      {u.ativo ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td data-rotulo="Ações" className={paginaStyles.acoesCelula}>
                    <button
                      type="button"
                      className={paginaStyles.botaoIcone}
                      title="Editar nome de usuário"
                      aria-label={`Editar nome de usuário: ${u.nome}`}
                      onClick={() => setDrawer({ tipo: "editarEmail", id: u.id, nome: u.nome, email: u.email })}
                    >
                      <Pencil size={14} strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      className={paginaStyles.botaoIcone}
                      disabled={atendentes === null}
                      title={`${rotuloDaAcaoDeVinculo(atendentes, u.codigoAtendente)}: ${u.nome}`}
                      aria-label={`${rotuloDaAcaoDeVinculo(atendentes, u.codigoAtendente)}: ${u.nome}`}
                      onClick={() => setDrawer({
                        tipo: "editarAtendente",
                        id: u.id,
                        nome: u.nome,
                        codigoAtendente: u.codigoAtendente,
                      })}
                    >
                      <Link2 size={14} strokeWidth={1.5} />
                      {rotuloDaAcaoDeVinculo(atendentes, u.codigoAtendente)}
                    </button>
                    {!u.master && (
                      <button
                        type="button"
                        className={paginaStyles.botaoIcone}
                        title={u.papel === "admin" ? "Tornar comum" : "Tornar admin"}
                        aria-label={`${u.papel === "admin" ? "Tornar comum" : "Tornar admin"}: ${u.nome}`}
                        onClick={() => comAlertaDeErro(() => mudarPapel(u.id, u.papel === "admin" ? "comum" : "admin"))}
                      >
                        {u.papel === "admin" ? <ShieldOff size={14} strokeWidth={1.5} /> : <ShieldCheck size={14} strokeWidth={1.5} />}
                      </button>
                    )}
                    {!u.master && (
                      <button
                        type="button"
                        className={paginaStyles.botaoIcone}
                        title={u.ativo ? "Desativar" : "Reativar"}
                        aria-label={`${u.ativo ? "Desativar" : "Reativar"}: ${u.nome}`}
                        onClick={() => comAlertaDeErro(() => (u.ativo ? desativar(u.id) : reativar(u.id)))}
                      >
                        {u.ativo ? <UserX size={14} strokeWidth={1.5} /> : <UserCheck size={14} strokeWidth={1.5} />}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Cartao>

      <DrawerLateral
        aberto={drawer.tipo !== "fechado"}
        titulo={
          drawer.tipo === "novo"
            ? "Nova conta"
            : drawer.tipo === "editarEmail"
              ? "Editar nome de usuário"
              : drawer.tipo === "editarAtendente"
                ? "Vincular atendente"
              : ""
        }
        onFechar={() => setDrawer({ tipo: "fechado" })}
      >
        {drawer.tipo === "novo" && (
          <FormularioUsuario atendentes={atendentes ?? []} onSalvar={aoCriar} onCancelar={() => setDrawer({ tipo: "fechado" })} />
        )}

        {drawer.tipo === "editarEmail" && (
          <FormularioEmail emailAtual={drawer.email} onSalvar={aoEditarEmail} onCancelar={() => setDrawer({ tipo: "fechado" })} />
        )}

        {drawer.tipo === "editarAtendente" && (
          <FormularioVinculoAtendente
            nomeUsuario={drawer.nome}
            codigoAtual={drawer.codigoAtendente}
            atendentes={(atendentes ?? []).filter(
              (a) => a.codigoAtendente === drawer.codigoAtendente
                || !usuarios?.some((u) => u.id !== drawer.id && u.codigoAtendente === a.codigoAtendente)
            )}
            codigosIndisponiveis={[
              ...(atendentes ?? []).map((a) => a.codigoAtendente),
              ...(usuarios ?? []).flatMap((u) => (u.id !== drawer.id && u.codigoAtendente !== null ? [u.codigoAtendente] : [])),
            ]}
            onSalvar={aoEditarAtendente}
            onCancelar={() => setDrawer({ tipo: "fechado" })}
          />
        )}
      </DrawerLateral>
    </div>
  );
}
